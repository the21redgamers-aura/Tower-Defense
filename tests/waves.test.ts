import { describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../src/data/difficulty';
import { ENEMIES } from '../src/data/enemies';
import { MAPS } from '../src/data/maps';
import { MUTATORS } from '../src/data/mutators';
import { composeWave, MAX_ENEMIES_PER_WAVE, mutatorsFor } from '../src/engine/waves';
import { DIFFICULTIES } from '../src/types';

describe('wave composer', () => {
  it('is deterministic', () => {
    for (const m of MAPS) {
      for (const n of [1, 5, 12, m.waves]) {
        expect(composeWave(m, 'veteran', n, false)).toEqual(composeWave(m, 'veteran', n, false));
      }
    }
  });

  it('produces valid, bounded waves for every map, difficulty and wave', () => {
    for (const m of MAPS) {
      for (const d of DIFFICULTIES) {
        for (let n = 1; n <= m.waves; n++) {
          const p = composeWave(m, d, n, false);
          expect(p.groups.length, `${m.name} w${n}`).toBeGreaterThan(0);
          let total = 0;
          for (const g of p.groups) {
            expect(ENEMIES[g.kind], g.kind).toBeDefined();
            expect(g.spawn).toBeGreaterThanOrEqual(0);
            expect(g.spawn).toBeLessThan(m.spawns.length);
            const sp = m.spawns[g.spawn];
            // flyers can use anything; ground siege units must use a route on hybrid maps
            if (m.mode === 'road') expect(sp?.kind).toBe('route');
            expect(g.count).toBeGreaterThan(0);
            expect(g.interval).toBeGreaterThan(0);
            expect(Number.isFinite(g.hpMult) && g.hpMult > 0).toBe(true);
            total += g.count;
          }
          expect(total).toBeLessThanOrEqual(MAX_ENEMIES_PER_WAVE);
          for (const mu of p.mutators) expect(MUTATORS[mu]).toBeDefined();
        }
      }
    }
  });

  it('places named bosses on their configured waves', () => {
    for (const m of MAPS) {
      for (const [wave, boss] of Object.entries(m.bosses)) {
        const p = composeWave(m, 'apprentice', Number(wave), false);
        expect(p.boss, `${m.name} wave ${wave}`).toBe(boss);
        expect(p.groups.some((g) => g.kind === boss)).toBe(true);
      }
    }
    const finale = MAPS[5]!;
    expect(composeWave(finale, 'apprentice', finale.waves, false).boss).toBe('dreadlord');
  });

  it('endless waves keep scaling with mutators and periodic bosses', () => {
    const m = MAPS[0]!;
    let bosses = 0;
    for (let n = 1; n <= 120; n++) {
      const p = composeWave(m, 'archmage', n, true);
      if (p.boss) bosses++;
      const total = p.groups.reduce((s, g) => s + g.count, 0);
      expect(total).toBeLessThanOrEqual(MAX_ENEMIES_PER_WAVE);
    }
    expect(bosses).toBeGreaterThanOrEqual(10);
    expect(mutatorsFor(m, 55, true).length).toBe(2);
    expect(mutatorsFor(m, 3, true).length).toBe(0);
  });

  it('harder difficulties bring more pressure', () => {
    expect(DIFFICULTY.archmage.hp).toBeGreaterThan(DIFFICULTY.apprentice.hp);
    expect(DIFFICULTY.archmage.lives).toBeLessThan(DIFFICULTY.apprentice.lives);
    const sum = (d: 'apprentice' | 'archmage'): number => composeWave(MAPS[2]!, d, 10, false).groups.reduce((s, g) => s + g.count * ENEMIES[g.kind].hp * g.hpMult, 0);
    expect(sum('archmage')).toBeGreaterThan(sum('apprentice'));
  });
});
