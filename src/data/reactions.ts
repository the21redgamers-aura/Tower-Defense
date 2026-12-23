import type { TowerKind } from '../types';

/**
 * Resonance: elemental reactions between different towers' statuses.
 * A "primer" tower leaves a status on an enemy; a "trigger" tower's hit detonates it.
 */
export type ReactionId = 'shatter' | 'wildfire' | 'conduction' | 'smite' | 'brittle' | 'lightningRod';

export interface ReactionDef {
  id: ReactionId;
  name: string;
  /** Floating label shown in-world. */
  label: string;
  color: string;
  /** Towers that apply the status the reaction needs. */
  primers: TowerKind[];
  /** Tower whose hit sets the reaction off. */
  trigger: TowerKind;
  /** Per-enemy internal cooldown in seconds. */
  cooldown: number;
  desc: string;
}

export const REACTION_TUNING = {
  /** Shatter: bonus physical damage as a fraction of the triggering splash hit. */
  shatterBonus: 1.0,
  /** Shatter: ice burst damage (magic) to neighbours, fraction of the triggering hit. */
  shatterBurst: 0.35,
  shatterRadius: 40,
  /** Wildfire: radius and max number of neighbours the burn spreads to. */
  wildfireRadius: 40,
  wildfireTargets: 3,
  wildfireDur: 2.5,
  /** Conduction: chain search radius multiplier and max extra jumps per bolt. */
  conductionRange: 1.3,
  conductionExtra: 2,
  /** Smite: how long a Paladin pulse marks an enemy, the beam damage bonus and the fraction of magic resist ignored. */
  smiteMarkDur: 3,
  smiteBonus: 0.25,
  smiteMrIgnore: 0.5,
  /** Brittle Plate: shred stacks needed; arrows then ignore all armor. */
  brittleShred: 3,
  /** Lightning Rod: how long a Ballista bolt stays lodged, the bonus on the struck foe and the arc to neighbours. */
  rodDur: 4,
  rodBonus: 0.6,
  rodArc: 0.4,
  rodRadius: 48,
} as const;

export const REACTIONS: Readonly<Record<ReactionId, ReactionDef>> = {
  shatter: {
    id: 'shatter', name: 'Shatter', label: 'SHATTER!', color: '#9ff0ff',
    primers: ['frostweaver'], trigger: 'mortar', cooldown: 3,
    desc: 'A Frozen enemy caught in a Mortar blast takes +100% of that hit. The freeze ends in an ice burst that deals 35% of the hit to foes within 1.25 tiles.',
  },
  wildfire: {
    id: 'wildfire', name: 'Wildfire', label: 'WILDFIRE!', color: '#ff8a2a',
    primers: ['alchemist', 'mortar'], trigger: 'thornward', cooldown: 2.5,
    desc: 'A Burning enemy struck by a Thornward thorn spreads its burn to up to 3 ground foes within 1.25 tiles for 2.5s.',
  },
  conduction: {
    id: 'conduction', name: 'Conduction', label: 'CONDUCTION!', color: '#7fc8ff',
    primers: ['frostweaver'], trigger: 'stormcaller', cooldown: 1,
    desc: 'Chain lightning leaping from a Chilled or Frozen enemy reaches 30% further and gains an extra jump (up to +2 per bolt).',
  },
  smite: {
    id: 'smite', name: 'Smite Mark', label: 'SMITE!', color: '#ffe680',
    primers: ['paladin'], trigger: 'arcane', cooldown: 2.5,
    desc: 'Paladin pulses mark enemies for 3s. Arcane beams deal +25% to marked enemies and ignore 50% of their magic resist.',
  },
  brittle: {
    id: 'brittle', name: 'Brittle Plate', label: 'BRITTLE!', color: '#e0c890',
    primers: ['alchemist', 'mortar'], trigger: 'watchtower', cooldown: 2,
    desc: 'Arrows striking an armored enemy with 3+ Shred stacks ignore its armor completely.',
  },
  lightningRod: {
    id: 'lightningRod', name: 'Lightning Rod', label: 'LIGHTNING ROD!', color: '#c8e6ff',
    primers: ['ballista'], trigger: 'stormcaller', cooldown: 2,
    desc: 'A Ballista bolt stays lodged in the first foe it hits for 4s. Chain lightning striking a lodged bolt deals +60% to that foe and arcs 40% of the hit to every foe within 1.5 tiles, flyers included.',
  },
};

export const REACTION_IDS = Object.keys(REACTIONS) as ReactionId[];

const TOWER_NAMES: Record<TowerKind, string> = {
  watchtower: 'Watchtower', mortar: 'Mortar', frostweaver: 'Frostweaver', arcane: 'Arcane', thornward: 'Thornward',
  stormcaller: 'Stormcaller', alchemist: 'Alchemist', paladin: 'Paladin', ballista: 'Ballista',
};

export function shortTowerName(k: TowerKind): string {
  return TOWER_NAMES[k];
}

/** Partner towers for a kind, e.g. "Mortar (Shatter), Stormcaller (Conduction)". Empty if none. */
export function resonanceHint(k: TowerKind): string {
  const parts: string[] = [];
  for (const id of REACTION_IDS) {
    const r = REACTIONS[id];
    if (r.trigger === k) for (const p of r.primers) parts.push(`${TOWER_NAMES[p]} (${r.name})`);
    else if (r.primers.includes(k)) parts.push(`${TOWER_NAMES[r.trigger]} (${r.name})`);
  }
  return parts.join(', ');
}
