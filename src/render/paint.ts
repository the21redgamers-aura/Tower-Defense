/**
 * Shared painting toolkit for the high-resolution procedural art: supersampled canvases,
 * seeded value noise, colour math, soft shadows and glows. Everything is drawn with smooth
 * vector shapes and gradients at RES device pixels per world pixel, then scaled down.
 */

/** Supersampling factor for cached sprites (device pixels per world pixel). */
export const RES = 3;

export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx];
}

/** A cached, supersampled image with its size and anchor in world units. */
export interface Sprite {
  canvas: HTMLCanvasElement;
  /** Size in world pixels. */
  w: number;
  h: number;
  /** Anchor (usually the feet / ground contact point) in world pixels from the top-left. */
  ax: number;
  ay: number;
}

/** Creates a sprite of w x h world pixels; draw() works in world units. */
export function paintSprite(w: number, h: number, ax: number, ay: number, draw: (ctx: Ctx) => void): Sprite {
  const [c, ctx] = makeCanvas(w * RES, h * RES);
  ctx.scale(RES, RES);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  return { canvas: c, w, h, ax, ay };
}

export function drawSprite(ctx: Ctx, s: Sprite, x: number, y: number, scale = 1, flip = false): void {
  const w = s.w * scale;
  const h = s.h * scale;
  if (flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(s.canvas, -s.ax * scale, -s.ay * scale, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(s.canvas, x - s.ax * scale, y - s.ay * scale, w, h);
  }
}

/** Returns a copy of the sprite filled with a flat colour (for hit flashes, frost tint). */
export function tinted(s: Sprite, color: string, alpha = 1): Sprite {
  const [c, ctx] = makeCanvas(s.canvas.width, s.canvas.height);
  ctx.drawImage(s.canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return { ...s, canvas: c };
}

/** Adds a thin, soft dark edge around a sprite so it separates from busy ground. */
export function edged(s: Sprite, color = 'rgba(12,9,6,0.42)', px = 0.5): Sprite {
  const [c, ctx] = makeCanvas(s.canvas.width, s.canvas.height);
  const d = px * RES;
  ctx.globalAlpha = 1;
  // stamp the silhouette in 8 directions, then darken it to the edge colour
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.drawImage(s.canvas, Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(s.canvas, 0, 0);
  return { ...s, canvas: c };
}

// ---------------- colour ----------------

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((ch) => ch + ch).join('') : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hex(r: number, g: number, b: number): string {
  const c = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mixes two #rrggbb colours (t=0 gives a, t=1 gives b). */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return hex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export const lighten = (c: string, t: number): string => mix(c, '#ffffff', t);
export const darken = (c: string, t: number): string => mix(c, '#000000', t);

export function rgba(c: string, a: number): string {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${a})`;
}

// ---------------- noise ----------------

/** Deterministic hash of integer coordinates to [0, 1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Smooth 2D value noise in [0, 1). */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

/** Fractal value noise (octaves of noise2), roughly in [0, 1). */
export function fbm(x: number, y: number, octaves = 4, seed = 0): number {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * f, y * f, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

/** Small deterministic RNG for laying out decorations. */
export function seeded(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------- shapes ----------------

/** Soft elliptical contact shadow. */
export function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.35): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(0.6, `rgba(0,0,0,${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Radial light blob (use with 'lighter' compositing for glows). */
export function glowBlob(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.35, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Linear gradient helper: lit from the upper left. */
export function vgrad(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, Math.PI * 2);
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Closed smooth blob through the given points (Catmull-Rom style midpoints). */
export function blob(ctx: Ctx, pts: [number, number][]): void {
  ctx.beginPath();
  const n = pts.length;
  const mid = (i: number): [number, number] => {
    const a = pts[i % n] as [number, number];
    const b = pts[(i + 1) % n] as [number, number];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const m0 = mid(n - 1);
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i] as [number, number];
    const m = mid(i);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

/** Irregular rounded blob around a centre, for foliage, rocks and clouds. */
export function lumpy(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, bumps: number, jitter: number, rnd: () => number): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * Math.PI * 2;
    const k = 1 + (rnd() - 0.5) * jitter;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  blob(ctx, pts);
}

/** Thin dark outline used sparingly to keep shapes readable on busy terrain. */
export function outline(ctx: Ctx, color = 'rgba(12,8,6,0.55)', width = 0.9): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
