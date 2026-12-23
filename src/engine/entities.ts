import { ENEMIES } from '../data/enemies';
import { DEFAULT_STATS } from '../data/towers';
import type { AbilityId, DamageType, EnemyDef, EnemyKind, TargetMode, TowerDef, TowerKind, TowerStats } from '../types';

export type MoveMode = 'route' | 'flow' | 'air';

export class Enemy {
  id = 0;
  alive = false;
  def: EnemyDef = ENEMIES.goblin;
  kind: EnemyKind = 'goblin';
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  hp = 1;
  maxHp = 1;
  baseSpeed = 1;
  armor = 0;
  mr = 0;
  bounty = 0;
  lives = 1;
  flying = false;
  boss = false;
  elite = false;
  /** Treasure courier: big bounty, costs no lives if it escapes. */
  gilded = false;
  wave = 0;
  radius = 7;
  move: MoveMode = 'route';
  route = 0;
  pathDist = 0;
  lateral = 0;
  jx = 0;
  jy = 0;
  remaining = 0;
  facing: 1 | -1 = 1;
  anim = 0;
  // status
  poisonStacks = 0;
  poisonDps = 0;
  poisonT = 0;
  poisonSrc: Tower | null = null;
  burnDps = 0;
  burnT = 0;
  burnSrc: Tower | null = null;
  slow = 0;
  slowT = 0;
  chill = 0;
  chillT = 0;
  frozenT = 0;
  freezeImmT = 0;
  shred = 0;
  shredT = 0;
  stunT = 0;
  stunResT = 0;
  vuln = 0;
  vulnT = 0;
  phaseT = 0;
  phaseCd = 0;
  shield = 0;
  hitFlash = 0;
  // abilities
  abilT = 0;
  abil2T = 0;
  castT = 0;
  lunged = false;
  lungeT = 0;
  enraged = false;
  blockedBy: Blocker | null = null;
  // Mirror Wisp: damage type currently reflected (0 none, 1 physical, 2 magic) and its timer.
  mirror = 0;
  mirrorT = 0;
  // Lantern Bearer aura (speed buff + no phasing) time left.
  lanternT = 0;
  // Boss telegraph: wind-up time left, which ability (0 none), its radius and boss phases passed.
  windT = 0;
  windAbil = 0;
  windR = 0;
  phaseIdx = 0;
  // Campaign II: third ability timer, a one-shot boss flag, troll regrowth, burrowing, beetle plates.
  abil3T = 0;
  bossFlag = false;
  sinceHit = 0;
  burrowT = 0;
  plates = 0;
  /** Vespera: true while any Bell Echo lives (Choir's Shelter halves damage taken). */
  sheltered = false;
  plateT = 0;

  reset(def: EnemyDef): void {
    this.def = def;
    this.kind = def.kind;
    this.alive = true;
    this.flying = def.flying;
    this.boss = def.boss;
    this.radius = def.radius;
    this.elite = false;
    this.gilded = false;
    this.poisonStacks = this.poisonDps = this.poisonT = 0;
    this.poisonSrc = this.burnSrc = null;
    this.burnDps = this.burnT = 0;
    this.slow = this.slowT = this.chill = this.chillT = 0;
    this.frozenT = this.freezeImmT = this.shred = this.shredT = 0;
    this.stunT = this.stunResT = this.vuln = this.vulnT = 0;
    this.phaseT = 0;
    this.phaseCd = 3;
    this.shield = 0;
    this.hitFlash = 0;
    this.abilT = 0;
    this.abil2T = 0;
    this.castT = 0;
    this.lunged = false;
    this.lungeT = 0;
    this.enraged = false;
    this.blockedBy = null;
    this.mirror = this.mirrorT = this.lanternT = 0;
    this.windT = this.windAbil = this.windR = this.phaseIdx = 0;
    this.abil3T = 0;
    this.bossFlag = false;
    this.sinceHit = this.burrowT = this.plates = this.plateT = 0;
    this.sheltered = false;
    this.anim = 0;
    this.pathDist = 0;
    this.lateral = 0;
    this.jx = this.jy = 0;
    this.facing = 1;
  }

  get frozen(): boolean {
    return this.frozenT > 0;
  }

  get chilled(): boolean {
    return this.slowT > 0 || this.frozenT > 0;
  }
}

export interface ChampionState {
  level: number;
  xp: number;
  cdQ: number;
  cdW: number;
  hawkT: number;
  overdriveT: number;
  surgeT: number;
  overchargeT: number;
  tempestT: number;
  tempestTick: number;
  executeT: number;
}

export class Tower {
  id = 0;
  kind: TowerKind;
  def: TowerDef;
  tx: number;
  ty: number;
  x: number;
  y: number;
  highGround = false;
  /** Built on a ley crystal: +20% damage. */
  ley = false;
  tier = 1;
  pathA = 0;
  pathB = 0;
  invested = 0;
  stats: TowerStats = DEFAULT_STATS;
  cd = 0;
  mode: TargetMode = 'first';
  damageDealt = 0;
  kills = 0;
  champion: ChampionState | null = null;
  stunT = 0;
  haste = 1;
  rangeBuff = 1;
  stunImmune = false;
  /** Drenched by Vespera's Toll of the Deep: half attack speed while above 0. */
  drenchT = 0;
  rampTargetId = -1;
  ramp = 0;
  shotCount = 0;
  starfallT = 3;
  summonT = 0;
  aim = 0;
  fireAnim = 0;
  rally: { x: number; y: number } | null = null;
  blockers: Blocker[] = [];
  sold = false;

  constructor(id: number, def: TowerDef, tx: number, ty: number, tile: number) {
    this.id = id;
    this.kind = def.kind;
    this.def = def;
    this.tx = tx;
    this.ty = ty;
    this.x = tx * tile + tile / 2;
    this.y = ty * tile + tile / 2;
  }

  /** Display tier: linear 1..5, dual 1 + highest path tier. */
  get displayTier(): number {
    return this.def.family === 'linear' ? this.tier : 1 + Math.max(this.pathA, this.pathB);
  }
}

export type ProjectileKind = 'arrow' | 'shell' | 'flask' | 'thorn' | 'bomblet' | 'starfall' | 'meteor';

export class Projectile {
  active = false;
  kind: ProjectileKind = 'arrow';
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  sx = 0;
  sy = 0;
  tx = 0;
  ty = 0;
  z = 0;
  target: Enemy | null = null;
  targetId = -1;
  speed = 0;
  t = 0;
  dur = 0;
  damage = 0;
  dmgType: DamageType = 'physical';
  crit = false;
  src: Tower | null = null;
  stats: TowerStats = DEFAULT_STATS;
  splash = 0;
  hitsAir = true;
  stun = 0;
}

export type ZoneKind = 'fire' | 'spore';

export class Zone {
  active = false;
  kind: ZoneKind = 'fire';
  x = 0;
  y = 0;
  r = 0;
  t = 0;
  dur = 0;
  dps = 0;
  tick = 0;
  stacks = 1;
  src: Tower | null = null;
}

export class Blocker {
  id = 0;
  alive = true;
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  hp = 0;
  maxHp = 0;
  dmg = 0;
  capacity = 2;
  big = false;
  life = Infinity;
  atkT = 0;
  engaged: Enemy[] = [];
  owner: Tower | null = null;
  anim = 0;
}

export interface AbilityRef {
  id: AbilityId;
  slot: 0 | 1;
}
