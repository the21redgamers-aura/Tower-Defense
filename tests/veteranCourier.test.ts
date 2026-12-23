import { describe, expect, it } from 'vitest';
import { spawnEnemy } from '../src/engine/enemies';
import { killEnemy } from '../src/engine/combat';
import { towerDamage } from '../src/engine/towers';
import { VET_DMG, VET_KILLS, vetRank, killsToNextRank } from '../src/engine/veteran';
import { composeWave, GILDED_CHANCE } from '../src/engine/waves';
import { FIXED_DT } from '../src/engine/constants';
import { MAPS } from '../src/data/maps';
import { makeWorld } from './helpers';

describe('veteran towers', () => {
  it('ranks up from kills and adds damage', () => {
    const w = makeWorld(0);
    let tower = null;
    for (let ty = 0; ty < 13 && !tower; ty++) for (let tx = 0; tx < 22 && !tower; tx++) tower = w.canPlace('watchtower', tx, ty).ok ? w.build('watchtower', tx, ty) : null;
    expect(tower).toBeTruthy();
    if (!tower) return;
    const base = towerDamage(w, tower);
    expect(vetRank(tower)).toBe(0);
    expect(killsToNextRank(tower)).toBe(VET_KILLS[0]);
    w.drainEvents();
    for (let i = 0; i < VET_KILLS[0]; i++) killEnemy(w, spawnEnemy(w, 'goblin', 1, {}), tower);
    expect(vetRank(tower)).toBe(1);
    expect(w.drainEvents().some((e) => e.t === 'veteran')).toBe(true);
    expect(towerDamage(w, tower)).toBeCloseTo(base * (1 + VET_DMG), 6);
    tower.kills = 999;
    expect(vetRank(tower)).toBe(3);
    expect(killsToNextRank(tower)).toBeNull();
  });
});

describe('gilded courier', () => {
  it('appears in some waves, deterministically, never on boss waves', () => {
    let found = 0;
    for (const map of MAPS) for (let n = 1; n <= map.waves; n++) {
      const a = composeWave(map, 'apprentice', n, false);
      const b = composeWave(map, 'apprentice', n, false);
      expect(a).toEqual(b);
      const g = a.groups.filter((x) => x.gilded);
      if (n < 3 || a.boss) expect(g.length).toBe(0);
      found += g.length;
    }
    expect(GILDED_CHANCE).toBeGreaterThan(0);
    expect(found).toBeGreaterThan(0);
  });

  it('pays a big bounty and costs no lives when it escapes', () => {
    const w = makeWorld(0);
    const normal = spawnEnemy(w, 'goblin', 5, {});
    const gold = spawnEnemy(w, 'goblin', 5, { gilded: true });
    expect(gold.gilded).toBe(true);
    expect(gold.lives).toBe(0);
    expect(gold.bounty).toBeGreaterThan(normal.bounty * 5);
    expect(gold.maxHp).toBeGreaterThan(normal.maxHp * 3);
    normal.alive = false;
    w.onEnemyGone(normal);
    const lives = w.lives;
    w.drainEvents();
    for (let i = 0; i < Math.round(240 / FIXED_DT) && gold.alive; i++) w.tick();
    expect(gold.alive).toBe(false);
    expect(w.lives).toBe(lives);
    expect(w.drainEvents().some((e) => e.t === 'courierEscaped')).toBe(true);
  });
});
