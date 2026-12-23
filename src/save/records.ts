import { isDateKey } from '../data/daily';
import { ENEMIES } from '../data/enemies';
import { FEAT_BY_ID } from '../data/feats';
import { MAPS } from '../data/maps';
import { DIFFICULTIES, type Difficulty, type EnemyKind } from '../types';

/** Personal bests on one map (campaign wins only; Daily Trials keep their own records). */
export interface MapRecord {
  /** Most lives left in a win, or null before the first win. */
  bestLives: number | null;
  /** Fastest win in in-game seconds. */
  fastest: number | null;
  /** Fewest towers built during a win. */
  fewestTowers: number | null;
  /** Purist crowns: won without the skill tree and without selling. */
  purist: Record<Difficulty, boolean>;
}

/** Best result for one Daily Trial date. */
export interface DailyResult {
  won: boolean;
  waves: number;
  lives: number;
}

export interface BestiaryEntry {
  seen: boolean;
  kills: number;
}

export interface Records {
  maps: MapRecord[];
  /** Daily Trial bests by local date (YYYY-MM-DD). Each won date is worth +1 Astral Shard. */
  daily: Record<string, DailyResult>;
  bestiary: Partial<Record<EnemyKind, BestiaryEntry>>;
  /** Ids of earned Feats, in the order they were earned. */
  feats: string[];
}

export const KEEPER_NOTE_KILLS = 25;
const MAX_DAILY_ENTRIES = 4000;

export function defaultMapRecord(): MapRecord {
  return { bestLives: null, fastest: null, fewestTowers: null, purist: { apprentice: false, veteran: false, archmage: false } };
}

export function defaultRecords(): Records {
  return { maps: MAPS.map(() => defaultMapRecord()), daily: {}, bestiary: {}, feats: [] };
}

// ---------- validation ----------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function int(v: unknown, def: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  return Math.floor(Math.min(max, Math.max(min, v)));
}

function optNum(v: unknown, min: number, max: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) return null;
  return Math.min(max, v);
}

function validateMapRecord(v: unknown): MapRecord {
  const d = defaultMapRecord();
  if (!isRecord(v)) return d;
  const p = isRecord(v.purist) ? v.purist : {};
  for (const k of DIFFICULTIES) d.purist[k] = p[k] === true;
  d.bestLives = optNum(v.bestLives, 0, 10000);
  d.fastest = optNum(v.fastest, 0, 1e7);
  const ft = optNum(v.fewestTowers, 0, 10000);
  d.fewestTowers = ft === null ? null : Math.floor(ft);
  if (d.bestLives !== null) d.bestLives = Math.floor(d.bestLives);
  return d;
}

/** Coerces untrusted data into valid records; missing data (older saves) yields defaults. */
export function validateRecords(v: unknown): Records {
  const out = defaultRecords();
  if (!isRecord(v)) return out;
  const maps = Array.isArray(v.maps) ? v.maps : [];
  out.maps = MAPS.map((_, i) => validateMapRecord(maps[i]));
  if (isRecord(v.daily)) {
    let n = 0;
    for (const [date, r] of Object.entries(v.daily)) {
      if (n >= MAX_DAILY_ENTRIES) break;
      if (!isDateKey(date) || !isRecord(r)) continue;
      out.daily[date] = { won: r.won === true, waves: int(r.waves, 0, 0, 1000), lives: int(r.lives, 0, 0, 10000) };
      n++;
    }
  }
  if (isRecord(v.bestiary)) {
    for (const k of Object.keys(ENEMIES) as EnemyKind[]) {
      const e = v.bestiary[k];
      if (!isRecord(e)) continue;
      const kills = int(e.kills, 0, 0, 1e9);
      out.bestiary[k] = { seen: e.seen === true || kills > 0, kills };
    }
  }
  if (Array.isArray(v.feats)) {
    const seen = new Set<string>();
    for (const id of v.feats) if (typeof id === 'string' && FEAT_BY_ID.has(id) && !seen.has(id)) seen.add(id);
    out.feats = [...seen];
  }
  return out;
}

// ---------- derived ----------

export function dailyClears(r: Records): number {
  let n = 0;
  for (const d of Object.values(r.daily)) if (d.won) n++;
  return n;
}

/** Share of the bestiary filled in: each kind counts half for being seen and half for its Keeper's note. */
export function bestiaryCompletion(r: Records): number {
  const kinds = Object.keys(ENEMIES) as EnemyKind[];
  let pts = 0;
  for (const k of kinds) {
    const e = r.bestiary[k];
    if (!e) continue;
    if (e.seen) pts += 0.5;
    if (e.kills >= KEEPER_NOTE_KILLS) pts += 0.5;
  }
  return kinds.length === 0 ? 0 : pts / kinds.length;
}

// ---------- recording ----------

export interface MatchSummary {
  mapId: number;
  difficulty: Difficulty;
  won: boolean;
  endless: boolean;
  purist: boolean;
  lives: number;
  time: number;
  towersBuilt: number;
  wavesCleared: number;
  seen: Iterable<EnemyKind>;
  kills: ReadonlyMap<EnemyKind, number>;
}

/** Merges bestiary sightings and kills. Returns kinds whose Keeper's note was just unlocked. */
export function recordBestiary(r: Records, seen: Iterable<EnemyKind>, kills: ReadonlyMap<EnemyKind, number>): EnemyKind[] {
  const unlocked: EnemyKind[] = [];
  const entry = (k: EnemyKind): BestiaryEntry => (r.bestiary[k] ??= { seen: false, kills: 0 });
  for (const k of seen) entry(k).seen = true;
  for (const [k, n] of kills) {
    if (n <= 0) continue;
    const e = entry(k);
    const before = e.kills;
    e.seen = true;
    e.kills += n;
    if (before < KEEPER_NOTE_KILLS && e.kills >= KEEPER_NOTE_KILLS) unlocked.push(k);
  }
  return unlocked;
}

/** Updates per-map personal bests after a campaign/endless match. Returns labels of new records. */
export function recordMapResult(r: Records, s: MatchSummary): string[] {
  const m = (r.maps[s.mapId] ??= defaultMapRecord());
  const news: string[] = [];
  if (!s.won || s.endless) return news;
  if (m.bestLives === null || s.lives > m.bestLives) {
    if (m.bestLives !== null) news.push('Most lives left');
    m.bestLives = s.lives;
  }
  if (m.fastest === null || s.time < m.fastest) {
    if (m.fastest !== null) news.push('Fastest clear');
    m.fastest = s.time;
  }
  if (m.fewestTowers === null || s.towersBuilt < m.fewestTowers) {
    if (m.fewestTowers !== null) news.push('Fewest towers');
    m.fewestTowers = s.towersBuilt;
  }
  if (s.purist && !m.purist[s.difficulty]) {
    m.purist[s.difficulty] = true;
    news.push('Purist crown');
  }
  return news;
}

/** Keeps the best result for a date (a win beats a loss, then more waves, then more lives). Returns true on first clear. */
export function recordDaily(r: Records, date: string, res: DailyResult): boolean {
  const cur = r.daily[date];
  const firstClear = res.won && !cur?.won;
  const better = !cur
    || (res.won && !cur.won)
    || (res.won === cur.won && (res.waves > cur.waves || (res.waves === cur.waves && res.lives > cur.lives)));
  if (better) r.daily[date] = { ...res };
  return firstClear;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
