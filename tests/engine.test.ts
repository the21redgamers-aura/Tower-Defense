import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/data/maps';
import { TOWERS, resolveStats } from '../src/data/towers';
import { dealDamage, mitigate, type MitigationTarget } from '../src/engine/combat';
import { COLS, FIXED_DT, ROWS } from '../src/engine/constants';
import { earlyCallBonus, interestOn, starsFor, waveBonus, xpForLevel } from '../src/engine/economy';
import { Enemy } from '../src/engine/entities';
import { computeFlowField, UNREACHABLE } from '../src/engine/flowfield';
import { Grid } from '../src/engine/grid';
import { FixedLoop } from '../src/engine/loop';
import { Rng } from '../src/engine/rng';
import { applyChill, applyFreeze, applyPoison, applyShred, applyStun, speedFactor, tickStatusTimers } from '../src/engine/status';
import { canAdvancePath, nextUpgrade } from '../src/engine/upgrades';
import { ENEMIES } from '../src/data/enemies';
import { makeWorld } from './helpers';

const target = (o: Partial<MitigationTarget> = {}): MitigationTarget => ({ armor: 0, mr: 0, shred: 0, vuln: 0, boss: false, kind: 'goblin', ...o });

describe('maps', () => {
  it('every map has 13 rows of 22 tiles and a valid keep', () => {
    expect(MAPS).toHaveLength(12);
    for (const m of MAPS) {
      expect(m.tiles).toHaveLength(ROWS);
      for (const row of m.tiles) expect(row).toHaveLength(COLS);
      const g = new Grid(m);
      expect(g.keepTiles).toHaveLength(4);
      expect(g.buildableCount()).toBeGreaterThan(30);
    }
  });

  it('every flow-field spawn can reach the Keep on an empty map', () => {
    for (const m of MAPS) {
      const g = new Grid(m);
      const f = computeFlowField(g, g.keepTiles);
      for (const s of m.spawns) {
        if (s.kind !== 'portal') continue;
        expect(f[g.idx(s.tx, s.ty)], `${m.name} portal ${s.tx},${s.ty}`).not.toBe(UNREACHABLE);
      }
    }
  });
});

describe('anti-block placement', () => {
  it('fuzzed placements never seal a portal off from the Keep', () => {
    let refusals = 0;
    for (const m of MAPS.filter((mm) => mm.mode !== 'road')) {
      for (let seed = 1; seed <= 4; seed++) {
        const w = makeWorld(m.id, 'apprentice', { sandbox: true, seed });
        w.gold = 1e9;
        const rng = new Rng(seed * 977 + m.id);
        for (let i = 0; i < 400; i++) {
          const tx = rng.int(0, COLS - 1);
          const ty = rng.int(0, ROWS - 1);
          const chk = w.canPlace('watchtower', tx, ty);
          if (!chk.ok && chk.reason === 'Cannot block all paths!') refusals++;
          w.build('watchtower', tx, ty);
          for (const p of w.portalTiles) expect(w.field[p]).not.toBe(UNREACHABLE);
        }
      }
    }
    expect(refusals).toBeGreaterThan(0);
  });

  it('road maps are unaffected by the anti-block rule', () => {
    const w = makeWorld(0, 'apprentice', { sandbox: true });
    expect(w.hasFlow).toBe(false);
    let built = 0;
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) if (w.build('watchtower', tx, ty)) built++;
    expect(built).toBeGreaterThan(20);
  });
});

describe('damage formula', () => {
  it('applies armor, shred, armor pen and the 75% cap', () => {
    expect(mitigate(target({ armor: 0.5 }), 100, 'physical', 0, 0)).toBeCloseTo(50);
    expect(mitigate(target({ armor: 0.5, shred: 2 }), 100, 'physical', 0, 0)).toBeCloseTo(70);
    expect(mitigate(target({ armor: 0.5 }), 100, 'physical', 0.2, 0)).toBeCloseTo(70);
    expect(mitigate(target({ armor: 2 }), 100, 'physical', 0, 0)).toBeCloseTo(25);
    expect(mitigate(target({ armor: 0.1, shred: 5 }), 100, 'physical', 0, 0)).toBeCloseTo(100);
  });
  it('magic uses magic resist; holy and true ignore defenses', () => {
    expect(mitigate(target({ mr: 0.4, armor: 0.9 }), 100, 'magic', 0, 0)).toBeCloseTo(60);
    expect(mitigate(target({ mr: 0.9, armor: 0.9 }), 100, 'holy', 0, 0)).toBeCloseTo(100);
    expect(mitigate(target({ mr: 0.9, armor: 0.9 }), 100, 'true', 0, 0)).toBeCloseTo(100);
  });
  it('wraiths take bonus magic/holy; vulnerability and boss damage multiply', () => {
    expect(mitigate(target({ kind: 'wraith' }), 100, 'holy', 0, 0)).toBeCloseTo(150);
    expect(mitigate(target({ kind: 'wraith' }), 100, 'physical', 0, 0)).toBeCloseTo(100);
    expect(mitigate(target({ vuln: 0.2 }), 100, 'true', 0, 0)).toBeCloseTo(120);
    expect(mitigate(target({ boss: true }), 100, 'true', 0, 0.1)).toBeCloseTo(110);
  });
  it('boss shields absorb damage first', () => {
    const w = makeWorld(0);
    w.spawnGroupMember({ kind: 'malakor', count: 1, interval: 1, spawn: 0, delay: 0, elite: false, hpMult: 1 }, 1, []);
    const boss = w.enemies.find((x) => x.alive && x.boss);
    expect(boss).toBeDefined();
    if (!boss) return;
    boss.shield = 50;
    const hp0 = boss.hp;
    dealDamage(w, boss, 30, 'true', null);
    expect(boss.shield).toBeCloseTo(20);
    expect(boss.hp).toBe(hp0);
    dealDamage(w, boss, 30, 'true', null);
    expect(boss.shield).toBe(0);
    expect(boss.hp).toBeCloseTo(hp0 - 10);
  });
});

describe('status effects', () => {
  const fresh = (kind: keyof typeof ENEMIES = 'goblin'): Enemy => {
    const e = new Enemy();
    e.reset(ENEMIES[kind]);
    e.boss = ENEMIES[kind].boss;
    return e;
  };
  it('poison stacks cap at 10', () => {
    const e = fresh();
    for (let i = 0; i < 20; i++) applyPoison(e, 5, 3, 1, null);
    expect(e.poisonStacks).toBe(10);
  });
  it('chill slow caps at 60% and 5 build-up freezes, followed by immunity', () => {
    const e = fresh();
    applyChill(e, 0.9, 2, 0);
    expect(e.slow).toBeCloseTo(0.6);
    let froze = false;
    for (let i = 0; i < 5; i++) froze = applyChill(e, 0.3, 2, 1) || froze;
    expect(froze).toBe(true);
    expect(speedFactor(e)).toBe(0);
    for (let i = 0; i < 60; i++) tickStatusTimers(e, FIXED_DT);
    expect(applyFreeze(e, 1, false)).toBe(false);
  });
  it('bosses are slowed instead of frozen and get reduced stuns', () => {
    const b = fresh('arachna');
    expect(applyFreeze(b, 1, false)).toBe(false);
    expect(b.frozenT).toBe(0);
    expect(b.slow).toBeGreaterThan(0);
    applyStun(b, 2);
    expect(b.stunT).toBeCloseTo(0.5);
  });
  it('shred caps at 5 stacks and expires after 4s', () => {
    const e = fresh();
    applyShred(e, 9);
    expect(e.shred).toBe(5);
    for (let i = 0; i < 4 * 60 + 2; i++) tickStatusTimers(e, FIXED_DT);
    expect(e.shred).toBe(0);
  });
  it('repeated stuns have diminishing returns', () => {
    const e = fresh();
    applyStun(e, 1);
    for (let i = 0; i < 62; i++) tickStatusTimers(e, FIXED_DT);
    applyStun(e, 1);
    expect(e.stunT).toBeCloseTo(0.5);
  });
});

describe('dual-path upgrades', () => {
  it('allows 4-2 and 2-4 but never 3-3', () => {
    expect(canAdvancePath(2, 2, 'A')).toBe(true);
    expect(canAdvancePath(3, 2, 'B')).toBe(false);
    expect(canAdvancePath(2, 3, 'A')).toBe(false);
    expect(canAdvancePath(3, 1, 'B')).toBe(true);
    expect(canAdvancePath(4, 2, 'A')).toBe(false);
    for (let a = 0; a <= 4; a++) {
      for (let b = 0; b <= 4; b++) {
        if (a >= 3 && b >= 3) continue;
        for (const p of ['A', 'B'] as const) {
          if (!canAdvancePath(a, b, p)) continue;
          const na = p === 'A' ? a + 1 : a;
          const nb = p === 'B' ? b + 1 : b;
          expect(na >= 3 && nb >= 3, `${a}-${b} via ${p}`).toBe(false);
          expect(Math.max(na, nb)).toBeLessThanOrEqual(4);
        }
      }
    }
  });
  it('World.upgrade enforces the lock and linear towers reach tier 5', () => {
    const w = makeWorld(1, 'apprentice', { sandbox: true });
    w.gold = 1e6;
    let t = null;
    for (let ty = 0; ty < ROWS && !t; ty++) for (let tx = 0; tx < COLS && !t; tx++) t = w.build('thornward', tx, ty);
    expect(t).not.toBeNull();
    if (!t) return;
    for (let i = 0; i < 6; i++) w.upgrade(t, 'A');
    for (let i = 0; i < 6; i++) w.upgrade(t, 'B');
    expect([t.pathA, t.pathB]).toEqual([4, 2]);
    expect(nextUpgrade(t, 'B')?.allowed).toBe(false);
    let l = null;
    for (let ty = ROWS - 1; ty >= 0 && !l; ty--) for (let tx = COLS - 1; tx >= 0 && !l; tx--) l = w.build('watchtower', tx, ty);
    if (!l) return;
    for (let i = 0; i < 8; i++) w.upgrade(l, null);
    expect(l.tier).toBe(5);
    expect(nextUpgrade(l, null)).toBeNull();
  });
  it('resolved stats stay finite for every tier/path combination', () => {
    for (const def of Object.values(TOWERS)) {
      const combos: [number, number, number][] = def.family === 'linear'
        ? [1, 2, 3, 4, 5].map((t) => [t, 0, 0])
        : [[1, 0, 0], [1, 2, 2], [1, 4, 2], [1, 2, 4], [1, 3, 0], [1, 0, 3]];
      for (const [tier, a, b] of combos) {
        const s = resolveStats(def, tier, a, b);
        for (const [k, v] of Object.entries(s)) if (typeof v === 'number') expect(Number.isFinite(v), `${def.name} ${k}`).toBe(true);
        expect(s.cooldown).toBeGreaterThan(0);
        expect(s.range).toBeGreaterThan(0);
      }
    }
  });
});

describe('economy', () => {
  it('interest is 5% capped at 40', () => {
    expect(interestOn(100)).toBe(5);
    expect(interestOn(10000)).toBe(40);
    expect(interestOn(0)).toBe(0);
  });
  it('stars, wave bonus, early call and champion XP', () => {
    expect(starsFor(20, 20)).toBe(3);
    expect(starsFor(18, 20)).toBe(3);
    expect(starsFor(10, 20)).toBe(2);
    expect(starsFor(1, 20)).toBe(1);
    expect(waveBonus(1)).toBe(35);
    expect(earlyCallBonus(10)).toBe(30);
    expect(earlyCallBonus(0)).toBe(0);
    expect(xpForLevel(1)).toBe(120);
    expect(xpForLevel(4)).toBeCloseTo(960);
  });
});

describe('fixed-step loop', () => {
  it('runs the same number of steps regardless of frame pacing', () => {
    let a = 0;
    let b = 0;
    const la = new FixedLoop(() => a++);
    const lb = new FixedLoop(() => b++);
    for (let i = 0; i < 600; i++) la.advance(1 / 60);
    for (let i = 0; i < 300; i++) lb.advance(1 / 30);
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
    expect(a).toBeGreaterThanOrEqual(599);
  });
  it('speed multiplies steps and huge frame gaps are clamped', () => {
    let n = 0;
    const l = new FixedLoop(() => n++);
    l.speed = 3;
    for (let i = 0; i < 60; i++) l.advance(1 / 60);
    expect(n).toBeGreaterThanOrEqual(178);
    n = 0;
    l.speed = 1;
    l.advance(10);
    expect(n).toBeLessThanOrEqual(12);
  });
});
