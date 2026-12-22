import { MAPS } from '../src/data/maps';
import { TOWERS, buildCost } from '../src/data/towers';
import { modifiersFromNodes } from '../src/engine/modifiers';
import { World } from '../src/engine/world';
import { canAdvancePath, nextUpgrade } from '../src/engine/upgrades';
import type { Difficulty, TowerKind } from '../src/types';
import { COLS, ROWS, TILE } from '../src/engine/constants';
import { bestNeighbor, computeFlowField, UNREACHABLE } from '../src/engine/flowfield';

export function makeWorld(mapId: number, diff: Difficulty = 'apprentice', opts: { endless?: boolean; sandbox?: boolean; seed?: number; nodes?: string[] } = {}): World {
  const map = MAPS[mapId];
  if (!map) throw new Error('no map');
  return new World({
    map,
    difficulty: diff,
    endless: opts.endless ?? false,
    seed: opts.seed ?? 1234,
    mods: modifiersFromNodes(opts.nodes ?? [], opts.sandbox ?? false),
    prepTime: 3,
  });
}

/** Samples of the paths enemies actually walk (route polylines + traced flow-field paths). */
function pathSamples(w: World): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const tmp = { x: 0, y: 0, nx: 0, ny: 0 };
  for (const r of w.routes) {
    for (let d = TILE; d < r.length; d += 16) {
      r.pointAt(d, tmp);
      pts.push({ x: tmp.x, y: tmp.y });
    }
  }
  // Straight flyer lanes from every spawn to the Keep.
  for (const sp of w.map.spawns) {
    let sx: number;
    let sy: number;
    if (sp.kind === 'portal') {
      sx = sp.tx * TILE + 16;
      sy = sp.ty * TILE + 16;
    } else {
      const r = w.routes[sp.route];
      if (!r) continue;
      r.pointAt(0, tmp);
      sx = tmp.x;
      sy = tmp.y;
    }
    for (let u = 0.1; u <= 1; u += 0.1) pts.push({ x: sx + (w.keepX - sx) * u, y: sy + (w.keepY - sy) * u });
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
  let n = 0;
  for (const p of pts) if (Math.hypot(p.x - cx, p.y - cy) <= range) n++;
  return n;
}

const BOT_ORDER: TowerKind[] = ['watchtower', 'watchtower', 'frostweaver', 'mortar', 'arcane', 'watchtower', 'mortar', 'arcane', 'frostweaver', 'arcane'];
const BOT_ORDER_ADV: TowerKind[] = ['watchtower', 'frostweaver', 'stormcaller', 'mortar', 'arcane', 'alchemist', 'watchtower', 'stormcaller', 'paladin', 'arcane'];
/** Skill nodes a player would plausibly own when reaching each map. */
export const BOT_NODES: string[][] = [[], [], ['g_storm'], ['g_storm', 'g_alch', 't_gold1'], ['g_storm', 'g_alch', 'g_pal', 't_gold1', 'a_speed'], ['g_storm', 'g_alch', 'g_pal', 't_gold1', 't_gold1', 'a_speed', 'a_range', 'g_champ2']];

/** A simple scripted player: alternates between building on high-coverage tiles and upgrading. */
/** 'even' upgrades the weakest tower first; 'focus' pours gold into the top damage dealers. */
export const botConfig: { style: 'even' | 'focus' } = { style: 'even' };

export function botAct(w: World, step: number): void {
  if (w.state !== 'playing') return;
  if (w.towers.length >= 6) {
    const sorted = botConfig.style === 'focus'
      ? [...w.towers].sort((a, b) => b.damageDealt - a.damageDealt)
      : [...w.towers].sort((a, b) => a.displayTier - b.displayTier);
    for (const t of sorted) {
      const path = t.def.family === 'dual' ? (t.pathA < 4 && canAdvancePath(t.pathA, t.pathB, 'A') ? 'A' : t.pathB < 2 ? 'B' : null) : null;
      const opt = nextUpgrade(t, path);
      if (!opt || !opt.allowed) continue;
      if (w.gold >= opt.info.cost) {
        w.upgrade(t, path);
        return;
      }
      break;
    }
    if (w.towers.length >= 14) return;
  }
  const order = w.mods.unlocked.has('stormcaller') ? BOT_ORDER_ADV : BOT_ORDER;
  let kind = order[step % order.length] as TowerKind;
  if (!w.mods.unlocked.has(kind)) kind = 'watchtower';
  const cost = buildCost(TOWERS[kind]);
  if (w.gold < cost || w.towers.length >= 18) return;
  let cache = scoreCache.get(w);
  if (!cache || cache.version !== w.fieldVersion || cache.towers !== w.towers.length) {
    const list: [number, number, number][] = [];
    const pts = pathSamples(w);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (w.grid.buildable(x, y)) list.push([x, y, coverage(pts, x, y, 90) + mazeGain(w, x, y)]);
    list.sort((a, b) => b[2] - a[2]);
    cache = { version: w.fieldVersion, towers: w.towers.length, list };
    scoreCache.set(w, cache);
  }
  for (const [x, y] of cache.list) {
    if (w.canPlace(kind, x, y).ok) {
      w.build(kind, x, y);
      return;
    }
  }
}

const mazeField = new Int32Array(COLS * ROWS);
function portalDistSum(w: World, field: Int32Array): number {
  let sum = 0;
  for (const p of w.portalTiles) {
    const d = field[p] as number;
    if (d === UNREACHABLE) return -1;
    sum += d;
  }
  return sum;
}

/** On flow maps, reward placements that lengthen the enemies' walk (mazing). */
function mazeGain(w: World, x: number, y: number): number {
  if (!w.hasFlow || w.portalTiles.length === 0) return 0;
  const base = portalDistSum(w, w.field);
  computeFlowField(w.grid, w.grid.keepTiles, y * COLS + x, mazeField);
  const after = portalDistSum(w, mazeField);
  if (after < 0) return -1000;
  return (after - base) * 4;
}

const scoreCache = new WeakMap<World, { version: number; towers: number; list: [number, number, number][] }>();

/** Runs a full match headlessly; returns the final world. */
export function runMatch(mapId: number, diff: Difficulty = 'apprentice', maxSeconds = 1800, sandbox = false): World {
  const w = makeWorld(mapId, diff, { sandbox, nodes: BOT_NODES[mapId] ?? [] });
  let step = 0;
  const maxTicks = maxSeconds * 60;
  while (w.state === 'playing' && w.ticks < maxTicks) {
    if (w.ticks % 30 === 0) {
      botAct(w, step++);
      if (!w.championUsed && w.gold >= 350 && w.waves.current >= 6) {
        const best = [...w.towers].sort((a, b) => b.damageDealt - a.damageDealt).find((t) => w.canCrown(t).ok);
        if (best) w.crown(best);
      }
      if (w.champion && w.enemies.length > 8) {
        w.useAbility(0);
        w.useAbility(1);
      }
    }
    const draft = w.boons.draft;
    if (draft && draft.offers[0]) w.pickBoon(draft.offers[0]);
    if (w.waves.canCallEarly() && w.ticks % 60 === 0 && w.enemies.length === 0 && w.waves.current > 0) w.callNextWave();
    w.tick();
    for (const e of w.enemies) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || Number.isNaN(e.hp)) throw new Error(`NaN enemy ${e.kind}`);
    }
    w.drainEvents();
  }
  return w;
}
