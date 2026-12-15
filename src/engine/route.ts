import type { Vec } from '../types';
import { TILE } from './constants';

/** A polyline path in world pixels with cumulative arc length lookup. */
export class Route {
  readonly pts: Vec[];
  readonly cum: number[] = [0];
  readonly length: number;

  constructor(tilePts: readonly (readonly [number, number])[]) {
    const pts: Vec[] = tilePts.map(([x, y]) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 }));
    // Extend the entry one tile outward so walkers enter from off-screen.
    if (pts.length >= 2) {
      const a = pts[0] as Vec;
      const b = pts[1] as Vec;
      const dx = Math.sign(a.x - b.x);
      const dy = Math.sign(a.y - b.y);
      pts.unshift({ x: a.x + dx * TILE, y: a.y + dy * TILE });
    }
    this.pts = pts;
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i] as Vec;
      const q = pts[i - 1] as Vec;
      total += Math.hypot(p.x - q.x, p.y - q.y);
      this.cum.push(total);
    }
    this.length = total;
  }

  /** Writes the position at distance d into out and returns the segment direction (unit vector components packed). */
  pointAt(d: number, out: { x: number; y: number; nx: number; ny: number }): void {
    const pts = this.pts;
    if (d <= 0) {
      const a = pts[0] as Vec;
      const b = pts[1] as Vec;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      out.x = a.x;
      out.y = a.y;
      out.nx = (b.x - a.x) / len;
      out.ny = (b.y - a.y) / len;
      return;
    }
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if ((this.cum[mid] as number) <= d) lo = mid;
      else hi = mid;
    }
    const a = pts[lo] as Vec;
    const b = pts[hi] as Vec;
    const segLen = (this.cum[hi] as number) - (this.cum[lo] as number) || 1;
    const t = Math.min(1, (d - (this.cum[lo] as number)) / segLen);
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    out.nx = (b.x - a.x) / segLen;
    out.ny = (b.y - a.y) / segLen;
  }

  /** Nearest arc-length distance on the route to a point (sampled). */
  nearest(px: number, py: number): { d: number; x: number; y: number; dist: number } {
    let best = { d: 0, x: 0, y: 0, dist: Infinity };
    const tmp = { x: 0, y: 0, nx: 0, ny: 0 };
    for (let d = TILE; d <= this.length; d += 4) {
      this.pointAt(d, tmp);
      const dist = Math.hypot(tmp.x - px, tmp.y - py);
      if (dist < best.dist) best = { d, x: tmp.x, y: tmp.y, dist };
    }
    return best;
  }
}
