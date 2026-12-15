// Low-level helpers for building pixel-art canvases. All sprites are generated at runtime.

export type Palette = Readonly<Record<string, string>>;

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unsupported');
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/** Builds a canvas from rows of palette characters ('.' and ' ' are transparent). */
export function fromMatrix(rows: readonly string[], pal: Palette): HTMLCanvasElement {
  const h = rows.length;
  const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const [c, ctx] = makeCanvas(w, h);
  for (let y = 0; y < h; y++) {
    const row = rows[y] as string;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x] as string;
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** Adds a 1px outline around opaque pixels (canvas grows by 2). */
export function outlined(src: HTMLCanvasElement, color = '#0d0b16'): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const sctx = src.getContext('2d');
  if (!sctx) return src;
  const data = sctx.getImageData(0, 0, w, h).data;
  const [c, ctx] = makeCanvas(w + 2, h + 2);
  ctx.fillStyle = color;
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (data[(y * w + x) * 4 + 3] as number) > 20;
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  ctx.drawImage(src, 1, 1);
  return c;
}

export function flipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

/** Solid-colour copy of a sprite's shape (used for hit flashes and tints). */
export function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Walk frame: shifts the bottom leg rows sideways and bobs the body up one pixel. */
export function walkFrame(rows: readonly string[], legRows = 2): string[] {
  const out = rows.map((r) => r);
  const n = out.length;
  for (let i = 0; i < legRows; i++) {
    const idx = n - 1 - i;
    const r = out[idx] as string;
    out[idx] = i % 2 === 0 ? r.slice(1) + '.' : '.' + r.slice(0, -1);
  }
  // body bob: move non-leg rows up by one
  const body = out.slice(0, n - legRows);
  body.push('.'.repeat((rows[0] as string).length));
  return [...body.slice(1), ...out.slice(n - legRows)];
}

/** Small deterministic hash for per-tile variation. */
export function hash2(x: number, y: number, s = 0): number {
  let h = Math.imul(x * 374761393 + y * 668265263 + s * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Soft radial glow sprite (white core), cached per colour by callers. */
export function glowSprite(color: string, size = 32): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color + 'aa');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}
