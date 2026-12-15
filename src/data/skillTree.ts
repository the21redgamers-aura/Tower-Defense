import type { DualTowerKind } from '../types';

export type SkillBranch = 'guild' | 'treasury' | 'arcane';

export type SkillEffect =
  | { t: 'unlockTower'; tower: DualTowerKind }
  | { t: 'champStart' }
  | { t: 'champUltimate' }
  | { t: 'startGold'; amount: number }
  | { t: 'interest' }
  | { t: 'refund' }
  | { t: 'lives'; amount: number }
  | { t: 'atkSpeed'; amount: number }
  | { t: 'range'; amount: number }
  | { t: 'abilityCd'; amount: number }
  | { t: 'bossDmg'; amount: number };

export interface SkillNode {
  id: string;
  branch: SkillBranch;
  name: string;
  desc: string;
  cost: number;
  requires: readonly string[];
  effect: SkillEffect;
}

export const SKILL_NODES: readonly SkillNode[] = [
  { id: 'g_thorn', branch: 'guild', name: 'Sylvan Circle', desc: 'Unlock the Sylvan Thornward.', cost: 3, requires: [], effect: { t: 'unlockTower', tower: 'thornward' } },
  { id: 'g_storm', branch: 'guild', name: 'Skyreach Pact', desc: 'Unlock the Stormcaller Totem.', cost: 3, requires: [], effect: { t: 'unlockTower', tower: 'stormcaller' } },
  { id: 'g_alch', branch: 'guild', name: 'Sunfire Charter', desc: 'Unlock the Sunfire Alchemist.', cost: 3, requires: [], effect: { t: 'unlockTower', tower: 'alchemist' } },
  { id: 'g_pal', branch: 'guild', name: 'Oath of Dawn', desc: 'Unlock the Paladin Sanctum.', cost: 3, requires: [], effect: { t: 'unlockTower', tower: 'paladin' } },
  { id: 'g_champ2', branch: 'guild', name: 'Herald of the Crown', desc: 'Your Ascendant Champion starts at Level 2.', cost: 4, requires: [], effect: { t: 'champStart' } },
  { id: 'g_champ10', branch: 'guild', name: 'Apotheosis', desc: 'Level 10 Champions gain +25% damage and +15% attack speed.', cost: 6, requires: ['g_champ2'], effect: { t: 'champUltimate' } },
  { id: 't_gold1', branch: 'treasury', name: 'Royal Stipend', desc: '+50 starting gold.', cost: 2, requires: [], effect: { t: 'startGold', amount: 50 } },
  { id: 't_gold2', branch: 'treasury', name: 'Crown Coffers', desc: '+50 more starting gold (+100 total).', cost: 3, requires: ['t_gold1'], effect: { t: 'startGold', amount: 50 } },
  { id: 't_interest', branch: 'treasury', name: 'Gnomish Banking', desc: '+5% interest on banked gold after each wave (max 40g).', cost: 4, requires: ['t_gold1'], effect: { t: 'interest' } },
  { id: 't_refund', branch: 'treasury', name: 'Fair Salvage', desc: 'Tower sell refund 75% -> 85%.', cost: 3, requires: [], effect: { t: 'refund' } },
  { id: 't_lives', branch: 'treasury', name: 'Reinforced Gates', desc: '+5 starting Core Lives.', cost: 2, requires: [], effect: { t: 'lives', amount: 5 } },
  { id: 'a_speed', branch: 'arcane', name: 'Quicksilver Strings', desc: '+8% global tower attack speed.', cost: 3, requires: [], effect: { t: 'atkSpeed', amount: 0.08 } },
  { id: 'a_range', branch: 'arcane', name: 'Farsight Lenses', desc: '+10% global tower range.', cost: 3, requires: [], effect: { t: 'range', amount: 0.1 } },
  { id: 'a_cd', branch: 'arcane', name: 'Ley Attunement', desc: '-15% Champion ability cooldowns.', cost: 3, requires: ['a_speed'], effect: { t: 'abilityCd', amount: 0.15 } },
  { id: 'a_boss', branch: 'arcane', name: 'Slayer\'s Rite', desc: '+15% damage against bosses.', cost: 3, requires: ['a_range'], effect: { t: 'bossDmg', amount: 0.15 } },
];

export const SKILL_BY_ID: ReadonlyMap<string, SkillNode> = new Map(SKILL_NODES.map((n) => [n.id, n]));
