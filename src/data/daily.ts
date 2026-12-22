import { hashSeed, Rng } from '../engine/rng';
import type { Difficulty, MutatorId } from '../types';
import { MAPS } from './maps';

/** A Daily Astral Trial: everything about it derives from the local date string. */
export interface DailyTrial {
  date: string;
  mapId: number;
  difficulty: Difficulty;
  mutators: MutatorId[];
  /** Multiplier on starting gold. */
  goldMult: number;
  /** Fixed simulation seed so every retry (and every player) faces the same trial. */
  seed: number;
}

/** Boss Rush every wave would be cruel rather than clever, so Daily Trials draw from the rest. */
export const DAILY_MUTATOR_POOL: readonly MutatorId[] = ['swarmSurge', 'armoredVanguard', 'shadowRush', 'aerialRaid'];
export const DAILY_GOLD_MULTS: readonly number[] = [0.8, 0.9, 1, 1.15, 1.3];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateKey(s: string): boolean {
  return DATE_RE.test(s);
}

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The last `n` local dates, oldest first, ending with `today`. */
export function lastDays(today: Date, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)));
  return out;
}

export function dailyTrial(date: string): DailyTrial {
  const rng = new Rng(hashSeed('astral-trial', date));
  const mapId = rng.int(0, MAPS.length - 1);
  // The harder maps stay off Archmage so a daily is always a fair afternoon, not a wall.
  const diffs: readonly Difficulty[] = mapId <= 2 ? ['apprentice', 'veteran', 'veteran', 'archmage'] : ['apprentice', 'veteran'];
  const difficulty = rng.pick(diffs);
  const pool = [...DAILY_MUTATOR_POOL];
  const first = pool.splice(rng.int(0, pool.length - 1), 1)[0] as MutatorId;
  const second = pool.splice(rng.int(0, pool.length - 1), 1)[0] as MutatorId;
  const goldMult = rng.pick(DAILY_GOLD_MULTS);
  return { date, mapId, difficulty, mutators: [first, second], goldMult, seed: hashSeed('astral-trial-sim', date) };
}

/** Shareable result string, e.g. AK-20261222-W15-L18. */
export function shareCode(date: string, waves: number, lives: number): string {
  return `AK-${date.replace(/-/g, '')}-W${waves}-L${lives}`;
}
