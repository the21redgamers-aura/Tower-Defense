import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/data/enemies';
import { MAPS } from '../src/data/maps';
import { dealDamage, SHELTER_MULT } from '../src/engine/combat';
import { spawnEnemy } from '../src/engine/enemies';
import { WindAbil, startWind } from '../src/engine/telegraph';
import { DRENCH_RATE, towerRate } from '../src/engine/towers';
import { makeWorld } from './helpers';

function setup() {
  const w = makeWorld(3, 'apprentice', { sandbox: true });
  w.gold = 1e7;
  w.floatingNumbers = false;
  const boss = spawnEnemy(w, 'vespera', 22, { spawn: 0 });
  return { w, boss };
}

describe('Vespera, the Drowned Bell', () => {
  it('is the Sunken Abbey finale and a real boss', () => {
    expect(MAPS[3]?.bosses[22]).toBe('vespera');
    expect(ENEMIES.vespera.boss).toBe(true);
    expect(ENEMIES.bellecho.flying).toBe(true);
    expect(ENEMIES.bellecho.summonOnly).toBe(true);
  });

  it('Toll of the Deep drenches nearby towers to half attack speed, then wears off', () => {
    const { w, boss } = setup();
    const t = w.build('watchtower', 10, 7) ?? w.towers[0];
    expect(t).toBeTruthy();
    boss.x = boss.px = t!.x + 40;
    boss.y = boss.py = t!.y;
    const base = towerRate(w, t!);
    boss.abilT = 999;
    boss.abil2T = 999;
    expect(startWind(w, boss, WindAbil.Toll)).toBe(true);
    for (let i = 0; i < 120 && t!.drenchT <= 0; i++) {
      boss.x = boss.px = t!.x + 40;
      boss.y = boss.py = t!.y;
      w.tick();
    }
    expect(t!.drenchT).toBeGreaterThan(5);
    expect(towerRate(w, t!)).toBeCloseTo(base * DRENCH_RATE, 5);
    for (let i = 0; i < 60 * 7; i++) w.tick();
    expect(t!.drenchT).toBe(0);
  });

  it('takes half damage while a Bell Echo lives (Choir\'s Shelter)', () => {
    const { w, boss } = setup();
    boss.abilT = boss.abil2T = 999;
    boss.armor = boss.mr = 0;
    w.tick();
    expect(boss.sheltered).toBe(false);
    const hp0 = boss.hp;
    dealDamage(w, boss, 100, 'true', null);
    const open = hp0 - boss.hp;
    const echo = spawnEnemy(w, 'bellecho', 22, { spawn: 0 });
    w.tick();
    expect(boss.sheltered).toBe(true);
    const hp1 = boss.hp;
    dealDamage(w, boss, 100, 'true', null);
    expect(hp1 - boss.hp).toBeCloseTo(open * SHELTER_MULT, 5);
    echo.alive = false;
    w.tick();
    expect(boss.sheltered).toBe(false);
  });

  it('Requiem calls four echoes once she drops below half health', () => {
    const { w, boss } = setup();
    boss.abilT = boss.abil2T = 999;
    boss.hp = boss.maxHp * 0.45;
    w.tick();
    const echoes = () => w.enemies.filter((e) => e.alive && e.kind === 'bellecho').length;
    expect(echoes()).toBe(4);
    w.tick();
    expect(echoes()).toBe(4);
  });
});

describe('Vespera, the fight', () => {
  it('a shattered echo cracks her through the shelter (Discord)', async () => {
    const { killEnemy, DISCORD_FRAC } = await import('../src/engine/combat');
    const { w, boss } = setup();
    boss.abilT = boss.abil2T = 999;
    const a = spawnEnemy(w, 'bellecho', 22, { spawn: 0 });
    spawnEnemy(w, 'bellecho', 22, { spawn: 0 });
    w.tick();
    expect(boss.sheltered).toBe(true);
    const hp0 = boss.hp;
    killEnemy(w, a, null);
    // not halved by the shelter (boss-damage bonuses may add on top)
    expect(hp0 - boss.hp).toBeGreaterThanOrEqual(boss.maxHp * DISCORD_FRAC - 1e-6);
    expect(boss.sheltered).toBe(true);
  });

  it('marks her Requiem and phases on the boss bar', async () => {
    const { bossMarks } = await import('../src/engine/telegraph');
    const marks = bossMarks('vespera');
    expect(marks.map((m) => m.at).sort()).toEqual([0.3, 0.5, 0.6]);
    expect(marks.find((m) => m.at === 0.5)?.name).toBe('Requiem');
    expect(bossMarks('hollowstar').length).toBe(3);
  });
});
