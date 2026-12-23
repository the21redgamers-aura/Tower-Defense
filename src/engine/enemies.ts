import { ENEMIES } from '../data/enemies';
import type { BossKind, EnemyKind } from '../types';
import { dealDamage } from './combat';
import { COLS, ROWS, TILE } from './constants';
import { Enemy } from './entities';
import { bestNeighbor, UNREACHABLE } from './flowfield';
import { bountyScale, hpScale, speedScale } from './economy';
import { initFrontier, ICE_SPEED, startBurrow, tickFrontier } from './frontier';
import { applyLanternAuras, tickMirror } from './newEnemies';
import { speedFactor, tickStatusTimers } from './status';
import { PHASE_ABIL, WindAbil, crossedPhase, startWind, tickWind } from './telegraph';
import type { World } from './world';

export interface SpawnOpts {
  spawn?: number;
  from?: Enemy;
  offset?: number;
  elite?: boolean;
  gilded?: boolean;
  hpMult?: number;
  speedMult?: number;
  armorAdd?: number;
}

const tmp = { x: 0, y: 0, nx: 0, ny: 0 };

export function spawnEnemy(w: World, kind: EnemyKind, wave: number, opts: SpawnOpts): Enemy {
  const def = ENEMIES[kind];
  const e = w.enemyFree.pop() ?? new Enemy();
  e.reset(def);
  e.id = w.nextId++;
  e.wave = wave;
  e.elite = !!opts.elite;
  const diff = w.diff;
  let hp = def.hp * hpScale(wave) * diff.hp * (opts.hpMult ?? 1);
  if (e.elite) hp *= 2 * diff.eliteHp;
  if (def.boss) hp *= diff.eliteHp;
  e.maxHp = e.hp = Math.max(1, Math.round(hp));
  e.baseSpeed = def.speed * TILE * (def.boss ? 1 : speedScale(wave)) * diff.speed * (opts.speedMult ?? 1);
  e.armor = Math.min(0.75, def.armor + (opts.armorAdd ?? 0));
  e.mr = def.magicResist;
  // Maps with fewer (but richer) enemies pay proportionally more per kill.
  e.bounty = def.bounty * bountyScale(wave) * diff.goldMult * (e.elite ? 2 : 1) * Math.pow(1 / w.map.budgetMult, 0.6);
  e.lives = def.lives;
  if (e.elite) e.radius = Math.round(def.radius * 1.2);
  if (opts.gilded) {
    // Treasure courier: tough and quick, pays a fortune, and slips away harmlessly if missed.
    e.gilded = true;
    e.maxHp = e.hp = Math.round(e.hp * 4);
    e.baseSpeed *= 1.35;
    e.bounty = Math.max(40, e.bounty * 12);
    e.lives = 0;
    e.radius = Math.round(def.radius * 1.15);
  }
  e.lateral = w.rng.range(-5, 5);
  e.jx = w.rng.range(-5, 5);
  e.jy = w.rng.range(-5, 5);
  // initial ability timers
  e.abilT = kind === 'necromancer' ? 3 : kind === 'cultist' ? 3 : kind === 'shaman' ? 2 : def.boss ? 5 : 0;
  e.abil2T = def.boss ? 8 : 0;
  e.phaseCd = 2 + w.rng.range(0, 3);
  initFrontier(e, w.rng.range(0, 2));
  if (kind === 'rimeclaw') e.abil3T = 10;
  if (kind === 'ozhar') e.abil3T = 0;

  const from = opts.from;
  if (from) {
    e.move = def.flying ? 'air' : from.move === 'air' ? 'flow' : from.move;
    e.route = from.route;
    const off = opts.offset ?? 0;
    if (e.move === 'route') {
      e.pathDist = Math.max(0, from.pathDist - off);
      const r = w.routes[e.route];
      if (r) {
        r.pointAt(e.pathDist, tmp);
        e.x = tmp.x;
        e.y = tmp.y;
      } else {
        e.x = from.x;
        e.y = from.y;
      }
    } else {
      // Stay inside the parent's tile so flow walkers never spawn inside a tower.
      const tx = Math.min(COLS - 1, Math.max(0, Math.floor(from.x / TILE)));
      const ty = Math.min(ROWS - 1, Math.max(0, Math.floor(from.y / TILE)));
      e.x = Math.min((tx + 1) * TILE - 3, Math.max(tx * TILE + 3, from.x + w.rng.range(-8, 8)));
      e.y = Math.min((ty + 1) * TILE - 3, Math.max(ty * TILE + 3, from.y + w.rng.range(-8, 8)));
      if (e.move === 'flow' && !w.hasFlow) e.move = 'air';
    }
  } else {
    const sp = w.map.spawns[opts.spawn ?? 0] ?? w.map.spawns[0];
    if (!sp) throw new Error('Map has no spawns');
    if (sp.kind === 'route') {
      e.route = sp.route;
      e.move = def.flying ? 'air' : 'route';
      const r = w.routes[sp.route];
      if (!r) throw new Error(`Missing route ${sp.route}`);
      r.pointAt(0, tmp);
      e.x = tmp.x;
      e.y = tmp.y;
    } else {
      e.move = def.flying ? 'air' : 'flow';
      e.x = sp.tx * TILE + TILE / 2 + e.jx;
      e.y = sp.ty * TILE + TILE / 2 + e.jy;
    }
  }
  e.px = e.x;
  e.py = e.y;
  e.remaining = 1e9;
  w.enemies.push(e);
  w.waves.onSpawn(wave);
  if (def.boss) w.emit({ t: 'bossSpawn', kind: kind as BossKind });
  return e;
}

function leak(w: World, e: Enemy): void {
  e.alive = false;
  w.onEnemyGone(e);
  if (e.gilded) {
    // The courier got away with the gold: no lives lost, no alarm.
    w.emit({ t: 'courierEscaped', x: e.x, y: e.y });
    return;
  }
  w.lives = Math.max(0, w.lives - e.lives);
  w.totalLeaks += e.lives;
  w.emit({ t: 'leak', lives: e.lives, kind: e.kind });
  w.emit({ t: 'shake', amount: e.boss ? 12 : 3 });
}

function drenchTowersNear(w: World, x: number, y: number, r: number, dur: number): void {
  for (const t of w.towers) {
    if (t.stunImmune) continue;
    if (Math.hypot(t.x - x, t.y - y) <= r) t.drenchT = Math.max(t.drenchT, dur);
  }
}

/** Vespera's Bell Echoes rise around her (offset so they do not stack). */
function ringEchoes(w: World, e: Enemy, n: number): void {
  e.castT = Math.max(e.castT, 0.6);
  for (let i = 0; i < n; i++) {
    const o = spawnEnemy(w, 'bellecho', e.wave, { from: e, offset: 4 + i * 10 });
    const ang = (i / n) * Math.PI * 2;
    o.x += Math.cos(ang) * 14;
    o.y += Math.sin(ang) * 10;
    o.px = o.x;
    o.py = o.y;
  }
}

function stunTowersNear(w: World, x: number, y: number, r: number, dur: number): void {
  for (const t of w.towers) {
    if (t.stunImmune) continue;
    if (Math.hypot(t.x - x, t.y - y) <= r) t.stunT = Math.max(t.stunT, dur);
  }
}

/** Fires a telegraphed boss ability once its wind-up ends. */
function fireWind(w: World, e: Enemy, a: WindAbil): void {
  switch (a) {
    case WindAbil.WebSpit:
      stunTowersNear(w, e.x, e.y, 96, 2);
      w.emit({ t: 'bossAbility', kind: 'arachna', name: 'Web Spit', x: e.x, y: e.y, r: 96 });
      break;
    case WindAbil.AbyssalRoar:
      stunTowersNear(w, e.x, e.y, 128, 2.5);
      w.emit({ t: 'bossAbility', kind: 'dreadlord', name: 'Abyssal Roar', x: e.x, y: e.y, r: 128 });
      w.emit({ t: 'shake', amount: 8 });
      break;
    case WindAbil.RaiseLegion:
      e.castT = Math.max(e.castT, 0.8);
      for (let i = 0; i < 4; i++) spawnEnemy(w, 'skeleton', e.wave, { from: e, offset: 8 + i * 8 });
      w.emit({ t: 'bossAbility', kind: 'malakor', name: 'Raise Legion', x: e.x, y: e.y, r: 40 });
      break;
    case WindAbil.FrostBreath:
      stunTowersNear(w, e.x, e.y, 112, 2.5);
      w.emit({ t: 'bossAbility', kind: 'rimeclaw', name: 'Frost Breath', x: e.x, y: e.y, r: 112 });
      break;
    case WindAbil.Eclipse:
      stunTowersNear(w, e.x, e.y, 144, 3);
      w.emit({ t: 'bossAbility', kind: 'hollowstar', name: 'Eclipse', x: e.x, y: e.y, r: 144 });
      w.emit({ t: 'shake', amount: 8 });
      break;
    case WindAbil.Toll:
      drenchTowersNear(w, e.x, e.y, 120, 6);
      w.emit({ t: 'bossAbility', kind: 'vespera', name: 'Toll of the Deep', x: e.x, y: e.y, r: 120 });
      w.emit({ t: 'shake', amount: 5 });
      break;
    case WindAbil.Sandsink:
      startBurrow(w, e, 3);
      w.emit({ t: 'bossAbility', kind: 'ozhar', name: 'Sandsink', x: e.x, y: e.y, r: 48 });
      break;
    default:
      break;
  }
}

/** Next scheduled cast a phase-shift telegraph replaces, so the boss does not double up. */
function resetAfterPhase(e: Enemy, a: WindAbil, cd: number): void {
  switch (a) {
    case WindAbil.RaiseLegion:
      e.abil2T = 9 * cd;
      break;
    case WindAbil.AbyssalRoar:
      e.abilT = 14 * cd;
      break;
    case WindAbil.FrostBreath:
      e.abilT = 12 * cd;
      break;
    case WindAbil.Eclipse:
      e.abilT = 14 * cd;
      break;
    case WindAbil.Sandsink:
      e.abilT = 13 * cd;
      break;
    case WindAbil.Toll:
      e.abilT = 12 * cd;
      break;
    default:
      e.abil2T = 12 * cd;
  }
}

function abilities(w: World, e: Enemy, dt: number): void {
  const cd = w.diff.bossCd;
  if (e.boss) {
    const fired = tickWind(e, dt);
    if (fired !== WindAbil.None) fireWind(w, e, fired);
    if (crossedPhase(e)) {
      const a = PHASE_ABIL[e.kind as BossKind];
      if (startWind(w, e, a)) resetAfterPhase(e, a, cd);
    }
  }
  tickFrontier(w, e, dt);
  switch (e.kind) {
    case 'rimeclaw':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 12 * cd;
        if (!startWind(w, e, WindAbil.FrostBreath)) e.abilT = 0.5;
      }
      if ((e.abil2T -= dt) <= 0) {
        e.abil2T = 11 * cd;
        e.shield = Math.max(e.shield, e.maxHp * 0.18);
        w.emit({ t: 'bossAbility', kind: 'rimeclaw', name: 'Glacial Plating', x: e.x, y: e.y, r: 30 });
      }
      if ((e.abil3T -= dt) <= 0) {
        e.abil3T = 14 * cd;
        e.castT = Math.max(e.castT, 0.6);
        for (let i = 0; i < 2; i++) spawnEnemy(w, 'frosttroll', e.wave, { from: e, offset: 10 + i * 12, hpMult: 0.6 });
        w.emit({ t: 'bossAbility', kind: 'rimeclaw', name: 'Avalanche', x: e.x, y: e.y, r: 40 });
      }
      break;
    case 'ozhar':
      if (e.burrowT <= 0 && (e.abilT -= dt) <= 0) {
        e.abilT = 13 * cd;
        if (!startWind(w, e, WindAbil.Sandsink)) e.abilT = 0.5;
      }
      if (e.burrowT <= 0 && (e.abil2T -= dt) <= 0) {
        e.abil2T = 9 * cd;
        for (let i = 0; i < 3; i++) spawnEnemy(w, 'burrower', e.wave, { from: e, offset: 6 + i * 10, hpMult: 0.7 });
        w.emit({ t: 'bossAbility', kind: 'ozhar', name: 'Brood Call', x: e.x, y: e.y, r: 40 });
      }
      if (!e.bossFlag && e.hp < e.maxHp * 0.4) {
        e.bossFlag = true;
        e.armor = Math.min(0.75, e.armor + 0.3);
        w.emit({ t: 'bossAbility', kind: 'ozhar', name: 'Sunscald', x: e.x, y: e.y, r: 50 });
      }
      break;
    case 'vespera':
      e.sheltered = w.enemies.some((o) => o.alive && o.kind === 'bellecho');
      if ((e.abilT -= dt) <= 0) {
        // after the Requiem she tolls faster
        e.abilT = (e.bossFlag ? 8.5 : 12) * cd;
        if (!startWind(w, e, WindAbil.Toll)) e.abilT = 0.5;
      }
      if ((e.abil2T -= dt) <= 0) {
        e.abil2T = 13 * cd;
        ringEchoes(w, e, 2);
        w.emit({ t: 'bossAbility', kind: 'vespera', name: 'Bell Echoes', x: e.x, y: e.y, r: 40 });
      }
      if (!e.bossFlag && e.hp < e.maxHp * 0.5) {
        e.bossFlag = true;
        ringEchoes(w, e, 4);
        w.emit({ t: 'bossAbility', kind: 'vespera', name: 'Requiem', x: e.x, y: e.y, r: 70 });
        w.emit({ t: 'shake', amount: 6 });
      }
      break;
    case 'hollowstar':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 14 * cd;
        if (!startWind(w, e, WindAbil.Eclipse)) e.abilT = 0.5;
      }
      if ((e.abil2T -= dt) <= 0) {
        e.abil2T = 10 * cd;
        for (let i = 0; i < 4; i++) spawnEnemy(w, 'harpy', e.wave, { from: e, offset: 4 + i * 8 });
        w.emit({ t: 'bossAbility', kind: 'hollowstar', name: 'Starfall Host', x: e.x, y: e.y, r: 40 });
      }
      if (!e.bossFlag && e.hp < e.maxHp * 0.5) {
        e.bossFlag = true;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.15);
        e.shield = Math.max(e.shield, e.maxHp * 0.15);
        e.castT = Math.max(e.castT, 1.2);
        w.emit({ t: 'bossAbility', kind: 'hollowstar', name: 'Collapse', x: e.x, y: e.y, r: 80 });
        w.emit({ t: 'shake', amount: 10 });
      }
      break;
    case 'mirrorwisp':
      tickMirror(e, dt);
      break;
    case 'necromancer':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 6;
        e.castT = 0.8;
        spawnEnemy(w, 'skeleton', e.wave, { from: e, offset: 10 });
        spawnEnemy(w, 'skeleton', e.wave, { from: e, offset: 20 });
        w.emit({ t: 'summon', x: e.x, y: e.y });
      }
      break;
    case 'cultist':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 3;
        const near = w.queryEnemies(e.x, e.y, 64);
        for (const o of near) {
          if (!o.alive || o.boss) continue;
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.06);
        }
        w.emit({ t: 'heal', x: e.x, y: e.y });
      }
      break;
    case 'shaman':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 5;
        e.castT = 0.6;
        for (const o of w.queryEnemies(e.x, e.y, 72)) {
          if (!o.alive || o.boss) continue;
          o.shield = Math.max(o.shield, o.maxHp * 0.15);
        }
        w.emit({ t: 'ward', x: e.x, y: e.y });
      }
      break;
    case 'wraith':
      if ((e.phaseCd -= dt) <= 0 && e.lanternT > 0) e.phaseCd = 0.5; // Gravelight: no phasing
      else if (e.phaseCd <= 0) {
        e.phaseCd = 6;
        e.phaseT = 1.5;
        e.slow = 0;
        e.frozenT = 0;
        e.stunT = 0;
        w.emit({ t: 'phase', x: e.x, y: e.y });
      }
      break;
    case 'arachna':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 8 * cd;
        e.castT = 0.6;
        for (let i = 0; i < 4; i++) spawnEnemy(w, 'spiderling', e.wave, { from: e, offset: 4 + i * 6 });
        w.emit({ t: 'bossAbility', kind: 'arachna', name: 'Brood Spawn', x: e.x, y: e.y, r: 30 });
      }
      if ((e.abil2T -= dt) <= 0) {
        e.abil2T = 12 * cd;
        if (!startWind(w, e, WindAbil.WebSpit)) e.abil2T = 0.5;
      }
      break;
    case 'malakor':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 10 * cd;
        e.shield = e.maxHp * 0.15;
        w.emit({ t: 'bossAbility', kind: 'malakor', name: 'Bone Shield', x: e.x, y: e.y, r: 28 });
      }
      if ((e.abil2T -= dt) <= 0) {
        e.abil2T = 9 * cd;
        if (!startWind(w, e, WindAbil.RaiseLegion)) e.abil2T = 0.5;
      }
      break;
    case 'dreadlord':
      if ((e.abilT -= dt) <= 0) {
        e.abilT = 14 * cd;
        if (!startWind(w, e, WindAbil.AbyssalRoar)) e.abilT = 0.5;
      }
      if ((e.abil2T -= dt) <= 0) {
        e.abil2T = 11 * cd;
        for (let i = 0; i < 3; i++) spawnEnemy(w, 'wraith', e.wave, { from: e, offset: 6 + i * 10 });
        w.emit({ t: 'bossAbility', kind: 'dreadlord', name: 'Shadow Host', x: e.x, y: e.y, r: 40 });
      }
      if (!e.enraged && e.hp < e.maxHp * 0.3) {
        e.enraged = true;
        w.emit({ t: 'bossAbility', kind: 'dreadlord', name: 'Enrage', x: e.x, y: e.y, r: 50 });
      }
      break;
    default:
      break;
  }
}

function moveEnemy(w: World, e: Enemy, dt: number): void {
  const b = e.blockedBy;
  if (b) {
    if (b.alive && !e.flying) {
      b.hp -= e.def.meleeDps * (1 + 0.05 * (e.wave - 1)) * dt;
      e.anim += dt;
      return;
    }
    e.blockedBy = null;
  }
  let v = e.baseSpeed * speedFactor(e) * dt;
  if (!e.flying) {
    // Ice: walkers slide along faster.
    const itx = Math.min(COLS - 1, Math.max(0, Math.floor(e.x / TILE)));
    const ity = Math.min(ROWS - 1, Math.max(0, Math.floor(e.y / TILE)));
    if (w.grid.kind(itx, ity) === 'ice') v *= ICE_SPEED;
  }
  if (v > 0) e.anim += dt * (e.baseSpeed / TILE) * speedFactor(e);
  const ox = e.x;
  switch (e.move) {
    case 'route': {
      const r = w.routes[e.route];
      if (!r) return;
      e.pathDist += v;
      if (e.pathDist >= r.length) {
        leak(w, e);
        return;
      }
      r.pointAt(e.pathDist, tmp);
      // Smoothed lateral offset avoids snapping at corners.
      const tlx = -tmp.ny * e.lateral;
      const tly = tmp.nx * e.lateral;
      const k = Math.min(1, dt * 8);
      e.jx += (tlx - e.jx) * k;
      e.jy += (tly - e.jy) * k;
      e.x = tmp.x + e.jx;
      e.y = tmp.y + e.jy;
      e.remaining = r.length - e.pathDist;
      break;
    }
    case 'flow': {
      const tx = Math.min(COLS - 1, Math.max(0, Math.floor(e.x / TILE)));
      const ty = Math.min(ROWS - 1, Math.max(0, Math.floor(e.y / TILE)));
      const d = w.field[ty * COLS + tx] as number;
      if (d === 0) {
        leak(w, e);
        return;
      }
      let gx = w.keepX;
      let gy = w.keepY;
      if (d !== UNREACHABLE) {
        const n = bestNeighbor(w.grid, w.field, tx, ty);
        if (n >= 0) {
          gx = (n % COLS) * TILE + TILE / 2 + e.jx * 0.8;
          gy = Math.floor(n / COLS) * TILE + TILE / 2 + e.jy * 0.8;
        }
      }
      const dx = gx - e.x;
      const dy = gy - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= v || dist < 0.0001) {
        e.x = gx;
        e.y = gy;
      } else {
        e.x += (dx / dist) * v;
        e.y += (dy / dist) * v;
      }
      e.remaining = (d === UNREACHABLE ? 99 : d) * TILE + dist;
      break;
    }
    case 'air': {
      const dx = w.keepX - e.x;
      const dy = w.keepY - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= v + 6) {
        leak(w, e);
        return;
      }
      e.x += (dx / dist) * v;
      e.y += (dy / dist) * v;
      e.remaining = dist;
      break;
    }
  }
  if (Math.abs(e.x - ox) > 0.01) e.facing = e.x > ox ? 1 : -1;
}

export function updateEnemies(w: World, dt: number): void {
  const list = w.enemies;
  applyLanternAuras(w);
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as Enemy;
    if (!e.alive) continue;
    tickStatusTimers(e, dt);
    // Damage over time (true damage, attributed to the applying tower).
    if (e.poisonT > 0) {
      e.poisonT -= dt;
      const dps = e.poisonDps * e.poisonStacks * (e.boss ? 0.5 : 1);
      dealDamage(w, e, dps * dt, 'true', e.poisonSrc, 0, false, false);
      if (e.poisonT <= 0) {
        e.poisonStacks = 0;
        e.poisonDps = 0;
      }
    }
    if (e.alive && e.burnT > 0) {
      e.burnT -= dt;
      dealDamage(w, e, e.burnDps * dt, 'true', e.burnSrc, 0, false, false);
      if (e.burnT <= 0) e.burnDps = 0;
    }
    if (!e.alive) continue;
    abilities(w, e, dt);
    if (!e.alive) continue;
    moveEnemy(w, e, dt);
  }
}
