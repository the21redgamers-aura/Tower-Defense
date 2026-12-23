// Shared discriminated unions and interfaces used across engine, data, render and UI.

export type DamageType = 'physical' | 'magic' | 'holy' | 'true';
export type TargetMode = 'first' | 'last' | 'strongest' | 'closest';
export const TARGET_MODES: readonly TargetMode[] = ['first', 'last', 'strongest', 'closest'];

export type Difficulty = 'apprentice' | 'veteran' | 'archmage';
export const DIFFICULTIES: readonly Difficulty[] = ['apprentice', 'veteran', 'archmage'];

export type MapMode = 'road' | 'open' | 'hybrid';
export type Biome = 'meadow' | 'forest' | 'volcanic' | 'abbey' | 'mire' | 'citadel' | 'tundra' | 'dunes' | 'crystal' | 'skyreach';

export type EnemyKind =
  | 'goblin'
  | 'dreadhound'
  | 'orc'
  | 'wraith'
  | 'necromancer'
  | 'skeleton'
  | 'cultist'
  | 'shaman'
  | 'gargoyle'
  | 'ogre'
  | 'golem'
  | 'spiderling'
  | 'arachna'
  | 'malakor'
  | 'dreadlord'
  | 'mirrorwisp'
  | 'lanternbearer'
  | 'frosttroll'
  | 'burrower'
  | 'harpy'
  | 'beetle'
  | 'rimeclaw'
  | 'ozhar'
  | 'hollowstar'
  | 'vespera'
  | 'bellecho';
export type BossKind = 'arachna' | 'malakor' | 'dreadlord' | 'rimeclaw' | 'ozhar' | 'hollowstar' | 'vespera';
export type EnemyTag = 'undead' | 'dark' | 'beast' | 'construct' | 'humanoid';

export type LinearTowerKind = 'watchtower' | 'mortar' | 'frostweaver' | 'arcane' | 'ballista';
export type DualTowerKind = 'thornward' | 'stormcaller' | 'alchemist' | 'paladin';
export type TowerKind = LinearTowerKind | DualTowerKind;
export const TOWER_KINDS: readonly TowerKind[] = [
  'watchtower',
  'mortar',
  'frostweaver',
  'arcane',
  'thornward',
  'stormcaller',
  'alchemist',
  'paladin',
  'ballista',
];
export const ADVANCED_TOWERS: readonly DualTowerKind[] = ['thornward', 'stormcaller', 'alchemist', 'paladin'];

export type AttackKind = 'arrow' | 'shell' | 'pulse' | 'beam' | 'chain' | 'thorn' | 'flask' | 'holy' | 'bolt';

export type StatusKind = 'poison' | 'burn' | 'chill' | 'freeze' | 'shred' | 'stun' | 'vuln' | 'phase' | 'shield';

export type AbilityId =
  | 'arrowStorm'
  | 'hawksEye'
  | 'cataclysm'
  | 'overdrive'
  | 'absoluteZero'
  | 'iceShatter'
  | 'astralBeam'
  | 'manaSurge'
  | 'ancientTreant'
  | 'plagueBloom'
  | 'tempestWrath'
  | 'staticOvercharge'
  | 'philosophersNova'
  | 'elixirRush'
  | 'divineJudgment'
  | 'sanctuaryShield'
  | 'skewerVolley'
  | 'windlass';

export type MutatorId = 'swarmSurge' | 'armoredVanguard' | 'shadowRush' | 'aerialRaid' | 'bossRush';

/** Fully resolved combat stats of a tower at its current upgrade state. Ranges are in world pixels. */
export interface TowerStats {
  damage: number;
  dmgType: DamageType;
  range: number;
  cooldown: number;
  attack: AttackKind;
  hitsAir: boolean;
  splash: number;
  multishot: number;
  critChance: number;
  critMult: number;
  armorPen: number;
  chillSlow: number;
  chillDur: number;
  chillBuild: number;
  freezeEvery: number;
  vsChilledMult: number;
  burnDps: number;
  burnDur: number;
  groundFire: number;
  poisonDps: number;
  poisonDur: number;
  poisonStacks: number;
  sporeEvery: number;
  sporeRadius: number;
  shred: number;
  stunChance: number;
  stunDur: number;
  chains: number;
  chainFalloff: number;
  shieldBreak: boolean;
  rampPerShot: number;
  rampMax: number;
  pierceLine: number;
  goldOnKill: number;
  vulnAmt: number;
  vulnDur: number;
  hasteAura: number;
  rangeAura: number;
  execute: number;
  undeadMult: number;
  livesPerWave: number;
  stunImmuneAura: boolean;
  summonCount: number;
  summonHp: number;
  summonDmg: number;
  summonRespawn: number;
  starfall: number;
  quakeStun: number;
  clusterBomblets: number;
  /** Damage multiplier against flyers (Skyhook Ballista). */
  airMult: number;
}

export interface TierInfo {
  name: string;
  desc: string;
  cost: number;
  patch: Partial<TowerStats>;
}

export interface AbilityDef {
  id: AbilityId;
  name: string;
  desc: string;
  cooldown: number;
}

interface TowerDefBase {
  name: string;
  role: string;
  desc: string;
  lore: string;
  base: TowerStats;
  abilities: readonly [AbilityDef, AbilityDef];
}

export interface LinearTowerDef extends TowerDefBase {
  kind: LinearTowerKind;
  family: 'linear';
  /** tiers[0] is the build itself (cost = build cost). Length 5. */
  tiers: readonly TierInfo[];
}

export interface PathDef {
  name: string;
  desc: string;
  tiers: readonly TierInfo[];
}

export interface DualTowerDef extends TowerDefBase {
  kind: DualTowerKind;
  family: 'dual';
  buildCost: number;
  pathA: PathDef;
  pathB: PathDef;
}

export type TowerDef = LinearTowerDef | DualTowerDef;

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  /** tiles per second */
  speed: number;
  armor: number;
  magicResist: number;
  bounty: number;
  lives: number;
  flying: boolean;
  boss: boolean;
  tags: readonly EnemyTag[];
  threat: number;
  spacing: number;
  meleeDps: number;
  /** art scale (2 = normal) */
  scale: number;
  radius: number;
  summonOnly: boolean;
  ability: string;
  desc: string;
  counters: string;
}

export type SpawnDef =
  | { kind: 'route'; route: number; label: string }
  | { kind: 'portal'; tx: number; ty: number; label: string };

export interface MapDef {
  id: number;
  name: string;
  region: string;
  mode: MapMode;
  biome: Biome;
  badge: 'Easy' | 'Easy/Med' | 'Medium' | 'Hard' | 'Brutal';
  /** Index into CAMPAIGNS. */
  campaign: number;
  waves: number;
  startGold: number;
  /** 13 rows of 22 chars. */
  tiles: readonly string[];
  /** Waypoints in tile coordinates; segments must be axis-aligned. */
  routes: readonly (readonly [number, number][])[];
  routeTile: 'road' | 'causeway';
  spawns: readonly SpawnDef[];
  /** Top-left tile of the 2x2 Astral Keep. */
  keep: readonly [number, number];
  intro: Partial<Record<EnemyKind, number>>;
  bosses: Readonly<Record<number, BossKind>>;
  eliteWaves: readonly number[];
  budgetMult: number;
  briefing: string;
  overworld: readonly [number, number];
  /** Moon Shrines: 1x1 unbuildable tiles that charge and grant a one-off boon. */
  shrines?: readonly (readonly [number, number])[];
}

export interface Vec {
  x: number;
  y: number;
}
