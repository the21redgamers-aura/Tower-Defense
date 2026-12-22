import { dealDamage } from './combat';
import type { Enemy, Projectile, Zone } from './entities';
import { applyBurn, applyPoison, applyStun } from './status';
import { applyOnHitEffects, launch } from './towers';
import { arrowArmorPen, onSplashHit, onThornHit } from './resonance';
import type { World } from './world';

const near: Enemy[] = [];

function spawnZone(w: World, p: Projectile, kind: 'fire' | 'spore', x: number, y: number, r: number, dur: number, dps: number, stacks: number): void {
  const z = w.zones.acquire();
  if (!z) return;
  z.kind = kind;
  z.x = x;
  z.y = y;
  z.r = r;
  z.t = 0;
  z.dur = dur;
  z.dps = dps;
  z.tick = 0;
  z.stacks = stacks;
  z.src = p.src;
}

function explode(w: World, p: Projectile): void {
  const r = p.splash;
  const st = p.stats;
  w.queryEnemiesInto(p.x, p.y, r + 8, near);
  for (const e of near) {
    if (!e.alive || (e.flying && !p.hitsAir)) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > r + e.radius * 0.5) continue;
    const fall = 1 - 0.5 * Math.min(1, d / Math.max(1, r));
    dealDamage(w, e, p.damage * fall, p.kind === 'meteor' ? 'physical' : p.dmgType, p.src, st.armorPen, p.crit);
    if (!e.alive) continue;
    onSplashHit(w, p, e, p.damage * fall);
    if (!e.alive) continue;
    if (p.kind === 'meteor') {
      applyStun(e, 2);
      applyBurn(e, p.damage * 0.05, 4, p.src);
    } else if (p.kind !== 'starfall') applyOnHitEffects(p, e);
  }
  const fire = p.kind === 'meteor' || (p.kind === 'shell' && st.groundFire > 0);
  w.emit({ t: 'explode', x: p.x, y: p.y, r, fire });
  if (p.kind === 'shell') {
    w.emit({ t: 'shake', amount: st.quakeStun > 0 ? 3 : 1.5 });
    if (st.groundFire > 0) spawnZone(w, p, 'fire', p.x, p.y, Math.max(26, r * 0.7), 3, st.groundFire, 1);
    for (let i = 0; i < st.clusterBomblets; i++) {
      const a = w.rng.range(0, Math.PI * 2);
      const dist = w.rng.range(18, 40);
      const b = launch(w, 'bomblet', p.src, p.x, p.y, null, p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist, p.damage * 0.4, 0.35);
      if (b) {
        b.splash = r * 0.6;
        b.hitsAir = false;
        b.stats = p.stats;
      }
    }
  } else if (p.kind === 'meteor') w.emit({ t: 'shake', amount: 9 });
}

function hitSingle(w: World, p: Projectile, e: Enemy): void {
  const pen = p.kind === 'arrow' && p.dmgType === 'physical' ? arrowArmorPen(w, p.src, e, p.stats.armorPen) : p.stats.armorPen;
  dealDamage(w, e, p.damage, p.dmgType, p.src, pen, p.crit);
  if (p.kind === 'thorn') onThornHit(w, e);
  if (e.alive) applyOnHitEffects(p, e);
  w.emit({ t: 'hit', x: e.x, y: e.y, color: p.kind === 'thorn' ? '#9be36a' : '#f4e7b0' });
  if (p.kind === 'thorn' && p.src) {
    const src = p.src;
    const st = p.stats;
    src.shotCount++;
    if (st.sporeEvery > 0 && src.shotCount % st.sporeEvery === 0) {
      spawnZone(w, p, 'spore', p.x, p.y, st.sporeRadius, 3, st.poisonDps, st.poisonStacks);
    }
  }
}

export function updateProjectiles(w: World, dt: number): void {
  for (const p of w.projectiles.active) {
    if (!p.active) continue;
    p.px = p.x;
    p.py = p.y;
    if (p.kind === 'arrow' || p.kind === 'thorn') {
      const tgt = p.target;
      const valid = tgt !== null && tgt.alive && tgt.id === p.targetId;
      if (valid) {
        p.tx = tgt.x;
        p.ty = tgt.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      const reach = valid ? Math.max(4, tgt.radius * 0.6) : 2;
      if (dist <= step + reach) {
        p.x = p.tx;
        p.y = p.ty;
        if (valid) hitSingle(w, p, tgt);
        p.active = false;
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
      continue;
    }
    p.t += dt;
    const u = Math.min(1, p.t / Math.max(0.001, p.dur));
    p.x = p.sx + (p.tx - p.sx) * u;
    p.y = p.sy + (p.ty - p.sy) * u;
    const arc = p.kind === 'shell' ? 70 : p.kind === 'flask' ? 36 : p.kind === 'bomblet' ? 18 : 0;
    p.z = Math.sin(Math.PI * u) * arc;
    if (u >= 1) {
      explode(w, p);
      p.active = false;
    }
  }
  w.projectiles.sweep();
}

export function updateZones(w: World, dt: number): void {
  for (const z of w.zones.active) {
    if (!z.active) continue;
    z.t += dt;
    if (z.t >= z.dur) {
      z.active = false;
      continue;
    }
    z.tick -= dt;
    if (z.tick > 0) continue;
    z.tick = 0.5;
    tickZone(w, z);
  }
  w.zones.sweep();
}

function tickZone(w: World, z: Zone): void {
  w.queryEnemiesInto(z.x, z.y, z.r, near);
  for (const e of near) {
    if (!e.alive || e.flying) continue;
    if (z.kind === 'fire') applyBurn(e, z.dps, 1, z.src);
    else applyPoison(e, z.dps, 3, z.stacks, z.src);
  }
}
