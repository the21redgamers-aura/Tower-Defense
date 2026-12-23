import { DIFFICULTY } from '../data/difficulty';
import { featShards } from '../data/feats';
import { MAPS } from '../data/maps';
import { LEGACY_SKILL_IDS, SKILL_BY_ID, SKILL_NODES, maxRank, skillCostUpTo } from '../data/skillTree';
import { DIFFICULTIES, type Difficulty } from '../types';
import { dailyClears, defaultRecords, validateRecords, type Records } from './records';

export const SAVE_VERSION = 1;

export interface MapProgress {
  stars: Record<Difficulty, number>;
  endlessBest: number;
}

export interface Settings {
  master: number;
  sfx: number;
  music: number;
  voice: number;
  muted: boolean;
  floatingText: boolean;
  screenShake: boolean;
  /** Disables flashes, boss slow-motion and screen shake. */
  reduceMotion: boolean;
  sandbox: boolean;
  showBriefings: boolean;
  heraldSubtitles: boolean;
  /** Call the next wave automatically once the field is clear. */
  autoWave: boolean;
}

export interface SaveV1 {
  version: 1;
  skills: string[];
  maps: MapProgress[];
  settings: Settings;
  seenEpilogue: boolean;
  /** Daily Trials, bestiary and per-map personal bests. Absent in older saves (defaults). */
  records: Records;
}

export type SaveData = SaveV1;

export function defaultSettings(): Settings {
  return { master: 0.8, sfx: 0.8, music: 0.5, voice: 0.9, muted: false, floatingText: true, screenShake: true, reduceMotion: false, sandbox: false, showBriefings: true, heraldSubtitles: true, autoWave: false };
}

export function defaultMapProgress(): MapProgress {
  return { stars: { apprentice: 0, veteran: 0, archmage: 0 }, endlessBest: 0 };
}

export function defaultSave(): SaveV1 {
  return { version: 1, skills: [], maps: MAPS.map(() => defaultMapProgress()), settings: defaultSettings(), seenEpilogue: false, records: defaultRecords() };
}

// ---------- runtime validation (never trusts stored data) ----------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, def: number, min: number, max: number, int = false): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  const c = Math.min(max, Math.max(min, v));
  return int ? Math.floor(c) : c;
}

function bool(v: unknown, def: boolean): boolean {
  return typeof v === 'boolean' ? v : def;
}

export function validateSettings(v: unknown): Settings {
  const d = defaultSettings();
  if (!isRecord(v)) return d;
  return {
    master: num(v.master, d.master, 0, 1),
    sfx: num(v.sfx, d.sfx, 0, 1),
    music: num(v.music, d.music, 0, 1),
    voice: num(v.voice, d.voice, 0, 1),
    muted: bool(v.muted, d.muted),
    floatingText: bool(v.floatingText, d.floatingText),
    screenShake: bool(v.screenShake, d.screenShake),
    reduceMotion: bool(v.reduceMotion, d.reduceMotion),
    sandbox: bool(v.sandbox, d.sandbox),
    showBriefings: bool(v.showBriefings, d.showBriefings),
    heraldSubtitles: bool(v.heraldSubtitles, d.heraldSubtitles),
    autoWave: bool(v.autoWave, d.autoWave),
  };
}

function validateMap(v: unknown): MapProgress {
  const d = defaultMapProgress();
  if (!isRecord(v)) return d;
  const stars = isRecord(v.stars) ? v.stars : {};
  const out: MapProgress = { stars: { ...d.stars }, endlessBest: num(v.endlessBest, 0, 0, 100000, true) };
  for (const k of DIFFICULTIES) out.stars[k] = num(stars[k], 0, 0, 3, true);
  return out;
}

/** Coerces arbitrary parsed JSON (already migrated to the latest version) into a valid save. */
export function validateSave(v: unknown): SaveV1 {
  const d = defaultSave();
  if (!isRecord(v)) return d;
  const mapsIn = Array.isArray(v.maps) ? v.maps : [];
  const maps = MAPS.map((_, i) => validateMap(mapsIn[i]));
  const skillsIn = Array.isArray(v.skills) ? v.skills : [];
  // A skill id appears once per rank owned; legacy ids fold into the skill that replaced them.
  const counts = new Map<string, number>();
  for (const raw of skillsIn) {
    if (typeof raw !== 'string') continue;
    const id = LEGACY_SKILL_IDS[raw] ?? raw;
    if (!SKILL_BY_ID.has(id)) continue;
    counts.set(id, Math.min(maxRank(id), (counts.get(id) ?? 0) + 1));
  }
  const skills: string[] = [];
  for (const [id, n] of counts) for (let i = 0; i < n; i++) skills.push(id);
  const save: SaveV1 = { version: 1, skills, maps, settings: validateSettings(v.settings), seenEpilogue: bool(v.seenEpilogue, false), records: validateRecords(v.records) };
  return sanitizeSkills(save);
}

/** Drops skills whose prerequisites are missing, then respecs entirely if spending exceeds earnings. */
export function sanitizeSkills(save: SaveV1): SaveV1 {
  let skills = save.skills;
  let changed = true;
  while (changed) {
    changed = false;
    const set = new Set(skills);
    const next = skills.filter((id) => (SKILL_BY_ID.get(id)?.requires ?? []).every((r) => set.has(r)));
    if (next.length !== skills.length) {
      skills = next;
      changed = true;
    }
  }
  const s: SaveV1 = { ...save, skills };
  if (shardsSpent(s) > shardsEarned(s)) s.skills = [];
  return s;
}

// ---------- derived progression ----------

export function shardsEarned(save: SaveV1): number {
  let n = 0;
  for (const m of save.maps) {
    for (const k of DIFFICULTIES) n += m.stars[k] * DIFFICULTY[k].shardMult;
    n += Math.floor(m.endlessBest / 10);
  }
  n += dailyClears(save.records);
  n += featShards(save.records.feats);
  return n;
}

export function shardsSpent(save: SaveV1): number {
  let n = 0;
  const counts = new Map<string, number>();
  for (const id of save.skills) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, r] of counts) n += skillCostUpTo(id, r);
  return n;
}

export function shardsAvailable(save: SaveV1): number {
  return shardsEarned(save) - shardsSpent(save);
}

export function mapCleared(save: SaveV1, id: number): boolean {
  const m = save.maps[id];
  return !!m && DIFFICULTIES.some((k) => m.stars[k] > 0);
}

export function mapUnlocked(save: SaveV1, id: number): boolean {
  if (id === 0 || save.settings.sandbox) return true;
  return mapCleared(save, id - 1);
}

export function skillRank(save: SaveV1, id: string): number {
  let n = 0;
  for (const s of save.skills) if (s === id) n++;
  return n;
}

/** Can the next rank of this skill be bought? */
export function canBuySkill(save: SaveV1, id: string): { ok: boolean; reason: string; cost: number } {
  const n = SKILL_BY_ID.get(id);
  if (!n) return { ok: false, reason: 'Unknown', cost: 0 };
  const rank = skillRank(save, id);
  const next = n.ranks[rank];
  if (!next) return { ok: false, reason: 'Maxed', cost: 0 };
  const missing = n.requires.filter((r) => !save.skills.includes(r));
  if (missing.length > 0) return { ok: false, reason: `Requires ${missing.map((m) => SKILL_BY_ID.get(m)?.name ?? m).join(', ')}`, cost: next.cost };
  if (shardsAvailable(save) < next.cost) return { ok: false, reason: `Needs ${next.cost} shards`, cost: next.cost };
  return { ok: true, reason: '', cost: next.cost };
}

export const ALL_SKILL_IDS: readonly string[] = SKILL_NODES.map((n) => n.id);
