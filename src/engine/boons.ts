import {
  BOON_BY_ID, BOONS, CONSTELLATION_SIZE, HOARD_BOUNTY, RARITY_WEIGHT, REROLL_COST, TOWER_TAGS,
  type BoonDef, type BoonId, type BoonTag,
} from '../data/boons';
import { TOWER_KINDS, type DamageType, type TowerKind } from '../types';
import { dealDamage } from './combat';
import { hpScale } from './economy';
import type { Enemy, Tower } from './entities';
import { Rng, hashSeed } from './rng';
import { applyBurn, applyChill, applyShred } from './status';
import type { World } from './world';

/**
 * Astral Boons runtime. All randomness comes from a dedicated Rng stream derived from the
 * match seed, so drafting never disturbs combat RNG, and every pick/reroll is a logged
 * Command so replays (and the advisor) reproduce the run exactly.
 */

export interface BoonDraft {
  /** Wave whose clear opened this draft. */
  wave: number;
  offers: BoonId[];
  rerolled: boolean;
}

const BELL_DELAY = 4;
const BELL_TARGETS = 3;

function perKind(v: number): Record<TowerKind, number> {
  const r = {} as Record<TowerKind, number>;
  for (const k of TOWER_KINDS) r[k] = v;
  return r;
}

export class BoonState {
  readonly rng: Rng;
  readonly owned: BoonId[] = [];
  draft: BoonDraft | null = null;
  /** Drafts earned while another was still open. */
  queued: number[] = [];
  draftsOpened = 0;

  // ---- aggregates, recomputed on every pick ----
  dmg = perKind(1);
  rate = perKind(1);
  range = perKind(1);
  killGold = 0;
  bountyMult = 0;
  interestCap = 0;
  spendRefund = 0;
  spawnShield = 0;
  enemyHp = 0;
  vsSlowed = 0;
  vsBurning = 0;
  bossDmg = 0;
  ignite = 0;
  shredTag: BoonTag | null = null;
  healPerWave = 0;
  bell = 0;
  armorPen = 0;
  chillOnHit = false;
  pyre = false;
  /** Interest and half bonuses are suspended through this wave (Goblin Exchequer). */
  debtUntil = 0;
  /** Any per-hit work needed (cheap early-out in dealDamage). */
  hitHooks = false;
  takenHooks = false;
  readonly constellations = new Set<BoonTag>();

  bellT = 0;
  bellWave = 0;

  constructor(seed: number) {
    this.rng = new Rng(hashSeed('astral-boons', seed));
  }

  has(id: BoonId): boolean {
    return this.owned.includes(id);
  }

  tagCount(tag: BoonTag): number {
    let n = 0;
    for (const id of this.owned) if (BOON_BY_ID.get(id)?.tags.includes(tag)) n++;
    return n;
  }

  recompute(): void {
    this.dmg = perKind(1);
    this.rate = perKind(1);
    this.range = perKind(1);
    this.killGold = this.bountyMult = this.interestCap = this.spendRefund = 0;
    this.spawnShield = this.enemyHp = this.vsSlowed = this.vsBurning = this.bossDmg = this.ignite = 0;
    this.healPerWave = this.bell = this.armorPen = 0;
    this.shredTag = null;
    this.constellations.clear();
    const addTag = (arr: Record<TowerKind, number>, tag: BoonTag | null, v: number): void => {
      for (const k of TOWER_KINDS) if (tag === null || TOWER_TAGS[k].includes(tag)) arr[k] += v;
    };
    for (const id of this.owned) {
      const fx = BOON_BY_ID.get(id)?.fx;
      if (!fx) continue;
      if (fx.dmg) addTag(this.dmg, null, fx.dmg);
      if (fx.rate) addTag(this.rate, null, fx.rate);
      if (fx.range) addTag(this.range, null, fx.range);
      if (fx.tagDmg) addTag(this.dmg, fx.tagDmg[0], fx.tagDmg[1]);
      if (fx.tagRate) addTag(this.rate, fx.tagRate[0], fx.tagRate[1]);
      if (fx.tagRange) addTag(this.range, fx.tagRange[0], fx.tagRange[1]);
      this.killGold += fx.killGold ?? 0;
      this.interestCap += fx.interestCap ?? 0;
      this.spendRefund += fx.spendRefund ?? 0;
      this.spawnShield += fx.spawnShield ?? 0;
      this.enemyHp += fx.enemyHp ?? 0;
      this.vsSlowed += fx.vsSlowed ?? 0;
      this.vsBurning += fx.vsBurning ?? 0;
      this.bossDmg += fx.bossDmg ?? 0;
      this.ignite += fx.ignite ?? 0;
      this.healPerWave += fx.healPerWave ?? 0;
      this.bell += fx.bell ?? 0;
      if (fx.shredTag) this.shredTag = fx.shredTag;
    }
    for (const id of this.owned) {
      for (const tag of BOON_BY_ID.get(id)?.tags ?? []) {
        if (!this.constellations.has(tag) && this.tagCount(tag) >= CONSTELLATION_SIZE) this.constellations.add(tag);
      }
    }
    const c = this.constellations;
    this.pyre = c.has('Flame');
    this.chillOnHit = c.has('Frost');
    if (c.has('Arcane')) addTag(this.rate, null, 0.1);
    if (c.has('Iron')) this.armorPen += 0.15;
    if (c.has('Wild')) {
      addTag(this.dmg, 'Wild', 0.2);
      addTag(this.range, 'Wild', 0.1);
    }
    if (c.has('Holy')) {
      this.healPerWave += 1;
      this.bossDmg += 0.15;
    }
    if (c.has('Gold')) this.bountyMult += HOARD_BOUNTY;
    this.hitHooks = this.ignite > 0 || this.shredTag !== null || this.chillOnHit;
    this.takenHooks = this.vsSlowed > 0 || this.vsBurning > 0 || this.bossDmg > 0;
  }
}

// ---------- offers ----------

/** Rolls up to 3 offers: no duplicates, no owned boons, owned tags weighted +10% each, a pact in the last slot about 1 draft in 3. */
export function rollOffers(s: BoonState, exclude: readonly BoonId[] = []): BoonId[] {
  const rng = s.rng;
  const avail = (pact: boolean): BoonDef[] =>
    BOONS.filter((b) => !!b.pact === pact && !s.owned.includes(b.id) && !exclude.includes(b.id));
  const weight = (b: BoonDef): number => {
    let tagBonus = 0;
    for (const t of b.tags) tagBonus += s.tagCount(t);
    return RARITY_WEIGHT[b.rarity] * (1 + 0.1 * tagBonus);
  };
  const pick = (pool: BoonDef[]): BoonDef | null => {
    if (pool.length === 0) return null;
    let total = 0;
    for (const b of pool) total += weight(b);
    let r = rng.next() * total;
    for (const b of pool) {
      r -= weight(b);
      if (r <= 0) return b;
    }
    return pool[pool.length - 1] ?? null;
  };
  const wantPact = rng.chance(1 / 3);
  const normal = avail(false);
  const out: BoonId[] = [];
  const slots = wantPact ? 2 : 3;
  for (let i = 0; i < slots; i++) {
    const b = pick(normal);
    if (!b) break;
    out.push(b.id);
    normal.splice(normal.indexOf(b), 1);
  }
  const pacts = avail(true);
  if ((wantPact || out.length < 3) && out.length < 3) {
    const p = pick(pacts);
    if (p) out.push(p.id);
  }
  return out;
}

function openDraft(w: World, wave: number): void {
  const s = w.boons;
  const offers = rollOffers(s);
  if (offers.length === 0) return;
  s.draft = { wave, offers, rerolled: false };
  s.draftsOpened++;
}

// ---------- commands (called by World) ----------

export function canRerollBoons(w: World): boolean {
  const d = w.boons.draft;
  return !!d && !d.rerolled && w.gold >= REROLL_COST;
}

export function rerollBoonOffers(w: World): boolean {
  const s = w.boons;
  const d = s.draft;
  if (!d || !canRerollBoons(w)) return false;
  w.gold -= REROLL_COST;
  const next = rollOffers(s, d.offers);
  d.offers = next.length > 0 ? next : rollOffers(s);
  d.rerolled = true;
  return true;
}

export function pickBoonOffer(w: World, id: BoonId): boolean {
  const s = w.boons;
  const d = s.draft;
  const def = BOON_BY_ID.get(id);
  if (!d || !def || !d.offers.includes(id)) return false;
  s.owned.push(id);
  s.recompute();
  const fx = def.fx;
  if (fx.goldNow) w.gold += fx.goldNow;
  if (fx.livesNow) w.lives = Math.max(1, Math.min(w.maxLives, w.lives + fx.livesNow));
  if (fx.debtWaves) s.debtUntil = Math.max(s.debtUntil, w.highestCleared + fx.debtWaves);
  s.draft = null;
  const q = s.queued.shift();
  if (q !== undefined) openDraft(w, q);
  return true;
}

// ---------- engine hooks ----------

export function boonsOnSpend(w: World, cost: number): void {
  const r = w.boons.spendRefund;
  if (r > 0) w.gold += Math.floor(cost * r);
}

export function boonsOnWaveStart(w: World, wave: number): void {
  const s = w.boons;
  if (s.bell > 0) {
    s.bellT = BELL_DELAY;
    s.bellWave = wave;
  }
}

export function boonsTick(w: World, dt: number): void {
  const s = w.boons;
  if (s.bellT > 0 && (s.bellT -= dt) <= 0) {
    const targets: Enemy[] = [];
    for (const e of w.enemies) {
      if (!e.alive) continue;
      targets.push(e);
      targets.sort((a, b) => b.hp - a.hp || a.id - b.id);
      if (targets.length > BELL_TARGETS) targets.length = BELL_TARGETS;
    }
    const dmg = s.bell * hpScale(s.bellWave);
    for (const e of targets) {
      w.emit({ t: 'starfall', x: e.x, y: e.y });
      dealDamage(w, e, dmg, 'true', null);
    }
  }
}

/** Adjusts the wave-clear bonus and interest (debts), heals, and opens a draft every 5 waves and after bosses. */
export function boonsWaveClear(w: World, n: number, bonus: number, interest: number): { bonus: number; interest: number } {
  const s = w.boons;
  if (n <= s.debtUntil) {
    bonus = Math.floor(bonus / 2);
    interest = 0;
  }
  return { bonus, interest };
}

export function boonsAfterWaveClear(w: World, n: number): number {
  const s = w.boons;
  let heal = 0;
  if (s.healPerWave > 0 && w.lives < w.maxLives) {
    heal = Math.min(s.healPerWave, w.maxLives - w.lives);
    w.lives += heal;
  }
  const finalWave = !w.cfg.endless && n >= w.waves.total;
  if (!finalWave && (n % 5 === 0 || w.waves.plan(n).boss)) {
    if (s.draft) s.queued.push(n);
    else openDraft(w, n);
  }
  return heal;
}

export function boonInterestCap(w: World): number {
  return Math.max(0, w.mods.interestCap + w.boons.interestCap);
}

export function boonsOnSpawn(w: World, e: Enemy): void {
  const s = w.boons;
  if (s.enemyHp > 0) e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * (1 + s.enemyHp)));
  if (s.spawnShield > 0) e.shield = Math.max(e.shield, e.maxHp * s.spawnShield);
}

/** Damage-taken multiplier from boons (slowed, burning, boss). */
export function boonDamageTaken(w: World, e: Enemy): number {
  const s = w.boons;
  if (!s.takenHooks) return 1;
  let m = 1;
  if (s.vsSlowed > 0 && (e.slow > 0 || e.frozenT > 0)) m *= 1 + s.vsSlowed;
  if (s.vsBurning > 0 && e.burnT > 0) m *= 1 + s.vsBurning;
  if (s.bossDmg > 0 && e.boss) m *= 1 + s.bossDmg;
  return m;
}

export function boonArmorPen(w: World, type: DamageType): number {
  return type === 'physical' ? w.boons.armorPen : 0;
}

/** Status riders on direct (non-DoT) tower hits. */
export function boonsOnHit(w: World, e: Enemy, src: Tower, amount: number): void {
  const s = w.boons;
  if (!s.hitHooks || !e.alive) return;
  const tags = TOWER_TAGS[src.kind];
  if (s.ignite > 0 && tags.includes('Flame')) applyBurn(e, amount * s.ignite, 3, src);
  if (s.shredTag && tags.includes(s.shredTag)) applyShred(e, 1);
  if (s.chillOnHit) applyChill(e, 0.1, 1, 0);
}

const pyreBuf: Enemy[] = [];

export function boonsOnKill(w: World, e: Enemy, bounty: number): void {
  const s = w.boons;
  let extra = s.killGold;
  if (s.bountyMult > 0) extra += Math.floor(bounty * s.bountyMult);
  if (extra > 0) w.gold += extra;
  if (s.pyre && e.burnT > 0) {
    const r = 48;
    const near = w.queryEnemies(e.x, e.y, r);
    const list = pyreBuf.length === 0 ? pyreBuf : [];
    list.length = 0;
    for (const o of near) if (o.alive && o !== e && Math.hypot(o.x - e.x, o.y - e.y) <= r) list.push(o);
    if (list.length === 0) return;
    w.emit({ t: 'explode', x: e.x, y: e.y, r, fire: true });
    const dmg = e.maxHp * 0.25;
    for (const o of list) dealDamage(w, o, o.boss ? dmg * 0.5 : dmg, 'true', e.burnSrc, 0, false, false);
    list.length = 0;
  }
}
