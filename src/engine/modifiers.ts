import { SKILL_BY_ID } from '../data/skillTree';
import type { TowerKind } from '../types';
import { BASE_REFUND } from './constants';

/** Meta-progression bonuses applied to a match. */
export interface Modifiers {
  startGold: number;
  lives: number;
  interest: boolean;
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

export function modifiersFromNodes(nodes: Iterable<string>, sandbox: boolean): Modifiers {
  const unlocked = new Set<TowerKind>(['watchtower', 'mortar', 'frostweaver', 'arcane']);
  const m: Modifiers = {
    startGold: 0, lives: 0, interest: false, refund: BASE_REFUND, atkSpeed: 1, range: 1, abilityCd: 0,
    bossDmg: 0, champStartLevel: 1, champUltimate: false, unlocked, sandboxGold: sandbox ? 5000 : 0,
  };
  const ids = new Set<string>(nodes);
  if (sandbox) for (const id of SKILL_BY_ID.keys()) ids.add(id);
  for (const id of ids) {
    const n = SKILL_BY_ID.get(id);
    if (!n) continue;
    const e = n.effect;
    switch (e.t) {
      case 'unlockTower': unlocked.add(e.tower); break;
      case 'champStart': m.champStartLevel = 2; break;
      case 'champUltimate': m.champUltimate = true; break;
      case 'startGold': m.startGold += e.amount; break;
      case 'interest': m.interest = true; break;
      case 'refund': m.refund = 0.85; break;
      case 'lives': m.lives += e.amount; break;
      case 'atkSpeed': m.atkSpeed += e.amount; break;
      case 'range': m.range += e.amount; break;
      case 'abilityCd': m.abilityCd += e.amount; break;
      case 'bossDmg': m.bossDmg += e.amount; break;
    }
  }
  return m;
}
