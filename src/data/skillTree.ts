import type { TowerKind } from '../types';

export type SkillBranch = 'guild' | 'treasury' | 'arcane';

/**
 * What one rank of a skill grants. Scalar effects stack across ranks; the
 * `amount` of each rank is added on top of the ranks below it.
 */
export type SkillEffect =
  | { t: 'unlockTower'; tower: TowerKind }
  | { t: 'champStart'; amount: number }
  | { t: 'champUltimate' }
  | { t: 'startGold'; amount: number }
  | { t: 'interest'; amount: number }
  | { t: 'refund'; amount: number }
  | { t: 'lives'; amount: number }
  | { t: 'atkSpeed'; amount: number }
  | { t: 'range'; amount: number }
  | { t: 'abilityCd'; amount: number }
  | { t: 'bossDmg'; amount: number };

export interface SkillRank {
  cost: number;
  effect: SkillEffect;
  /** Short gain shown on the button, e.g. "+12% range". */
  label: string;
}

export interface SkillNode {
  id: string;
  branch: SkillBranch;
  name: string;
  desc: string;
  /** Skills that need at least rank 1 first. */
  requires: readonly string[];
  /** Rank 1 first. Later ranks cost more and give a little less, so spreading points stays worthwhile. */
  ranks: readonly SkillRank[];
}

const pct = (x: number): string => `${Math.round(x * 100)}%`;
const scaled = (
  make: (amount: number) => SkillEffect,
  steps: readonly [cost: number, amount: number][],
  label: (amount: number) => string,
): SkillRank[] => steps.map(([cost, amount]) => ({ cost, effect: make(amount), label: label(amount) }));

export const SKILL_NODES: readonly SkillNode[] = [
  // ---- Guild: new towers and the champion ----
  { id: 'g_thorn', branch: 'guild', name: 'Sylvan Circle', desc: 'Unlock the Sylvan Thornward.', requires: [], ranks: [{ cost: 3, effect: { t: 'unlockTower', tower: 'thornward' }, label: 'Unlock' }] },
  { id: 'g_storm', branch: 'guild', name: 'Skyreach Pact', desc: 'Unlock the Stormcaller Totem.', requires: [], ranks: [{ cost: 3, effect: { t: 'unlockTower', tower: 'stormcaller' }, label: 'Unlock' }] },
  { id: 'g_alch', branch: 'guild', name: 'Sunfire Charter', desc: 'Unlock the Sunfire Alchemist.', requires: [], ranks: [{ cost: 3, effect: { t: 'unlockTower', tower: 'alchemist' }, label: 'Unlock' }] },
  { id: 'g_pal', branch: 'guild', name: 'Oath of Dawn', desc: 'Unlock the Paladin Sanctum.', requires: [], ranks: [{ cost: 3, effect: { t: 'unlockTower', tower: 'paladin' }, label: 'Unlock' }] },
  { id: 'g_ballista', branch: 'guild', name: "Sky-Warden's Writ", desc: 'Bring the Skyhook Ballista to every map (it is always free in Campaign II).', requires: [], ranks: [{ cost: 4, effect: { t: 'unlockTower', tower: 'ballista' }, label: 'Unlock' }] },
  {
    id: 'g_champ2', branch: 'guild', name: 'Herald of the Crown', desc: 'Your Ascendant Champion starts at a higher level.', requires: [],
    ranks: scaled((a) => ({ t: 'champStart', amount: a }), [[4, 1], [7, 1], [11, 1]], (a) => `+${a} starting level`),
  },
  { id: 'g_champ10', branch: 'guild', name: 'Apotheosis', desc: 'Level 10 Champions gain +25% damage and +15% attack speed.', requires: ['g_champ2'], ranks: [{ cost: 6, effect: { t: 'champUltimate' }, label: 'Unlock' }] },

  // ---- Treasury: gold, lives, economy ----
  {
    id: 't_gold1', branch: 'treasury', name: 'Royal Stipend', desc: 'More gold at the start of every battle.', requires: [],
    ranks: scaled((a) => ({ t: 'startGold', amount: a }), [[2, 50], [4, 40], [6, 30], [9, 30]], (a) => `+${a} starting gold`),
  },
  {
    id: 't_interest', branch: 'treasury', name: 'Gnomish Banking', desc: 'Earn interest on banked gold after each wave. Each rank raises the rate and the cap.', requires: ['t_gold1'],
    ranks: scaled((a) => ({ t: 'interest', amount: a }), [[4, 0.05], [7, 0.01], [10, 0.01]], (a) => `+${pct(a)} interest`),
  },
  {
    id: 't_refund', branch: 'treasury', name: 'Fair Salvage', desc: 'Get more gold back when you sell a tower (base 75%).', requires: [],
    ranks: scaled((a) => ({ t: 'refund', amount: a }), [[3, 0.07], [5, 0.05], [8, 0.04]], (a) => `+${pct(a)} refund`),
  },
  {
    id: 't_lives', branch: 'treasury', name: 'Reinforced Gates', desc: 'Extra Core Lives for the Keep.', requires: [],
    ranks: scaled((a) => ({ t: 'lives', amount: a }), [[2, 5], [4, 3], [7, 3]], (a) => `+${a} lives`),
  },

  // ---- Arcane: tower power ----
  {
    id: 'a_speed', branch: 'arcane', name: 'Quicksilver Strings', desc: 'All towers attack faster.', requires: [],
    ranks: scaled((a) => ({ t: 'atkSpeed', amount: a }), [[3, 0.08], [6, 0.05], [9, 0.04], [13, 0.03]], (a) => `+${pct(a)} attack speed`),
  },
  {
    id: 'a_range', branch: 'arcane', name: 'Farsight Lenses', desc: 'All towers see and shoot farther.', requires: [],
    ranks: scaled((a) => ({ t: 'range', amount: a }), [[3, 0.12], [6, 0.08], [10, 0.05]], (a) => `+${pct(a)} range`),
  },
  {
    id: 'a_cd', branch: 'arcane', name: 'Ley Attunement', desc: 'Champion abilities recharge faster.', requires: ['a_speed'],
    ranks: scaled((a) => ({ t: 'abilityCd', amount: a }), [[3, 0.15], [6, 0.1], [9, 0.05]], (a) => `-${pct(a)} cooldowns`),
  },
  {
    id: 'a_boss', branch: 'arcane', name: "Slayer's Rite", desc: 'Extra damage against bosses.', requires: ['a_range'],
    ranks: scaled((a) => ({ t: 'bossDmg', amount: a }), [[3, 0.15], [6, 0.1], [9, 0.1]], (a) => `+${pct(a)} boss damage`),
  },
];

export const SKILL_BY_ID: ReadonlyMap<string, SkillNode> = new Map(SKILL_NODES.map((n) => [n.id, n]));

/** Old save ids that now map onto a rank of another skill. */
export const LEGACY_SKILL_IDS: Readonly<Record<string, string>> = { t_gold2: 't_gold1' };

export const maxRank = (id: string): number => SKILL_BY_ID.get(id)?.ranks.length ?? 0;

/** Total shards for ranks 1..rank of a skill. */
export function skillCostUpTo(id: string, rank: number): number {
  const n = SKILL_BY_ID.get(id);
  if (!n) return 0;
  let c = 0;
  for (let i = 0; i < Math.min(rank, n.ranks.length); i++) c += n.ranks[i]?.cost ?? 0;
  return c;
}
