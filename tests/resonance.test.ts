import { describe, expect, it } from 'vitest';
import { REACTIONS, REACTION_IDS, resonanceHint } from '../src/data/reactions';
import { COLS, ROWS } from '../src/engine/constants';
import { spawnEnemy } from '../src/engine/enemies';
import { Projectile, type Enemy, type Tower } from '../src/engine/entities';
import { arrowArmorPen, markSmite, onSplashHit, onThornHit, reactionCounts, smiteMult, totalReactions } from '../src/engine/resonance';
import { chainLightning } from '../src/engine/towers';
import type { World } from '../src/engine/world';
import type { EnemyKind, TowerKind } from '../src/types';
import { makeWorld, runMatch } from './helpers';

function world(): World {
  const w = makeWorld(0, 'apprentice', { sandbox: true });
  w.gold = 1e7;
  w.floatingNumbers = false;
  return w;
}

function enemyAt(w: World, kind: EnemyKind, x: number, y: number, hp = 1000): Enemy {
  const e = spawnEnemy(w, kind, 1, { spawn: 0 });
  e.x = e.px = x;
  e.y = e.py = y;
  e.hp = e.maxHp = hp;
  return e;
}

function rehash(w: World): void {
  (w as unknown as { rebuildHash(): void }).rebuildHash();
}

function tower(w: World, kind: TowerKind): Tower {
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      if (!w.canPlace(kind, tx, ty).ok) continue;
      const t = w.build(kind, tx, ty);
      if (t) return t;
    }
  throw new Error('no tile');
}

function shell(w: World): Projectile {
  const p = new Projectile();
  p.kind = 'shell';
  p.src = tower(w, 'mortar');
  p.stats = p.src.stats;
  return p;
}

function reactionEvents(w: World): string[] {
  return w.drainEvents().flatMap((ev) => (ev.t === 'reaction' ? [ev.name] : []));
}

describe('resonance data', () => {
  it('every reaction pairs different towers and every tower kind gets an inspector hint', () => {
    for (const id of REACTION_IDS) expect(REACTIONS[id].primers).not.toContain(REACTIONS[id].trigger);
    expect(resonanceHint('frostweaver')).toContain('Mortar (Shatter)');
    expect(resonanceHint('mortar')).toContain('Frostweaver (Shatter)');
    for (const k of ['watchtower', 'mortar', 'frostweaver', 'arcane', 'thornward', 'stormcaller', 'alchemist', 'paladin'] as const) {
      expect(resonanceHint(k).length, k).toBeGreaterThan(0);
    }
  });
});

describe('Shatter (Frozen + Mortar)', () => {
  it('deals +100% of the hit, ends the freeze and bursts onto neighbours', () => {
    const w = world();
    const p = shell(w);
    const a = enemyAt(w, 'goblin', 300, 200);
    const b = enemyAt(w, 'goblin', 320, 200);
    rehash(w);
    a.frozenT = 1;
    w.drainEvents();
    onSplashHit(w, p, a, 50);
    expect(a.hp).toBe(950);
    expect(a.frozenT).toBe(0);
    expect(b.hp).toBeCloseTo(1000 - 50 * 0.35 * 1, 5);
    expect(reactionEvents(w)).toEqual(['SHATTER!']);
    expect(reactionCounts(w).shatter).toBe(1);
    // internal cooldown: refrozen right away, no second shatter
    a.frozenT = 1;
    onSplashHit(w, p, a, 50);
    expect(a.hp).toBe(950);
    expect(reactionCounts(w).shatter).toBe(1);
  });

  it('does nothing to an enemy that is not frozen', () => {
    const w = world();
    const p = shell(w);
    const a = enemyAt(w, 'goblin', 300, 200);
    rehash(w);
    onSplashHit(w, p, a, 50);
    expect(a.hp).toBe(1000);
    expect(totalReactions(w)).toBe(0);
  });
});

describe('Wildfire (Burn + Thornward)', () => {
  it('spreads burn to nearby ground enemies only when the target burns', () => {
    const w = world();
    const a = enemyAt(w, 'goblin', 300, 200);
    const b = enemyAt(w, 'goblin', 320, 200);
    const far = enemyAt(w, 'goblin', 500, 200);
    rehash(w);
    onThornHit(w, a);
    expect(b.burnT).toBe(0);
    a.burnDps = 10;
    a.burnT = 2;
    onThornHit(w, a);
    expect(b.burnDps).toBe(10);
    expect(b.burnT).toBeGreaterThan(0);
    expect(far.burnT).toBe(0);
    expect(reactionCounts(w).wildfire).toBe(1);
  });
});

describe('Conduction (Chill + Stormcaller)', () => {
  const run = (chilled: boolean, chains: number): number => {
    const w = world();
    const t = tower(w, 'stormcaller');
    const es = [0, 1, 2].map((i) => enemyAt(w, 'goblin', 200 + i * 100, 300));
    rehash(w);
    if (chilled) for (const e of es) e.slowT = 2;
    chainLightning(w, t, es[0]!, chains, 10, false);
    return es.filter((e) => e.hp < 1000).length;
  };
  it('chilled enemies extend chain reach and add up to 2 jumps', () => {
    expect(run(false, 3)).toBe(1); // 100px gaps are out of normal reach
    expect(run(true, 1)).toBe(3); // +30% reach and +2 jumps
  });
});

describe('Smite Mark (Paladin + Arcane)', () => {
  it('marked enemies take +25% beam damage and lose half their magic resist', () => {
    const w = world();
    const e = enemyAt(w, 'golem', 300, 200);
    expect(smiteMult(w, e)).toBe(1);
    markSmite(w, e);
    // golem MR 0.5: (1 - 0.25) / (1 - 0.5) * 1.25
    expect(smiteMult(w, e)).toBeCloseTo(1.875, 5);
    expect(reactionCounts(w).smite).toBe(1);
    w.time += 3.1;
    expect(smiteMult(w, e)).toBe(1);
  });
});

describe('Brittle Plate (Shred + Watchtower)', () => {
  it('arrows ignore armor at 3+ shred stacks', () => {
    const w = world();
    const t = tower(w, 'watchtower');
    const m = tower(w, 'mortar');
    const orc = enemyAt(w, 'orc', 300, 200);
    orc.shred = 2;
    expect(arrowArmorPen(w, t, orc, 0)).toBe(0);
    orc.shred = 3;
    expect(arrowArmorPen(w, m, orc, 0)).toBe(0);
    expect(arrowArmorPen(w, t, orc, 0)).toBe(1);
    expect(reactionCounts(w).brittle).toBe(1);
  });
});

describe('resonance in a full match', () => {
  it('mixed builds trigger reactions, deterministically', () => {
    const a = runMatch(3, 'apprentice', 900);
    const b = runMatch(3, 'apprentice', 900);
    expect(totalReactions(a)).toBeGreaterThan(0);
    expect({ ...reactionCounts(a) }).toEqual({ ...reactionCounts(b) });
    expect(a.fingerprint()).toBe(b.fingerprint());
  });
});
