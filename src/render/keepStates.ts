import type { World } from '../engine/world';
import { makeCanvas, RES, seeded, type Ctx, type Sprite } from './paint';

/**
 * Damage states of the Astral Keep. Presentation only: reads lives, never writes the sim.
 * 0 = pristine (100%), 1 = scarred (<75%), 2 = breached (<50%), 3 = failing (<25%).
 */
export type KeepState = 0 | 1 | 2 | 3;

export function keepStateFor(lives: number, maxLives: number): KeepState {
  const f = maxLives > 0 ? lives / maxLives : 1;
  if (f >= 0.75) return 0;
  if (f >= 0.5) return 1;
  if (f >= 0.25) return 2;
  return 3;
}

// Keep sprite geometry (mirrors paintKeep in sprites.ts: 128x128, anchor 64,106).
const AX = 64;
const AY = 106;
const WALL_TOP = AY - 22;
const CRYSTAL_Y = AY - 100;
/** Window lights of the three towers (sprite space), used for the red <25% glow. */
const WINDOWS: readonly [number, number][] = [
  [AX - 4.2, AY - 57], [AX - 4.2, AY - 45], [AX - 4.2, AY - 33],
  [AX - 33 - 2.8, AY - 31], [AX - 33 - 2.8, AY - 19],
  [AX + 33 - 2.8, AY - 31], [AX + 33 - 2.8, AY - 19],
];
const BANNERS = [AX - 18, AX + 18] as const;
/** Points smoke rises from, per state (sprite space). */
const SMOKE_SRC: readonly [number, number][] = [
  [AX + 30, AY - 42], [AX - 8, AY - 62], [AX - 36, AY - 40], [AX + 12, WALL_TOP - 2], [AX - 22, WALL_TOP - 1], [AX + 6, AY - 70],
];

function crack(ctx: Ctx, rnd: () => number, x: number, y: number, len: number, dir: number, w: number): void {
  ctx.strokeStyle = 'rgba(28,18,12,0.9)';
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let cx = x;
  let cy = y;
  let a = dir;
  const steps = 3 + Math.floor(len / 3);
  for (let i = 0; i < steps; i++) {
    a += (rnd() - 0.5) * 1.1;
    cx += Math.cos(a) * (len / steps);
    cy += Math.sin(a) * (len / steps);
    ctx.lineTo(cx, cy);
    if (rnd() < 0.3) {
      // little branch
      ctx.moveTo(cx, cy);
      const b = a + (rnd() < 0.5 ? 0.9 : -0.9);
      ctx.lineTo(cx + Math.cos(b) * len * 0.25, cy + Math.sin(b) * len * 0.25);
      ctx.moveTo(cx, cy);
    }
  }
  ctx.stroke();
  // pale chipped edge
  ctx.strokeStyle = 'rgba(255,245,225,0.25)';
  ctx.lineWidth = w * 0.5;
  ctx.beginPath();
  ctx.moveTo(x + 0.6, y + 0.4);
  ctx.lineTo(x + Math.cos(dir) * len * 0.3 + 0.6, y + Math.sin(dir) * len * 0.3 + 0.4);
  ctx.stroke();
}

function scorch(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(20,12,8,${a})`);
  g.addColorStop(1, 'rgba(20,12,8,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Paints a damaged copy of the (already edged) keep sprite. */
export function paintKeepState(base: Sprite, state: KeepState): Sprite {
  if (state === 0) return base;
  const [c, ctx] = makeCanvas(base.canvas.width, base.canvas.height);
  ctx.drawImage(base.canvas, 0, 0);
  ctx.scale(RES, RES);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rnd = seeded(911 + state * 37);

  // Only paint over the keep itself.
  ctx.globalCompositeOperation = 'source-atop';

  // crystal dims step by step
  ctx.fillStyle = `rgba(16,20,40,${[0, 0.25, 0.45, 0.62][state]})`;
  ctx.beginPath();
  ctx.arc(AX, CRYSTAL_Y, 11, 0, Math.PI * 2);
  ctx.fill();

  // cracks inked across the walls and towers
  const cracks: [number, number, number, number][] = [
    [AX - 26, WALL_TOP + 3, 11, 1.2], [AX + 8, AY - 56, 13, 1.5], [AX + 24, WALL_TOP + 6, 10, 1.4],
    [AX - 34, AY - 34, 12, 1.6], [AX + 34, AY - 30, 12, 1.4], [AX - 4, AY - 44, 14, 1.3],
    [AX - 14, WALL_TOP + 10, 9, 1.0], [AX + 31, AY - 12, 10, 1.7], [AX - 30, AY - 10, 9, 1.5],
  ];
  const nCracks = [0, 3, 6, 9][state];
  for (let i = 0; i < nCracks; i++) {
    const [x, y, len, d] = cracks[i] as [number, number, number, number];
    crack(ctx, rnd, x, y, len, d, state === 3 ? 0.9 : 0.7);
  }

  // soot and scorch marks
  if (state >= 2) {
    scorch(ctx, AX + 30, AY - 36, 9, 0.55);
    scorch(ctx, AX - 6, AY - 60, 8, 0.5);
    scorch(ctx, AX - 24, WALL_TOP + 6, 7, 0.45);
  }
  if (state >= 3) {
    scorch(ctx, AX - 34, AY - 38, 9, 0.6);
    scorch(ctx, AX + 12, WALL_TOP + 8, 8, 0.55);
    scorch(ctx, AX, AY - 4, 10, 0.4);
  }

  // torn banners: bite chunks out of them
  ctx.globalCompositeOperation = 'source-over';
  const torn = state === 1 ? [BANNERS[1]] : state === 2 ? [BANNERS[1], BANNERS[0]] : [];
  for (const bx of torn) {
    // tear: rip the lower half with a jagged mask, repaint the wall behind it
    ctx.fillStyle = '#b5ad9c';
    ctx.beginPath();
    ctx.moveTo(bx - 3.6, WALL_TOP + 8);
    ctx.lineTo(bx - 1.5, WALL_TOP + 6.5);
    ctx.lineTo(bx + 0.5, WALL_TOP + 9);
    ctx.lineTo(bx + 2.2, WALL_TOP + 6);
    ctx.lineTo(bx + 3.6, WALL_TOP + 8.5);
    ctx.lineTo(bx + 3.6, WALL_TOP + 14.6);
    ctx.lineTo(bx - 3.6, WALL_TOP + 14.6);
    ctx.closePath();
    ctx.fill();
    // ragged strips still hanging
    ctx.strokeStyle = '#2a4a86';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 2.4, WALL_TOP + 7.5);
    ctx.lineTo(bx - 2.0, WALL_TOP + 11.5);
    ctx.moveTo(bx + 1.6, WALL_TOP + 7);
    ctx.lineTo(bx + 2.0, WALL_TOP + 10);
    ctx.stroke();
  }
  if (state === 3) {
    // both banners have fallen: blank the wall where they hung, lay them crumpled at the foot
    for (const bx of BANNERS) {
      ctx.fillStyle = '#b5ad9c';
      ctx.fillRect(bx - 3.6, WALL_TOP + 1.6, 7.2, 13);
      ctx.strokeStyle = 'rgba(28,18,12,0.7)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(bx - 3, WALL_TOP + 2);
      ctx.lineTo(bx + 3, WALL_TOP + 2);
      ctx.stroke();
      ctx.fillStyle = '#23407a';
      ctx.beginPath();
      ctx.moveTo(bx - 6, AY + 3);
      ctx.quadraticCurveTo(bx - 2, AY - 1, bx + 1, AY + 2);
      ctx.quadraticCurveTo(bx + 4, AY + 0.5, bx + 6, AY + 3.5);
      ctx.lineTo(bx + 3, AY + 5);
      ctx.lineTo(bx - 5, AY + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c9a85a';
      ctx.beginPath();
      ctx.arc(bx - 1, AY + 2.6, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // rubble at the base
    for (let i = 0; i < 9; i++) {
      const x = AX - 30 + rnd() * 60;
      const y = AY + 1 + rnd() * 5;
      ctx.fillStyle = i % 2 ? '#9b9384' : '#7d7668';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.2 + rnd() * 1.4, 0.8 + rnd(), rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return { ...base, canvas: c };
}

/** Per-match animated keep overlay: hit shake, smoke, flicker, red pulse, flawless gold flare. */
export class KeepFx {
  private lastLives = -1;
  private lostAny = false;
  private hit = 0;
  private time = 0;
  state: KeepState = 0;
  flawless = false;
  private readonly sprites = new Map<KeepState, Sprite>();

  reset(): void {
    this.lastLives = -1;
    this.lostAny = false;
    this.hit = 0;
    this.state = 0;
    this.flawless = false;
  }

  update(w: World, dt: number): void {
    this.time += dt;
    if (this.lastLives >= 0 && w.lives < this.lastLives) {
      this.hit = 0.45;
      this.lostAny = true;
    }
    this.lastLives = w.lives;
    if (w.lives < w.maxLives) this.lostAny = true;
    this.hit = Math.max(0, this.hit - dt);
    this.state = keepStateFor(w.lives, w.maxLives);
    this.flawless = w.state === 'victory' && !this.lostAny;
  }

  sprite(base: Sprite): Sprite {
    let s = this.sprites.get(this.state);
    if (!s) {
      s = paintKeepState(base, this.state);
      this.sprites.set(this.state, s);
    }
    return s;
  }

  /** Horizontal / vertical jolt of the keep sprite after a leak. */
  offset(): [number, number] {
    if (this.hit <= 0) return [0, 0];
    const k = this.hit / 0.45;
    return [Math.sin(this.time * 70) * 2.4 * k, Math.cos(this.time * 53) * 1.2 * k];
  }

  /** Multiplier for the crystal glow: dims and flickers as the keep fails. */
  crystalGlow(): number {
    if (this.flawless) return 1.6 + 0.3 * Math.sin(this.time * 4);
    const base = [1, 0.75, 0.5, 0.3][this.state] as number;
    if (this.state === 0) return base;
    // irregular flicker: sum of incommensurate sines, with occasional dropouts
    const f = Math.sin(this.time * 13.1) * Math.sin(this.time * 7.7 + 1.3);
    const drop = this.state >= 2 && Math.sin(this.time * 2.3) > 0.93 ? 0.25 : 1;
    return Math.max(0.05, base * (0.8 + 0.35 * f) * drop);
  }

  crystalColor(): string {
    return this.flawless ? '#ffd86a' : '#7fe0ff';
  }

  /** Smoke wisps, drawn just after the keep sprite (world space; x,y = keep anchor). */
  drawSmoke(ctx: Ctx, x: number, y: number): void {
    const n = [0, 2, 4, 6][this.state];
    if (n === 0) return;
    for (let s = 0; s < n; s++) {
      const [sx, sy] = SMOKE_SRC[s] as [number, number];
      const ox = x - AX + sx;
      const oy = y - AY + sy;
      for (let p = 0; p < 5; p++) {
        const life = (this.time * 0.32 + p / 5 + s * 0.17) % 1;
        const rise = life * 30;
        const drift = Math.sin(life * 5 + s) * 3 + life * 7;
        const r = 2 + life * 6;
        const a = (1 - life) * (life < 0.12 ? life / 0.12 : 1) * (0.22 + this.state * 0.08);
        ctx.fillStyle = `rgba(${this.state === 3 ? '46,34,32' : '58,54,52'},${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ox + drift, oy - rise, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.state >= 2) {
        // embers flicker at the source
        const e = 0.5 + 0.5 * Math.sin(this.time * 9 + s * 2);
        ctx.fillStyle = `rgba(255,${120 + Math.floor(e * 60)},40,${(0.5 + e * 0.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ox, oy, 0.9 + e * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** Additive glows (call inside the renderer's 'lighter' lighting pass). */
  drawLights(ctx: Ctx, x: number, y: number, glow: (color: string) => HTMLCanvasElement): void {
    if (this.state === 3) {
      // red windows and the slow ominous heartbeat
      const beat = Math.pow(0.5 + 0.5 * Math.sin(this.time * 1.6), 3);
      for (const [wx, wy] of WINDOWS) {
        ctx.globalAlpha = 0.45 + 0.35 * beat;
        ctx.drawImage(glow('#ff3020'), x - AX + wx - 5, y - AY + wy - 4, 11, 11);
      }
      ctx.globalAlpha = 0.12 + 0.28 * beat;
      ctx.drawImage(glow('#ff2a1a'), x - 80, y - 110, 160, 130);
    }
    if (this.flawless) {
      const p = 0.6 + 0.4 * Math.sin(this.time * 3);
      ctx.globalAlpha = 0.55 * p;
      ctx.drawImage(glow('#ffd86a'), x - 70, y - AY + CRYSTAL_Y - 70, 140, 140);
      // radiant rays
      ctx.globalAlpha = 0.35 * p;
      for (let i = 0; i < 6; i++) {
        const a = this.time * 0.4 + (i / 6) * Math.PI * 2;
        ctx.drawImage(glow('#fff0b0'), x + Math.cos(a) * 26 - 8, y - AY + CRYSTAL_Y + Math.sin(a) * 26 - 8, 16, 16);
      }
    }
    if (this.hit > 0) {
      ctx.globalAlpha = (this.hit / 0.45) * 0.5;
      ctx.drawImage(glow('#ff4030'), x - 60, y - 90, 120, 100);
    }
  }

  /** Red crystal flicker tint for the crystal itself (drawn over the sprite, normal blend). */
  drawCrystalShade(ctx: Ctx, x: number, y: number): void {
    if (this.state < 2 || this.flawless) return;
    const g = this.crystalGlow();
    ctx.globalAlpha = Math.max(0, Math.min(0.55, 0.6 - g));
    ctx.fillStyle = '#0c1020';
    ctx.beginPath();
    ctx.moveTo(x, y - AY + CRYSTAL_Y - 9);
    ctx.lineTo(x + 4, y - AY + CRYSTAL_Y);
    ctx.lineTo(x, y - AY + CRYSTAL_Y + 7);
    ctx.lineTo(x - 4, y - AY + CRYSTAL_Y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
