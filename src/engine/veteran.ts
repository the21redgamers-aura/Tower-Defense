import type { Tower } from './entities';

/**
 * Veteran towers: a tower earns ranks from its own kills, each adding a little damage.
 * Pure function of sim state (kills), so replays stay deterministic.
 */
export const VET_KILLS = [25, 75, 180] as const;
export const VET_DMG = 0.05;

/** Veteran rank (0-3) earned from this tower's kills. */
export function vetRank(t: Tower): number {
  let r = 0;
  for (const k of VET_KILLS) if (t.kills >= k) r++;
  return r;
}

/** Kills still needed for the next rank, or null at max rank. */
export function killsToNextRank(t: Tower): number | null {
  const next = VET_KILLS.find((k) => t.kills < k);
  return next === undefined ? null : next - t.kills;
}
