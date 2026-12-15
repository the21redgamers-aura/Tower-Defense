import { COLS, ROWS } from '../engine/constants';
import type { Grid, TileKind } from '../engine/grid';
import type { Biome } from '../types';
import { hash2, makeCanvas, shade } from './pixel';
import { sprites } from './sprites';

/** Art resolution: 16 px per tile. The renderer draws the baked layer at 2x. */
export const ART_TILE = 16;

export interface BiomePalette {
  grass: string;
  grassDots: readonly string[];
  flowers: readonly string[];
  high: string;
  road: string;
  causeway: string;
  water: string;
  waterLight: string;
  lavaRock: string;
  lava: string;
  bog: string;
  rock: string;
  treeLeaf: string;
  treeTrunk: string;
  tree: 'oak' | 'pine' | 'dead' | 'spike';
  ambient: string;
  darkness: number;
}

export const BIOMES: Readonly<Record<Biome, BiomePalette>> = {
  meadow: { grass: '#4f9d3a', grassDots: ['#5fb446', '#3f8530', '#6cc24f'], flowers: ['#ffe14a', '#ff7ab0', '#ffffff'], high: '#8fae6a', road: '#b9a27a', causeway: '#9a958a', water: '#3d8fd6', waterLight: '#9fd8ff', lavaRock: '#4a3b36', lava: '#ff7a1a', bog: '#5a4a32', rock: '#8a8a8a', treeLeaf: '#2f8a3a', treeTrunk: '#6b4a2b', tree: 'oak', ambient: '#fff2c0', darkness: 0 },
  forest: { grass: '#33743a', grassDots: ['#3f8a44', '#2a6030', '#4a9a4a'], flowers: ['#d9f27a', '#a0e0ff'], high: '#6f8f5a', road: '#8f7a58', causeway: '#7a756a', water: '#2f7fb0', waterLight: '#8fd0ff', lavaRock: '#4a3b36', lava: '#ff7a1a', bog: '#4a3a28', rock: '#7a7a72', treeLeaf: '#1f5e2f', treeTrunk: '#5a3a22', tree: 'pine', ambient: '#c8ffd0', darkness: 0.08 },
  volcanic: { grass: '#4a3b36', grassDots: ['#5c4840', '#3a2d29', '#614c44'], flowers: ['#ff7a1a'], high: '#8a7464', road: '#6d5a4e', causeway: '#5a5048', water: '#3d8fd6', waterLight: '#9fd8ff', lavaRock: '#3a2a26', lava: '#ff6a1a', bog: '#3a2a22', rock: '#5a4a44', treeLeaf: '#3a2a22', treeTrunk: '#2a1d16', tree: 'dead', ambient: '#ffb070', darkness: 0.12 },
  abbey: { grass: '#5b6b5a', grassDots: ['#6a7a66', '#4c5a4a', '#73856a'], flowers: ['#c8e0a0'], high: '#7f8a7a', road: '#8a8a86', causeway: '#9a978e', water: '#2f6f7a', waterLight: '#8fd8e0', lavaRock: '#4a3b36', lava: '#ff7a1a', bog: '#4a4a3a', rock: '#7a7a7a', treeLeaf: '#3f6a3a', treeTrunk: '#4a3a2a', tree: 'oak', ambient: '#c0e8ff', darkness: 0.15 },
  mire: { grass: '#3c4a2f', grassDots: ['#4a5a36', '#323e27', '#55663c'], flowers: ['#b0ff6a', '#7a6aa0'], high: '#5a6a4a', road: '#5a5040', causeway: '#5a5a50', water: '#2c4d3f', waterLight: '#7ac0a0', lavaRock: '#3a2a26', lava: '#ff7a1a', bog: '#2e2518', rock: '#55584e', treeLeaf: '#2a3a22', treeTrunk: '#3a2c1e', tree: 'dead', ambient: '#c0ff9a', darkness: 0.22 },
  citadel: { grass: '#2a2433', grassDots: ['#352d40', '#221d2a', '#3d3350'], flowers: ['#a050ff'], high: '#4a405a', road: '#4a4155', causeway: '#4a4155', water: '#3a2050', waterLight: '#a070ff', lavaRock: '#1e1822', lava: '#ff3a4a', bog: '#2a1e2a', rock: '#3a3344', treeLeaf: '#3a3344', treeTrunk: '#1a1622', tree: 'spike', ambient: '#ff90c0', darkness: 0.35 },
};

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, c: string, w = 1, h = 1): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

function ground(ctx: Ctx, pal: BiomePalette, tx: number, ty: number, flowers: boolean): void {
  const ox = tx * ART_TILE;
  const oy = ty * ART_TILE;
  px(ctx, ox, oy, pal.grass, ART_TILE, ART_TILE);
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(hash2(tx, ty, i) * ART_TILE);
    const y = Math.floor(hash2(ty, tx, i + 50) * ART_TILE);
    px(ctx, ox + x, oy + y, pal.grassDots[i % pal.grassDots.length] as string);
  }
  if (flowers && hash2(tx, ty, 99) < 0.25) {
    const fx = 3 + Math.floor(hash2(tx, ty, 7) * 10);
    const fy = 3 + Math.floor(hash2(tx, ty, 8) * 10);
    px(ctx, ox + fx, oy + fy, pal.flowers[Math.floor(hash2(tx, ty, 9) * pal.flowers.length)] as string);
  }
}

function paintTile(ctx: Ctx, grid: Grid, pal: BiomePalette, tx: number, ty: number): void {
  const kind = grid.kind(tx, ty);
  const ox = tx * ART_TILE;
  const oy = ty * ART_TILE;
  const same = (dx: number, dy: number, k: TileKind | TileKind[]): boolean => {
    const nx = tx + dx;
    const ny = ty + dy;
    if (!grid.inBounds(nx, ny)) return true;
    const nk = grid.kind(nx, ny);
    return Array.isArray(k) ? k.includes(nk) : nk === k;
  };
  switch (kind) {
    case 'grass':
    case 'tree':
    case 'rock':
    case 'pillar':
    case 'keep':
    case 'fountain':
      ground(ctx, pal, tx, ty, kind === 'grass');
      break;
    case 'high': {
      px(ctx, ox, oy, pal.high, ART_TILE, ART_TILE);
      for (let i = 0; i < 10; i++) px(ctx, ox + Math.floor(hash2(tx, ty, i) * 16), oy + Math.floor(hash2(ty, tx, i) * 16), shade(pal.high, i % 2 ? 14 : -14));
      if (!same(0, 1, 'high')) px(ctx, ox, oy + 14, shade(pal.high, -50), 16, 2);
      if (!same(1, 0, 'high')) px(ctx, ox + 15, oy, shade(pal.high, -35), 1, 16);
      if (!same(0, -1, 'high')) px(ctx, ox, oy, shade(pal.high, 30), 16, 1);
      break;
    }
    case 'road': {
      px(ctx, ox, oy, shade(pal.road, -25), ART_TILE, ART_TILE);
      for (let y = 0; y < 16; y += 4)
        for (let x = (y / 4) % 2 ? 2 : 0; x < 16; x += 4) {
          const c = shade(pal.road, Math.floor(hash2(tx * 4 + x, ty * 4 + y, 3) * 20) - 8);
          px(ctx, ox + x, oy + y, c, 3, 3);
        }
      roadEdges(ctx, ox, oy, pal.road, same, ['road', 'keep', 'portal']);
      break;
    }
    case 'causeway': {
      px(ctx, ox, oy, shade(pal.causeway, -30), ART_TILE, ART_TILE);
      for (let y = 0; y < 16; y += 4)
        for (let x = (y / 4) % 2 ? -4 : 0; x < 16; x += 8) {
          const c = shade(pal.causeway, Math.floor(hash2(tx * 8 + x, ty * 4 + y, 5) * 18) - 6);
          px(ctx, ox + Math.max(0, x), oy + y, c, Math.min(7, 7 + Math.min(0, x)), 3);
        }
      roadEdges(ctx, ox, oy, pal.causeway, same, ['causeway', 'keep', 'portal']);
      break;
    }
    case 'water':
      px(ctx, ox, oy, pal.water, ART_TILE, ART_TILE);
      if (!same(0, -1, ['water', 'fountain'])) px(ctx, ox, oy, pal.waterLight, 16, 1);
      if (!same(-1, 0, ['water', 'fountain'])) px(ctx, ox, oy, pal.waterLight, 1, 16);
      if (!same(0, 1, ['water', 'fountain'])) px(ctx, ox, oy + 15, shade(pal.water, -30), 16, 1);
      if (!same(1, 0, ['water', 'fountain'])) px(ctx, ox + 15, oy, shade(pal.water, -30), 1, 16);
      break;
    case 'lava':
      px(ctx, ox, oy, pal.lavaRock, ART_TILE, ART_TILE);
      for (let i = 0; i < 6; i++) {
        const x = Math.floor(hash2(tx, ty, i) * 14);
        const y = Math.floor(hash2(ty, tx, i + 9) * 14);
        px(ctx, ox + x, oy + y, shade(pal.lava, -60), 3, 1);
      }
      break;
    case 'bog':
      px(ctx, ox, oy, pal.bog, ART_TILE, ART_TILE);
      for (let i = 0; i < 6; i++) px(ctx, ox + Math.floor(hash2(tx, ty, i) * 14), oy + Math.floor(hash2(ty, tx, i) * 14), shade(pal.bog, 18), 2, 1);
      break;
    case 'portal':
      ground(ctx, pal, tx, ty, false);
      px(ctx, ox + 2, oy + 2, '#1a0f2a', 12, 12);
      break;
  }
}

function roadEdges(ctx: Ctx, ox: number, oy: number, base: string, same: (dx: number, dy: number, k: TileKind[]) => boolean, ks: TileKind[]): void {
  const edge = shade(base, -55);
  if (!same(0, -1, ks)) px(ctx, ox, oy, edge, 16, 1);
  if (!same(0, 1, ks)) px(ctx, ox, oy + 15, edge, 16, 1);
  if (!same(-1, 0, ks)) px(ctx, ox, oy, edge, 1, 16);
  if (!same(1, 0, ks)) px(ctx, ox + 15, oy, edge, 1, 16);
}

function tree(ctx: Ctx, pal: BiomePalette, tx: number, ty: number): void {
  const ox = tx * ART_TILE;
  const oy = ty * ART_TILE;
  px(ctx, ox + 3, oy + 13, 'rgba(0,0,0,0.25)', 11, 3);
  if (pal.tree === 'pine') {
    px(ctx, ox + 7, oy + 11, pal.treeTrunk, 2, 4);
    for (let i = 0; i < 9; i++) {
      const w = 2 + Math.floor(i * 1.2);
      px(ctx, ox + 8 - w / 2, oy - 2 + i * 1.5, pal.treeLeaf, w, 2);
    }
    px(ctx, ox + 9, oy + 4, shade(pal.treeLeaf, 25), 2, 1);
  } else if (pal.tree === 'dead') {
    px(ctx, ox + 7, oy + 3, pal.treeTrunk, 2, 12);
    px(ctx, ox + 4, oy + 5, pal.treeTrunk, 3, 1);
    px(ctx, ox + 4, oy + 3, pal.treeTrunk, 1, 2);
    px(ctx, ox + 9, oy + 7, pal.treeTrunk, 3, 1);
    px(ctx, ox + 11, oy + 5, pal.treeTrunk, 1, 2);
  } else if (pal.tree === 'spike') {
    for (let i = 0; i < 12; i++) {
      const w = Math.max(1, 6 - Math.floor(i / 2));
      px(ctx, ox + 8 - w / 2, oy + 14 - i, i % 3 ? '#3a3344' : '#5a2a6a', w, 1);
    }
    px(ctx, ox + 7, oy + 4, '#c070ff', 1, 1);
  } else {
    px(ctx, ox + 7, oy + 10, pal.treeTrunk, 2, 5);
    for (let y = 0; y < 10; y++) {
      const w = Math.round(12 - Math.abs(y - 5) * 1.5);
      px(ctx, ox + 8 - w / 2, oy + y, pal.treeLeaf, w, 1);
    }
    px(ctx, ox + 5, oy + 2, shade(pal.treeLeaf, 30), 2, 2);
    px(ctx, ox + 10, oy + 6, shade(pal.treeLeaf, -20), 2, 2);
  }
}

function rock(ctx: Ctx, pal: BiomePalette, tx: number, ty: number, pillar: boolean): void {
  const ox = tx * ART_TILE;
  const oy = ty * ART_TILE;
  px(ctx, ox + 2, oy + 12, 'rgba(0,0,0,0.25)', 12, 3);
  if (pillar) {
    const c = pal.rock;
    px(ctx, ox + 5, oy + 1, c, 6, 13);
    px(ctx, ox + 9, oy + 1, shade(c, -30), 2, 13);
    px(ctx, ox + 4, oy + 12, shade(c, 10), 8, 2);
    px(ctx, ox + 4, oy + 1, shade(c, 15), 8, 2);
  } else {
    px(ctx, ox + 3, oy + 5, pal.rock, 10, 8);
    px(ctx, ox + 4, oy + 3, pal.rock, 7, 2);
    px(ctx, ox + 9, oy + 5, shade(pal.rock, -28), 4, 8);
    px(ctx, ox + 4, oy + 4, shade(pal.rock, 30), 3, 1);
  }
}

function fountain(ctx: Ctx, tx: number, ty: number): void {
  const ox = tx * ART_TILE;
  const oy = ty * ART_TILE;
  px(ctx, ox + 1, oy + 3, '#bdb6a2', 30, 27);
  px(ctx, ox + 3, oy + 5, '#3d8fd6', 26, 22);
  px(ctx, ox + 3, oy + 5, '#7fc4ff', 26, 2);
  px(ctx, ox + 13, oy + 10, '#d8d2c0', 6, 12);
  px(ctx, ox + 14, oy + 6, '#7fe0ff', 4, 4);
  px(ctx, ox + 15, oy + 5, '#ffffff', 2, 1);
}

/** Bakes the static terrain of a map at art resolution (352x208). */
export function bakeTerrain(grid: Grid, biome: Biome): HTMLCanvasElement {
  const pal = BIOMES[biome];
  const [c, ctx] = makeCanvas(COLS * ART_TILE, ROWS * ART_TILE);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) paintTile(ctx, grid, pal, tx, ty);
  let fountainDone = false;
  let keepDone = false;
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const k = grid.kind(tx, ty);
      if (k === 'tree') tree(ctx, pal, tx, ty);
      else if (k === 'rock') rock(ctx, pal, tx, ty, false);
      else if (k === 'pillar') rock(ctx, pal, tx, ty, true);
      else if (k === 'fountain' && !fountainDone) {
        fountain(ctx, tx, ty);
        fountainDone = true;
      } else if (k === 'keep' && !keepDone) {
        keepDone = true;
        const ks = sprites.keep();
        px(ctx, tx * ART_TILE + 1, ty * ART_TILE + 26, 'rgba(0,0,0,0.3)', 30, 6);
        ctx.drawImage(ks, tx * ART_TILE + 16 - ks.width / 2, ty * ART_TILE + 32 - ks.height);
      }
    }
  return c;
}

export interface AnimatedTile {
  x: number;
  y: number;
  kind: 'water' | 'lava' | 'portal' | 'fountain';
}

export function animatedTiles(grid: Grid): AnimatedTile[] {
  const out: AnimatedTile[] = [];
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const k = grid.kind(tx, ty);
      if (k === 'water' || k === 'lava' || k === 'portal' || k === 'fountain') out.push({ x: tx, y: ty, kind: k });
    }
  return out;
}
