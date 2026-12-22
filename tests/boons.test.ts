import { describe, expect, it } from 'vitest';
import { BOONS, BOON_BY_ID } from '../src/data/boons';
import { replay } from '../src/engine/advisor';
import { BoonState, rollOffers } from '../src/engine/boons';
import { botAct, makeWorld } from './helpers';

describe('astral boons', () => {
  it('rolls the same offers for the same seed', () => {
    const a = new BoonState(42);
    const b = new BoonState(42);
    for (let i = 0; i < 6; i++) expect(rollOffers(a)).toEqual(rollOffers(b));
  });

  it('never offers duplicates or owned boons', () => {
    const s = new BoonState(7);
    s.owned.push('masonsHymn', 'leyLineTap');
    for (let i = 0; i < 40; i++) {
      const o = rollOffers(s);
      expect(new Set(o).size).toBe(o.length);
      expect(o.length).toBe(3);
      expect(o).not.toContain('masonsHymn');
      for (const id of o) expect(BOON_BY_ID.has(id)).toBe(true);
    }
  });

  it('has unique ids and lights constellations at 3 shared tags', () => {
    expect(new Set(BOONS.map((b) => b.id)).size).toBe(BOONS.length);
    const s = new BoonState(1);
    s.owned.push('rimecallersThread', 'frostboundOath', 'paleLantern');
    s.recompute();
    expect(s.constellations.has('Frost')).toBe(true);
    expect(s.chillOnHit).toBe(true);
    expect(s.range.frostweaver).toBeGreaterThan(1.3);
  });

  it('opens a draft after wave 5 and replays the pick exactly', () => {
    const w = makeWorld(0, 'apprentice', { seed: 99 });
    let step = 0;
    let picked = false;
    while (w.state === 'playing' && w.ticks < 60 * 60 * 12 && !(picked && w.ticks > 60 * 30 + w.log.at(-1)!.tick)) {
      if (w.ticks % 30 === 0) botAct(w, step++);
      const d = w.boons.draft;
      if (d && d.offers[0]) {
        expect(d.wave % 5).toBe(0);
        if (w.gold >= 25) w.rerollBoons();
        picked = w.pickBoon(w.boons.draft!.offers[0]!) || picked;
      }
      if (w.waves.canCallEarly() && w.ticks % 60 === 0 && w.enemies.length === 0 && w.waves.current > 0) w.callNextWave();
      w.tick();
      w.drainEvents();
    }
    expect(picked).toBe(true);
    expect(w.boons.owned.length).toBeGreaterThan(0);
    const r = replay(w, w.log, w.ticks);
    expect(r.boons.owned).toEqual(w.boons.owned);
    expect(r.fingerprint()).toBe(w.fingerprint());
  });
});
