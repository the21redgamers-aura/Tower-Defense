import { fireBolt } from './towers';
import type { AbilityDef } from '../types';
import { spawnBlocker } from './blockers';
import { dealDamage } from './combat';
import { CHAMPION_COST, COLS, ROWS, TILE, WORLD_H, WORLD_W } from './constants';
import { xpForLevel } from './economy';
import type { ChampionState, Enemy, Tower } from './entities';
import { UNREACHABLE } from './flowfield';
import { applyBurn, applyFreeze, applyPoison, applyStun, applyVuln } from './status';
import { acquireTargets, distToSegment, launch, towerDamage, towerRange } from './towers';
import type { World } from './world';

export const MAX_CHAMPION_LEVEL = 10;

export function canCrown(w: World, t: Tower): { ok: boolean; reason: string } {
  if (w.championUsed) return { ok: false, reason: 'Champion already crowned this battle' };
  if (t.displayTier < 3) return { ok: false, reason: 'Requires a Tier 3+ tower' };
  if (w.gold < CHAMPION_COST) return { ok: false, reason: `Requires ${CHAMPION_COST} gold` };
  return { ok: true, reason: '' };
}

export function crown(w: World, t: Tower): boolean {
  if (!canCrown(w, t).ok) return false;
  w.gold -= CHAMPION_COST;
  w.championUsed = true;
  const c: ChampionState = {
    level: w.mods.champStartLevel, xp: 0, cdQ: 0, cdW: 0, hawkT: 0, overdriveT: 0, surgeT: 0,
    overchargeT: 0, tempestT: 0, tempestTick: 0, executeT: 0,
  };
  t.champion = c;
  w.champion = t;
  w.auraT = 0;
  w.emit({ t: 'crown', x: t.x, y: t.y });
  return true;
}

export function addChampionXp(w: World, t: Tower, xp: number): void {
  const c = t.champion;
  if (!c || c.level >= MAX_CHAMPION_LEVEL) return;
  c.xp += xp;
  while (c.level < MAX_CHAMPION_LEVEL && c.xp >= xpForLevel(c.level)) {
    c.xp -= xpForLevel(c.level);
    c.level++;
    w.emit({ t: 'levelUp', x: t.x, y: t.y, level: c.level });
  }
  if (c.level >= MAX_CHAMPION_LEVEL) c.xp = 0;
}

export function abilityCooldown(w: World, a: AbilityDef): number {
  return a.cooldown * (1 - w.mods.abilityCd);
}

const tmpList: Enemy[] = [];

export function useAbility(w: World, slot: 0 | 1): boolean {
  const t = w.champion;
  if (!t || !t.champion || w.state !== 'playing') return false;
  const c = t.champion;
  if ((slot === 0 ? c.cdQ : c.cdW) > 0) return false;
  const a = t.def.abilities[slot];
  const dmg = towerDamage(w, t);
  const range = towerRange(w, t);
  const alive = w.enemies.filter((e) => e.alive);
  switch (a.id) {
    case 'arrowStorm':
      for (const e of alive) if (e.alive) dealDamage(w, e, dmg * 6, 'physical', t, 0.35, true);
      break;
    case 'hawksEye':
      c.hawkT = 8;
      break;
    case 'cataclysm': {
      const ground = alive.filter((e) => !e.flying);
      if (ground.length === 0) return false;
      let best = ground[0] as Enemy;
      let bestN = -1;
      const sample = ground.length > 60 ? ground.filter((_, i) => i % Math.ceil(ground.length / 60) === 0) : ground;
      for (const e of sample) {
        let n = 0;
        for (const o of ground) if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 64 * 64) n++;
        if (n > bestN) {
          bestN = n;
          best = e;
        }
      }
      const p = launch(w, 'meteor', t, best.x - 120, best.y - 260, null, best.x, best.y, dmg * 12, 0.8);
      if (p) {
        p.splash = 96;
        p.hitsAir = false;
      }
      break;
    }
    case 'overdrive':
      c.overdriveT = 8;
      break;
    case 'windlass':
      c.overdriveT = 7;
      break;
    case 'skewerVolley':
      for (let i = 0; i < 10; i++) fireBolt(w, t, (i / 10) * Math.PI * 2, 13 * 32, dmg * 5, false);
      break;
    case 'absoluteZero':
      for (const e of alive) {
        if (applyFreeze(e, 3, true)) w.emit({ t: 'freeze', x: e.x, y: e.y });
      }
      break;
    case 'iceShatter':
      for (const e of alive) if (e.alive && e.chilled) dealDamage(w, e, dmg * 8, 'magic', t, 0, true);
      break;
    case 'astralBeam': {
      acquireTargets(w, t, 2000, 1, tmpList);
      const tgt = tmpList[0];
      const ang = tgt ? Math.atan2(tgt.y - t.y, tgt.x - t.x) : t.aim;
      const len = Math.hypot(WORLD_W, WORLD_H);
      const x2 = t.x + Math.cos(ang) * len;
      const y2 = t.y + Math.sin(ang) * len;
      for (const e of alive) {
        if (e.alive && distToSegment(e.x, e.y, t.x, t.y, x2, y2) <= 14 + e.radius) dealDamage(w, e, dmg * 15, 'magic', t, 0, true);
      }
      w.emit({ t: 'beam', x1: t.x, y1: t.y - 14, x2, y2, power: 2 });
      break;
    }
    case 'manaSurge': {
      const g = 50 + 10 * c.level;
      w.gold += g;
      c.surgeT = 8;
      w.emit({ t: 'gold', x: t.x, y: t.y - 20, amount: g });
      break;
    }
    case 'ancientTreant': {
      const spot = t.rally ?? nearestPathPoint(w, t.x, t.y);
      if (!spot) return false;
      const wave = Math.max(1, w.waves.current);
      spawnBlocker(w, t, spot.x, spot.y, 2000 * (1 + 0.08 * (wave - 1)), dmg * 2 + 20, true, 15);
      break;
    }
    case 'plagueBloom':
      for (const e of alive) applyPoison(e, Math.max(t.stats.poisonDps, 6) * 1.35, 5, 5, t);
      break;
    case 'tempestWrath':
      c.tempestT = 6;
      c.tempestTick = 0;
      break;
    case 'staticOvercharge':
      c.overchargeT = 10;
      break;
    case 'philosophersNova':
      for (const e of alive) {
        if (Math.hypot(e.x - t.x, e.y - t.y) > range * 2) continue;
        applyVuln(e, 0.5, 6);
        applyBurn(e, dmg * 0.5, 4, t);
      }
      w.emit({ t: 'pulse', x: t.x, y: t.y, r: range * 2, color: '#ffb347' });
      break;
    case 'elixirRush':
      w.elixirT = 8;
      break;
    case 'divineJudgment':
      for (const e of alive) {
        if (!e.alive || Math.hypot(e.x - t.x, e.y - t.y) > range * 2) continue;
        const undead = e.def.tags.includes('undead') || e.def.tags.includes('dark');
        dealDamage(w, e, dmg * 10 * (undead ? t.stats.undeadMult : 1), 'holy', t, 0, true);
      }
      c.executeT = 10;
      w.emit({ t: 'pulse', x: t.x, y: t.y, r: range * 2, color: '#fff2a8' });
      break;
    case 'sanctuaryShield':
      w.lives = Math.min(w.maxLives, w.lives + 3);
      w.sanctuaryT = 12;
      w.auraT = 0;
      break;
  }
  const cd = abilityCooldown(w, a);
  if (slot === 0) c.cdQ = cd;
  else c.cdW = cd;
  w.emit({ t: 'ability', id: a.id, x: t.x, y: t.y });
  return true;
}

function nearestPathPoint(w: World, x: number, y: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const r of w.routes) {
    const n = r.nearest(x, y);
    if (n.dist < bestD) {
      bestD = n.dist;
      best = { x: n.x, y: n.y };
    }
  }
  if (w.hasFlow) {
    for (let ty = 0; ty < ROWS; ty++)
      for (let tx = 0; tx < COLS; tx++) {
        const d = w.field[ty * COLS + tx] as number;
        if (d === UNREACHABLE || d === 0) continue;
        const cx = tx * TILE + TILE / 2;
        const cy = ty * TILE + TILE / 2;
        const dd = Math.hypot(cx - x, cy - y);
        if (dd < bestD) {
          bestD = dd;
          best = { x: cx, y: cy };
        }
      }
  }
  return best;
}

export function updateChampion(w: World, dt: number): void {
  const t = w.champion;
  if (!t || !t.champion) return;
  const c = t.champion;
  if (c.cdQ > 0) c.cdQ = Math.max(0, c.cdQ - dt);
  if (c.cdW > 0) c.cdW = Math.max(0, c.cdW - dt);
  if (c.hawkT > 0) c.hawkT -= dt;
  if (c.overdriveT > 0) c.overdriveT -= dt;
  if (c.surgeT > 0) c.surgeT -= dt;
  if (c.overchargeT > 0) c.overchargeT -= dt;
  if (c.executeT > 0) c.executeT -= dt;
  if (c.tempestT > 0) {
    c.tempestT -= dt;
    c.tempestTick -= dt;
    if (c.tempestTick <= 0) {
      c.tempestTick = 0.25;
      const alive = w.enemies.filter((e) => e.alive);
      if (alive.length > 0) {
        const e = w.rng.pick(alive);
        dealDamage(w, e, towerDamage(w, t) * 3, 'magic', t, 0, true);
        applyStun(e, 0.3);
        w.emit({ t: 'zap', pts: [e.x - 20, -10, e.x + 6, e.y - 40, e.x, e.y], heavy: true });
      }
    }
  }
}
