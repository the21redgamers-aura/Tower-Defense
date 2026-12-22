import { describe, expect, it } from 'vitest';
import { SHRINE_CHARGE_TIME } from '../src/engine/shrines';
import { mirrorBlocks } from '../src/engine/newEnemies';
import { spawnEnemy } from '../src/engine/enemies';
import { dealDamage } from '../src/engine/combat';
import { WIND_UP } from '../src/engine/telegraph';
import { replay } from '../src/engine/advisor';
import { FIXED_DT } from '../src/engine/constants';
import { makeWorld } from './helpers';

const advance = (w: ReturnType<typeof makeWorld>, sec: number): void => {
  for (let i = 0; i < Math.round(sec / FIXED_DT); i++) w.tick();
};

describe('moon shrines', () => {
  it('blocks building, charges, and grants a logged, replayable boon', () => {
    const w = makeWorld(0);
    const s = w.shrines.list[0];
    expect(s).toBeDefined();
    if (!s) return;
    expect(w.canPlace('watchtower', s.tx, s.ty).ok).toBe(false);
    expect(w.useShrine(0, 'gold')).toBe(false);
    advance(w, SHRINE_CHARGE_TIME + 0.1);
    expect(w.shrines.ready(0)).toBe(true);
    w.lives = w.maxLives;
    expect(w.useShrine(0, 'life')).toBe(false); // lives already full
    expect(w.useShrine(0, 'slow')).toBe(true);
    expect(w.shrines.slowT).toBeGreaterThan(0);
    expect(w.shrines.ready(0)).toBe(false);
    expect(w.log.at(-1)).toMatchObject({ k: 'shrine', idx: 0, choice: 'slow' });
    const r = replay(w, w.log, w.ticks);
    expect(r.shrines.slowT).toBeCloseTo(w.shrines.slowT, 5);
  });
});

describe('new enemies', () => {
  it('mirror wisp reflects the damage type that hit it first', () => {
    const w = makeWorld(0);
    const e = spawnEnemy(w, 'mirrorwisp', 5, {});
    expect(e).toBeTruthy();
    if (!e) return;
    const hp = e.hp;
    dealDamage(w, e, 10, 'physical', null);
    expect(e.hp).toBeLessThan(hp);
    expect(mirrorBlocks(e, 'physical')).toBe(true);
    const hp2 = e.hp;
    expect(dealDamage(w, e, 10, 'physical', null)).toBe(0);
    dealDamage(w, e, 10, 'magic', null);
    expect(e.hp).toBeLessThan(hp2);
    dealDamage(w, e, 5, 'holy', null);
  });

  it('bosses telegraph before their big abilities', () => {
    const w = makeWorld(2);
    const b = spawnEnemy(w, 'arachna', 10, {});
    if (!b) throw new Error('no boss');
    b.hp = b.maxHp * 0.55; // below the 60% phase line
    let telegraphed = false;
    let fired = false;
    for (let i = 0; i < Math.round((WIND_UP + 0.5) / FIXED_DT); i++) {
      w.tick();
      for (const ev of w.drainEvents()) {
        if (ev.t === 'bossTelegraph') telegraphed = true;
        if (ev.t === 'bossAbility' && ev.name === 'Web Spit') {
          expect(telegraphed).toBe(true);
          fired = true;
        }
      }
    }
    expect(telegraphed).toBe(true);
    expect(fired).toBe(true);
  });
});
