import type { EnemyKind, MutatorId } from '../types';

export interface MutatorDef {
  id: MutatorId;
  name: string;
  desc: string;
  hpMult: number;
  speedMult: number;
  armorAdd: number;
  countMult: number;
  favored: readonly EnemyKind[];
}

export const MUTATORS: Readonly<Record<MutatorId, MutatorDef>> = {
  swarmSurge: { id: 'swarmSurge', name: 'Swarm Surge', desc: '+60% enemies, -15% HP.', hpMult: 0.85, speedMult: 1, armorAdd: 0, countMult: 1.6, favored: ['goblin', 'dreadhound'] },
  armoredVanguard: { id: 'armoredVanguard', name: 'Armored Vanguard', desc: '+15% armor on all foes.', hpMult: 1, speedMult: 1, armorAdd: 0.15, countMult: 1, favored: ['orc', 'golem'] },
  shadowRush: { id: 'shadowRush', name: 'Shadow Rush', desc: '+20% enemy speed.', hpMult: 1, speedMult: 1.2, armorAdd: 0, countMult: 1, favored: ['wraith', 'dreadhound'] },
  aerialRaid: { id: 'aerialRaid', name: 'Aerial Raid', desc: 'Gargoyle squadrons dominate.', hpMult: 1, speedMult: 1, armorAdd: 0, countMult: 1, favored: ['gargoyle'] },
  bossRush: { id: 'bossRush', name: 'Boss Rush', desc: 'A boss joins the wave.', hpMult: 1, speedMult: 1, armorAdd: 0, countMult: 0.8, favored: ['ogre', 'necromancer'] },
};

export const MUTATOR_IDS: readonly MutatorId[] = ['swarmSurge', 'armoredVanguard', 'shadowRush', 'aerialRaid', 'bossRush'];
