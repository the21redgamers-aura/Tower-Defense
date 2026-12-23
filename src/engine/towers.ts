import { LEY_DMG } from './frontier';
import type { TargetMode } from '../types';
import { HIGH_GROUND_RANGE } from './constants';
import { VET_DMG, vetRank } from './veteran';
import { dealDamage, killEnemy } from './combat';
import type { Enemy, Projectile, ProjectileKind, Tower } from './entities';
import { maintainSummons } from './blockers';
import { applyBurn, applyChill, applyFreeze, applyPoison, applyShred, applyStun, applyVuln } from './status';
import type { World } from './world';
import { CONDUCTION_RANGE, conducts, lodgeBolt, markSmite, onChainHit, smiteMult } from './resonance';

// ---------- effective stats ----------

/** Attack-speed multiplier while Drenched. */
export const DRENCH_RATE = 0.5;

export function towerRange(w: World, t: Tower): number {
  let r = t.stats.range * w.mods.range * t.rangeBuff * w.boons.range[t.kind];
  if (t.highGround) r *= HIGH_GROUND_RANGE;
  if (t.champion) {
    r *= 1.15;
    if (t.champion.hawkT > 0) r *= 1.5;
  }
  return r;
}

/** Attack-speed multiplier (higher = faster). */
export function towerRate(w: World, t: Tower): number {
  let m = w.mods.atkSpeed * t.haste * w.boons.rate[t.kind];
  if (t.drenchT > 0) m *= DRENCH_RATE;
  if (w.elixirT > 0) m *= 1.5;
  const c = t.champion;
  if (c) {
    m *= 1.2;
    if (c.level >= 10 && w.mods.champUltimate) m *= 1.15;
    if (c.overdriveT > 0) m *= 3;
    if (c.surgeT > 0) m *= 2;
  }
  return m;
}

export function towerDamage(w: World, t: Tower): number {
  let d = t.stats.damage * w.boons.dmg[t.kind] * (1 + VET_DMG * vetRank(t)) * (t.ley ? LEY_DMG : 1);
  const c = t.champion;
  if (c) {
    d *= 1.35 * (1 + 0.04 * (c.level - 1));
    if (c.level >= 10 && w.mods.champUltimate) d *= 1.25;
    if (c.overchargeT > 0 && t.stats.attack === 'chain') d *= 1.5;
  }
  return d;
}

export function towerDps(w: World, t: Tower): number {
  const st = t.stats;
  const per = st.cooldown / towerRate(w, t);
  let hits = st.multishot;
  if (st.attack === 'chain') hits = st.chains * 0.75;
  return (towerDamage(w, t) * hits * (1 + st.critChance * (st.critMult - 1))) / Math.max(0.05, per);
}

// ---------- targeting ----------

const candidates: Enemy[] = [];

function targetable(t: Tower, e: Enemy): boolean {
  return e.alive && e.burrowT <= 0 && (!e.flying || t.stats.hitsAir);
}

function score(mode: TargetMode, e: Enemy, t: Tower): number {
  switch (mode) {
    case 'first':
      return -e.remaining;
    case 'last':
      return e.remaining;
    case 'strongest':
      return e.hp + (e.boss ? 1e7 : 0);
    case 'closest':
      return -((e.x - t.x) ** 2 + (e.y - t.y) ** 2);
  }
}

/** Collects up to n best targets in range into out. */
export function acquireTargets(w: World, t: Tower, range: number, n: number, out: Enemy[]): Enemy[] {
  out.length = 0;
  w.queryEnemiesInto(t.x, t.y, range, candidates);
  for (const e of candidates) if (targetable(t, e)) out.push(e);
  if (out.length > n) {
    out.sort((a, b) => score(t.mode, b, t) - score(t.mode, a, t));
    out.length = n;
  } else if (out.length > 1) out.sort((a, b) => score(t.mode, b, t) - score(t.mode, a, t));
  return out;
}

const targets: Enemy[] = [];
const near: Enemy[] = [];

// ---------- projectiles ----------

export function launch(
  w: World,
  kind: ProjectileKind,
  src: Tower | null,
  sx: number,
  sy: number,
  target: Enemy | null,
  tx: number,
  ty: number,
  damage: number,
  dur: number,
): Projectile | null {
  const p = w.projectiles.acquire();
  if (!p) return null;
  p.kind = kind;
  p.x = p.px = p.sx = sx;
  p.y = p.py = p.sy = sy;
  p.tx = tx;
  p.ty = ty;
  p.z = 0;
  p.target = target;
  p.targetId = target ? target.id : -1;
  p.speed = kind === 'thorn' ? 380 : 560;
  p.t = 0;
  p.dur = dur;
  p.damage = damage;
  p.dmgType = src?.stats.dmgType ?? 'physical';
  p.crit = false;
  p.src = src;
  if (src) p.stats = src.stats;
  p.splash = src?.stats.splash ?? 0;
  p.hitsAir = src?.stats.hitsAir ?? true;
  p.stun = 0;
  return p;
}

function predict(e: Enemy, dur: number): { x: number; y: number } {
  const vx = (e.x - e.px) * 60;
  const vy = (e.y - e.py) * 60;
  return { x: e.x + vx * dur * 0.9, y: e.y + vy * dur * 0.9 };
}

function rollCrit(w: World, t: Tower): number {
  const c = t.champion;
  if (c && c.hawkT > 0) return 2.5;
  return t.stats.critChance > 0 && w.rng.chance(t.stats.critChance) ? t.stats.critMult : 1;
}

function fire(w: World, t: Tower, range: number): boolean {
  const st = t.stats;
  const dmg = towerDamage(w, t);
  switch (st.attack) {
    case 'arrow': {
      acquireTargets(w, t, range, st.multishot, targets);
      if (targets.length === 0) return false;
      for (const e of targets) {
        const crit = rollCrit(w, t);
        const p = launch(w, 'arrow', t, t.x, t.y - 10, e, e.x, e.y, dmg * crit, 0);
        if (p) p.crit = crit > 1;
      }
      aimAt(t, targets[0] as Enemy);
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'bolt': {
      acquireTargets(w, t, range, st.multishot, targets);
      if (targets.length === 0) return false;
      for (const e of targets) fireBolt(w, t, Math.atan2(e.y - (t.y - 12), e.x - t.x), range * 1.15, dmg * rollCrit(w, t), true);
      aimAt(t, targets[0] as Enemy);
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'thorn': {
      acquireTargets(w, t, range, 1, targets);
      const e = targets[0];
      if (!e) return false;
      launch(w, 'thorn', t, t.x, t.y - 8, e, e.x, e.y, dmg, 0);
      aimAt(t, e);
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'shell':
    case 'flask': {
      acquireTargets(w, t, range, 1, targets);
      const e = targets[0];
      if (!e) return false;
      const dur = st.attack === 'shell' ? 0.9 : 0.55;
      const at = predict(e, dur);
      const p = launch(w, st.attack, t, t.x, t.y - 12, null, at.x, at.y, dmg, dur);
      if (p && st.attack === 'shell') p.stun = st.quakeStun;
      aimAt(t, e);
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'pulse': {
      acquireTargets(w, t, range, 999, targets);
      if (targets.length === 0) return false;
      t.shotCount++;
      const freeze = st.freezeEvery > 0 && t.shotCount % st.freezeEvery === 0;
      for (const e of targets) {
        const mult = e.chilled ? st.vsChilledMult : 1;
        dealDamage(w, e, dmg * mult, st.dmgType, t, 0, mult > 1);
        if (!e.alive) continue;
        if (freeze) {
          if (applyFreeze(e, 1.2, false)) w.emit({ t: 'freeze', x: e.x, y: e.y });
        } else if (applyChill(e, st.chillSlow, st.chillDur, st.chillBuild)) w.emit({ t: 'freeze', x: e.x, y: e.y });
      }
      w.emit({ t: 'pulse', x: t.x, y: t.y, r: range, color: freeze ? '#e8fbff' : '#8fe3ff' });
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'holy': {
      acquireTargets(w, t, range, 999, targets);
      if (targets.length === 0) return false;
      const execMult = t.champion && t.champion.executeT > 0 ? 2 : 1;
      for (const e of targets) {
        const undead = e.def.tags.includes('undead') || e.def.tags.includes('dark');
        dealDamage(w, e, dmg * (undead ? st.undeadMult : 1), 'holy', t);
        markSmite(w, e);
        if (e.alive && st.execute > 0 && !e.boss && e.hp < e.maxHp * st.execute * execMult) {
          w.emit({ t: 'hit', x: e.x, y: e.y, color: '#fff3a0' });
          e.hp = 0;
          killEnemy(w, e, t);
        }
      }
      w.emit({ t: 'pulse', x: t.x, y: t.y, r: range, color: '#ffe680' });
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'beam': {
      acquireTargets(w, t, range, 1, targets);
      const e = targets[0];
      if (!e) return false;
      if (st.rampPerShot > 0) {
        if (e.id === t.rampTargetId) t.ramp = Math.min(st.rampMax, t.ramp + 1);
        else {
          t.ramp = 0;
          t.rampTargetId = e.id;
        }
      }
      const total = dmg * (1 + st.rampPerShot * t.ramp);
      const ex = e.x;
      const ey = e.y;
      if (st.pierceLine > 0) {
        w.queryEnemiesInto(t.x, t.y, range, near);
        for (const o of near) {
          if (o === e || !targetable(t, o)) continue;
          if (distToSegment(o.x, o.y, t.x, t.y - 12, ex, ey) <= 10) dealDamage(w, o, total * st.pierceLine, 'magic', t);
        }
      }
      dealDamage(w, e, total * smiteMult(w, e), 'magic', t);
      aimAt(t, e);
      w.emit({ t: 'beam', x1: t.x, y1: t.y - 14, x2: ex, y2: ey, power: Math.min(1, 0.3 + t.ramp * 0.08 + t.tier * 0.1) });
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
    case 'chain': {
      acquireTargets(w, t, range, 1, targets);
      const first = targets[0];
      if (!first) return false;
      const chains = st.chains * (t.champion && t.champion.overchargeT > 0 ? 2 : 1);
      chainLightning(w, t, first, chains, dmg, st.stunChance > 0 || st.shieldBreak);
      aimAt(t, first);
      w.emit({ t: 'fire', tower: t.kind, x: t.x, y: t.y });
      return true;
    }
  }
}

const hitSet = new Set<number>();

export function chainLightning(w: World, t: Tower, first: Enemy, chains: number, dmg: number, heavy: boolean): void {
  const st = t.stats;
  hitSet.clear();
  const pts: number[] = [t.x, t.y - 16];
  let cur: Enemy | null = first;
  let d = dmg;
  let limit = chains;
  let extra = 0;
  for (let k = 0; k < limit && cur; k++) {
    hitSet.add(cur.id);
    pts.push(cur.x, cur.y);
    if (st.shieldBreak && cur.shield > 0) cur.shield = 0;
    if (st.stunChance > 0 && w.rng.chance(st.stunChance)) applyStun(cur, st.stunDur);
    const cx = cur.x;
    const cy = cur.y;
    const conduct = conducts(w, cur, extra);
    if (conduct) {
      extra++;
      limit++;
    }
    dealDamage(w, cur, d, 'magic', t);
    onChainHit(w, t, cur, d);
    d *= st.chainFalloff;
    w.queryEnemiesInto(cx, cy, conduct ? 80 * CONDUCTION_RANGE : 80, near);
    let next: Enemy | null = null;
    let best = Infinity;
    for (const o of near) {
      if (hitSet.has(o.id) || !targetable(t, o)) continue;
      const dd = (o.x - cx) ** 2 + (o.y - cy) ** 2;
      if (dd < best) {
        best = dd;
        next = o;
      }
    }
    cur = next;
  }
  w.emit({ t: 'zap', pts, heavy });
}

const boltHits: Enemy[] = [];

/**
 * Skyhook bolt: an instant line from the tower that damages every targetable enemy it crosses,
 * nearest first. The first one hit is pinned (slowed) if the tower has Harpoon Bolts.
 */
export function fireBolt(w: World, t: Tower, ang: number, reach: number, dmg: number, pin: boolean): void {
  const st = t.stats;
  const ax = t.x;
  const ay = t.y - 12;
  const bx = ax + Math.cos(ang) * reach;
  const by = ay + Math.sin(ang) * reach;
  w.queryEnemiesInto((ax + bx) / 2, (ay + by) / 2, reach / 2 + 16, near);
  boltHits.length = 0;
  for (const o of near) if (targetable(t, o) && distToSegment(o.x, o.y, ax, ay, bx, by) <= o.radius + 5) boltHits.push(o);
  boltHits.sort((a, b) => (a.x - ax) ** 2 + (a.y - ay) ** 2 - ((b.x - ax) ** 2 + (b.y - ay) ** 2));
  let first = pin;
  const crit = dmg > towerDamage(w, t) * 1.01;
  for (const o of boltHits) {
    const d = dmg * (o.flying ? st.airMult : 1);
    if (first) {
      if (st.chillSlow > 0) applyChill(o, st.chillSlow, st.chillDur, 0);
      lodgeBolt(w, o);
    }
    first = false;
    dealDamage(w, o, d, st.dmgType, t, st.armorPen, crit);
  }
  w.emit({ t: 'bolt', x1: ax, y1: ay, x2: bx, y2: by, hits: boltHits.length });
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
}

export { distToSegment };

function aimAt(t: Tower, e: Enemy): void {
  t.aim = Math.atan2(e.y - t.y, e.x - t.x);
  t.fireAnim = 0.15;
}

// ---------- auras ----------

export function recomputeAuras(w: World): void {
  const ts = w.towers;
  for (const t of ts) {
    t.haste = 1;
    t.rangeBuff = 1;
    t.stunImmune = w.sanctuaryT > 0;
  }
  for (const a of ts) {
    const st = a.stats;
    if (st.hasteAura <= 0 && !st.stunImmuneAura) continue;
    const r = towerRange(w, a);
    for (const t of ts) {
      if (Math.hypot(t.x - a.x, t.y - a.y) > r) continue;
      if (st.stunImmuneAura) t.stunImmune = true;
      if (st.hasteAura > 0 && t !== a) {
        t.haste = Math.max(t.haste, 1 + st.hasteAura);
        t.rangeBuff = Math.max(t.rangeBuff, 1 + st.rangeAura);
      }
    }
  }
}

// ---------- per tick ----------

export function updateTowers(w: World, dt: number): void {
  w.auraT -= dt;
  if (w.auraT <= 0) {
    w.auraT = 0.25;
    recomputeAuras(w);
  }
  for (const t of w.towers) {
    if (t.fireAnim > 0) t.fireAnim -= dt;
    if (t.drenchT > 0) t.drenchT = t.stunImmune ? 0 : Math.max(0, t.drenchT - dt);
    if (t.stunT > 0) {
      if (t.stunImmune) t.stunT = 0;
      else {
        t.stunT -= dt;
        continue;
      }
    }
    const rate = towerRate(w, t);
    const range = towerRange(w, t);
    maintainSummons(w, t, dt);
    if (t.stats.starfall > 0) {
      t.starfallT -= dt * rate;
      if (t.starfallT <= 0) {
        acquireTargets(w, t, range * 1.5, 999, targets);
        if (targets.length > 0) {
          t.starfallT = 3;
          const dmg = towerDamage(w, t) * 0.6;
          for (let i = 0; i < t.stats.starfall; i++) {
            const e = w.rng.pick(targets);
            const x = e.x + w.rng.range(-10, 10);
            const y = e.y + w.rng.range(-10, 10);
            const p = launch(w, 'starfall', t, x - 40, y - 140, null, x, y, dmg, 0.45 + i * 0.04);
            if (p) {
              p.splash = 22;
              p.hitsAir = true;
            }
          }
          w.emit({ t: 'starfall', x: t.x, y: t.y });
        } else t.starfallT = 0;
      }
    }
    if (t.stats.damage <= 0) continue;
    t.cd -= dt * rate;
    if (t.cd <= 0) {
      if (fire(w, t, range)) {
        t.cd += t.stats.cooldown;
        if (t.cd < 0) t.cd = 0;
      } else t.cd = 0;
    }
  }
}

// ---------- hit resolution used by projectiles ----------

export function applyOnHitEffects(p: Projectile, e: Enemy): void {
  const st = p.stats;
  const src = p.src;
  if (st.shred > 0) applyShred(e, st.shred);
  if (st.burnDps > 0) applyBurn(e, st.burnDps * (src?.champion ? 1.35 : 1), st.burnDur, src);
  if (st.vulnAmt > 0) applyVuln(e, st.vulnAmt, st.vulnDur);
  if (p.kind === 'thorn' && st.poisonDps > 0) applyPoison(e, st.poisonDps, st.poisonDur, st.poisonStacks, src);
  if (p.stun > 0) applyStun(e, p.stun);
}
