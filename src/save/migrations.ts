import { SAVE_VERSION } from './schema';

type Json = unknown;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * v0 (pre-release prototype): { stars: number[] (Apprentice only), skills?: string[], volume?: number }
 * v1: see SaveV1.
 */
const MIGRATIONS: Record<number, (v: Record<string, unknown>) => Record<string, unknown>> = {
  0: (v) => {
    const stars = Array.isArray(v.stars) ? v.stars : [];
    return {
      version: 1,
      skills: Array.isArray(v.skills) ? v.skills : [],
      maps: stars.map((s) => ({ stars: { apprentice: typeof s === 'number' ? s : 0, veteran: 0, archmage: 0 }, endlessBest: 0 })),
      settings: { master: typeof v.volume === 'number' ? v.volume : 0.8 },
      seenEpilogue: false,
    };
  },
};

/** Walks the migration chain up to SAVE_VERSION. Returns null for unusable or future data. */
export function migrate(raw: Json): Record<string, unknown> | null {
  if (!isRecord(raw)) return null;
  let cur: Record<string, unknown> = raw;
  let ver = typeof cur.version === 'number' && Number.isInteger(cur.version) ? cur.version : 0;
  if (ver > SAVE_VERSION) return null;
  while (ver < SAVE_VERSION) {
    const step = MIGRATIONS[ver];
    if (!step) return null;
    cur = step(cur);
    ver = typeof cur.version === 'number' ? cur.version : ver + 1;
  }
  return cur;
}
