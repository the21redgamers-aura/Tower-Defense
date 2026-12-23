import { DIFFICULTY, type DifficultyDef } from '../data/difficulty';
import { MUTATORS } from '../data/mutators';
import { TOWERS, buildCost, resolveStats } from '../data/towers';
import type { Difficulty, MapDef, MutatorId, TargetMode, TowerKind } from '../types';
import { computeRally, killBlocker, updateBlockers } from './blockers';
import {
  BoonState, boonInterestCap, boonsAfterWaveClear, boonsOnSpawn, boonsOnSpend, boonsOnWaveStart, boonsTick, boonsWaveClear,
  pickBoonOffer, rerollBoonOffers,
} from './boons';
import { crown as crownTower, canCrown, updateChampion, useAbility as useChampionAbility } from './champion';
import { COLS, FIXED_DT, MAX_LIVES_HEAL_PER_WAVE, ROWS, TILE } from './constants';
import { interestOn, waveBonus, earlyCallBonus } from './economy';
import { spawnEnemy, updateEnemies } from './enemies';
import { Blocker, Enemy, Projectile, Tower, Zone } from './entities';
import type { GameEvent } from './events';
import { computeFlowField, placementKeepsPaths } from './flowfield';
import { Grid } from './grid';
import type { Modifiers } from './modifiers';
import { Pool } from './pool';
import { updateProjectiles, updateZones } from './projectiles';
import { Rng } from './rng';
import { Route } from './route';
import { ShrineSystem, claimShrineTiles, updateShrines, useShrine, type ShrineChoice } from './shrines';
import { SpatialHash } from './spatialHash';
import { recomputeAuras, towerRange, updateTowers } from './towers';
import { nextUpgrade, type PathId } from './upgrades';
import { WaveManager, type SpawnGroup, type WaveHost, type WavePlan } from './waves';

export interface MatchConfig {
  map: MapDef;
  difficulty: Difficulty;
  endless: boolean;
  seed: number;
  mods: Modifiers;
  /** Seconds before wave 1 auto-launches. */
  prepTime?: number;
  /** Mutators applied to every wave of the run (Daily Trials). */
  extraMutators?: readonly MutatorId[];
  /** Multiplier on starting gold before rounding (Daily Trials). */
  startGoldMult?: number;
  /** Purist rule: towers cannot be sold. */
  noSell?: boolean;
}

export type MatchState = 'playing' | 'victory' | 'defeat';

/** A player action, stamped with the tick it happened on, so a match can be replayed exactly. */
export type Command =
  | { k: 'build'; tick: number; kind: TowerKind; tx: number; ty: number }
  | { k: 'upgrade'; tick: number; id: number; path: PathId | null }
  | { k: 'sell'; tick: number; id: number }
  | { k: 'mode'; tick: number; id: number; mode: TargetMode }
  | { k: 'crown'; tick: number; id: number }
  | { k: 'ability'; tick: number; slot: 0 | 1 }
  | { k: 'call'; tick: number }
  | { k: 'boon'; tick: number; id: string }
  | { k: 'reroll'; tick: number }
  | { k: 'shrine'; tick: number; idx: number; choice: ShrineChoice };

export interface PlaceCheck {
  ok: boolean;
  reason: string;
}

export class World implements WaveHost {
  readonly cfg: MatchConfig;
  readonly map: MapDef;
  readonly diff: DifficultyDef;
  readonly mods: Modifiers;
  readonly grid: Grid;
  readonly routes: Route[];
  readonly hasFlow: boolean;
  field: Int32Array;
  fieldVersion = 0;
  readonly keepX: number;
  readonly keepY: number;
  readonly portalTiles: number[] = [];
  readonly rng: Rng;
  /** Astral Boons drafted this run (own RNG stream). */
  readonly boons: BoonState;

  readonly enemies: Enemy[] = [];
  readonly enemyFree: Enemy[] = [];
  readonly towers: Tower[] = [];
  readonly blockers: Blocker[] = [];
  readonly projectiles = new Pool<Projectile>(() => new Projectile(), 1024);
  readonly zones = new Pool<Zone>(() => new Zone(), 128);
  /** Spatial index of live enemies, rebuilt every tick. */
  readonly hash = new SpatialHash<Enemy>(COLS, ROWS, TILE);
  private readonly queryBuf: Enemy[] = [];
  events: GameEvent[] = [];

  gold: number;
  lives: number;
  readonly maxLives: number;
  time = 0;
  ticks = 0;
  readonly waves: WaveManager;
  state: MatchState = 'playing';
  nextId = 1;
  championUsed = false;
  champion: Tower | null = null;
  elixirT = 0;
  sanctuaryT = 0;
  auraT = 0;
  siphonThisWave = 0;
  totalKills = 0;
  totalLeaks = 0;
  highestCleared = 0;
  floatingNumbers = true;
  activeMutators: MutatorId[] = [];
  /** Every successful player command, in order. */
  readonly log: Command[] = [];
  /** Moon Shrines on this map (see shrines.ts). */
  readonly shrines: ShrineSystem;

  constructor(cfg: MatchConfig) {
    this.cfg = cfg;
    this.map = cfg.map;
    this.diff = DIFFICULTY[cfg.difficulty];
    this.mods = cfg.mods;
    // The Skyhook Ballista is standard issue across the Starfall Reaches.
    if (cfg.map.campaign >= 1 && !this.mods.unlocked.has('ballista')) this.mods = { ...cfg.mods, unlocked: new Set([...cfg.mods.unlocked, 'ballista']) };
    this.grid = new Grid(cfg.map);
    this.shrines = new ShrineSystem(cfg.map);
    claimShrineTiles(this);
    this.routes = cfg.map.routes.map((r) => new Route(r));
    this.hasFlow = cfg.map.mode !== 'road';
    this.field = computeFlowField(this.grid, this.grid.keepTiles);
    const [kx, ky] = cfg.map.keep;
    this.keepX = (kx + 1) * TILE;
    this.keepY = (ky + 1) * TILE;
    for (const s of cfg.map.spawns) if (s.kind === 'portal') this.portalTiles.push(this.grid.idx(s.tx, s.ty));
    this.rng = new Rng(cfg.seed);
    this.boons = new BoonState(cfg.seed);
    const startGold = (cfg.map.startGold + cfg.mods.startGold) * this.diff.goldMult * (cfg.startGoldMult ?? 1);
    this.gold = Math.round(startGold / 10) * 10 + cfg.mods.sandboxGold;
    this.maxLives = this.diff.lives + cfg.mods.lives;
    this.lives = this.maxLives;
    this.waves = new WaveManager(cfg.map, cfg.difficulty, cfg.endless, 14 * this.diff.waveGap, cfg.prepTime ?? 25, cfg.extraMutators ?? []);
  }

  emit(e: GameEvent): void {
    this.events.push(e);
  }

  drainEvents(): GameEvent[] {
    const ev = this.events;
    this.events = [];
    return ev;
  }

  // ---------- queries ----------

  queryEnemiesInto(x: number, y: number, r: number, out: Enemy[]): Enemy[] {
    return this.hash.query(x, y, r + 10, out);
  }

  /** Returns a shared buffer: copy if you need to keep it. */
  queryEnemies(x: number, y: number, r: number): Enemy[] {
    return this.hash.query(x, y, r, this.queryBuf);
  }

  towerAt(tx: number, ty: number): Tower | null {
    for (const t of this.towers) if (t.tx === tx && t.ty === ty) return t;
    return null;
  }

  get activeBoss(): Enemy | null {
    let b: Enemy | null = null;
    for (const e of this.enemies) if (e.alive && e.boss && (!b || e.maxHp > b.maxHp)) b = e;
    return b;
  }

  // ---------- wave host ----------

  spawnGroupMember(g: SpawnGroup, wave: number, mutators: readonly MutatorId[]): void {
    let speedMult = 1;
    let armorAdd = 0;
    for (const m of mutators) {
      speedMult *= MUTATORS[m].speedMult;
      armorAdd += MUTATORS[m].armorAdd;
    }
    const e = spawnEnemy(this, g.kind, wave, { spawn: g.spawn, elite: g.elite, gilded: g.gilded, hpMult: g.hpMult, speedMult, armorAdd });
    boonsOnSpawn(this, e);
  }

  onWaveLaunched(plan: WavePlan): void {
    this.siphonThisWave = 0;
    this.activeMutators = plan.mutators;
    this.emit({ t: 'waveStart', wave: plan.n, boss: plan.boss, mutators: plan.mutators });
    boonsOnWaveStart(this, plan.n);
  }

  onEnemyGone(e: Enemy): void {
    this.waves.onGone(e.wave);
    if (e.blockedBy) e.blockedBy = null;
  }

  // ---------- commands ----------

  callNextWave(): number {
    if (this.state !== 'playing' || !this.waves.canCallEarly()) return -1;
    const bonus = earlyCallBonus(this.waves.countdown);
    this.log.push({ k: 'call', tick: this.ticks });
    this.gold += bonus;
    this.waves.launch(this);
    return bonus;
  }

  private walkerTiles(): number[] {
    const out: number[] = [];
    for (const e of this.enemies) {
      if (!e.alive || e.move !== 'flow') continue;
      const tx = Math.min(COLS - 1, Math.max(0, Math.floor(e.x / TILE)));
      const ty = Math.min(ROWS - 1, Math.max(0, Math.floor(e.y / TILE)));
      out.push(ty * COLS + tx);
    }
    return out;
  }

  canPlace(kind: TowerKind, tx: number, ty: number): PlaceCheck {
    if (!this.grid.inBounds(tx, ty)) return { ok: false, reason: 'Out of bounds' };
    if (!this.mods.unlocked.has(kind)) return { ok: false, reason: 'Locked: unlock in the Astral Skill Tree' };
    if (this.shrines.at(tx, ty) >= 0) return { ok: false, reason: 'A Moon Shrine stands here' };
    if (!this.grid.buildable(tx, ty)) return { ok: false, reason: this.grid.occupied[this.grid.idx(tx, ty)] ? 'Occupied' : 'Cannot build here' };
    const tile = this.grid.idx(tx, ty);
    for (const b of this.blockers) {
      if (b.alive && Math.floor(b.x / TILE) === tx && Math.floor(b.y / TILE) === ty) return { ok: false, reason: 'A guardian stands here' };
    }
    if (this.hasFlow) {
      const walkers = this.walkerTiles();
      if (walkers.includes(tile)) return { ok: false, reason: 'An enemy is in the way' };
      if (!placementKeepsPaths(this.grid, this.grid.keepTiles, this.portalTiles, tile, walkers)) {
        return { ok: false, reason: 'Cannot block all paths!' };
      }
    }
    const cost = buildCost(TOWERS[kind]);
    if (this.gold < cost) return { ok: false, reason: `Need ${cost} gold` };
    return { ok: true, reason: '' };
  }

  build(kind: TowerKind, tx: number, ty: number): Tower | null {
    if (this.state !== 'playing') return null;
    const chk = this.canPlace(kind, tx, ty);
    if (!chk.ok) {
      this.emit({ t: 'error', message: chk.reason });
      return null;
    }
    const def = TOWERS[kind];
    const cost = buildCost(def);
    this.log.push({ k: 'build', tick: this.ticks, kind, tx, ty });
    this.gold -= cost;
    boonsOnSpend(this, cost);
    const t = new Tower(this.nextId++, def, tx, ty, TILE);
    t.invested = cost;
    t.highGround = this.grid.kind(tx, ty) === 'high';
    t.ley = this.grid.kind(tx, ty) === 'ley';
    t.stats = resolveStats(def, 1, 0, 0);
    t.cd = 0.2;
    this.towers.push(t);
    this.grid.occupied[this.grid.idx(tx, ty)] = 1;
    this.onGridChanged();
    this.emit({ t: 'build', x: t.x, y: t.y, tower: kind });
    return t;
  }

  private onGridChanged(): void {
    if (this.hasFlow) {
      computeFlowField(this.grid, this.grid.keepTiles, -1, this.field);
      this.fieldVersion++;
    }
    for (const t of this.towers) if (t.stats.summonCount > 0) t.rally = computeRally(this, t, towerRange(this, t));
    this.auraT = 0;
  }

  upgrade(t: Tower, path: PathId | null): boolean {
    if (this.state !== 'playing' || t.sold) return false;
    const opt = nextUpgrade(t, path);
    if (!opt || !opt.allowed) return false;
    if (this.gold < opt.info.cost) {
      this.emit({ t: 'error', message: `Need ${opt.info.cost} gold` });
      return false;
    }
    this.log.push({ k: 'upgrade', tick: this.ticks, id: t.id, path: opt.path });
    this.gold -= opt.info.cost;
    boonsOnSpend(this, opt.info.cost);
    t.invested += opt.info.cost;
    if (t.def.family === 'linear') t.tier++;
    else if (opt.path === 'A') t.pathA++;
    else t.pathB++;
    t.stats = resolveStats(t.def, t.tier, t.pathA, t.pathB);
    t.summonT = 0;
    if (t.stats.summonCount > 0) t.rally = computeRally(this, t, towerRange(this, t));
    recomputeAuras(this);
    this.emit({ t: 'upgrade', x: t.x, y: t.y });
    return true;
  }

  sellValue(t: Tower): number {
    return Math.floor(t.invested * this.mods.refund);
  }

  sell(t: Tower): number {
    if (this.state !== 'playing' || t.sold || this.cfg.noSell) return 0;
    const refund = this.sellValue(t);
    this.log.push({ k: 'sell', tick: this.ticks, id: t.id });
    this.gold += refund;
    t.sold = true;
    for (const b of t.blockers) killBlocker(b);
    t.blockers.length = 0;
    const i = this.towers.indexOf(t);
    if (i >= 0) this.towers.splice(i, 1);
    this.grid.occupied[this.grid.idx(t.tx, t.ty)] = 0;
    if (this.champion === t) this.champion = null;
    this.onGridChanged();
    this.emit({ t: 'sell', x: t.x, y: t.y, refund });
    return refund;
  }

  setTargetMode(t: Tower, mode: TargetMode): void {
    if (t.mode === mode) return;
    this.log.push({ k: 'mode', tick: this.ticks, id: t.id, mode });
    t.mode = mode;
  }

  canCrown(t: Tower): PlaceCheck {
    return canCrown(this, t);
  }

  crown(t: Tower): boolean {
    const ok = crownTower(this, t);
    if (ok) this.log.push({ k: 'crown', tick: this.ticks, id: t.id });
    return ok;
  }

  useAbility(slot: 0 | 1): boolean {
    const ok = useChampionAbility(this, slot);
    if (ok) this.log.push({ k: 'ability', tick: this.ticks, slot });
    return ok;
  }

  /** Takes one of the open draft's offers. */
  pickBoon(id: string): boolean {
    const ok = pickBoonOffer(this, id);
    if (ok) {
      this.log.push({ k: 'boon', tick: this.ticks, id });
      this.emit({ t: 'boon', id });
    }
    return ok;
  }

  /** Rerolls the open draft once, for gold. */
  rerollBoons(): boolean {
    const ok = rerollBoonOffers(this);
    if (ok) this.log.push({ k: 'reroll', tick: this.ticks });
    return ok;
  }

  /** Spends a charged Moon Shrine on a boon. */
  useShrine(idx: number, choice: ShrineChoice): boolean {
    if (this.state !== 'playing') return false;
    const ok = useShrine(this, idx, choice);
    if (ok) this.log.push({ k: 'shrine', tick: this.ticks, idx, choice });
    return ok;
  }

  towerById(id: number): Tower | null {
    for (const t of this.towers) if (t.id === id) return t;
    return null;
  }

  /** Applies a recorded command. Returns false if it no longer applies. */
  apply(c: Command): boolean {
    switch (c.k) {
      case 'build': return this.build(c.kind, c.tx, c.ty) !== null;
      case 'call': return this.callNextWave() >= 0;
      case 'ability': return this.useAbility(c.slot);
      case 'boon': return this.pickBoon(c.id);
      case 'reroll': return this.rerollBoons();
      case 'shrine': return this.useShrine(c.idx, c.choice);
      default: {
        const t = this.towerById(c.id);
        if (!t) return false;
        if (c.k === 'upgrade') return this.upgrade(t, c.path);
        if (c.k === 'sell') return this.sell(t) > 0;
        if (c.k === 'crown') return this.crown(t);
        this.setTargetMode(t, c.mode);
        return true;
      }
    }
  }

  // ---------- simulation ----------

  tick(): void {
    if (this.state !== 'playing') return;
    const dt = FIXED_DT;
    this.time += dt;
    this.ticks++;
    for (const e of this.enemies) {
      e.px = e.x;
      e.py = e.y;
    }
    if (this.elixirT > 0) this.elixirT -= dt;
    if (this.sanctuaryT > 0 && (this.sanctuaryT -= dt) <= 0) this.auraT = 0;

    this.waves.update(dt, this);
    updateShrines(this, dt);
    this.rebuildHash();
    updateEnemies(this, dt);
    this.rebuildHash();
    updateBlockers(this, dt);
    updateTowers(this, dt);
    updateChampion(this, dt);
    updateProjectiles(this, dt);
    updateZones(this, dt);
    boonsTick(this, dt);
    this.sweepEnemies();

    for (const n of this.waves.collectCleared()) this.onWaveCleared(n);

    if (this.lives <= 0) {
      this.state = 'defeat';
      this.emit({ t: 'defeat' });
    } else if (!this.cfg.endless && this.waves.allLaunched && this.waves.running.length === 0 && this.enemies.length === 0) {
      this.state = 'victory';
      this.emit({ t: 'victory' });
    }
  }

  private rebuildHash(): void {
    this.hash.clear();
    for (const e of this.enemies) if (e.alive) this.hash.insert(e);
  }

  private sweepEnemies(): void {
    const arr = this.enemies;
    let k = 0;
    for (const e of arr) {
      if (e.alive) arr[k++] = e;
      else {
        e.poisonSrc = e.burnSrc = null;
        e.blockedBy = null;
        this.enemyFree.push(e);
      }
    }
    arr.length = k;
  }

  private onWaveCleared(n: number): void {
    this.highestCleared = Math.max(this.highestCleared, n);
    const base = Math.round(waveBonus(n) * this.diff.goldMult);
    const baseInterest = this.mods.interest > 0 ? interestOn(this.gold, this.mods.interest, boonInterestCap(this)) : 0;
    const { bonus, interest } = boonsWaveClear(this, n, base, baseInterest);
    this.gold += bonus + interest;
    let heal = 0;
    for (const t of this.towers) heal += t.stats.livesPerWave;
    heal = Math.min(MAX_LIVES_HEAL_PER_WAVE, heal, this.maxLives - this.lives);
    if (heal > 0) this.lives += heal;
    heal += boonsAfterWaveClear(this, n);
    this.emit({ t: 'waveClear', wave: n, bonus, interest, heal: Math.max(0, heal) });
  }

  /** Cheap deterministic fingerprint for replay tests. */
  fingerprint(): string {
    let h = 0;
    const mix = (v: number): void => {
      h = (Math.imul(h ^ Math.round(v * 1000), 2654435761) + 0x9e3779b9) | 0;
    };
    mix(this.gold);
    mix(this.lives);
    mix(this.ticks);
    mix(this.totalKills);
    for (const e of this.enemies) {
      mix(e.x);
      mix(e.y);
      mix(e.hp);
    }
    for (const t of this.towers) {
      mix(t.damageDealt);
      mix(t.kills);
    }
    return (h >>> 0).toString(16);
  }
}
