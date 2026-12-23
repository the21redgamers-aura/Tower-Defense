import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/data/maps';
import { COLS, ROWS } from '../src/engine/constants';
import { botAct, botConfig, makeWorld, runMatch } from './helpers';

describe('determinism', () => {
  it('same seed and inputs give an identical match fingerprint', () => {
    const play = (): string => {
      const w = makeWorld(3, 'veteran', { seed: 77, sandbox: true });
      for (let i = 0; i < 60 * 90; i++) {
        if (i % 30 === 0) botAct(w, i / 30);
        w.tick();
        w.drainEvents();
      }
      return w.fingerprint();
    };
    expect(play()).toBe(play());
  });
});

describe('performance', () => {
  it('ticks 350 enemies with a full defense under 4ms on average', () => {
    for (const mapId of [0, 1]) {
      const w = makeWorld(mapId, 'apprentice', { sandbox: true });
      w.gold = 1e7;
      let built = 0;
      for (let ty = 0; ty < ROWS && built < 22; ty++) {
        for (let tx = 0; tx < COLS && built < 22; tx++) {
          const kinds = ['watchtower', 'mortar', 'frostweaver', 'arcane', 'thornward', 'stormcaller', 'alchemist', 'paladin'] as const;
          const t = w.build(kinds[built % kinds.length]!, tx, ty);
          if (t) {
            built++;
            for (let k = 0; k < 4; k++) w.upgrade(t, t.def.family === 'dual' ? (k < 2 ? 'B' : 'A') : null);
          }
        }
      }
      const kinds = ['goblin', 'orc', 'wraith', 'gargoyle', 'necromancer', 'golem', 'cultist'] as const;
      for (let i = 0; i < 350; i++) {
        w.spawnGroupMember({ kind: kinds[i % kinds.length]!, count: 1, interval: 1, spawn: i % w.map.spawns.length, delay: 0, elite: false, hpMult: 400 }, 10, []);
      }
      w.lives = 1e6;
      for (let i = 0; i < 60; i++) w.tick(); // warm-up
      const N = 300;
      const t0 = performance.now();
      for (let i = 0; i < N; i++) {
        w.tick();
        w.drainEvents();
      }
      const per = (performance.now() - t0) / N;
      expect(w.enemies.filter((e) => e.alive).length).toBeGreaterThan(200);
      expect(per, `${MAPS[mapId]!.name}: ${per.toFixed(2)}ms/tick`).toBeLessThan(4);
    }
  });
});

describe('headless campaign', () => {
  // A scripted bot (greedy placement, focuses upgrades on its best towers, no deliberate lane
  // coverage) must beat the early maps and hold out on the rest. Floors sit a little below what
  // it currently achieves, so this flags balance regressions and sim crashes, not tuning noise.
  const MIN_CLEARED = [12, 15, 18, 14, 14, 9, 16, 18, 20, 9, 10, 9];
  it.each(MAPS.map((m) => [m.id, m.name] as const))('map %i (%s) plays to completion on Apprentice', (id) => {
    botConfig.style = 'focus';
    const w = runMatch(id, 'apprentice');
    botConfig.style = 'even';
    expect(w.state).not.toBe('playing');
    if (id <= 2) expect(w.state).toBe('victory');
    expect(w.highestCleared).toBeGreaterThanOrEqual(MIN_CLEARED[id] ?? 0);
    expect(Number.isFinite(w.gold) && w.gold >= 0).toBe(true);
  });

  it('sandbox runs win every campaign map', () => {
    for (const m of MAPS) {
      const w = runMatch(m.id, 'apprentice', 1800, true);
      expect(w.state, m.name).toBe('victory');
    }
  });

  it('endless mode keeps going past the campaign length', () => {
    const w = makeWorld(0, 'apprentice', { endless: true, sandbox: true });
    let step = 0;
    while (w.state === 'playing' && w.waves.current < 16) {
      if (w.ticks % 30 === 0) botAct(w, step++);
      w.tick();
      w.drainEvents();
    }
    expect(w.state).toBe('playing');
    expect(w.waves.current).toBeGreaterThanOrEqual(16);
  });
});
