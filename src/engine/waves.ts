import { DIFFICULTY } from '../data/difficulty';
import { ENEMIES, SPAWNABLE_KINDS } from '../data/enemies';
import { MUTATORS, MUTATOR_IDS } from '../data/mutators';
import type { BossKind, Difficulty, EnemyKind, MapDef, MutatorId } from '../types';
import { Rng, hashSeed } from './rng';

export interface SpawnGroup {
  kind: EnemyKind;
  count: number;
  interval: number;
  spawn: number;
  delay: number;
  elite: boolean;
  hpMult: number;
  /** Treasure courier (see GILDED_*). */
  gilded?: boolean;
}

export interface WavePlan {
  n: number;
  groups: SpawnGroup[];
  boss: BossKind | null;
  mutators: MutatorId[];
}

const SIEGE: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['orc', 'golem', 'ogre', 'necromancer', 'arachna', 'malakor', 'dreadlord', 'frosttroll', 'beetle', 'rimeclaw', 'ozhar', 'hollowstar', 'vespera']);
const DEFAULT_INTRO: Partial<Record<EnemyKind, number>> = {
  goblin: 1, dreadhound: 3, orc: 6, wraith: 8, gargoyle: 10, cultist: 12, shaman: 13, necromancer: 14, golem: 16, ogre: 18, mirrorwisp: 15, lanternbearer: 17,
};
const BOSS_ROTATION: readonly BossKind[] = ['arachna', 'vespera', 'malakor', 'dreadlord'];
const BOSS_ROTATION_II: readonly BossKind[] = ['rimeclaw', 'ozhar', 'hollowstar'];
export const MAX_ENEMIES_PER_WAVE = 260;

export function introWave(map: MapDef, diff: Difficulty, kind: EnemyKind, endless: boolean): number {
  const authored = map.intro[kind];
  const fallback = DEFAULT_INTRO[kind] ?? Infinity;
  let base = authored ?? (endless ? fallback + map.waves : Infinity);
  if (endless) base = Math.min(base, fallback + 4);
  return Math.max(1, Math.round(base * DIFFICULTY[diff].introShift));
}

export function waveBudget(n: number, diff: Difficulty, map: MapDef): number {
  let b = 5 + 2.6 * n + 0.11 * n * n;
  if (n > 30) b = Math.min(b, 240 + 2 * n);
  return b * DIFFICULTY[diff].budget * map.budgetMult;
}

export function mutatorsFor(map: MapDef, n: number, endless: boolean): MutatorId[] {
  if (!endless || n <= 5) return [];
  const block = Math.floor((n - 1) / 5);
  const rng = new Rng(hashSeed('mut', map.id, block));
  const first = rng.pick(MUTATOR_IDS);
  if (n <= 50) return [first];
  let second = rng.pick(MUTATOR_IDS);
  if (second === first) second = MUTATOR_IDS[(MUTATOR_IDS.indexOf(first) + 1) % MUTATOR_IDS.length] as MutatorId;
  return [first, second];
}

function compatibleSpawns(map: MapDef, kind: EnemyKind): number[] {
  const all = map.spawns.map((_, i) => i);
  if (ENEMIES[kind].flying) return all;
  const routes = all.filter((i) => map.spawns[i]?.kind === 'route');
  const portals = all.filter((i) => map.spawns[i]?.kind === 'portal');
  if (map.mode === 'road') return routes;
  if (map.mode === 'open') return portals;
  const pref = SIEGE.has(kind) ? routes : portals;
  return pref.length > 0 ? pref : all;
}

/** Chance per eligible wave that a Gilded Courier joins it. */
export const GILDED_CHANCE = 0.3;

/** Deterministic wave composition. Same (map, difficulty, n, endless) always yields the same plan. */
export function composeWave(map: MapDef, diff: Difficulty, n: number, endless: boolean, extraMutators: readonly MutatorId[] = []): WavePlan {
  const rng = new Rng(hashSeed('wave', map.id, diff, n, endless ? 1 : 0));
  const mutators = mutatorsFor(map, n, endless);
  // Run-wide mutators (e.g. a Daily Trial) stack on top of the wave's own, without duplicates.
  for (const m of extraMutators) if (!mutators.includes(m)) mutators.push(m);
  const mut = mutators.map((m) => MUTATORS[m]);
  const hpMult = mut.reduce((a, m) => a * m.hpMult, 1);
  const countMult = mut.reduce((a, m) => a * m.countMult, 1);
  const favored = new Set<EnemyKind>(mut.flatMap((m) => [...m.favored]));

  let boss: BossKind | null = map.bosses[n] ?? null;
  const rotation = map.campaign === 1 ? BOSS_ROTATION_II : BOSS_ROTATION;
  if (endless && !boss && n % 10 === 0) boss = rotation[(n / 10 - 1) % rotation.length] as BossKind;
  const bossRush = mutators.includes('bossRush');

  let budget = waveBudget(n, diff, map);
  const groups: SpawnGroup[] = [];
  const spacingMult = n > 15 ? 0.85 : 1;
  const openish = map.mode !== 'road';
  const spawnCursor = new Map<EnemyKind, number>();
  const nextSpawn = (kind: EnemyKind): number => {
    const opts = compatibleSpawns(map, kind);
    if (opts.length === 0) return 0;
    const c = spawnCursor.get(kind) ?? rng.int(0, opts.length - 1);
    spawnCursor.set(kind, c + 1);
    return opts[c % opts.length] as number;
  };

  if (boss) {
    budget *= 0.5;
    // Mid-campaign bosses (not the map's final wave) arrive at 75% strength.
    const bossHp = !endless && n < map.waves ? 0.75 : 1;
    groups.push({ kind: boss, count: 1, interval: 1, spawn: nextSpawn(boss), delay: 4, elite: false, hpMult: bossHp });
  }
  if (bossRush) {
    const extra = rotation[n % rotation.length] as BossKind;
    groups.push({ kind: extra, count: 1, interval: 1, spawn: nextSpawn(extra), delay: 6, elite: false, hpMult: 0.6 });
  }

  const avail = SPAWNABLE_KINDS.filter((k) => introWave(map, diff, k, endless) <= n);
  if (avail.length === 0) avail.push('goblin');
  const featured = avail.filter((k) => introWave(map, diff, k, endless) === n && k !== 'goblin');
  const numGroups = Math.min(avail.length, Math.max(featured.length, Math.min(4, 1 + Math.floor(n / 4))));
  const chosen: EnemyKind[] = [...featured];
  const pool = avail.filter((k) => !chosen.includes(k));
  while (chosen.length < numGroups && pool.length > 0) {
    const weights = pool.map((k) => {
      let wgt = 1 + (introWave(map, diff, k, endless) / n) * 2;
      if (k === 'goblin' && n > 8) wgt *= 0.6;
      if (favored.has(k)) wgt *= 4;
      return wgt;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rng.next() * total;
    let idx = 0;
    for (; idx < weights.length - 1; idx++) {
      r -= weights[idx] as number;
      if (r <= 0) break;
    }
    chosen.push(pool.splice(idx, 1)[0] as EnemyKind);
  }

  const featuredShare = featured.length > 0 && n > 1 ? 0.45 / featured.length : 0;
  const restCount = chosen.length - featured.length;
  const restShare = restCount > 0 ? (1 - featuredShare * featured.length) / restCount : 0;
  let total = 0;
  chosen.forEach((kind, i) => {
    const def = ENEMIES[kind];
    const share = featured.includes(kind) ? (featuredShare || 1 / chosen.length) : restShare;
    let count = Math.max(1, Math.round((share * budget * countMult) / def.threat));
    count = Math.min(60, count);
    if (total + count > MAX_ENEMIES_PER_WAVE) count = Math.max(1, MAX_ENEMIES_PER_WAVE - total);
    total += count;
    const delay = i * (openish ? 1.6 : 3);
    // Split big groups across two spawns on multi-spawn maps for a proper fan-out.
    const spawns = compatibleSpawns(map, kind);
    if (count >= 8 && spawns.length > 1) {
      const half = Math.ceil(count / 2);
      groups.push({ kind, count: half, interval: def.spacing * spacingMult, spawn: nextSpawn(kind), delay, elite: false, hpMult });
      groups.push({ kind, count: count - half, interval: def.spacing * spacingMult, spawn: nextSpawn(kind), delay: delay + 0.5, elite: false, hpMult });
    } else {
      groups.push({ kind, count, interval: def.spacing * spacingMult, spawn: nextSpawn(kind), delay, elite: false, hpMult });
    }
  });

  const eliteWave = map.eliteWaves.includes(n) || (diff === 'archmage' && n % 5 === 0) || (endless && n > map.waves && n % 5 === 0);
  if (eliteWave) {
    const strongest = [...avail].sort((a, b) => ENEMIES[b].threat - ENEMIES[a].threat)[0] ?? 'goblin';
    const count = 1 + Math.floor(n / 10);
    groups.push({ kind: strongest, count, interval: 2, spawn: nextSpawn(strongest), delay: groups.length * 1.5 + 2, elite: true, hpMult });
  }
  // Gilded Courier: now and then a goblin dashes through with a sack of gold. Rolled last so it
  // never changes the rest of the wave. Never on boss waves.
  if (n >= 3 && !boss && rng.next() < GILDED_CHANCE) {
    groups.push({ kind: 'goblin', count: 1, interval: 1, spawn: nextSpawn('goblin'), delay: 4 + rng.next() * 6, elite: false, hpMult, gilded: true });
  }
  return { n, groups, boss, mutators };
}

export function previewCounts(plan: WavePlan): { kind: EnemyKind; count: number; elite: boolean; gilded: boolean }[] {
  const map = new Map<string, { kind: EnemyKind; count: number; elite: boolean; gilded: boolean }>();
  for (const g of plan.groups) {
    const key = g.kind + (g.elite ? '*' : '') + (g.gilded ? '$' : '');
    const cur = map.get(key);
    if (cur) cur.count += g.count;
    else map.set(key, { kind: g.kind, count: g.count, elite: g.elite, gilded: !!g.gilded });
  }
  return [...map.values()];
}

interface RunningGroup {
  g: SpawnGroup;
  left: number;
  t: number;
}

interface RunningWave {
  plan: WavePlan;
  groups: RunningGroup[];
}

export interface WaveHost {
  spawnGroupMember(g: SpawnGroup, wave: number, mutators: readonly MutatorId[]): void;
  onWaveLaunched(plan: WavePlan): void;
}

/** Drives wave timing: countdowns, concurrent waves, per-wave alive tracking. */
export class WaveManager {
  next = 1;
  countdown: number;
  counting = true;
  readonly running: RunningWave[] = [];
  readonly alive: number[] = [];
  readonly spawnDone: boolean[] = [];
  readonly cleared: boolean[] = [];
  private readonly plans = new Map<number, WavePlan>();

  constructor(
    private readonly map: MapDef,
    private readonly diff: Difficulty,
    readonly endless: boolean,
    readonly gap: number,
    firstDelay: number,
    private readonly extraMutators: readonly MutatorId[] = [],
  ) {
    this.countdown = firstDelay;
  }

  get total(): number {
    return this.endless ? Infinity : this.map.waves;
  }

  /** Highest wave launched so far (0 before the first). */
  get current(): number {
    return this.next - 1;
  }

  get allLaunched(): boolean {
    return this.next > this.total;
  }

  plan(n: number): WavePlan {
    let p = this.plans.get(n);
    if (!p) {
      p = composeWave(this.map, this.diff, n, this.endless, this.extraMutators);
      this.plans.set(n, p);
      if (this.plans.size > 64) {
        const firstKey = this.plans.keys().next().value;
        if (firstKey !== undefined && firstKey !== n) this.plans.delete(firstKey);
      }
    }
    return p;
  }

  canCallEarly(): boolean {
    return this.counting && !this.allLaunched;
  }

  onSpawn(wave: number): void {
    this.alive[wave] = (this.alive[wave] ?? 0) + 1;
  }

  onGone(wave: number): void {
    this.alive[wave] = Math.max(0, (this.alive[wave] ?? 0) - 1);
  }

  launch(host: WaveHost): void {
    if (this.allLaunched) return;
    const plan = this.plan(this.next);
    this.running.push({ plan, groups: plan.groups.map((g) => ({ g, left: g.count, t: g.delay })) });
    this.alive[plan.n] = this.alive[plan.n] ?? 0;
    this.spawnDone[plan.n] = false;
    this.next++;
    this.counting = false;
    host.onWaveLaunched(plan);
  }

  update(dt: number, host: WaveHost): void {
    if (this.counting && !this.allLaunched) {
      this.countdown -= dt;
      if (this.countdown <= 0) this.launch(host);
    }
    for (let i = this.running.length - 1; i >= 0; i--) {
      const rw = this.running[i] as RunningWave;
      let pending = false;
      for (const rg of rw.groups) {
        if (rg.left <= 0) continue;
        rg.t -= dt;
        while (rg.left > 0 && rg.t <= 0) {
          host.spawnGroupMember(rg.g, rw.plan.n, rw.plan.mutators);
          rg.left--;
          rg.t += rg.g.interval;
        }
        if (rg.left > 0) pending = true;
      }
      if (!pending) {
        this.spawnDone[rw.plan.n] = true;
        this.running.splice(i, 1);
        if (!this.allLaunched && !this.counting && this.running.length === 0) {
          this.counting = true;
          this.countdown = this.gap;
        }
      }
    }
  }

  /** Waves whose spawning finished and whose enemies are all gone, not yet rewarded. */
  collectCleared(): number[] {
    const out: number[] = [];
    for (let n = 1; n < this.next; n++) {
      if (this.cleared[n] || !this.spawnDone[n] || (this.alive[n] ?? 0) > 0) continue;
      this.cleared[n] = true;
      out.push(n);
    }
    return out;
  }
}
