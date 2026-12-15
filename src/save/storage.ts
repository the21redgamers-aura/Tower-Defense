import { migrate } from './migrations';
import { defaultSave, validateSave, type SaveV1 } from './schema';

export const SAVE_KEY = 'astralKeep.save.v1';
export const CORRUPT_KEY = 'astralKeep.save.corrupt';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStore implements KeyValueStore {
  private readonly m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, v);
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
}

export function browserStore(): KeyValueStore {
  try {
    const ls = globalThis.localStorage;
    const probe = '__astral_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return new MemoryStore();
  }
}

export function memoryStore(): KeyValueStore {
  return new MemoryStore();
}

export interface LoadResult {
  save: SaveV1;
  recovered: boolean;
}

/** Loads, migrates and validates. Corrupt data is backed up and replaced with safe defaults. */
export function loadSave(store: KeyValueStore): LoadResult {
  let raw: string | null = null;
  try {
    raw = store.getItem(SAVE_KEY);
  } catch {
    return { save: defaultSave(), recovered: true };
  }
  if (raw === null) return { save: defaultSave(), recovered: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    const migrated = migrate(parsed);
    if (!migrated) throw new Error('unmigratable');
    return { save: validateSave(migrated), recovered: false };
  } catch {
    try {
      store.setItem(CORRUPT_KEY, raw);
    } catch {
      /* storage full: nothing else to do */
    }
    return { save: defaultSave(), recovered: true };
  }
}

export function writeSave(store: KeyValueStore, save: SaveV1): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function resetSave(store: KeyValueStore): SaveV1 {
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
  return defaultSave();
}
