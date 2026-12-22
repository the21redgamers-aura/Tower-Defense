import type { MapDef } from '../types';
import { TILE } from './constants';
import type { World } from './world';

/**
 * Moon Shrines: unbuildable 1x1 plinths on the map. Each charges for CHARGE_TIME seconds;
 * once full the player spends it on one boon. The spend is a logged Command, so replays
 * reproduce it exactly.
 */
export const SHRINE_CHARGE_TIME = 60;
export const SHRINE_SLOW_TIME = 5;
export const SHRINE_SLOW = 0.4;
export const SHRINE_GOLD_TIME = 10;
export const SHRINE_GOLD_MULT = 1.4;

export type ShrineChoice = 'life' | 'slow' | 'gold';
export const SHRINE_CHOICES: readonly ShrineChoice[] = ['life', 'slow', 'gold'];

export const SHRINE_INFO: Readonly<Record<ShrineChoice, { name: string; desc: string }>> = {
  life: { name: 'Moon Mend', desc: '+1 life' },
  slow: { name: 'Lunar Hush', desc: 'All monsters slowed 40% for 5s' },
  gold: { name: 'Silver Tide', desc: '+40% kill gold for 10s' },
};

export interface Shrine {
  tx: number;
  ty: number;
  x: number;
  y: number;
  /** Seconds of charge accumulated, 0..SHRINE_CHARGE_TIME. */
  charge: number;
  uses: number;
}

export class ShrineSystem {
  readonly list: Shrine[];
  slowT = 0;
  goldT = 0;

  constructor(map: MapDef) {
    this.list = (map.shrines ?? []).map(([tx, ty]) => ({ tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, charge: 0, uses: 0 }));
  }

  ready(idx: number): boolean {
    const s = this.list[idx];
    return !!s && s.charge >= SHRINE_CHARGE_TIME;
  }

  at(tx: number, ty: number): number {
    return this.list.findIndex((s) => s.tx === tx && s.ty === ty);
  }
}

/** Marks shrine tiles as permanently occupied so nothing builds or walks there. */
export function claimShrineTiles(w: World): void {
  for (const s of w.shrines.list) w.grid.occupied[w.grid.idx(s.tx, s.ty)] = 1;
}

export function shrineBountyMult(w: World): number {
  return w.shrines.goldT > 0 ? SHRINE_GOLD_MULT : 1;
}

/** Charges shrines and applies running boons. Call once per tick, before enemies move. */
export function updateShrines(w: World, dt: number): void {
  const sys = w.shrines;
  for (let i = 0; i < sys.list.length; i++) {
    const s = sys.list[i] as Shrine;
    if (s.charge >= SHRINE_CHARGE_TIME) continue;
    s.charge = Math.min(SHRINE_CHARGE_TIME, s.charge + dt);
    if (s.charge >= SHRINE_CHARGE_TIME) w.emit({ t: 'shrineReady', idx: i, x: s.x, y: s.y });
  }
  if (sys.goldT > 0) sys.goldT = Math.max(0, sys.goldT - dt);
  if (sys.slowT > 0) {
    sys.slowT = Math.max(0, sys.slowT - dt);
    for (const e of w.enemies) {
      if (!e.alive) continue;
      e.slow = Math.max(e.slow, e.boss ? SHRINE_SLOW * 0.5 : SHRINE_SLOW);
      e.slowT = Math.max(e.slowT, 0.1);
    }
  }
}

/** Spends a charged shrine. Returns false (and changes nothing) if it is not ready. */
export function useShrine(w: World, idx: number, choice: ShrineChoice): boolean {
  const s = w.shrines.list[idx];
  if (!s || s.charge < SHRINE_CHARGE_TIME) return false;
  if (choice === 'life' && w.lives >= w.maxLives) return false;
  s.charge = 0;
  s.uses++;
  if (choice === 'life') w.lives = Math.min(w.maxLives, w.lives + 1);
  else if (choice === 'slow') w.shrines.slowT = SHRINE_SLOW_TIME;
  else w.shrines.goldT = SHRINE_GOLD_TIME;
  w.emit({ t: 'shrine', idx, choice, x: s.x, y: s.y });
  return true;
}
