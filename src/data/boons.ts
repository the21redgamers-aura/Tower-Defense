import type { TowerKind } from '../types';

/**
 * Astral Boons: drafted between waves (pick 1 of 3) so every run grows differently.
 * Effects are plain numbers that src/engine/boons.ts folds into small engine hooks.
 */

export type BoonTag = 'Flame' | 'Frost' | 'Arcane' | 'Iron' | 'Wild' | 'Holy' | 'Gold';
export const BOON_TAGS: readonly BoonTag[] = ['Flame', 'Frost', 'Arcane', 'Iron', 'Wild', 'Holy', 'Gold'];

export type BoonRarity = 'common' | 'radiant' | 'astral';

/** Elemental affinity of each tower, used by tag-scoped boons and constellations. */
export const TOWER_TAGS: Readonly<Record<TowerKind, readonly BoonTag[]>> = {
  watchtower: ['Wild'],
  ballista: ['Iron', 'Wild'],
  mortar: ['Iron', 'Flame'],
  frostweaver: ['Frost'],
  arcane: ['Arcane'],
  thornward: ['Wild'],
  stormcaller: ['Arcane'],
  alchemist: ['Flame'],
  paladin: ['Holy', 'Iron'],
};

export interface BoonFx {
  /** Damage multiplier bonus for every tower (0.1 = +10%). */
  dmg?: number;
  rate?: number;
  range?: number;
  /** Bonuses for towers carrying a tag. */
  tagDmg?: readonly [BoonTag, number];
  tagRate?: readonly [BoonTag, number];
  tagRange?: readonly [BoonTag, number];
  killGold?: number;
  interestCap?: number;
  /** Fraction of every build/upgrade cost given back. */
  spendRefund?: number;
  goldNow?: number;
  livesNow?: number;
  /** For this many waves after the pick: no interest and half wave-clear bonus. */
  debtWaves?: number;
  /** Enemies spawn with this fraction of max HP as a shield. */
  spawnShield?: number;
  /** Enemy max HP multiplier bonus. */
  enemyHp?: number;
  /** Extra damage taken by slowed or frozen enemies. */
  vsSlowed?: number;
  /** Extra damage taken by burning enemies. */
  vsBurning?: number;
  bossDmg?: number;
  /** Hits from Flame towers ignite: burn dps as a fraction of the hit, for 3s. */
  ignite?: number;
  /** Hits from towers with this tag shred armor. */
  shredTag?: BoonTag;
  /** Lives restored when a wave is cleared (never above max). */
  healPerWave?: number;
  /** Starfall Bell: damage (before wave scaling) dealt to the 3 healthiest foes shortly after each wave starts. */
  bell?: number;
}

export interface BoonDef {
  id: string;
  name: string;
  rarity: BoonRarity;
  tags: readonly BoonTag[];
  /** Plain rules text. */
  desc: string;
  flavor: string;
  /** Pacts: strong upside with a lasting drawback; shown as cursed. */
  pact?: boolean;
  drawback?: string;
  fx: BoonFx;
}

export const BOONS: readonly BoonDef[] = [
  // ---- Common ----
  { id: 'emberglassLens', name: 'Emberglass Lens', rarity: 'common', tags: ['Flame'],
    desc: 'Hits from Flame towers ignite foes, burning for 25% of the hit each second for 3s.',
    flavor: 'Ground from the window of a cathedral that burned for a hundred years.', fx: { ignite: 0.25 } },
  { id: 'rimecallersThread', name: "Rimecaller's Thread", rarity: 'common', tags: ['Frost'],
    desc: 'Frost towers gain +20% range and +10% damage.',
    flavor: 'One strand of it can stop a river mid-word.', fx: { tagRange: ['Frost', 0.2], tagDmg: ['Frost', 0.1] } },
  { id: 'whetstoneLitany', name: 'Whetstone Litany', rarity: 'common', tags: ['Iron'],
    desc: 'Iron towers deal +18% damage.',
    flavor: 'Dwarven smiths recite it in rhythm with the grinding wheel.', fx: { tagDmg: ['Iron', 0.18] } },
  { id: 'leyLineTap', name: 'Ley-Line Tap', rarity: 'common', tags: ['Arcane'],
    desc: 'Arcane towers attack 18% faster.',
    flavor: 'Strictly forbidden. Strictly effective.', fx: { tagRate: ['Arcane', 0.18] } },
  { id: 'wildwoodSap', name: 'Wildwood Sap', rarity: 'common', tags: ['Wild'],
    desc: 'Wild towers attack 12% faster and gain +8% range.',
    flavor: 'Smear it on a bowstring and the arrows remember being trees.', fx: { tagRate: ['Wild', 0.12], tagRange: ['Wild', 0.08] } },
  { id: 'masonsHymn', name: "Masons' Hymn", rarity: 'common', tags: ['Gold', 'Iron'],
    desc: '10% of every build and upgrade cost is refunded.',
    flavor: 'Sung slowly, the stones lay themselves. Sung quickly, they argue.', fx: { spendRefund: 0.1 } },
  { id: 'titheOfCrows', name: 'Tithe of Crows', rarity: 'common', tags: ['Gold', 'Wild'],
    desc: '+1 gold per kill. Interest cap -10.',
    flavor: 'The crows pick the battlefield clean and leave a coin for every eye.', fx: { killGold: 1, interestCap: -10 } },
  { id: 'candlewickVigil', name: 'Candlewick Vigil', rarity: 'common', tags: ['Holy'],
    desc: 'Restore 1 life whenever a wave is cleared.',
    flavor: 'As long as one candle burns in the Keep, someone is still praying.', fx: { healPerWave: 1 } },
  { id: 'pilgrimsPurse', name: "Pilgrim's Purse", rarity: 'common', tags: ['Gold'],
    desc: 'Gain 150 gold now.',
    flavor: 'Found on the road, heavy with the offerings of a thousand shrines.', fx: { goldNow: 150 } },
  // ---- Radiant ----
  { id: 'frostboundOath', name: 'Frostbound Oath', rarity: 'radiant', tags: ['Frost'],
    desc: 'Slowed or frozen enemies take +20% damage from every source.',
    flavor: 'Sworn on a blade of ice, the oath holds until the thaw.', fx: { vsSlowed: 0.2 } },
  { id: 'cinderPsalm', name: 'Cinder Psalm', rarity: 'radiant', tags: ['Flame'],
    desc: 'Burning enemies take +18% damage. Flame towers deal +8% damage.',
    flavor: 'The verses are written in ash, and must be rewritten after every reading.', fx: { vsBurning: 0.18, tagDmg: ['Flame', 0.08] } },
  { id: 'starfallBell', name: 'Starfall Bell', rarity: 'radiant', tags: ['Holy', 'Arcane'],
    desc: 'Four seconds into each wave, stars strike the 3 healthiest enemies for heavy, wave-scaled damage.',
    flavor: 'Rung once at dusk by the Astral Choir; the sky answers.', fx: { bell: 45 } },
  { id: 'giantsbaneRite', name: 'Giantsbane Rite', rarity: 'radiant', tags: ['Iron', 'Holy'],
    desc: 'Bosses take +25% damage.',
    flavor: 'The smaller the hand, the deeper the rite cuts.', fx: { bossDmg: 0.25 } },
  { id: 'quicksilverHourglass', name: 'Quicksilver Hourglass', rarity: 'radiant', tags: ['Arcane', 'Gold'],
    desc: 'All towers attack 10% faster.',
    flavor: 'Its sand falls upward when no one is watching.', fx: { rate: 0.1 } },
  // ---- Astral ----
  { id: 'seventhStar', name: 'Crown of the Seventh Star', rarity: 'astral', tags: ['Arcane', 'Holy'],
    desc: 'All towers deal +15% damage and gain +5% range.',
    flavor: 'The six stars of the Keep were always waiting for a seventh.', fx: { dmg: 0.15, range: 0.05 } },
  { id: 'thornbriarCovenant', name: 'Thornbriar Covenant', rarity: 'astral', tags: ['Wild', 'Iron'],
    desc: 'Hits from Wild towers shred armor. Wild towers deal +12% damage.',
    flavor: 'The forest agreed to fight, on the condition that nothing would be spared.', fx: { shredTag: 'Wild', tagDmg: ['Wild', 0.12] } },
  // ---- Pacts ----
  { id: 'hollowMoon', name: 'Pact of the Hollow Moon', rarity: 'astral', tags: ['Arcane'], pact: true,
    desc: 'All towers deal +35% damage.', drawback: 'Enemies spawn with a shield of 10% of their max HP.',
    flavor: 'The moon lends its light freely. It asks only that its children be protected.', fx: { dmg: 0.35, spawnShield: 0.1 } },
  { id: 'goblinExchequer', name: 'Debt to the Goblin Exchequer', rarity: 'radiant', tags: ['Gold'], pact: true,
    desc: 'Gain 300 gold now.', drawback: 'For the next 6 waves: no interest and wave-clear bonuses are halved.',
    flavor: 'Read the fine print. Then read the finer print under it.', fx: { goldNow: 300, debtWaves: 6 } },
  { id: 'ashenKing', name: 'Bargain of the Ashen King', rarity: 'astral', tags: ['Flame'], pact: true,
    desc: 'All towers attack 25% faster.', drawback: 'Enemies have +12% max HP.',
    flavor: 'He keeps a throne of embers warm for anyone who will kneel.', fx: { rate: 0.25, enemyHp: 0.12 } },
  { id: 'paleLantern', name: 'Pact of the Pale Lantern', rarity: 'radiant', tags: ['Holy', 'Frost'], pact: true,
    desc: 'All towers gain +20% range.', drawback: 'Lose 5 lives now.',
    flavor: 'Its cold light shows every road for miles, and takes a little warmth as payment.', fx: { range: 0.2, livesNow: -5 } },
];

export type BoonId = string;

export const BOON_BY_ID: ReadonlyMap<BoonId, BoonDef> = new Map(BOONS.map((b) => [b.id, b]));

export const RARITY_WEIGHT: Readonly<Record<BoonRarity, number>> = { common: 60, radiant: 30, astral: 12 };
export const RARITY_NAME: Readonly<Record<BoonRarity, string>> = { common: 'Common', radiant: 'Radiant', astral: 'Astral' };

export interface ConstellationDef {
  tag: BoonTag;
  name: string;
  desc: string;
}

/** Set bonuses: owning 3 boons that share a tag lights up that tag's constellation. */
export const CONSTELLATION_SIZE = 3;
export const CONSTELLATIONS: Readonly<Record<BoonTag, ConstellationDef>> = {
  Flame: { tag: 'Flame', name: 'The Pyre', desc: 'Burning enemies explode on death, dealing 25% of their max HP to foes nearby.' },
  Frost: { tag: 'Frost', name: 'The Rimeheart', desc: 'Every tower hit chills enemies (10% slow for 1s).' },
  Arcane: { tag: 'Arcane', name: 'The Loom', desc: 'All towers attack 10% faster.' },
  Iron: { tag: 'Iron', name: 'The Anvil', desc: 'Physical damage ignores 15% armor.' },
  Wild: { tag: 'Wild', name: 'The Stag', desc: 'Wild towers deal +20% damage and gain +10% range.' },
  Holy: { tag: 'Holy', name: 'The Chalice', desc: 'Restore 1 extra life per wave cleared. Bosses take +15% damage.' },
  Gold: { tag: 'Gold', name: 'The Hoard', desc: 'Every kill pays 15% more bounty.' },
};

export const REROLL_COST = 25;
/** Gold-tag constellation bounty bonus. */
export const HOARD_BOUNTY = 0.15;
