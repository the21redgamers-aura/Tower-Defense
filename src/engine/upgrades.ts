import type { TierInfo } from '../types';
import type { Tower } from './entities';

export type PathId = 'A' | 'B';

/**
 * Dual-path rule: either path may reach tier 2 freely; once one path is at tier 3+,
 * the other path is capped at tier 2. So 4-2, 2-4, 3-2 are legal; 3-3 and 4-3 are not.
 */
export function canAdvancePath(pathA: number, pathB: number, path: PathId): boolean {
  const mine = path === 'A' ? pathA : pathB;
  const other = path === 'A' ? pathB : pathA;
  if (mine >= 4) return false;
  if (other >= 3 && mine + 1 > 2) return false;
  if (mine + 1 >= 3 && other > 2) return false;
  return true;
}

export interface UpgradeOption {
  path: PathId | null;
  info: TierInfo;
  allowed: boolean;
  reason: string;
}

/** The next available upgrade for a linear tower (path null) or a given dual path. */
export function nextUpgrade(t: Tower, path: PathId | null): UpgradeOption | null {
  const def = t.def;
  if (def.family === 'linear') {
    const info = def.tiers[t.tier];
    if (!info) return null;
    return { path: null, info, allowed: true, reason: '' };
  }
  const p: PathId = path ?? 'A';
  const tiers = p === 'A' ? def.pathA.tiers : def.pathB.tiers;
  const cur = p === 'A' ? t.pathA : t.pathB;
  const info = tiers[cur];
  if (!info) return null;
  const allowed = canAdvancePath(t.pathA, t.pathB, p);
  return { path: p, info, allowed, reason: allowed ? '' : 'Locked by the other specialization' };
}
