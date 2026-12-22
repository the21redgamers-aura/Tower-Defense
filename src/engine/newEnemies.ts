import type { DamageType } from '../types';
import type { Enemy } from './entities';
import type { World } from './world';

/** Mirror Wisp: how long it reflects the damage type that last struck it. */
export const MIRROR_TIME = 3;
/** Lantern Bearer aura radius (2 tiles) and speed bonus. */
export const LANTERN_RADIUS = 64;
export const LANTERN_HASTE = 0.2;

const mirrorCode = (type: DamageType): number => (type === 'physical' ? 1 : type === 'magic' ? 2 : 0);

/** True when the Mirror Wisp is currently immune to this damage type. */
export function mirrorBlocks(e: Enemy, type: DamageType): boolean {
  return e.mirrorT > 0 && e.mirror !== 0 && e.mirror === mirrorCode(type);
}

/** Called after a Mirror Wisp took a hit: the first physical/magic hit arms the mirror. */
export function mirrorOnHit(w: World, e: Enemy, type: DamageType): void {
  if (e.mirrorT > 0) return;
  const code = mirrorCode(type);
  if (code === 0) return;
  e.mirror = code;
  e.mirrorT = MIRROR_TIME;
  w.emit({ t: 'mirror', x: e.x, y: e.y, dmg: type === 'physical' ? 'physical' : 'magic' });
}

/** Per-enemy upkeep for the new kinds (timers that are not generic statuses). */
export function tickMirror(e: Enemy, dt: number): void {
  if (e.mirrorT > 0 && (e.mirrorT -= dt) <= 0) {
    e.mirrorT = 0;
    e.mirror = 0;
  }
}

/** Applies every Lantern Bearer's Gravelight aura. Run once per tick before enemies move. */
export function applyLanternAuras(w: World): void {
  for (const b of w.enemies) {
    if (!b.alive || b.kind !== 'lanternbearer') continue;
    for (const o of w.queryEnemies(b.x, b.y, LANTERN_RADIUS)) {
      if (!o.alive || o === b) continue;
      if (Math.hypot(o.x - b.x, o.y - b.y) > LANTERN_RADIUS) continue;
      o.lanternT = Math.max(o.lanternT, 0.1);
      if (o.kind === 'wraith' && o.phaseT > 0) o.phaseT = 0;
    }
  }
}
