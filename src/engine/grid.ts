import type { MapDef } from '../types';
import { COLS, ROWS, TILE } from './constants';

export type TileKind =
  | 'grass'
  | 'high'
  | 'road'
  | 'causeway'
  | 'water'
  | 'rock'
  | 'tree'
  | 'lava'
  | 'keep'
  | 'portal'
  | 'bog'
  | 'fountain'
  | 'pillar'
  | 'ice'
  | 'ley';

const CHAR_TO_TILE: Record<string, TileKind> = {
  '.': 'grass',
  h: 'high',
  '#': 'road',
  c: 'causeway',
  w: 'water',
  r: 'rock',
  t: 'tree',
  l: 'lava',
  K: 'keep',
  P: 'portal',
  b: 'bog',
  f: 'fountain',
  x: 'pillar',
  i: 'ice',
  L: 'ley',
};

const WALKABLE: ReadonlySet<TileKind> = new Set<TileKind>(['grass', 'high', 'road', 'causeway', 'keep', 'portal', 'bog', 'ice']);
const BUILDABLE: ReadonlySet<TileKind> = new Set<TileKind>(['grass', 'high', 'ley']);

export function tileFromChar(ch: string): TileKind {
  const t = CHAR_TO_TILE[ch];
  if (!t) throw new Error(`Unknown tile char '${ch}'`);
  return t;
}

export class Grid {
  readonly tiles: TileKind[] = [];
  /** 1 when a tower occupies the tile. */
  readonly occupied = new Uint8Array(COLS * ROWS);
  readonly keepTiles: number[] = [];

  constructor(map: MapDef) {
    if (map.tiles.length !== ROWS) throw new Error(`Map ${map.name}: expected ${ROWS} rows`);
    for (let y = 0; y < ROWS; y++) {
      const row = map.tiles[y] as string;
      if (row.length !== COLS) throw new Error(`Map ${map.name}: row ${y} has ${row.length} cols`);
      for (let x = 0; x < COLS; x++) this.tiles.push(tileFromChar(row[x] as string));
    }
    const paint: TileKind = map.routeTile;
    for (const route of map.routes) {
      for (let i = 0; i + 1 < route.length; i++) {
        const [ax, ay] = route[i] as [number, number];
        const [bx, by] = route[i + 1] as [number, number];
        if (ax !== bx && ay !== by) throw new Error(`Map ${map.name}: non axis-aligned route segment`);
        const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
        const sx = Math.sign(bx - ax);
        const sy = Math.sign(by - ay);
        for (let s = 0; s <= steps; s++) {
          const x = ax + sx * s;
          const y = ay + sy * s;
          if (!this.inBounds(x, y)) continue;
          const i2 = this.idx(x, y);
          const cur = this.tiles[i2];
          if (cur !== 'keep' && cur !== 'portal' && cur !== 'ice') this.tiles[i2] = paint;
        }
      }
    }
    const [kx, ky] = map.keep;
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++) {
        const i2 = this.idx(kx + dx, ky + dy);
        this.tiles[i2] = 'keep';
        this.keepTiles.push(i2);
      }
  }

  idx(x: number, y: number): number {
    return y * COLS + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < COLS && y < ROWS;
  }

  kind(x: number, y: number): TileKind {
    return this.tiles[this.idx(x, y)] as TileKind;
  }

  /** Terrain walkability ignoring towers. */
  terrainWalkable(i: number): boolean {
    return WALKABLE.has(this.tiles[i] as TileKind);
  }

  walkable(i: number): boolean {
    return this.occupied[i] === 0 && WALKABLE.has(this.tiles[i] as TileKind);
  }

  terrainBuildable(i: number): boolean {
    return BUILDABLE.has(this.tiles[i] as TileKind);
  }

  buildable(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return false;
    const i = this.idx(x, y);
    return this.occupied[i] === 0 && BUILDABLE.has(this.tiles[i] as TileKind);
  }

  buildableCount(): number {
    let n = 0;
    for (let i = 0; i < this.tiles.length; i++) if (this.terrainBuildable(i)) n++;
    return n;
  }

  static center(t: number): number {
    return t * TILE + TILE / 2;
  }

  static tileOf(px: number): number {
    return Math.floor(px / TILE);
  }
}
