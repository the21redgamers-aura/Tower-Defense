export interface Positioned {
  x: number;
  y: number;
}

/** Uniform grid buckets for fast radius queries. */
export class SpatialHash<T extends Positioned> {
  private readonly cells: T[][] = [];

  constructor(
    private readonly cols: number,
    private readonly rows: number,
    private readonly size: number,
  ) {
    for (let i = 0; i < cols * rows; i++) this.cells.push([]);
  }

  clear(): void {
    for (const c of this.cells) c.length = 0;
  }

  private cx(x: number): number {
    const c = Math.floor(x / this.size);
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  private cy(y: number): number {
    const c = Math.floor(y / this.size);
    return c < 0 ? 0 : c >= this.rows ? this.rows - 1 : c;
  }

  insert(o: T): void {
    (this.cells[this.cy(o.y) * this.cols + this.cx(o.x)] as T[]).push(o);
  }

  /** Writes all objects whose center is within r of (x, y) into out (cleared first). */
  query(x: number, y: number, r: number, out: T[]): T[] {
    out.length = 0;
    const x0 = this.cx(x - r);
    const x1 = this.cx(x + r);
    const y0 = this.cy(y - r);
    const y1 = this.cy(y + r);
    const r2 = r * r;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const cell = this.cells[cy * this.cols + cx] as T[];
        for (let i = 0; i < cell.length; i++) {
          const o = cell[i] as T;
          const dx = o.x - x;
          const dy = o.y - y;
          if (dx * dx + dy * dy <= r2) out.push(o);
        }
      }
    }
    return out;
  }
}
