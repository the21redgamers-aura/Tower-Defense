import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/data/maps';
import { SKILL_NODES } from '../src/data/skillTree';
import { migrate } from '../src/save/migrations';
import { canBuySkill, defaultSave, mapUnlocked, sanitizeSkills, shardsAvailable, shardsEarned, skillRank, validateSave } from '../src/save/schema';
import { modifiersFromNodes } from '../src/engine/modifiers';
import { CORRUPT_KEY, SAVE_KEY, loadSave, memoryStore, resetSave, writeSave, type KeyValueStore } from '../src/save/storage';

describe('save system', () => {
  it('round-trips a save through storage', () => {
    const store = memoryStore();
    const s = defaultSave();
    s.maps[0]!.stars.apprentice = 3;
    s.maps[2]!.endlessBest = 42;
    s.skills = ['t_gold1'];
    s.settings.master = 0.33;
    expect(writeSave(store, s)).toBe(true);
    const back = loadSave(store);
    expect(back.recovered).toBe(false);
    expect(back.save).toEqual(s);
  });

  it('recovers from corrupt JSON and backs it up', () => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, '{"version":1,"maps":[{"stars":');
    const r = loadSave(store);
    expect(r.recovered).toBe(true);
    expect(r.save).toEqual(defaultSave());
    expect(store.getItem(CORRUPT_KEY)).toContain('"version":1');
  });

  it('rejects saves from a future version without crashing', () => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 99, maps: [] }));
    const r = loadSave(store);
    expect(r.recovered).toBe(true);
    expect(r.save.version).toBe(1);
  });

  it('validates hostile field values', () => {
    const v = validateSave({
      version: 1,
      skills: ['t_gold1', 'not_a_skill', 7, 't_gold1'],
      maps: [{ stars: { apprentice: 99, veteran: -4, archmage: 'x' }, endlessBest: Infinity }, 'junk'],
      settings: { master: 7, sfx: -1, music: NaN, muted: 'yes', sandbox: 1 },
      seenEpilogue: 'no',
    });
    expect(v.maps).toHaveLength(MAPS.length);
    expect(v.maps[0]!.stars).toEqual({ apprentice: 3, veteran: 0, archmage: 0 });
    expect(Number.isFinite(v.maps[0]!.endlessBest)).toBe(true);
    expect(v.settings.master).toBeLessThanOrEqual(1);
    expect(v.settings.sfx).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(v.settings.music)).toBe(true);
    expect(v.settings.muted).toBe(false);
    expect(v.settings.sandbox).toBe(false);
    expect(v.skills.every((id) => SKILL_NODES.some((n) => n.id === id))).toBe(true);
    expect(new Set(v.skills).size).toBe(v.skills.length);
  });

  it('migrates a v0 prototype save', () => {
    const m = migrate({ stars: [3, 2], skills: [], volume: 0.5 });
    expect(m).not.toBeNull();
    const v = validateSave(m);
    expect(v.maps[0]!.stars.apprentice).toBe(3);
    expect(v.maps[1]!.stars.apprentice).toBe(2);
    expect(v.settings.master).toBe(0.5);
    expect(migrate('garbage')).toBeNull();
    expect(migrate([1, 2])).toBeNull();
  });

  it('survives a storage backend that throws', () => {
    const broken: KeyValueStore = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('denied'); },
    };
    expect(loadSave(broken).save).toEqual(defaultSave());
    expect(writeSave(broken, defaultSave())).toBe(false);
    expect(resetSave(broken)).toEqual(defaultSave());
  });

  it('reset clears stored progress', () => {
    const store = memoryStore();
    const s = defaultSave();
    s.maps[0]!.stars.veteran = 2;
    writeSave(store, s);
    resetSave(store);
    expect(loadSave(store).save).toEqual(defaultSave());
  });
});

describe('progression', () => {
  it('shards come from stars x difficulty and endless records', () => {
    const s = defaultSave();
    expect(shardsEarned(s)).toBe(0);
    s.maps[0]!.stars = { apprentice: 3, veteran: 2, archmage: 1 };
    s.maps[1]!.endlessBest = 25;
    expect(shardsEarned(s)).toBe(3 * 1 + 2 * 2 + 1 * 3 + 2);
  });

  it('buying respects cost and prerequisites; ranks get pricier; respec is free and total', () => {
    const s = defaultSave();
    s.maps[0]!.stars.archmage = 3; // 9 shards
    expect(canBuySkill(s, 't_interest').ok).toBe(false); // needs t_gold1
    expect(canBuySkill(s, 't_gold1')).toMatchObject({ ok: true, cost: 2 });
    s.skills.push('t_gold1');
    expect(skillRank(s, 't_gold1')).toBe(1);
    expect(canBuySkill(s, 't_interest').ok).toBe(true);
    expect(canBuySkill(s, 't_gold1')).toMatchObject({ ok: true, cost: 4 });
    s.skills.push('t_gold1');
    expect(shardsAvailable(s)).toBe(9 - 2 - 4);
    expect(modifiersFromNodes(s.skills, false).startGold).toBe(90);
    s.skills = [];
    expect(shardsAvailable(s)).toBe(9);
  });

  it('caps ranks at the maximum and folds legacy ids into ranks', () => {
    const s = defaultSave();
    s.settings.sandbox = false;
    s.maps.forEach((m) => { m.stars.archmage = 3; });
    const v = validateSave({ ...s, skills: ['t_gold1', 't_gold2', 'g_thorn', 'g_thorn'] });
    expect(skillRank(v, 't_gold1')).toBe(2);
    expect(skillRank(v, 'g_thorn')).toBe(1);
    const maxed = defaultSave();
    maxed.maps.forEach((m) => { m.stars.archmage = 3; });
    for (let i = 0; i < 3; i++) maxed.skills.push('a_range');
    expect(canBuySkill(maxed, 'a_range')).toMatchObject({ ok: false, reason: 'Maxed' });
    expect(modifiersFromNodes(maxed.skills, false).range).toBeCloseTo(1.25);
  });

  it('drops skills whose prerequisites or shards are missing', () => {
    const s = defaultSave();
    s.skills = ['t_interest'];
    s.maps[0]!.stars.archmage = 3;
    expect(sanitizeSkills(s).skills).toEqual([]);
    const poor = defaultSave();
    poor.skills = ['t_gold1'];
    expect(sanitizeSkills(poor).skills).toEqual([]);
  });

  it('maps unlock in order, or all at once in sandbox', () => {
    const s = defaultSave();
    expect(mapUnlocked(s, 0)).toBe(true);
    expect(mapUnlocked(s, 1)).toBe(false);
    s.maps[0]!.stars.apprentice = 1;
    expect(mapUnlocked(s, 1)).toBe(true);
    expect(mapUnlocked(s, 2)).toBe(false);
    s.settings.sandbox = true;
    expect(mapUnlocked(s, 5)).toBe(true);
  });
});
