import type { BossKind } from '../types';
import type { Enemy } from './entities';
import type { World } from './world';

/**
 * Boss telegraphs: every big boss ability winds up for WIND_UP seconds first. The boss
 * plants itself, a ground warning shows the affected radius and a 'bossTelegraph' event
 * fires so audio and UI can react; then the ability goes off.
 */
export const WIND_UP = 1.5;

export const WindAbil = { None: 0, WebSpit: 1, AbyssalRoar: 2, RaiseLegion: 3, FrostBreath: 4, Eclipse: 5, Sandsink: 6, Toll: 7 } as const;
export type WindAbil = (typeof WindAbil)[keyof typeof WindAbil];

export interface WindDef {
  name: string;
  r: number;
}

export const WIND_DEFS: Readonly<Record<number, WindDef>> = {
  [WindAbil.WebSpit]: { name: 'Web Spit', r: 96 },
  [WindAbil.AbyssalRoar]: { name: 'Abyssal Roar', r: 128 },
  [WindAbil.RaiseLegion]: { name: 'Raise Legion', r: 40 },
  [WindAbil.FrostBreath]: { name: 'Frost Breath', r: 112 },
  [WindAbil.Eclipse]: { name: 'Eclipse', r: 144 },
  [WindAbil.Sandsink]: { name: 'Sandsink', r: 48 },
  [WindAbil.Toll]: { name: 'Toll of the Deep', r: 120 },
};

/** HP fractions at which each boss shifts phase and immediately winds up its signature ability. */
export const BOSS_PHASES: Readonly<Record<BossKind, readonly number[]>> = {
  arachna: [0.6, 0.3],
  malakor: [0.6, 0.3],
  dreadlord: [0.6, 0.3],
  rimeclaw: [0.6, 0.3],
  ozhar: [0.6, 0.3],
  hollowstar: [0.66, 0.33],
  vespera: [0.6, 0.3],
};

/** The ability a boss telegraphs when it crosses a phase threshold. */
export const PHASE_ABIL: Readonly<Record<BossKind, WindAbil>> = {
  arachna: WindAbil.WebSpit,
  malakor: WindAbil.RaiseLegion,
  dreadlord: WindAbil.AbyssalRoar,
  rimeclaw: WindAbil.FrostBreath,
  ozhar: WindAbil.Sandsink,
  hollowstar: WindAbil.Eclipse,
  vespera: WindAbil.Toll,
};

/** Starts a wind-up. Returns false if the boss is already winding something up. */
export function startWind(w: World, e: Enemy, abil: WindAbil): boolean {
  if (e.windT > 0) return false;
  const d = WIND_DEFS[abil];
  if (!d) return false;
  e.windT = WIND_UP;
  e.windAbil = abil;
  e.windR = d.r;
  e.castT = Math.max(e.castT, WIND_UP);
  w.emit({ t: 'bossTelegraph', kind: e.kind as BossKind, name: d.name, x: e.x, y: e.y, r: d.r, dur: WIND_UP });
  return true;
}

/** Advances the wind-up. Returns the ability to fire this tick, or None. */
export function tickWind(e: Enemy, dt: number): WindAbil {
  if (e.windT <= 0) return WindAbil.None;
  e.windT -= dt;
  if (e.windT > 0) return WindAbil.None;
  const a = e.windAbil as WindAbil;
  e.windT = 0;
  e.windAbil = WindAbil.None;
  return a;
}

/** True when the boss just dropped below its next phase threshold. */
export function crossedPhase(e: Enemy): boolean {
  const th = BOSS_PHASES[e.kind as BossKind];
  if (!th) return false;
  const next = th[e.phaseIdx];
  if (next === undefined || e.hp > e.maxHp * next) return false;
  e.phaseIdx++;
  return true;
}
