import { REACTIONS, REACTION_IDS, REACTION_TUNING as RT, type ReactionId } from '../data/reactions';
import { dealDamage } from './combat';
import type { Enemy, Projectile, Tower } from './entities';
import { applyBurn } from './status';
import type { World } from './world';

/**
 * Resonance reactions. All per-enemy state lives here (keyed by enemy id, timed with w.time) so the
 * engine entities stay untouched; everything is deterministic (no rng, insertion-ordered maps).
 */
interface EnemyReso {
  /** w.time at which each reaction may fire again on this enemy. */
  ready: Partial<Record<ReactionId, number>>;
  smiteUntil: number;
  rodUntil: number;
}

export interface ResonanceState {
  readonly perEnemy: Map<number, EnemyReso>;
  readonly counts: Record<ReactionId, number>;
}

const states = new WeakMap<World, ResonanceState>();

export function resonance(w: World): ResonanceState {
  let s = states.get(w);
  if (!s) {
    const counts = {} as Record<ReactionId, number>;
    for (const id of REACTION_IDS) counts[id] = 0;
    s = { perEnemy: new Map(), counts };
    states.set(w, s);
  }
  return s;
}

/** Reaction counts for the end screen. */
export function reactionCounts(w: World): Readonly<Record<ReactionId, number>> {
  return resonance(w).counts;
}

export function totalReactions(w: World): number {
  let n = 0;
  for (const v of Object.values(resonance(w).counts)) n += v;
  return n;
}

function entry(w: World, e: Enemy): EnemyReso {
  const s = resonance(w);
  let r = s.perEnemy.get(e.id);
  if (!r) {
    if (s.perEnemy.size > 2 * w.enemies.length + 64) prune(w, s);
    r = { ready: {}, smiteUntil: -1, rodUntil: -1 };
    s.perEnemy.set(e.id, r);
  }
  return r;
}

function prune(w: World, s: ResonanceState): void {
  const alive = new Set<number>();
  for (const e of w.enemies) if (e.alive) alive.add(e.id);
  for (const id of [...s.perEnemy.keys()]) if (!alive.has(id)) s.perEnemy.delete(id);
}

/** Checks and consumes the per-enemy cooldown; counts the reaction. */
export function tryReact(w: World, e: Enemy, id: ReactionId): boolean {
  const r = entry(w, e);
  const ready = r.ready[id] ?? -1;
  if (w.time < ready) return false;
  r.ready[id] = w.time + REACTIONS[id].cooldown;
  resonance(w).counts[id]++;
  return true;
}

export function announce(w: World, id: ReactionId, x: number, y: number): void {
  w.emit({ t: 'reaction', name: REACTIONS[id].label, x, y, color: REACTIONS[id].color });
}

// ---------- Shatter: Frozen + Mortar splash ----------

const near: Enemy[] = [];

/** Called for each enemy hit by a Mortar shell/bomblet splash, after the hit. */
export function onSplashHit(w: World, p: Projectile, e: Enemy, hit: number): void {
  if (!e.alive || e.frozenT <= 0 || (p.kind !== 'shell' && p.kind !== 'bomblet')) return;
  if (!tryReact(w, e, 'shatter')) return;
  const x = e.x;
  const y = e.y;
  e.frozenT = 0;
  dealDamage(w, e, hit * RT.shatterBonus, 'physical', p.src, p.stats.armorPen, true);
  const burst = hit * RT.shatterBurst;
  w.queryEnemiesInto(x, y, RT.shatterRadius, near);
  for (const o of near) {
    if (o === e || !o.alive || o.flying) continue;
    if (Math.hypot(o.x - x, o.y - y) > RT.shatterRadius + o.radius * 0.5) continue;
    dealDamage(w, o, burst, 'magic', p.src);
  }
  w.emit({ t: 'pulse', x, y, r: RT.shatterRadius, color: REACTIONS.shatter.color });
  announce(w, 'shatter', x, y);
}

// ---------- Wildfire: Burning + Thornward thorn ----------

export function onThornHit(w: World, e: Enemy): void {
  if (!e.alive || e.burnT <= 0 || e.burnDps <= 0) return;
  if (!tryReact(w, e, 'wildfire')) return;
  w.queryEnemiesInto(e.x, e.y, RT.wildfireRadius, near);
  let n = 0;
  for (const o of near) {
    if (n >= RT.wildfireTargets) break;
    if (o === e || !o.alive || o.flying) continue;
    if (o.burnT > 0 && o.burnDps >= e.burnDps) continue;
    if (Math.hypot(o.x - e.x, o.y - e.y) > RT.wildfireRadius + o.radius * 0.5) continue;
    applyBurn(o, e.burnDps, RT.wildfireDur, e.burnSrc);
    n++;
  }
  w.emit({ t: 'pulse', x: e.x, y: e.y, r: RT.wildfireRadius, color: REACTIONS.wildfire.color });
  announce(w, 'wildfire', e.x, e.y);
}

// ---------- Conduction: Chilled + Stormcaller chain ----------

/**
 * Called for each chain hop. Returns true if this enemy conducts (extra jump + longer reach).
 * `extra` is the number of conductions already granted this bolt.
 */
export function conducts(w: World, e: Enemy, extra: number): boolean {
  if (extra >= RT.conductionExtra || !(e.slowT > 0 || e.frozenT > 0)) return false;
  if (!tryReact(w, e, 'conduction')) return false;
  if (extra === 0) announce(w, 'conduction', e.x, e.y);
  return true;
}

export const CONDUCTION_RANGE = RT.conductionRange;

// ---------- Smite Mark: Paladin mark + Arcane beam ----------

export function markSmite(w: World, e: Enemy): void {
  if (!e.alive) return;
  entry(w, e).smiteUntil = w.time + RT.smiteMarkDur;
}

export function isSmiteMarked(w: World, e: Enemy): boolean {
  const r = resonance(w).perEnemy.get(e.id);
  return !!r && w.time < r.smiteUntil;
}

/** Damage multiplier for an Arcane beam on this enemy (1 if unmarked). Folds in the magic-resist ignore. */
export function smiteMult(w: World, e: Enemy): number {
  if (!isSmiteMarked(w, e)) return 1;
  const mr = Math.min(0.75, Math.max(0, e.mr));
  const mrFix = mr > 0 ? (1 - mr * (1 - RT.smiteMrIgnore)) / (1 - mr) : 1;
  if (tryReact(w, e, 'smite')) announce(w, 'smite', e.x, e.y);
  return (1 + RT.smiteBonus) * mrFix;
}

// ---------- Brittle Plate: Shred + Watchtower arrow ----------

/** Armor penetration for an arrow hit: 1 (ignore all armor) when the plate is brittle, else the base. */
export function arrowArmorPen(w: World, src: Tower | null, e: Enemy, base: number): number {
  if (!src || src.kind !== 'watchtower' || e.shred < RT.brittleShred) return base;
  if (e.armor - 0.1 * e.shred - base <= 0) return base;
  if (tryReact(w, e, 'brittle')) announce(w, 'brittle', e.x, e.y);
  return 1;
}

// ---------- Lightning Rod: lodged Ballista bolt + Stormcaller chain ----------

export function lodgeBolt(w: World, e: Enemy): void {
  if (!e.alive) return;
  entry(w, e).rodUntil = w.time + RT.rodDur;
}

export function hasLodgedBolt(w: World, e: Enemy): boolean {
  const r = resonance(w).perEnemy.get(e.id);
  return !!r && w.time < r.rodUntil;
}

/** Called for each chain hop after its damage. Discharges a lodged bolt into the foe and its neighbours. */
export function onChainHit(w: World, t: Tower, e: Enemy, hit: number): void {
  if (!hasLodgedBolt(w, e) || !tryReact(w, e, 'lightningRod')) return;
  const x = e.x;
  const y = e.y;
  const r = entry(w, e);
  r.rodUntil = -1;
  if (e.alive) dealDamage(w, e, hit * RT.rodBonus, 'magic', t);
  w.queryEnemiesInto(x, y, RT.rodRadius, near);
  for (const o of near) {
    if (o === e || !o.alive) continue;
    if (Math.hypot(o.x - x, o.y - y) > RT.rodRadius + o.radius * 0.5) continue;
    dealDamage(w, o, hit * RT.rodArc, 'magic', t);
  }
  w.emit({ t: 'pulse', x, y, r: RT.rodRadius, color: REACTIONS.lightningRod.color });
  announce(w, 'lightningRod', x, y);
}
