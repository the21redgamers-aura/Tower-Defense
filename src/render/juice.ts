/**
 * "Game juice": purely presentational feedback layered on top of the simulation.
 * Recoil, hit reactions, death pops, ink decals, kill-combo pitch, boss slow-mo, wave fanfare.
 *
 * Nothing here is read by the engine. Slow-motion is exposed as a time-scale that the UI frame
 * loop multiplies into how much simulated time it advances; the fixed-step math is unchanged.
 */
import { audio } from '../audio/audio';
import { ENEMIES } from '../data/enemies';
import { TILE, WORLD_H, WORLD_W } from '../engine/constants';
import type { Enemy, Projectile, Tower } from '../engine/entities';
import type { GameEvent } from '../engine/events';
import type { World } from '../engine/world';
import type { EnemyKind, TowerKind } from '../types';
import type { Effects } from './effects';
import { drawSprite, makeCanvas, tinted, type Sprite } from './paint';
import { sprites } from './sprites';

export interface JuiceOptions {
  floatingText: boolean;
  screenShake: boolean;
  /** "Reduce flashes & motion": no flashes, slow-mo or shake. */
  reduceMotion: boolean;
}

const TAU = Math.PI * 2;
const INK = '#160e14';

const MUZZLE: Record<TowerKind, string> = {
  watchtower: '#f4e7b0', mortar: '#ffb347', frostweaver: '#bff3ff', arcane: '#e08aff', thornward: '#9be36a',
  stormcaller: '#bfe8ff', alchemist: '#ff9a2a', paladin: '#ffe680',
  ballista: '#e8dcc0',
};

export const easeOutBack = (u: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const v = u - 1;
  return 1 + c3 * v * v * v + c1 * v * v;
};
const clamp01 = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u);

/** Pentatonic (major) semitone offsets; combo steps are snapped onto this ladder. */
const PENTA = [0, 2, 4, 7, 9, 12];
/** Playback rate for combo step n (n=1 is the first kill): +1 semitone per step, cap +12, snapped. */
export function comboRate(step: number): number {
  const semi = Math.min(12, Math.max(0, step - 1));
  let best = 0;
  for (const p of PENTA) if (p <= semi) best = p;
  return Math.pow(2, best / 12);
}

/** Damage-number font size: 12 + 4*log10(dmg), in screen-ish units scaled for the world. */
export function damageFontSize(dmg: number): number {
  return (12 + 4 * Math.log10(Math.max(1, dmg))) * 0.62;
}

interface TowerFx {
  kind: TowerKind;
  x: number;
  gy: number;
  fire: number;
  drop: number;
  pillar: number;
  dusted: boolean;
}

interface EnemyFx {
  last: number;
  t: number;
  dx: number;
  dy: number;
  seen: number;
}

interface Corpse {
  kind: EnemyKind;
  x: number;
  feet: number;
  lift: number;
  scale: number;
  dir: number;
  t: number;
  burst: boolean;
}

interface Splat {
  /** -1 = enemy silhouette (uses kind), >= 0 = splat variant */
  v: number;
  kind: EnemyKind;
  x: number;
  y: number;
  s: number;
  rot: number;
  t: number;
  life: number;
  alpha: number;
}

interface DmgNum {
  x: number;
  y: number;
  vy: number;
  amount: number;
  crit: boolean;
  t: number;
  life: number;
  pop: number;
}

const MAX_FRAG = 240;
const MAX_SPLATS = 60;
const MAX_DECALS = 40;
const MAX_NUMS = 90;

/** Reusable transform output (avoids allocating per draw). */
export interface Xform {
  ox: number;
  oy: number;
  sx: number;
  sy: number;
}

export class Juice {
  opt: JuiceOptions = { floatingText: true, screenShake: true, reduceMotion: false };
  private world: World | null = null;
  private frameNo = 0;
  private readonly towers = new Map<number, TowerFx>();
  private readonly enemies = new Map<number, EnemyFx>();
  private readonly corpses: Corpse[] = [];
  private readonly splats: Splat[] = [];
  private splatHead = 0;
  private readonly decals: Splat[] = [];
  private decalHead = 0;
  private readonly nums: DmgNum[] = [];
  // ink fragments in flat typed arrays
  private readonly fx = new Float32Array(MAX_FRAG);
  private readonly fy = new Float32Array(MAX_FRAG);
  private readonly fvx = new Float32Array(MAX_FRAG);
  private readonly fvy = new Float32Array(MAX_FRAG);
  private readonly flife = new Float32Array(MAX_FRAG);
  private readonly fmax = new Float32Array(MAX_FRAG);
  private readonly frot = new Float32Array(MAX_FRAG);
  private readonly fsize = new Float32Array(MAX_FRAG);
  private fHead = 0;
  private seed = 7;
  private readonly silhouettes = new Map<EnemyKind, Sprite>();
  private splatImgs: HTMLCanvasElement[] = [];
  private readonly out: Xform = { ox: 0, oy: 0, sx: 1, sy: 1 };

  // combo
  private combo = 0;
  private comboT = 99;
  private tagX = 0;
  private tagY = 0;
  private tagT = 99;
  private tagN = 0;
  // slow-mo (real seconds since boss kill; Infinity = idle)
  private slowT = Infinity;
  private flashA = 0;
  // wave cheer (fx seconds since clear)
  private cheerT = Infinity;
  // leak drama (real seconds)
  private vignette = 0;
  private time = 0;

  constructor(private readonly effects: Effects) {}

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  /** Real-time step: returns the sim time-scale for this frame (boss-kill slow-mo). */
  timeScale(realDt: number): number {
    this.vignette = Math.max(0, this.vignette - realDt / 0.5);
    this.flashA = Math.max(0, this.flashA - realDt * (0.5 / 0.15));
    if (this.slowT === Infinity) return 1;
    this.slowT += realDt;
    const t = this.slowT;
    if (t < 0.12) return 0;
    if (t < 0.72) return 0.25;
    if (t < 1.12) {
      const u = (t - 0.72) / 0.4;
      return 0.25 + 0.75 * u * u * (3 - 2 * u);
    }
    this.slowT = Infinity;
    return 1;
  }

  /** Called by the UI before the audio/effects layers see the event. */
  handle(ev: GameEvent): void {
    const o = this.opt;
    switch (ev.t) {
      case 'fire': {
        const f = this.towerFx(ev.x, ev.y, ev.tower);
        f.fire = 0;
        break;
      }
      case 'build': {
        const f = this.towerFx(ev.x, ev.y, ev.tower);
        f.drop = 0;
        f.dusted = false;
        f.fire = 9;
        break;
      }
      case 'upgrade': {
        const f = this.towers.get(this.key(ev.x, ev.y));
        if (f) f.pillar = 0;
        break;
      }
      case 'sell':
        this.towers.delete(this.key(ev.x, ev.y));
        break;
      case 'death': {
        this.addCorpse(ev.kind, ev.x, ev.y, ev.boss);
        if (ev.boss) {
          this.effects.flash = 0;
          if (!o.reduceMotion) {
            this.slowT = 0;
            this.flashA = 0.5;
            if (o.screenShake) this.effects.shake = Math.max(this.effects.shake, 10);
          }
          this.effects.ring(ev.x, ev.y, 0, 220, '#fff4d8', 0.7, 5);
          audio.comboRate = 1;
        } else {
          this.combo = this.comboT < 0.6 ? this.combo + 1 : 1;
          this.comboT = 0;
          audio.comboRate = comboRate(this.combo);
          if (this.combo >= 8) {
            this.tagN = this.combo;
            this.tagX = ev.x;
            this.tagY = ev.y - 22;
            this.tagT = 0;
          }
        }
        break;
      }
      case 'explode':
        this.addDecal(ev.x, ev.y, ev.r);
        break;
      case 'damage':
        if (o.floatingText) this.addNumber(ev.x, ev.y, ev.amount, ev.crit);
        break;
      case 'leak':
        this.effects.flash = 0;
        if (!o.reduceMotion) this.vignette = 1;
        break;
      case 'waveClear':
        this.cheerT = 0;
        break;
      default:
        break;
    }
    if (o.reduceMotion) {
      this.effects.flash = 0;
      this.effects.shake = 0;
    }
  }

  private key(x: number, y: number): number {
    return Math.floor(x / TILE) * 1000 + Math.floor(y / TILE);
  }

  private towerFx(x: number, y: number, kind: TowerKind): TowerFx {
    const k = this.key(x, y);
    let f = this.towers.get(k);
    if (!f) {
      f = { kind, x, gy: Math.floor(y / TILE) * TILE + TILE - 7, fire: 9, drop: 9, pillar: 9, dusted: true };
      this.towers.set(k, f);
    }
    f.kind = kind;
    return f;
  }

  // ---------- per-frame ----------

  update(dt: number, w: World): void {
    this.world = w;
    this.frameNo++;
    this.time += dt;
    this.comboT += dt;
    if (this.comboT > 0.6) this.combo = 0;
    this.tagT += dt;
    this.cheerT += dt;
    for (const f of this.towers.values()) {
      f.fire += dt;
      f.pillar += dt;
      const before = f.drop;
      f.drop += dt;
      if (!f.dusted && before < 0.14 && f.drop >= 0.14) {
        f.dusted = true;
        this.effects.ring(f.x, f.gy, 4, 24, '#d8c49a', 0.35, 2);
        this.effects.burst(f.x, f.gy, 8, '#c8b48a', 50, 0.4, 2);
      }
    }
    for (const e of this.enemies.values()) e.t += dt;
    if ((this.frameNo & 63) === 0) {
      for (const [id, e] of this.enemies) if (this.frameNo - e.seen > 30) this.enemies.delete(id);
    }
    // corpses
    let k = 0;
    for (const c of this.corpses) {
      c.t += dt;
      if (!c.burst && c.t >= 0.06) {
        c.burst = true;
        this.shatter(c);
      }
      if (c.t < 0.32) this.corpses[k++] = c;
      else this.addSilhouette(c);
    }
    this.corpses.length = k;
    for (const s of this.splats) s.t += dt;
    for (const s of this.decals) s.t += dt;
    for (let i = 0; i < MAX_FRAG; i++) {
      const l = this.flife[i] as number;
      if (l <= 0) continue;
      this.flife[i] = l - dt;
      this.fvy[i] = (this.fvy[i] as number) + 260 * dt;
      this.fx[i] = (this.fx[i] as number) + (this.fvx[i] as number) * dt;
      this.fy[i] = (this.fy[i] as number) + (this.fvy[i] as number) * dt;
      this.frot[i] = (this.frot[i] as number) + (this.fvx[i] as number) * dt * 0.2;
    }
    k = 0;
    for (const n of this.nums) {
      n.t += dt;
      n.pop += dt;
      n.y += n.vy * dt;
      n.vy *= 0.94;
      if (n.t < n.life) this.nums[k++] = n;
    }
    this.nums.length = k;
  }

  // ---------- towers ----------

  /** Recoil squash, build drop and wave-clear cheer hop for a tower. Shared output object. */
  towerXform(t: Tower): Xform {
    const o = this.out;
    o.ox = 0;
    o.oy = 0;
    o.sx = 1;
    o.sy = 1;
    const f = this.towers.get(t.tx * 1000 + t.ty);
    if (f) {
      const u = f.fire;
      if (u < 0.04) {
        o.sx = 1.08;
        o.sy = 0.88;
      } else if (u < 0.16) {
        const k = easeOutBack((u - 0.04) / 0.12);
        o.sx = 1.08 + (1 - 1.08) * k;
        o.sy = 0.88 + (1 - 0.88) * k;
      }
      const d = f.drop;
      if (d < 0.14) {
        const v = d / 0.14;
        o.oy = -24 * (1 - v * v);
      } else if (d < 0.3) {
        const k = easeOutBack((d - 0.14) / 0.16);
        o.sx = 1.14 + (1 - 1.14) * k;
        o.sy = 0.82 + (1 - 0.82) * k;
      }
    }
    if (this.cheerT < 1.2) {
      const u = this.cheerT - (t.x / WORLD_W) * 0.45;
      if (u > 0 && u < 0.14) o.oy -= Math.sin((u / 0.14) * Math.PI) * 6;
    }
    return o;
  }

  // ---------- enemies ----------

  /** Knockback offset and squash after a hit (detected from the engine's hitFlash). */
  enemyXform(e: Enemy): Xform {
    const o = this.out;
    o.ox = 0;
    o.oy = 0;
    o.sx = 1;
    o.sy = 1;
    let f = this.enemies.get(e.id);
    if (!f) {
      f = { last: e.hitFlash, t: 9, dx: 0, dy: 0, seen: this.frameNo };
      this.enemies.set(e.id, f);
    }
    f.seen = this.frameNo;
    if (e.hitFlash > f.last + 1e-4) {
      f.t = 0;
      this.kickDir(e, f);
    }
    f.last = e.hitFlash;
    if (f.t < 0.08) {
      const k = 1 - f.t / 0.08;
      const a = 2.5 * k * k;
      o.ox = f.dx * a;
      o.oy = f.dy * a;
      o.sx = 1 + 0.07 * k;
      o.sy = 1 - 0.09 * k;
    }
    return o;
  }

  /** Direction away from the nearest tower (the likely shooter). */
  private kickDir(e: Enemy, f: EnemyFx): void {
    const w = this.world;
    let best = Infinity;
    let dx = e.facing >= 0 ? 1 : -1;
    let dy = 0;
    if (w) {
      for (const t of w.towers) {
        const ax = e.x - t.x;
        const ay = e.y - t.y;
        const d = ax * ax + ay * ay;
        if (d < best) {
          best = d;
          dx = ax;
          dy = ay;
        }
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    f.dx = dx / len;
    f.dy = dy / len;
  }

  private addCorpse(kind: EnemyKind, x: number, y: number, boss: boolean): void {
    const def = ENEMIES[kind];
    const c: Corpse = {
      kind, x, feet: y + def.radius * 0.7, lift: def.flying ? 18 : 0, scale: boss ? 1.1 : 1.3,
      dir: this.rand() < 0.5 ? -1 : 1, t: 0, burst: false,
    };
    if (this.corpses.length >= 40) this.corpses.shift();
    this.corpses.push(c);
  }

  private shatter(c: Corpse): void {
    const frame = sprites.enemy(c.kind).frames[0] as Sprite;
    const h = frame.h * c.scale;
    const n = 6 + Math.floor(this.rand() * 5);
    for (let i = 0; i < n; i++) {
      const j = this.fHead;
      this.fHead = (this.fHead + 1) % MAX_FRAG;
      const a = -Math.PI / 2 + (this.rand() - 0.5) * 2.4;
      const s = 40 + this.rand() * 70;
      this.fx[j] = c.x + (this.rand() - 0.5) * frame.w * 0.4 * c.scale;
      this.fy[j] = c.feet - c.lift - h * (0.2 + this.rand() * 0.5);
      this.fvx[j] = Math.cos(a) * s;
      this.fvy[j] = Math.sin(a) * s;
      this.flife[j] = this.fmax[j] = 0.35 + this.rand() * 0.3;
      this.frot[j] = this.rand() * TAU;
      this.fsize[j] = 1.4 + this.rand() * 2.2;
    }
  }

  private addSilhouette(c: Corpse): void {
    const s: Splat = { v: -1, kind: c.kind, x: c.x, y: c.feet, s: c.scale, rot: c.dir, t: 0, life: 3, alpha: 0.3 };
    if (this.splats.length < MAX_SPLATS) this.splats.push(s);
    else {
      this.splats[this.splatHead] = s;
      this.splatHead = (this.splatHead + 1) % MAX_SPLATS;
    }
  }

  private addDecal(x: number, y: number, r: number): void {
    const d: Splat = { v: Math.floor(this.rand() * 4), kind: 'goblin', x, y, s: Math.max(10, r * 0.7), rot: this.rand() * TAU, t: 0, life: 5, alpha: 0.42 };
    if (this.decals.length < MAX_DECALS) this.decals.push(d);
    else {
      this.decals[this.decalHead] = d;
      this.decalHead = (this.decalHead + 1) % MAX_DECALS;
    }
  }

  private addNumber(x: number, y: number, amount: number, crit: boolean): void {
    // merge into a recent number over the same target
    for (const n of this.nums) {
      if (n.t < 0.35 && Math.abs(n.x - x) < 12 && Math.abs(n.y - (y - 4)) < 14) {
        n.amount += amount;
        n.crit = n.crit || crit;
        n.t = Math.min(n.t, 0.1);
        n.pop = 0;
        n.x = x;
        return;
      }
    }
    if (this.nums.length >= MAX_NUMS) return;
    this.nums.push({ x, y: y - 4, vy: -28, amount, crit, t: 0, life: crit ? 0.9 : 0.65, pop: 0 });
  }

  // ---------- drawing ----------

  private silhouette(kind: EnemyKind): Sprite {
    let s = this.silhouettes.get(kind);
    if (!s) {
      s = tinted(sprites.enemy(kind).frames[0] as Sprite, INK);
      this.silhouettes.set(kind, s);
    }
    return s;
  }

  private splatImg(v: number): HTMLCanvasElement {
    if (this.splatImgs.length === 0) {
      for (let k = 0; k < 4; k++) {
        const [c, ctx] = makeCanvas(96, 96);
        ctx.fillStyle = INK;
        ctx.beginPath();
        const pts = 14;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * TAU;
          const r = 26 + Math.sin(a * 3 + k * 1.7) * 5 + Math.sin(a * 7 + k) * 3;
          const px = 48 + Math.cos(a) * r;
          const py = 48 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        for (let i = 0; i < 7; i++) {
          const a = i * 2.3 + k;
          const r = 32 + ((i * 7 + k * 3) % 11);
          ctx.beginPath();
          ctx.arc(48 + Math.cos(a) * r, 48 + Math.sin(a) * r, 2 + ((i + k) % 3) * 1.5, 0, TAU);
          ctx.fill();
        }
        this.splatImgs.push(c);
      }
    }
    return this.splatImgs[v % 4] as HTMLCanvasElement;
  }

  /** Ground layer: impact decals and enemy ink silhouettes (under all units). */
  drawGround(ctx: CanvasRenderingContext2D): void {
    for (const d of this.decals) {
      if (d.t >= d.life) continue;
      const a = d.alpha * (1 - d.t / d.life);
      const grow = Math.min(1, d.t / 0.08);
      const r = d.s * (0.7 + 0.3 * grow);
      ctx.globalAlpha = a;
      ctx.drawImage(this.splatImg(d.v), d.x - r, d.y - r * 0.62, r * 2, r * 1.24);
    }
    for (const s of this.splats) {
      if (s.t >= s.life) continue;
      const a = s.alpha * (1 - s.t / s.life);
      const spr = this.silhouette(s.kind);
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.rot * 1.15, 0.32);
      drawSprite(ctx, spr, 0, 0, s.s);
      ctx.restore();
      ctx.globalAlpha = a * 0.6;
      ctx.drawImage(this.splatImg((s.x | 0) & 3), s.x - 9, s.y - 4, 18, 8);
    }
    ctx.globalAlpha = 1;
  }

  /** Dying enemies, ink fragments, muzzle flashes and upgrade pillars (over units). */
  drawWorld(ctx: CanvasRenderingContext2D): void {
    for (const c of this.corpses) {
      const set = sprites.enemy(c.kind);
      const frame = set.frames[0] as Sprite;
      const y = c.feet - c.lift;
      if (c.t < 0.06) {
        const s = c.scale * (1 + 0.2 * (c.t / 0.06));
        drawSprite(ctx, frame, c.x, y, s);
        ctx.globalAlpha = 0.8;
        drawSprite(ctx, set.flash[0] as Sprite, c.x, y, s);
      } else {
        const v = clamp01((c.t - 0.06) / 0.26);
        ctx.globalAlpha = (1 - v) * (1 - v);
        ctx.save();
        ctx.translate(c.x, y);
        ctx.rotate(c.dir * v * 1.3);
        ctx.scale(1 + v * 0.1, 1 - v * 0.45);
        drawSprite(ctx, this.silhouette(c.kind), 0, 0, c.scale * 1.2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = INK;
    for (let i = 0; i < MAX_FRAG; i++) {
      const l = this.flife[i] as number;
      if (l <= 0) continue;
      const x = this.fx[i] as number;
      const y = this.fy[i] as number;
      const r = this.frot[i] as number;
      const s = (this.fsize[i] as number) * (0.4 + 0.6 * (l / (this.fmax[i] as number)));
      const c = Math.cos(r) * s;
      const sn = Math.sin(r) * s;
      ctx.globalAlpha = Math.min(1, (l / (this.fmax[i] as number)) * 2);
      ctx.beginPath();
      ctx.moveTo(x + c, y + sn);
      ctx.lineTo(x - sn * 0.6, y + c * 0.6);
      ctx.lineTo(x - c * 0.8, y - sn * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (const f of this.towers.values()) {
      if (f.fire < 0.06) {
        ctx.globalAlpha = 1 - f.fire / 0.06;
        ctx.drawImage(sprites.glow(MUZZLE[f.kind]), f.x - 13, f.gy - 44, 26, 26);
      }
      if (f.pillar < 0.6) {
        const u = f.pillar / 0.6;
        const wdt = 20 * (1 - u * 0.7);
        const top = f.gy - 120 * Math.min(1, u * 4);
        const g = ctx.createLinearGradient(0, f.gy, 0, top);
        g.addColorStop(0, 'rgba(255,226,140,0.9)');
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.globalAlpha = 1 - u;
        ctx.fillStyle = g;
        ctx.fillRect(f.x - wdt / 2, top, wdt, f.gy - top);
        ctx.fillStyle = 'rgba(255,255,240,0.9)';
        ctx.fillRect(f.x - wdt / 8, top, wdt / 4, f.gy - top);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  /** Tapering trail behind arrows / thorns (additive for crits and magic). */
  drawTrail(ctx: CanvasRenderingContext2D, p: Projectile, x: number, y: number): void {
    if (p.kind !== 'arrow' && p.kind !== 'thorn') return;
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const sp = Math.hypot(vx, vy);
    if (sp < 0.5) return;
    const len = Math.min(26, sp * 3.2);
    const nx = vx / sp;
    const ny = vy / sp;
    const hw = p.crit ? 1.8 : 1.2;
    const tx = x - nx * len;
    const ty = y - ny * len;
    const magic = p.crit || p.dmgType === 'magic';
    if (magic) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = magic ? 0.7 : 0.35;
    ctx.fillStyle = p.crit ? '#ffd86a' : p.kind === 'thorn' ? '#b8f070' : magic ? '#e0a8ff' : '#fff6e0';
    ctx.beginPath();
    ctx.moveTo(x - ny * hw, y + nx * hw);
    ctx.lineTo(x + ny * hw, y - nx * hw);
    ctx.lineTo(tx, ty);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Damage numbers, combo tag. */
  drawText(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const n of this.nums) {
      const a = Math.min(1, ((n.life - n.t) / n.life) * 2.5);
      const pop = n.pop < 0.12 ? 1 + 0.35 * (1 - n.pop / 0.12) : 1;
      const size = damageFontSize(n.amount) * (n.crit ? 1.25 : 1) * pop;
      ctx.globalAlpha = a;
      ctx.font = `800 ${size.toFixed(1)}px "Alegreya Sans", "Segoe UI", sans-serif`;
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(14,8,6,0.85)';
      const txt = String(Math.round(n.amount));
      ctx.strokeText(txt, n.x, n.y);
      ctx.fillStyle = n.crit ? '#ffd23a' : '#ffffff';
      ctx.fillText(txt, n.x, n.y);
    }
    if (this.tagT < 0.9) {
      const u = this.tagT;
      const s = u < 0.09 ? 0.6 + (1.2 - 0.6) * (u / 0.09) : u < 0.18 ? 1.2 - 0.2 * ((u - 0.09) / 0.09) : 1;
      ctx.globalAlpha = Math.min(1, (0.9 - u) * 4);
      ctx.save();
      ctx.translate(this.tagX, this.tagY - u * 10);
      ctx.scale(s, s);
      ctx.rotate(-0.12);
      ctx.font = `900 13px Cinzel, Georgia, serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,8,4,0.9)';
      const txt = `x${this.tagN}`;
      ctx.strokeText(txt, 0, 0);
      ctx.fillStyle = this.tagN >= 16 ? '#ff7a4a' : '#ffd23a';
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** Screen-space overlays: boss flash, leak vignette, low-lives edge pulse. */
  drawOverlay(ctx: CanvasRenderingContext2D, w: World): void {
    if (this.flashA > 0) {
      ctx.globalAlpha = this.flashA;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    }
    let v = this.vignette * 0.35;
    if (w.lives <= 3 && w.lives > 0 && w.state === 'playing' && !this.opt.reduceMotion) v = Math.max(v, 0.12 + 0.08 * Math.sin(this.time * 4));
    else if (w.lives <= 3 && w.lives > 0 && w.state === 'playing') v = Math.max(v, 0.12);
    if (v > 0.005) {
      ctx.globalAlpha = v;
      ctx.drawImage(this.vignetteImg(), -20, -20, WORLD_W + 40, WORLD_H + 40);
    }
    ctx.globalAlpha = 1;
  }

  private vig: HTMLCanvasElement | null = null;
  private vignetteImg(): HTMLCanvasElement {
    if (!this.vig) {
      const [c, ctx] = makeCanvas(352, 208);
      const g = ctx.createRadialGradient(176, 104, 60, 176, 104, 210);
      g.addColorStop(0, 'rgba(255,20,30,0)');
      g.addColorStop(0.6, 'rgba(220,10,20,0.35)');
      g.addColorStop(1, 'rgba(200,0,10,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 352, 208);
      this.vig = c;
    }
    return this.vig;
  }

  clear(): void {
    this.towers.clear();
    this.enemies.clear();
    this.corpses.length = 0;
    this.splats.length = 0;
    this.decals.length = 0;
    this.splatHead = 0;
    this.decalHead = 0;
    this.nums.length = 0;
    this.flife.fill(0);
    this.combo = 0;
    this.slowT = Infinity;
    this.flashA = 0;
    this.cheerT = Infinity;
    this.vignette = 0;
    this.tagT = 99;
  }
}
