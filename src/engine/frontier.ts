import type { DamageType } from '../types';
import type { Enemy } from './entities';
import type { World } from './world';

/**
 * Campaign II mechanics: Frost Troll regrowth, Sand Burrower dives, Bastion Beetle plates,
 * plus the map features (ice speeds walkers up, ley crystals empower towers built on them).
 */
export const REGROW_DELAY = 2;
export const REGROW_RATE = 0.06;
export const BURROW_EVERY = 6;
export const BURROW_DUR = 2;
export const BURROW_SPEED = 1.6;
export const PLATES = 3;
export const PLATE_REGROW = 4;
export const ICE_SPEED = 1.3;
export const LEY_DMG = 1.2;

export function initFrontier(e: Enemy, jitter: number): void {
  e.sinceHit = 0;
  e.burrowT = 0;
  e.plates = e.kind === 'beetle' ? PLATES : 0;
  e.plateT = 0;
  if (e.kind === 'burrower') e.abilT = 2.5 + jitter;
}

/** True while underground: cannot be targeted or damaged. */
export const isBurrowed = (e: Enemy): boolean => e.burrowT > 0;

export function startBurrow(w: World, e: Enemy, dur: number): void {
  e.burrowT = dur;
  w.emit({ t: 'burrow', x: e.x, y: e.y, up: false, big: e.boss });
}

export function tickFrontier(w: World, e: Enemy, dt: number): void {
  if (e.burrowT > 0) {
    e.burrowT -= dt;
    if (e.burrowT <= 0) {
      e.burrowT = 0;
      w.emit({ t: 'burrow', x: e.x, y: e.y, up: true, big: e.boss });
    }
  }
  switch (e.kind) {
    case 'frosttroll':
      e.sinceHit += dt;
      if (e.sinceHit >= REGROW_DELAY && e.hp < e.maxHp) {
        const before = e.hp;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * REGROW_RATE * dt);
        // A soft green tick roughly once a second so players can see it happening.
        if (Math.floor(e.sinceHit) !== Math.floor(e.sinceHit - dt) && e.hp > before) w.emit({ t: 'regrow', x: e.x, y: e.y });
      }
      break;
    case 'burrower':
      if (e.burrowT <= 0 && (e.abilT -= dt) <= 0) {
        e.abilT = BURROW_EVERY;
        startBurrow(w, e, BURROW_DUR);
      }
      break;
    case 'beetle':
      if (e.plates < PLATES && (e.plateT -= dt) <= 0) {
        e.plates++;
        e.plateT = PLATE_REGROW;
      }
      break;
    default:
      break;
  }
}

/** Bastion Beetle: a plate soaks one direct hit. Returns true if the hit was blocked. */
export function plateBlocks(w: World, e: Enemy, type: DamageType): boolean {
  if (e.kind !== 'beetle' || type === 'true' || e.plates <= 0) return false;
  e.plates--;
  e.plateT = PLATE_REGROW;
  w.emit({ t: 'plateBreak', x: e.x, y: e.y - e.radius, left: e.plates });
  return true;
}
