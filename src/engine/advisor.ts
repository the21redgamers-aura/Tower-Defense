import { TOWERS, buildCost } from '../data/towers';
import type { TowerKind } from '../types';
import { CHAMPION_COST, COLS, ROWS, TILE } from './constants';
import { bestNeighbor } from './flowfield';
import { nextUpgrade, type PathId } from './upgrades';
import { World, type Command } from './world';

/**
 * The battle advisor. It replays the player's own match from its command log
 * (the simulation is deterministic), tries each sensible next move, simulates
 * the next waves after it, and recommends the move that holds up best.
 * No external AI: every hint is a measured outcome of this exact run.
 */

export type HintAction = 'build' | 'upgrade' | 'crown' | 'wait';

export interface Hint {
  action: HintAction;
  /** The command to carry out the hint (its tick is restamped when applied). */
  cmd: Command | null;
  title: string;
  reason: string;
  /** Tile to highlight for a build. */
  tx?: number;
  ty?: number;
  /** Tower to highlight for an upgrade or crown. */
  towerId?: number;
  /** True when the replay did not match the live match and the hint is only a best guess. */
  approximate: boolean;
}

interface Outcome {
  livesLost: number;
  defeat: boolean;
  pressure: number;
  cost: number;
}

interface Candidate {
  cmd: Command | null;
  cost: number;
  title: string;
  action: HintAction;
  tx?: number;
  ty?: number;
  towerId?: number;
}

/** Rebuilds the match from scratch up to `tick` by replaying the log. */
export function replay(src: World, log: readonly Command[], tick: number): World {
  const w = new World(src.cfg);
  w.floatingNumbers = false;
  let i = 0;
  while (w.ticks < tick && w.state === 'playing') {
    while (i < log.length && (log[i] as Command).tick <= w.ticks) w.apply(log[i++] as Command);
    w.tick();
    if ((w.ticks & 63) === 0) w.events.length = 0;
  }
  while (i < log.length && (log[i] as Command).tick <= w.ticks) w.apply(log[i++] as Command);
  w.events.length = 0;
  return w;
}

/** Where enemies actually walk: road polylines, flow-field traces from portals, and flyer lanes. */
export function pathPoints(w: World): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const tmp = { x: 0, y: 0, nx: 0, ny: 0 };
  for (const r of w.routes) {
    for (let d = TILE; d < r.length; d += 16) {
      r.pointAt(d, tmp);
      pts.push({ x: tmp.x, y: tmp.y });
    }
  }
  if (w.hasFlow) {
    for (const p of w.portalTiles) {
      let cur = p;
      for (let guard = 0; guard < 200; guard++) {
        const x = cur % COLS;
        const y = Math.floor(cur / COLS);
        pts.push({ x: x * TILE + 16, y: y * TILE + 16 });
        if ((w.field[cur] as number) <= 0) break;
        const n = bestNeighbor(w.grid, w.field, x, y);
        if (n < 0) break;
        cur = n;
      }
    }
  }
  return pts;
}

function coverage(pts: { x: number; y: number }[], tx: number, ty: number, range: number): number {
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  const r2 = range * range;
  let n = 0;
  for (const p of pts) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    if (dx * dx + dy * dy <= r2) n++;
  }
  return n;
}

function candidates(w: World): Candidate[] {
  const out: Candidate[] = [];
  const pts = pathPoints(w);
  // ---- builds: the best two tiles for each affordable tower ----
  const kinds = (Object.keys(TOWERS) as TowerKind[]).filter((k) => w.mods.unlocked.has(k) && buildCost(TOWERS[k]) <= w.gold);
  for (const kind of kinds) {
    const def = TOWERS[kind];
    const scored: { tx: number; ty: number; s: number }[] = [];
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        if (!w.grid.buildable(tx, ty)) continue;
        const high = w.grid.kind(tx, ty) === 'high';
        const range = def.base.range * w.mods.range * (high ? 1.15 : 1);
        const s = coverage(pts, tx, ty, range);
        if (s > 0) scored.push({ tx, ty, s });
      }
    }
    scored.sort((a, b) => b.s - a.s);
    let taken = 0;
    for (const c of scored) {
      if (taken >= 2) break;
      if (!w.canPlace(kind, c.tx, c.ty).ok) continue;
      out.push({
        cmd: { k: 'build', tick: 0, kind, tx: c.tx, ty: c.ty },
        cost: buildCost(def), action: 'build', tx: c.tx, ty: c.ty,
        title: `Build ${/^[AEIOU]/.test(def.name) ? 'an' : 'a'} ${def.name} on the highlighted tile`,
      });
      taken++;
    }
  }
  // ---- upgrades: the strongest towers first ----
  const ups: Candidate[] = [];
  const byImpact = [...w.towers].sort((a, b) => b.damageDealt - a.damageDealt || b.invested - a.invested);
  for (const t of byImpact) {
    const paths: (PathId | null)[] = t.def.family === 'linear' ? [null] : ['A', 'B'];
    for (const p of paths) {
      const opt = nextUpgrade(t, p);
      if (!opt || !opt.allowed || opt.info.cost > w.gold) continue;
      ups.push({
        cmd: { k: 'upgrade', tick: 0, id: t.id, path: opt.path },
        cost: opt.info.cost, action: 'upgrade', towerId: t.id,
        title: `Upgrade your ${t.def.name} to ${opt.info.name}`,
      });
    }
  }
  out.push(...ups.slice(0, 6));
  // ---- crown the best tier 3+ tower once affordable ----
  if (!w.championUsed && w.gold >= CHAMPION_COST) {
    const best = byImpact.find((t) => w.canCrown(t).ok);
    if (best) out.push({ cmd: { k: 'crown', tick: 0, id: best.id }, cost: CHAMPION_COST, action: 'crown', towerId: best.id, title: `Crown your ${best.def.name} as Ascendant Champion` });
  }
  return out.slice(0, 16);
}

/** Simulates forward from `w` (mutated) through the next waves and scores how it went. */
function simulateAhead(w: World, targetWave: number, maxSeconds: number): Omit<Outcome, 'cost'> {
  const lives0 = w.lives;
  const endTick = w.ticks + Math.round(maxSeconds * 60);
  let pressure = 0;
  while (w.state === 'playing' && w.ticks < endTick && w.highestCleared < targetWave) {
    w.tick();
    if (w.ticks % 15 === 0) {
      // Enemy health still standing, weighted up the closer it is to the Keep.
      for (const e of w.enemies) {
        if (!e.alive) continue;
        const near = 1 - Math.min(1, Math.hypot(e.x - w.keepX, e.y - w.keepY) / 700);
        pressure += (e.hp + e.shield) * (1 + 2 * near);
      }
      w.events.length = 0;
    }
  }
  return { livesLost: lives0 - Math.max(0, w.lives), defeat: w.state === 'defeat', pressure };
}

function better(a: Outcome, b: Outcome): boolean {
  if (a.defeat !== b.defeat) return !a.defeat;
  if (a.livesLost !== b.livesLost) return a.livesLost < b.livesLost;
  // Within 3% pressure the cheaper move wins: keep gold for later.
  if (Math.abs(a.pressure - b.pressure) <= 0.03 * Math.max(1, b.pressure)) return a.cost < b.cost;
  return a.pressure < b.pressure;
}

/**
 * Works out the best next move. A generator so the UI can run it in slices
 * between frames; it yields progress from 0 to 1 and returns the hint.
 */
export function* advise(live: World): Generator<number, Hint, void> {
  const log = live.log.slice();
  const tick = live.ticks;
  const fp = live.fingerprint();
  const cands = candidates(live);
  const total = live.waves.total;
  const targetWave = Math.min(total, Math.max(live.highestCleared, live.waves.current) + 2);
  const horizon = 150;
  yield 0;

  const base = replay(live, log, tick);
  const approximate = base.fingerprint() !== fp;
  const waitOutcome: Outcome = { ...simulateAhead(base, targetWave, horizon), cost: 0 };
  let best: { c: Candidate | null; o: Outcome } = { c: null, o: waitOutcome };
  for (let i = 0; i < cands.length; i++) {
    yield (i + 1) / (cands.length + 1);
    const c = cands[i] as Candidate;
    const w = replay(live, log, tick);
    if (!c.cmd || !w.apply({ ...c.cmd, tick: w.ticks } as Command)) continue;
    const o: Outcome = { ...simulateAhead(w, targetWave, horizon), cost: c.cost };
    if (better(o, best.o)) best = { c, o };
  }

  const waves = targetWave - Math.max(live.highestCleared, live.waves.current);
  const span = waves > 1 ? `the next ${waves} waves` : 'the next wave';
  if (!best.c) {
    const safe = !waitOutcome.defeat && waitOutcome.livesLost === 0;
    return {
      action: 'wait', cmd: null, approximate,
      title: safe ? 'Save your gold for now' : 'Nothing you can afford changes the outcome',
      reason: safe
        ? `Your defense holds through ${span} without losing a life. Bank the gold for a bigger upgrade later.`
        : cands.length === 0
          ? 'You cannot afford a useful build or upgrade yet. Bank gold, or sell a weak tower to free some up.'
          : `Every option ends about the same over ${span}. Save up for a stronger upgrade.`,
    };
  }
  const c = best.c;
  const saved = waitOutcome.livesLost - best.o.livesLost;
  let reason: string;
  if (waitOutcome.defeat && !best.o.defeat) reason = `Without it you would lose the Keep within ${span}. With it, you hold.`;
  else if (saved > 0) reason = `Saves about ${saved} ${saved === 1 ? 'life' : 'lives'} over ${span} compared to doing nothing${best.o.livesLost > 0 ? ` (you'd still lose ${best.o.livesLost})` : ''}.`;
  else {
    const cut = waitOutcome.pressure > 0 ? Math.round((1 - best.o.pressure / waitOutcome.pressure) * 100) : 0;
    reason = cut > 0 ? `Kills the next waves faster (about ${cut}% less pressure on the Keep over ${span}).` : `The strongest option for ${span}.`;
  }
  return { action: c.action, cmd: c.cmd, title: c.title, reason, tx: c.tx, ty: c.ty, towerId: c.towerId, approximate };
}

/** Runs the whole advisor at once (tests and tools). */
export function adviseNow(live: World): Hint {
  const g = advise(live);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
