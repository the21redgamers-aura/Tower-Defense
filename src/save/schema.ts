import { DIFFICULTY } from '../data/difficulty';
import { MAPS } from '../data/maps';
import { SKILL_BY_ID, SKILL_NODES } from '../data/skillTree';
import { DIFFICULTIES, type Difficulty } from '../types';

export const SAVE_VERSION = 1;

export interface MapProgress {
  stars: Record<Difficulty, number>;
  endlessBest: number;
}

export interface Settings {
  master: number;
  sfx: number;
  music: number;
  muted: boolean;
  floatingText: boolean;
  screenShake: boolean;
  sandbox: boolean;
  showBriefings: boolean;
}

export interface SaveV1 {
  version: 1;
  skills: string[];
  maps: MapProgress[];
  settings: Settings;
  seenEpilogue: boolean;
}

export type SaveData = SaveV1;

export function defaultSettings(): Settings {
  return { master: 0.8, sfx: 0.8, music: 0.5, muted: false, floatingText: true, screenShake: true, sandbox: false, showBriefings: true };
}

export function defaultMapProgress(): MapProgress {
  return { stars: { apprentice: 0, veteran: 0, archmage: 0 }, endlessBest: 0 };
}

export function defaultSave(): SaveV1 {
  return { version: 1, skills: [], maps: MAPS.map(() => defaultMapProgress()), settings: defaultSettings(), seenEpilogue: false };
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
    muted: bool(v.muted, d.muted),
    floatingText: bool(v.floatingText, d.floatingText),
    screenShake: bool(v.screenShake, d.screenShake),
    sandbox: bool(v.sandbox, d.sandbox),
    showBriefings: bool(v.showBriefings, d.showBriefings),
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
  const skills = [...new Set(skillsIn.filter((s): s is string => typeof s === 'string' && SKILL_BY_ID.has(s)))];
  const save: SaveV1 = { version: 1, skills, maps, settings: validateSettings(v.settings), seenEpilogue: bool(v.seenEpilogue, false) };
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
  return n;
}

export function shardsSpent(save: SaveV1): number {
  let n = 0;
  for (const id of save.skills) n += SKILL_BY_ID.get(id)?.cost ?? 0;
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

export function canBuySkill(save: SaveV1, id: string): { ok: boolean; reason: string } {
  const n = SKILL_BY_ID.get(id);
  if (!n) return { ok: false, reason: 'Unknown' };
  if (save.skills.includes(id)) return { ok: false, reason: 'Owned' };
  const missing = n.requires.filter((r) => !save.skills.includes(r));
  if (missing.length > 0) return { ok: false, reason: `Requires ${missing.map((m) => SKILL_BY_ID.get(m)?.name ?? m).join(', ')}` };
  if (shardsAvailable(save) < n.cost) return { ok: false, reason: `Needs ${n.cost} shards` };
  return { ok: true, reason: '' };
}

export const ALL_SKILL_IDS: readonly string[] = SKILL_NODES.map((n) => n.id);
