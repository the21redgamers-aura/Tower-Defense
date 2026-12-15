import { COLS, ROWS } from './constants';
import type { Grid } from './grid';

export const UNREACHABLE = -1;
const queue = new Int32Array(COLS * ROWS);

/**
 * Breadth-first distance field (4-neighbour) from the goal tiles over walkable tiles.
 * `extraBlocked` lets callers test a hypothetical tower placement without mutating the grid.
 */
export function computeFlowField(grid: Grid, goals: readonly number[], extraBlocked = -1, out?: Int32Array): Int32Array {
  const dist = out ?? new Int32Array(COLS * ROWS);
  dist.fill(UNREACHABLE);
  let head = 0;
  let tail = 0;
  for (const g of goals) {
    if (g === extraBlocked) continue;
    dist[g] = 0;
    queue[tail++] = g;
  }
  while (head < tail) {
    const cur = queue[head++] as number;
    const cx = cur % COLS;
    const cy = (cur - cx) / COLS;
    const nd = (dist[cur] as number) + 1;
    for (let k = 0; k < 4; k++) {
      const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0);
      const ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (dist[ni] !== UNREACHABLE || ni === extraBlocked || !grid.walkable(ni)) continue;
      dist[ni] = nd;
      queue[tail++] = ni;
    }
  }
  return dist;
}

const testField = new Int32Array(COLS * ROWS);

/**
 * Anti-block rule: returns true when blocking `tile` still leaves every spawn tile and every
 * tile currently occupied by a ground walker connected to the goal.
 */
export function placementKeepsPaths(
  grid: Grid,
  goals: readonly number[],
  spawnTiles: readonly number[],
  tile: number,
  occupiedByWalkers: readonly number[],
): boolean {
  computeFlowField(grid, goals, tile, testField);
  for (const s of spawnTiles) if (testField[s] === UNREACHABLE) return false;
  for (const o of occupiedByWalkers) if (o !== tile && testField[o] === UNREACHABLE) return false;
  return true;
}

const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** Picks the neighbouring tile (8-way, no corner cutting) with the lowest distance. Returns -1 if none. */
export function bestNeighbor(grid: Grid, field: Int32Array, tx: number, ty: number): number {
  let best = -1;
  let bestD = Number.MAX_SAFE_INTEGER;
  for (const [dx, dy] of DIRS) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
    const ni = ny * COLS + nx;
    const d = field[ni] as number;
    if (d === UNREACHABLE) continue;
    if (dx !== 0 && dy !== 0) {
      if (!grid.walkable(ty * COLS + nx) || !grid.walkable(ny * COLS + tx)) continue;
    }
    // Prefer orthogonal moves on ties for cleaner lanes.
    const score = d * 2 + (dx !== 0 && dy !== 0 ? 1 : 0);
    if (score < bestD) {
      bestD = score;
      best = ni;
    }
  }
  return best;
}
