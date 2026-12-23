import { SKILL_BY_ID, SKILL_NODES } from '../data/skillTree';
import type { TowerKind } from '../types';
import { BASE_REFUND } from './constants';

/** Meta-progression bonuses applied to a match. */
export interface Modifiers {
  startGold: number;
  lives: number;
  /** Interest rate on banked gold after a wave (0 = none). */
  interest: number;
  interestCap: number;
  refund: number;
  atkSpeed: number;
  range: number;
  abilityCd: number;
  bossDmg: number;
  champStartLevel: number;
  champUltimate: boolean;
  unlocked: ReadonlySet<TowerKind>;
  sandboxGold: number;
}

/** Counts ranks owned: the save lists a skill id once per rank bought. */
export function skillRanks(nodes: Iterable<string>): Map<string, number> {
  const r = new Map<string, number>();
  for (const id of nodes) r.set(id, (r.get(id) ?? 0) + 1);
  return r;
}

export function modifiersFromNodes(nodes: Iterable<string>, sandbox: boolean): Modifiers {
  const unlocked = new Set<TowerKind>(['watchtower', 'mortar', 'frostweaver', 'arcane']);
  const m: Modifiers = {
    startGold: 0, lives: 0, interest: 0, interestCap: 0, refund: BASE_REFUND, atkSpeed: 1, range: 1, abilityCd: 0,
    bossDmg: 0, champStartLevel: 1, champUltimate: false, unlocked, sandboxGold: sandbox ? 5000 : 0,
  };
  if (sandbox) unlocked.add('ballista');
  const ranks = skillRanks(nodes);
  if (sandbox) for (const n of SKILL_NODES) ranks.set(n.id, n.ranks.length);
  for (const [id, owned] of ranks) {
    const n = SKILL_BY_ID.get(id);
    if (!n) continue;
    for (let i = 0; i < Math.min(owned, n.ranks.length); i++) {
      const e = n.ranks[i]?.effect;
      if (!e) continue;
      switch (e.t) {
        case 'unlockTower': unlocked.add(e.tower); break;
        case 'champStart': m.champStartLevel += e.amount; break;
        case 'champUltimate': m.champUltimate = true; break;
        case 'startGold': m.startGold += e.amount; break;
        case 'interest': m.interest += e.amount; m.interestCap += m.interestCap === 0 ? 40 : 25; break;
        case 'refund': m.refund += e.amount; break;
        case 'lives': m.lives += e.amount; break;
        case 'atkSpeed': m.atkSpeed += e.amount; break;
        case 'range': m.range += e.amount; break;
        case 'abilityCd': m.abilityCd += e.amount; break;
        case 'bossDmg': m.bossDmg += e.amount; break;
      }
    }
  }
  return m;
}
