import { describe, expect, it } from 'vitest';
import { CAMPAIGNS, campaignMaps, campaignOf, isCampaignFinale, mapNumber } from '../src/data/campaigns';
import { MAPS } from '../src/data/maps';
import { TOWERS } from '../src/data/towers';
import { dealDamage } from '../src/engine/combat';
import type { Enemy } from '../src/engine/entities';
import { BURROW_EVERY, LEY_DMG } from '../src/engine/frontier';
import { Grid } from '../src/engine/grid';
import { applyChill, applyStun, canBeControlled } from '../src/engine/status';
import { fireBolt, towerDamage } from '../src/engine/towers';
import type { World } from '../src/engine/world';
import type { EnemyKind } from '../src/types';
import { makeWorld } from './helpers';

function spawn(w: World, kind: EnemyKind): Enemy {
  w.spawnGroupMember({ kind, count: 1, interval: 1, spawn: 0, delay: 0, elite: false, hpMult: 1 }, 3, []);
  const e = w.enemies[w.enemies.length - 1];
  if (!e) throw new Error('no spawn');
  return e;
}

function ticks(w: World, n: number): void {
  for (let i = 0; i < n; i++) w.tick();
}

describe('campaigns', () => {
  it('splits the maps into two campaigns of six', () => {
    expect(CAMPAIGNS).toHaveLength(2);
    for (const c of CAMPAIGNS) expect(campaignMaps(c.id)).toHaveLength(6);
    expect(campaignOf(0)).toBe(0);
    expect(campaignOf(6)).toBe(1);
    expect(mapNumber(6)).toBe(1);
    expect(mapNumber(11)).toBe(6);
    expect(isCampaignFinale(5)).toBe(true);
    expect(isCampaignFinale(11)).toBe(true);
    expect(isCampaignFinale(8)).toBe(false);
  });

  it('campaign II maps use the new biomes and tiles', () => {
    const biomes = new Set(MAPS.filter((m) => m.campaign === 1).map((m) => m.biome));
    expect([...biomes].sort()).toEqual(['crystal', 'dunes', 'skyreach', 'tundra']);
    const g6 = new Grid(MAPS[6]!);
    expect(g6.tiles.includes('ice')).toBe(true);
    const g10 = new Grid(MAPS[10]!);
    expect(g10.tiles.includes('ley')).toBe(true);
  });
});

describe('frontier foes', () => {
  it('frost trolls regrow health once left alone', () => {
    const w = makeWorld(6);
    const e = spawn(w, 'frosttroll');
    dealDamage(w, e, e.maxHp * 0.5, 'true', null);
    const hurt = e.hp;
    ticks(w, 60); // inside the regrow delay
    expect(e.hp).toBeCloseTo(hurt, 0);
    ticks(w, 120);
    expect(e.hp).toBeGreaterThan(hurt);
  });

  it('burrowers dive and cannot be hit while under the sand', () => {
    const w = makeWorld(8);
    const e = spawn(w, 'burrower');
    for (let i = 0; i < BURROW_EVERY * 2 * 60 && e.burrowT <= 0; i++) w.tick();
    expect(e.burrowT).toBeGreaterThan(0);
    const hp = e.hp;
    expect(dealDamage(w, e, 50, 'physical', null)).toBe(0);
    expect(e.hp).toBe(hp);
  });

  it('bastion beetles shrug off their first three blows', () => {
    const w = makeWorld(8);
    const e = spawn(w, 'beetle');
    const hp = e.hp;
    for (let i = 0; i < 3; i++) dealDamage(w, e, 30, 'physical', null);
    expect(e.hp).toBe(hp);
    expect(e.plates).toBe(0);
    dealDamage(w, e, 30, 'physical', null);
    expect(e.hp).toBeLessThan(hp);
  });

  it('true damage ignores beetle plates', () => {
    const w = makeWorld(8);
    const e = spawn(w, 'beetle');
    const hp = e.hp;
    dealDamage(w, e, 30, 'true', null);
    expect(e.hp).toBeLessThan(hp);
  });

  it('storm harpies cannot be slowed or stunned', () => {
    const w = makeWorld(11);
    const e = spawn(w, 'harpy');
    expect(e.flying).toBe(true);
    expect(canBeControlled(e)).toBe(false);
    applyChill(e, 0.5, 2, 0);
    applyStun(e, 2);
    expect(e.stunT).toBe(0);
  });
});

describe('ley crystals and the Skyhook Ballista', () => {
  it('towers on a ley crystal hit harder', () => {
    const w = makeWorld(10, 'apprentice', { sandbox: true });
    const g = w.grid;
    let ley: [number, number] | null = null;
    let plain: [number, number] | null = null;
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < 22; x++) {
        if (!g.buildable(x, y)) continue;
        if (g.kind(x, y) === 'ley' && !ley) ley = [x, y];
        if (g.kind(x, y) === 'grass' && !plain) plain = [x, y];
      }
    }
    expect(ley && plain).toBeTruthy();
    const a = w.build('arcane', ley![0], ley![1])!;
    const b = w.build('arcane', plain![0], plain![1])!;
    expect(a.ley).toBe(true);
    expect(towerDamage(w, a) / towerDamage(w, b)).toBeCloseTo(LEY_DMG, 5);
  });

  it('is available on every Campaign II map without the skill tree', () => {
    expect(makeWorld(6).mods.unlocked.has('ballista')).toBe(true);
    expect(makeWorld(0).mods.unlocked.has('ballista')).toBe(false);
    expect(TOWERS.ballista.family).toBe('linear');
  });

  it('a bolt skewers every enemy in its line, air included', () => {
    const w = makeWorld(6);
    const t = w.build('ballista', 10, 7);
    expect(t).not.toBeNull();
    const line = (['goblin', 'orc', 'harpy'] as const).map((k, i) => {
      const e = spawn(w, k);
      e.x = t!.x + 50 + i * 25;
      e.y = t!.y - 12;
      e.px = e.x;
      e.py = e.y;
      return e;
    });
    const before = line.map((e) => e.hp);
    w.hash.clear();
    for (const e of line) w.hash.insert(e);
    fireBolt(w, t!, 0, 200, 40, true);
    let hit = 0;
    line.forEach((e, j) => {
      if (!e.alive || e.hp < (before[j] ?? 0)) hit++;
    });
    expect(hit).toBe(3);
  });
});
