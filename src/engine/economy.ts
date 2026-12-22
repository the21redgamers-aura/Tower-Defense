import { INTEREST_CAP, INTEREST_RATE } from './constants';

/** Enemy HP multiplier for wave w (1-based). Exponential tail beyond wave 30 for Endless. */
export function hpScale(w: number): number {
  const a = Math.max(0, w - 1);
  let m = 1 + 0.09 * a + 0.0035 * a * a;
  if (w > 30) m *= Math.pow(1.05, w - 30);
  return m;
}

export function speedScale(w: number): number {
  return Math.min(1.25, 1 + 0.005 * Math.max(0, w - 1));
}

export function bountyScale(w: number): number {
  return 1 + 0.03 * Math.max(0, w - 1);
}

export function waveBonus(w: number): number {
  return 30 + 5 * w;
}

export function earlyCallBonus(secondsRemaining: number): number {
  return Math.max(0, Math.ceil(secondsRemaining * 3));
}

export function interestOn(gold: number, rate = INTEREST_RATE, cap = INTEREST_CAP): number {
  return Math.min(cap, Math.floor(Math.max(0, gold) * rate));
}

export function starsFor(lives: number, maxLives: number): 1 | 2 | 3 {
  const f = maxLives > 0 ? lives / maxLives : 0;
  return f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1;
}

export function xpForLevel(level: number): number {
  return Math.round(120 * Math.pow(level, 1.5));
}
