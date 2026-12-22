import { darken, lighten, type Ctx } from './paint';

/**
 * The inked, cel-shaded house style shared by every character.
 *
 * Rules (applied everywhere so the cast reads as one hand-made set):
 *  - one light, from the upper left;
 *  - flat colour in three tones: a hard-edged shadow on the side away from the light,
 *    the base colour, and a thin rim highlight on the lit edge; no airbrushed gradients;
 *  - a warm black ink outline, heavier on silhouettes than on interior lines.
 */

export const INK = '#1b120e';
export const TAU = Math.PI * 2;

/** Unit vector pointing toward the light (up and to the left). */
const LX = -0.6;
const LY = -0.8;

export type PathFn = (c: Ctx) => void;

export interface CelOpts {
  /** Shadow colour (default: base darkened). */
  dark?: string;
  /** Highlight colour, or null for none (default: base lightened). */
  hi?: string | null;
  /** How deep the shadow band is, in world px. */
  shade?: number;
  /** Rim highlight width, in world px. */
  rim?: number;
  /** Outline width; 0 for none. */
  line?: number;
  alpha?: number;
}

/**
 * Fills a shape in three flat tones and inks its outline. The shadow is the part
 * of the shape that falls off it when nudged toward the light, which gives a clean
 * crescent on the far side of any silhouette without hand-drawing it.
 */
export function cel(ctx: Ctx, path: PathFn, base: string, o: CelOpts = {}): void {
  const d = o.shade ?? 1.8;
  const rim = o.rim ?? 0.8;
  const alpha = o.alpha ?? 1;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  path(ctx);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fill();
  const hi = o.hi === undefined ? lighten(base, 0.28) : o.hi;
  if (hi && rim > 0) {
    // Light rim: everywhere outside the shape shifted away from the light.
    ctx.beginPath();
    ctx.rect(-500, -500, 1000, 1000);
    ctx.save();
    ctx.translate(-LX * rim, -LY * rim);
    path(ctx);
    ctx.restore();
    ctx.fillStyle = hi;
    ctx.fill('evenodd');
  }
  if (d > 0) {
    // Shadow: everywhere outside the shape shifted toward the light.
    ctx.beginPath();
    ctx.rect(-500, -500, 1000, 1000);
    ctx.save();
    ctx.translate(LX * d, LY * d);
    path(ctx);
    ctx.restore();
    ctx.fillStyle = o.dark ?? darken(base, 0.36);
    ctx.fill('evenodd');
  }
  ctx.restore();
  const line = o.line ?? 1.1;
  if (line > 0) {
    ctx.beginPath();
    path(ctx);
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** A thin interior ink line (creases, seams, cracks). */
export function crease(ctx: Ctx, pts: readonly (readonly [number, number])[], w = 0.55, color = INK, alpha = 0.85): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const [x0, y0] = pts[0] as readonly [number, number];
  ctx.moveTo(x0, y0);
  if (pts.length === 3) {
    const [x1, y1] = pts[1] as readonly [number, number];
    const [x2, y2] = pts[2] as readonly [number, number];
    ctx.quadraticCurveTo(x1, y1, x2, y2);
  } else for (let i = 1; i < pts.length; i++) ctx.lineTo((pts[i] as readonly [number, number])[0], (pts[i] as readonly [number, number])[1]);
  ctx.stroke();
  ctx.restore();
}

// ---------------- path builders ----------------

export const oval = (x: number, y: number, rx: number, ry: number, rot = 0): PathFn => (c) => c.ellipse(x, y, rx, ry, rot, 0, TAU);

export const poly = (pts: readonly (readonly [number, number])[]): PathFn => (c) => {
  pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
};

/** A closed shape through the points with rounded corners (quadratic smoothing). */
export const smooth = (pts: readonly (readonly [number, number])[]): PathFn => (c) => {
  const n = pts.length;
  const mid = (i: number): [number, number] => {
    const a = pts[i % n] as readonly [number, number];
    const b = pts[(i + 1) % n] as readonly [number, number];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const m0 = mid(n - 1);
  c.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i] as readonly [number, number];
    const m = mid(i);
    c.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  c.closePath();
};

/** A tapered limb from (x0,y0) radius r0 to (x1,y1) radius r1, with round ends. */
export const capsule = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number): PathFn => (c) => {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const n = a + Math.PI / 2;
  c.moveTo(x0 + Math.cos(n) * r0, y0 + Math.sin(n) * r0);
  c.arc(x0, y0, r0, n, n + Math.PI);
  c.lineTo(x1 - Math.cos(n) * r1, y1 - Math.sin(n) * r1);
  c.arc(x1, y1, r1, n + Math.PI, n + TAU);
  c.closePath();
};

export const rrect = (x: number, y: number, w: number, h: number, r: number): PathFn => (c) => c.roundRect(x, y, w, h, r);

// ---------------- small parts ----------------

/** A bright eye: glowing for monsters, with a catchlight so it reads as alive. */
export function eyeDot(ctx: Ctx, x: number, y: number, r: number, color: string, glow = 0): void {
  if (glow > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha *= glow;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.38, 0, TAU);
  ctx.fill();
}

/** An almond eye with a slit or round pupil, for faces that need expression. */
export function almondEye(ctx: Ctx, x: number, y: number, w: number, h: number, iris: string, slant = 0.25): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slant);
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.quadraticCurveTo(0, -h * 1.6, w, 0);
  ctx.quadraticCurveTo(0, h * 1.2, -w, 0);
  ctx.closePath();
  ctx.fillStyle = iris;
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(w * 0.15, -h * 0.1, w * 0.28, h * 0.75, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(-w * 0.1, -h * 0.35, Math.max(0.25, h * 0.28), 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.quadraticCurveTo(0, -h * 1.6, w, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();
}

/** Additive glow, e.g. for runes, flames and magic. */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, a = 0.7): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha *= a;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Flat metal/ blade strip with an inked edge and a single bright glint. */
export function bladeShape(ctx: Ctx, x: number, y: number, len: number, w: number, ang: number, metal = '#c9ced6', jag = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const pts: [number, number][] = jag
    ? [[0, -w * 0.5], [len * 0.3, -w * 0.65], [len * 0.45, -w * 0.3], [len * 0.62, -w * 0.75], [len * 0.8, -w * 0.4], [len, 0], [len * 0.5, w * 0.55], [0, w * 0.5]]
    : [[0, -w * 0.5], [len * 0.82, -w * 0.5], [len, 0], [len * 0.82, w * 0.5], [0, w * 0.5]];
  cel(ctx, poly(pts), metal, { shade: w * 0.45, rim: 0.4, line: 0.8, hi: '#ffffff' });
  ctx.restore();
}

export { darken, lighten };

/**
 * Makes every linear gradient drawn on this context step in hard bands instead of
 * blending smoothly, so older shaded art (towers, the keep) picks up the cel look.
 * Each colour stop holds until halfway to the next one.
 */
export function stepGradients(ctx: Ctx): void {
  const make = ctx.createLinearGradient.bind(ctx);
  ctx.createLinearGradient = (x0: number, y0: number, x1: number, y1: number): CanvasGradient => {
    const g = make(x0, y0, x1, y1);
    const add = g.addColorStop.bind(g);
    let prev: { o: number; c: string } | null = null;
    g.addColorStop = (o: number, c: string): void => {
      if (prev) {
        const m = (prev.o + o) / 2;
        add(m, prev.c);
        add(m, c);
      }
      add(o, c);
      prev = { o, c };
    };
    return g;
  };
}
