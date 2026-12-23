import { describe, expect, it } from 'vitest';
import { FEATS, FEAT_SHARDS_TOTAL, featShards, newFeats, type FeatContext } from '../src/data/feats';
import { spawnEnemy } from '../src/engine/enemies';
import { hasLodgedBolt, lodgeBolt, reactionCounts } from '../src/engine/resonance';
import { chainLightning } from '../src/engine/towers';
import { defaultSave, shardsEarned, validateSave } from '../src/save/schema';
import { makeWorld } from './helpers';

function ctx(o: Partial<FeatContext> = {}): FeatContext {
  return {
    won: false, endless: false, daily: false, purist: false, mapId: 0, difficulty: 'apprentice', lives: 10, maxLives: 20, wave: 3,
    towersBuilt: 12, kindsBuilt: new Set(['watchtower', 'mortar']), kills: 50, reactions: 0, reactionKinds: 0, maxBoltHits: 0,
    champLevel: 0, veteranRank: 0, courierCaught: false, shrinesUsed: 0, leyTowers: 0, bossesSlain: 0, echoesShattered: 0,
    campaignsCleared: [false, false], bestiaryComplete: false, allBossesSlain: false, dailyClears: 0, endlessBest: 0, ...o,
  };
}

const ids = (c: FeatContext, have: string[] = []): string[] => newFeats(have, c).map((f) => f.id);

describe('feats', () => {
  it('have unique ids and positive rewards', () => {
    expect(new Set(FEATS.map((f) => f.id)).size).toBe(FEATS.length);
    for (const f of FEATS) expect(f.shards).toBeGreaterThan(0);
    expect(FEAT_SHARDS_TOTAL).toBe(featShards(FEATS.map((f) => f.id)));
  });

  it('a loss earns nothing on a fresh save', () => {
    expect(ids(ctx())).toEqual([]);
  });

  it('a clean win earns First Light and Flawless, but not twice', () => {
    const c = ctx({ won: true, lives: 20 });
    expect(ids(c)).toEqual(expect.arrayContaining(['firstLight', 'flawless']));
    expect(ids(c, ['firstLight', 'flawless'])).toEqual([]);
  });

  it('constraint wins: one tower kind, few towers, 1 life', () => {
    const got = ids(ctx({ won: true, lives: 1, towersBuilt: 6, kindsBuilt: new Set(['ballista']) }));
    expect(got).toEqual(expect.arrayContaining(['closeCall', 'fewAgainstMany', 'oneTrueTower']));
    expect(got).not.toContain('flawless');
  });

  it('endless runs never count as map wins', () => {
    const got = ids(ctx({ won: true, endless: true, lives: 20, towersBuilt: 3 }));
    expect(got).not.toContain('flawless');
    expect(got).not.toContain('fewAgainstMany');
  });

  it('progress feats come from the save', () => {
    const got = ids(ctx({ campaignsCleared: [true, false], endlessBest: 31, dailyClears: 7 }));
    expect(got).toEqual(expect.arrayContaining(['veilLifted', 'longWatch', 'trialbound']));
    expect(got).not.toContain('starfallSaved');
    expect(got).not.toContain('eternalVigil');
  });

  it('earned feats add shards and survive a save round-trip; junk is dropped', () => {
    const s = defaultSave();
    const before = shardsEarned(s);
    s.records.feats = ['firstLight', 'archmage', 'notAFeat', 'firstLight'];
    const back = validateSave(JSON.parse(JSON.stringify(s)));
    expect(back.records.feats).toEqual(['firstLight', 'archmage']);
    expect(shardsEarned(back)).toBe(before + 3);
  });

  it('older saves without feats load with none', () => {
    const s = defaultSave() as unknown as { records: Record<string, unknown> };
    delete s.records.feats;
    expect(validateSave(s).records.feats).toEqual([]);
  });
});

describe('Lightning Rod', () => {
  it('chain lightning discharges a lodged Ballista bolt into nearby foes', () => {
    const w = makeWorld(0, 'apprentice', { sandbox: true });
    w.gold = 1e7;
    w.floatingNumbers = false;
    const t = w.build('stormcaller', 10, 7) ?? w.towers[0];
    expect(t).toBeTruthy();
    const a = spawnEnemy(w, 'orc', 1, { spawn: 0 });
    const b = spawnEnemy(w, 'gargoyle', 1, { spawn: 0 });
    for (const [e, dx] of [[a, 0], [b, 20]] as const) {
      e.x = e.px = t!.x + 40 + dx;
      e.y = e.py = t!.y;
      e.hp = e.maxHp = 5000;
    }
    w.hash.clear();
    w.hash.insert(a);
    w.hash.insert(b);
    lodgeBolt(w, a);
    expect(hasLodgedBolt(w, a)).toBe(true);
    const bHp = b.hp;
    chainLightning(w, t!, a, 1, 100, false);
    expect(reactionCounts(w).lightningRod).toBe(1);
    expect(hasLodgedBolt(w, a)).toBe(false);
    expect(b.hp).toBeLessThan(bHp);
  });
});

describe('settings', () => {
  it('Auto-Wave defaults off and survives a save round-trip', () => {
    const s = defaultSave();
    expect(s.settings.autoWave).toBe(false);
    s.settings.autoWave = true;
    expect(validateSave(JSON.parse(JSON.stringify(s))).settings.autoWave).toBe(true);
    expect(validateSave({ settings: { autoWave: 'yes' } }).settings.autoWave).toBe(false);
  });
});
