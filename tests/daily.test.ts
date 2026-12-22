import { describe, expect, it } from 'vitest';
import { dailyTrial, lastDays, shareCode } from '../src/data/daily';
import { KEEPER_NOTES } from '../src/data/bestiaryNotes';
import { ENEMIES } from '../src/data/enemies';
import { recordBestiary, recordDaily, recordMapResult, validateRecords } from '../src/save/records';
import { defaultSave, shardsEarned, validateSave } from '../src/save/schema';
import type { EnemyKind } from '../src/types';
import { World } from '../src/engine/world';
import { makeWorld } from './helpers';

describe('daily astral trial', () => {
  it('derives the same trial from the same date', () => {
    expect(dailyTrial('2026-12-22')).toEqual(dailyTrial('2026-12-22'));
    const t = dailyTrial('2026-12-22');
    expect(t.mutators.length).toBe(2);
    expect(t.mutators[0]).not.toBe(t.mutators[1]);
  });

  it('varies across a month of dates', () => {
    const keys = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(dailyTrial(`2026-11-${String(i + 1).padStart(2, '0')}`))));
    expect(keys.size).toBeGreaterThan(20);
  });

  it('lists the last 7 days ending today, and formats share codes', () => {
    const d = lastDays(new Date(2026, 0, 3), 7);
    expect(d).toEqual(['2025-12-28', '2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03']);
    expect(shareCode('2026-12-22', 15, 18)).toBe('AK-20261222-W15-L18');
  });

  it('applies run-wide mutators to every wave', () => {
    const t = dailyTrial('2026-12-22');
    const w = makeWorld(t.mapId, t.difficulty);
    const base = w.waves.plan(1).mutators.length;
    const map = w.map;
    const w2 = new World({ map, difficulty: t.difficulty, endless: false, seed: t.seed, mods: w.mods, extraMutators: t.mutators });
    for (const m of t.mutators) expect(w2.waves.plan(1).mutators).toContain(m);
    expect(w2.waves.plan(1).mutators.length).toBeGreaterThanOrEqual(base);
  });
});

describe('records', () => {
  it('first daily clear grants one shard, once', () => {
    const s = defaultSave();
    const before = shardsEarned(s);
    expect(recordDaily(s.records, '2026-12-22', { won: false, waves: 4, lives: 0 })).toBe(false);
    expect(recordDaily(s.records, '2026-12-22', { won: true, waves: 15, lives: 9 })).toBe(true);
    expect(recordDaily(s.records, '2026-12-22', { won: true, waves: 15, lives: 12 })).toBe(false);
    expect(s.records.daily['2026-12-22']?.lives).toBe(12);
    expect(shardsEarned(s)).toBe(before + 1);
  });

  it('validates untrusted records and survives old saves', () => {
    const old = defaultSave() as unknown as Record<string, unknown>;
    delete old.records;
    expect(validateSave(old).records.maps.length).toBeGreaterThan(0);
    const r = validateRecords({ daily: { 'nope': { won: true }, '2026-01-01': { won: true, waves: -5, lives: 'x' } }, bestiary: { goblin: { kills: 30 }, fake: { kills: 1 } }, maps: [{ bestLives: -1, fastest: 'x', purist: { apprentice: true } }] });
    expect(Object.keys(r.daily)).toEqual(['2026-01-01']);
    expect(r.daily['2026-01-01']).toEqual({ won: true, waves: 0, lives: 0 });
    expect(r.bestiary.goblin).toEqual({ seen: true, kills: 30 });
    expect(r.maps[0]?.bestLives).toBeNull();
    expect(r.maps[0]?.purist.apprentice).toBe(true);
  });

  it('tracks bestiary kills and map bests', () => {
    const s = defaultSave();
    const unlocked = recordBestiary(s.records, ['orc'], new Map<EnemyKind, number>([['goblin', 30]]));
    expect(unlocked).toEqual(['goblin']);
    const base = { mapId: 0, difficulty: 'apprentice' as const, won: true, endless: false, purist: false, time: 600, towersBuilt: 8, wavesCleared: 15, seen: [], kills: new Map() };
    recordMapResult(s.records, { ...base, lives: 10 });
    const news = recordMapResult(s.records, { ...base, lives: 15, time: 500, purist: true });
    expect(news).toContain('Most lives left');
    expect(news).toContain('Purist crown');
  });

  it('has a keeper note for every enemy', () => {
    for (const k of Object.keys(ENEMIES) as EnemyKind[]) expect(KEEPER_NOTES[k]?.length ?? 0).toBeGreaterThan(20);
  });
});
