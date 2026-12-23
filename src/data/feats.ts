import type { Difficulty, TowerKind } from '../types';

/**
 * Feats: one-time achievements that each award Astral Shards. They are checked when a battle ends
 * (won, lost or abandoned endless runs), never in Sandbox. Progress-wide feats (campaign clears,
 * bestiary, dailies) are re-checked every time, so older saves earn them on their next battle.
 */
export interface FeatContext {
  won: boolean;
  endless: boolean;
  daily: boolean;
  purist: boolean;
  mapId: number;
  difficulty: Difficulty;
  lives: number;
  maxLives: number;
  /** Highest wave cleared this battle. */
  wave: number;
  towersBuilt: number;
  kindsBuilt: ReadonlySet<TowerKind>;
  kills: number;
  reactions: number;
  reactionKinds: number;
  maxBoltHits: number;
  champLevel: number;
  veteranRank: number;
  courierCaught: boolean;
  shrinesUsed: number;
  leyTowers: number;
  bossesSlain: number;
  /** Bell Echoes killed this battle. */
  echoesShattered: number;
  /** Save-wide progress, after this battle was recorded. */
  campaignsCleared: readonly boolean[];
  bestiaryComplete: boolean;
  allBossesSlain: boolean;
  dailyClears: number;
  endlessBest: number;
}

export type FeatGroup = 'Campaign' | 'Battle' | 'Mastery';

export interface FeatDef {
  id: string;
  name: string;
  desc: string;
  group: FeatGroup;
  shards: number;
  check: (c: FeatContext) => boolean;
}

/** A win that counts for battle feats: a real campaign or daily victory. */
const wonMap = (c: FeatContext): boolean => c.won && !c.endless;

export const FEATS: readonly FeatDef[] = [
  // ---- Campaign ----
  { id: 'firstLight', name: 'First Light', desc: 'Win your first battle.', group: 'Campaign', shards: 1, check: (c) => c.won },
  { id: 'veilLifted', name: 'The Veil Lifted', desc: 'Clear every map of Campaign I: The Shadow Veil.', group: 'Campaign', shards: 2, check: (c) => !!c.campaignsCleared[0] },
  { id: 'starfallSaved', name: 'Starfall Saved', desc: 'Clear every map of Campaign II: The Starfall Reaches.', group: 'Campaign', shards: 3, check: (c) => !!c.campaignsCleared[1] },
  { id: 'kingslayer', name: 'Kingslayer', desc: 'Defeat every boss in the realm at least once.', group: 'Campaign', shards: 2, check: (c) => c.allBossesSlain },
  { id: 'keeper', name: 'Keeper of the Bestiary', desc: "Unlock Brother Quill's note for every foe (25 kills each).", group: 'Campaign', shards: 2, check: (c) => c.bestiaryComplete },
  { id: 'trialbound', name: 'Trialbound', desc: 'Clear 7 Daily Astral Trials.', group: 'Campaign', shards: 2, check: (c) => c.dailyClears >= 7 },
  { id: 'longWatch', name: 'The Long Watch', desc: 'Reach wave 30 in Endless on any map.', group: 'Campaign', shards: 1, check: (c) => c.endlessBest >= 30 },
  { id: 'eternalVigil', name: 'Eternal Vigil', desc: 'Reach wave 50 in Endless on any map.', group: 'Campaign', shards: 2, check: (c) => c.endlessBest >= 50 },

  // ---- Battle: things that happen in one fight ----
  { id: 'resonant', name: 'Resonant', desc: 'Set off 50 Resonance reactions in one battle.', group: 'Battle', shards: 1, check: (c) => c.reactions >= 50 },
  { id: 'grandResonance', name: 'Grand Resonance', desc: 'Set off 5 different kinds of Resonance reaction in one battle.', group: 'Battle', shards: 2, check: (c) => c.reactionKinds >= 5 },
  { id: 'skewer', name: 'Shish Kebab', desc: 'Hit 5 foes with a single Skyhook Ballista bolt.', group: 'Battle', shards: 1, check: (c) => c.maxBoltHits >= 5 },
  { id: 'apex', name: 'Apex Champion', desc: 'Raise an Ascendant Champion to level 10.', group: 'Battle', shards: 1, check: (c) => c.champLevel >= 10 },
  { id: 'oldGuard', name: 'Old Guard', desc: 'Have a tower reach veteran rank 3 (180 kills).', group: 'Battle', shards: 1, check: (c) => c.veteranRank >= 3 },
  { id: 'thousand', name: 'A Thousand Cuts', desc: 'Slay 1,000 foes in a single battle.', group: 'Battle', shards: 1, check: (c) => c.kills >= 1000 },
  { id: 'robbery', name: 'Highway Robbery', desc: 'Catch a Gilded Courier before it escapes.', group: 'Battle', shards: 1, check: (c) => c.courierCaught },
  { id: 'moonTouched', name: 'Moon-Touched', desc: 'Accept a gift from a Moon Shrine.', group: 'Battle', shards: 1, check: (c) => c.shrinesUsed > 0 },
  { id: 'silenceChoir', name: 'Silence the Choir', desc: 'Shatter 12 of Vespera\'s Bell Echoes in one battle.', group: 'Battle', shards: 1, check: (c) => c.echoesShattered >= 12 },
  { id: 'leyLord', name: 'Ley Lord', desc: 'Win a battle with 3 towers standing on ley crystals.', group: 'Battle', shards: 1, check: (c) => wonMap(c) && c.leyTowers >= 3 },

  // ---- Mastery: winning under pressure or with a self-imposed rule ----
  { id: 'flawless', name: 'Flawless', desc: 'Win a battle without losing a single life.', group: 'Mastery', shards: 1, check: (c) => wonMap(c) && c.lives >= c.maxLives },
  { id: 'closeCall', name: 'By a Thread', desc: 'Win a battle with exactly 1 life left.', group: 'Mastery', shards: 1, check: (c) => wonMap(c) && c.lives === 1 },
  { id: 'fewAgainstMany', name: 'Few Against Many', desc: 'Win a battle having built 8 towers or fewer.', group: 'Mastery', shards: 2, check: (c) => wonMap(c) && c.towersBuilt <= 8 },
  { id: 'oneTrueTower', name: 'One True Tower', desc: 'Win a battle building only one kind of tower.', group: 'Mastery', shards: 2, check: (c) => wonMap(c) && c.kindsBuilt.size === 1 },
  { id: 'purist', name: 'Purist', desc: 'Win a Purist run: no skill tree, no selling.', group: 'Mastery', shards: 1, check: (c) => wonMap(c) && c.purist },
  { id: 'veteranWin', name: 'Seasoned', desc: 'Win any map on Veteran.', group: 'Mastery', shards: 1, check: (c) => wonMap(c) && !c.daily && c.difficulty !== 'apprentice' },
  { id: 'archmage', name: "Archmage's Crown", desc: 'Win any map on Archmage.', group: 'Mastery', shards: 2, check: (c) => wonMap(c) && !c.daily && c.difficulty === 'archmage' },
  { id: 'archmageFinale', name: 'Starless No More', desc: 'Defeat the Hollow Star on Archmage.', group: 'Mastery', shards: 3, check: (c) => wonMap(c) && !c.daily && c.difficulty === 'archmage' && c.mapId === 11 },
];

export const FEAT_BY_ID: ReadonlyMap<string, FeatDef> = new Map(FEATS.map((f) => [f.id, f]));

export const FEAT_SHARDS_TOTAL = FEATS.reduce((n, f) => n + f.shards, 0);

/** Shards granted by a list of earned feat ids (unknown ids ignored). */
export function featShards(ids: readonly string[]): number {
  let n = 0;
  for (const id of ids) n += FEAT_BY_ID.get(id)?.shards ?? 0;
  return n;
}

/** Returns feats newly earned for this context. */
export function newFeats(earned: readonly string[], c: FeatContext): FeatDef[] {
  const have = new Set(earned);
  return FEATS.filter((f) => !have.has(f.id) && f.check(c));
}
