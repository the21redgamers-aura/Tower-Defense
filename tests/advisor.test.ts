import { describe, expect, it } from 'vitest';
import { adviseNow, replay } from '../src/engine/advisor';
import { makeWorld } from './helpers';

describe('battle advisor', () => {
  it('replays a match from its command log exactly', () => {
    const w = makeWorld(0, 'apprentice', { seed: 77 });
    for (let i = 0; i < 200; i++) w.tick();
    w.build('watchtower', 5, 5) ?? w.build('watchtower', 8, 3);
    for (let i = 0; i < 600; i++) w.tick();
    w.callNextWave();
    for (let i = 0; i < 900; i++) w.tick();
    const t = w.towers[0];
    if (t) w.upgrade(t, null);
    for (let i = 0; i < 300; i++) w.tick();
    const r = replay(w, w.log, w.ticks);
    expect(r.ticks).toBe(w.ticks);
    expect(r.fingerprint()).toBe(w.fingerprint());
  });

  it('recommends building a defense at the start of a map', () => {
    const w = makeWorld(0, 'apprentice', { seed: 5 });
    for (let i = 0; i < 60; i++) w.tick();
    const t0 = performance.now();
    const hint = adviseNow(w);
    const ms = performance.now() - t0;
    expect(hint.approximate).toBe(false);
    expect(hint.action).toBe('build');
    expect(hint.cmd).not.toBeNull();
    expect(ms).toBeLessThan(15000);
    // The advice must be legal in the live match.
    if (hint.cmd) expect(w.apply({ ...hint.cmd, tick: w.ticks })).toBe(true);
  });
});
