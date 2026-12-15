import { COLS, ROWS, TILE } from './constants';
import { dealDamage } from './combat';
import { Blocker, type Enemy, type Tower } from './entities';
import { UNREACHABLE } from './flowfield';
import type { World } from './world';

/** Chooses where a Thornward's guardians stand: nearest walkable path point within range. */
export function computeRally(w: World, t: Tower, range: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const r of w.routes) {
    const n = r.nearest(t.x, t.y);
    if (n.dist <= range - 6 && n.dist < bestD) {
      bestD = n.dist;
      best = { x: n.x, y: n.y };
    }
  }
  if (w.hasFlow) {
    for (let ty = 0; ty < ROWS; ty++)
      for (let tx = 0; tx < COLS; tx++) {
        const i = ty * COLS + tx;
        const d = w.field[i] as number;
        if (d === UNREACHABLE || d === 0 || w.grid.kind(tx, ty) === 'portal') continue;
        const cx = tx * TILE + TILE / 2;
        const cy = ty * TILE + TILE / 2;
        const dist = Math.hypot(cx - t.x, cy - t.y);
        if (dist <= range - 6 && dist < bestD) {
          bestD = dist;
          best = { x: cx, y: cy };
        }
      }
  }
  return best;
}

export function spawnBlocker(w: World, owner: Tower | null, x: number, y: number, hp: number, dmg: number, big: boolean, life: number): Blocker {
  const b = new Blocker();
  b.id = w.nextId++;
  b.x = b.px = x;
  b.y = b.py = y;
  b.hp = b.maxHp = hp;
  b.dmg = dmg;
  b.big = big;
  b.capacity = big ? 6 : 2;
  b.life = life;
  b.owner = owner;
  w.blockers.push(b);
  w.emit({ t: 'summon', x, y });
  return b;
}

export function killBlocker(b: Blocker): void {
  b.alive = false;
  for (const e of b.engaged) if (e.blockedBy === b) e.blockedBy = null;
  b.engaged.length = 0;
}

/** Keeps a Treant Warden's guardian count topped up. */
export function maintainSummons(w: World, t: Tower, dt: number): void {
  const st = t.stats;
  if (st.summonCount <= 0) return;
  for (let i = t.blockers.length - 1; i >= 0; i--) if (!(t.blockers[i] as Blocker).alive) t.blockers.splice(i, 1);
  if (!t.rally || t.blockers.length >= st.summonCount) return;
  t.summonT -= dt;
  if (t.summonT > 0) return;
  t.summonT = st.summonRespawn;
  const idx = t.blockers.length;
  const ang = (idx / Math.max(1, st.summonCount)) * Math.PI * 2;
  const wave = Math.max(1, w.waves.current);
  const hp = st.summonHp * (1 + 0.08 * (wave - 1));
  const b = spawnBlocker(w, t, t.rally.x + Math.cos(ang) * 8, t.rally.y + Math.sin(ang) * 8, hp, st.summonDmg * (1 + 0.06 * (wave - 1)), false, Infinity);
  t.blockers.push(b);
}

const near: Enemy[] = [];

export function updateBlockers(w: World, dt: number): void {
  for (const b of w.blockers) {
    if (!b.alive) continue;
    b.px = b.x;
    b.py = b.y;
    b.anim += dt;
    b.life -= dt;
    if (b.life <= 0 || b.hp <= 0) {
      killBlocker(b);
      continue;
    }
    // prune
    let n = 0;
    for (const e of b.engaged) if (e.alive && e.blockedBy === b) b.engaged[n++] = e;
    b.engaged.length = n;
    if (b.engaged.length < b.capacity) {
      w.queryEnemiesInto(b.x, b.y, b.big ? 30 : 18, near);
      for (const e of near) {
        if (b.engaged.length >= b.capacity) break;
        if (!e.alive || e.flying || e.blockedBy || (e.boss && !b.big)) continue;
        e.blockedBy = b;
        b.engaged.push(e);
      }
    }
    b.atkT -= dt;
    if (b.atkT <= 0 && b.engaged.length > 0) {
      b.atkT = 0.8;
      const target = b.engaged[0] as Enemy;
      dealDamage(w, target, b.dmg, 'physical', b.owner);
      w.emit({ t: 'hit', x: target.x, y: target.y, color: '#8fd16a' });
    }
  }
  let k = 0;
  const arr = w.blockers;
  for (const b of arr) if (b.alive) arr[k++] = b;
  arr.length = k;
}
