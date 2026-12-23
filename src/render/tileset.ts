import { COLS, ROWS, TILE, WORLD_H, WORLD_W } from '../engine/constants';
import type { Grid, TileKind } from '../engine/grid';
import type { Biome } from '../types';
import { darken, ellipse, fbm, hash2, lighten, lumpy, makeCanvas, mix, rgb, rgba, seeded, softShadow, type Ctx } from './paint';

/**
 * Painted terrain. The ground is shaded per pixel from blurred, noise-warped material fields
 * (so roads, shores and cliffs get organic edges instead of tile seams), then vector details
 * (trees, rocks, grass, pebbles, fountains, portals) are painted on top.
 */

export type TreeStyle = 'oak' | 'pine' | 'dead' | 'spike' | 'snowpine' | 'cactus' | 'crystal';

export interface BiomePalette {
  grass: [string, string, string]; // mid, light, dark
  high: [string, string];
  road: [string, string];
  roadStyle: 'dirt' | 'cobble';
  causeway: [string, string];
  water: [string, string]; // deep, shallow
  shore: string;
  lava: string;
  lavaCrust: string;
  bog: [string, string];
  rock: string;
  leaf: [string, string, string]; // dark, mid, light
  trunk: string;
  tree: TreeStyle;
  flowers: readonly string[];
  tuft: string;
  ambient: string;
  darkness: number;
  /** Colour wash multiplied over the whole map (time of day / mood). */
  tint: string;
  /** Ice sheets: [deep, light]. */
  ice?: [string, string];
  /** Water is open sky: sprinkle stars and drifting cloud wisps into it. */
  skyWater?: boolean;
  /** Ground is snow or sand: lighter grass blades, fewer of them. */
  softGround?: boolean;
}

export const BIOMES: Readonly<Record<Biome, BiomePalette>> = {
  meadow: {
    grass: ['#5f913c', '#86ae4e', '#41702d'], high: ['#9a9468', '#7b7650'], road: ['#b49468', '#8a6c48'], roadStyle: 'dirt',
    causeway: ['#a39d90', '#7b766c'], water: ['#1d5c86', '#3fa1bf'], shore: '#cdb880', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#4d4230', '#2f2a1e'], rock: '#8d8a84', leaf: ['#2c5a26', '#3f7d32', '#6aa647'], trunk: '#5b3f26', tree: 'oak',
    flowers: ['#fff3a6', '#f5a3c8', '#ffffff', '#b9a6ff'], tuft: '#3d6e2b', ambient: '#fff2c8', darkness: 0, tint: '#fff6e0',
  },
  forest: {
    grass: ['#41703a', '#5b8a44', '#2c5129'], high: ['#7d8a5e', '#5e6a46'], road: ['#8a7150', '#62503a'], roadStyle: 'dirt',
    causeway: ['#8f897c', '#6a655c'], water: ['#1b4f6e', '#327f95'], shore: '#a89a6c', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#43392a', '#2a2419'], rock: '#7d7c74', leaf: ['#173d22', '#24592f', '#3f7d45'], trunk: '#4b3320', tree: 'pine',
    flowers: ['#e8f7a0', '#b8e2ff'], tuft: '#2b5427', ambient: '#d8ffd8', darkness: 0.06, tint: '#eaf6e4',
  },
  volcanic: {
    grass: ['#4f4641', '#655a52', '#35302d'], high: ['#71665d', '#544b44'], road: ['#7a6656', '#55463a'], roadStyle: 'dirt',
    causeway: ['#5e554e', '#433c37'], water: ['#1d4a66', '#2f7896'], shore: '#6e6258', lava: '#ff6a12', lavaCrust: '#2c211d',
    bog: ['#3a2c24', '#241b17'], rock: '#5a5049', leaf: ['#2a211c', '#3a2d25', '#4c3c31'], trunk: '#2e221b', tree: 'dead',
    flowers: ['#ff8a3a'], tuft: '#3d3430', ambient: '#ffb070', darkness: 0.1, tint: '#ffe2cc',
  },
  abbey: {
    grass: ['#566f4c', '#6f8a60', '#3f5639'], high: ['#848c7c', '#666d60'], road: ['#9a978e', '#6f6c66'], roadStyle: 'cobble',
    causeway: ['#a4a094', '#76726a'], water: ['#1e4b52', '#2f7a80'], shore: '#8f8f7c', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#46463a', '#2c2c24'], rock: '#848480', leaf: ['#2b4a2b', '#3f6a3a', '#668f55'], trunk: '#4a3a2a', tree: 'oak',
    flowers: ['#d8ecb0', '#ffffff'], tuft: '#3b5534', ambient: '#c8ecff', darkness: 0.12, tint: '#e2ecf2',
  },
  mire: {
    grass: ['#4a5638', '#5f6b45', '#343e28'], high: ['#626b50', '#4a523c'], road: ['#665b45', '#463e2f'], roadStyle: 'dirt',
    causeway: ['#6a6555', '#4a473c'], water: ['#24382e', '#3e5e48'], shore: '#5d5a40', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#3c3425', '#231e15'], rock: '#5f625a', leaf: ['#232f1d', '#33432a', '#4c5e3a'], trunk: '#3a2c1e', tree: 'dead',
    flowers: ['#c4ff7a', '#9a8ac8'], tuft: '#323d25', ambient: '#c8ffa0', darkness: 0.2, tint: '#dfe8d0',
  },
  citadel: {
    grass: ['#302a38', '#3e3647', '#211c27'], high: ['#4c4459', '#38313f'], road: ['#4f475a', '#353040'], roadStyle: 'cobble',
    causeway: ['#4a4254', '#2f2a36'], water: ['#2a1640', '#55307a'], shore: '#3a3046', lava: '#ff3a4a', lavaCrust: '#1c151f',
    bog: ['#2b2030', '#1a141c'], rock: '#3f384a', leaf: ['#2a2232', '#3a3046', '#55466a'], trunk: '#1a1622', tree: 'spike',
    flowers: ['#b070ff'], tuft: '#2a2430', ambient: '#ff9ac8', darkness: 0.3, tint: '#e6d8f0',
  },
  tundra: {
    grass: ['#dfe6ec', '#f6f9fc', '#b4c2d0'], high: ['#c4ccd6', '#9ea9b6'], road: ['#9a8e80', '#6c6258'], roadStyle: 'dirt',
    causeway: ['#a9adb4', '#7c8088'], water: ['#1f5478', '#4f90b6'], shore: '#e8eef2', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#7a7e86', '#565a62'], rock: '#8c949e', leaf: ['#1f3d38', '#2c574a', '#eef4f8'], trunk: '#4a3a2c', tree: 'snowpine',
    flowers: ['#bfe4ff', '#ffffff'], tuft: '#93a4b2', ambient: '#e0f0ff', darkness: 0.04, tint: '#f2f6ff',
    ice: ['#8fc4e0', '#e4f4ff'], softGround: true,
  },
  dunes: {
    grass: ['#d8b479', '#ecd29b', '#b38d55'], high: ['#c49a62', '#9a7646'], road: ['#a8825a', '#7e5e3c'], roadStyle: 'dirt',
    causeway: ['#cdb892', '#9c8764'], water: ['#1a6a84', '#3cb2bf'], shore: '#efdcaa', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#9a7a50', '#6e5434'], rock: '#ad875c', leaf: ['#33652a', '#4f8a34', '#86ba4c'], trunk: '#7a5a34', tree: 'cactus',
    flowers: ['#ff9a6a', '#ffd86a'], tuft: '#a3854a', ambient: '#fff0c0', darkness: 0, tint: '#fff6e4',
    ice: ['#c8e0d8', '#f0fff8'], softGround: true,
  },
  crystal: {
    grass: ['#3e3b56', '#4f4c6c', '#2a283e'], high: ['#5c5a7c', '#45435e'], road: ['#4a4660', '#343048'], roadStyle: 'cobble',
    causeway: ['#5a5672', '#3c3850'], water: ['#123656', '#2a7aa6'], shore: '#4c5c74', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#2e2a40', '#1e1a2c'], rock: '#5e5a7e', leaf: ['#4a2a7a', '#8a5ad0', '#d6b8ff'], trunk: '#3a3050', tree: 'crystal',
    flowers: ['#7ad8ff', '#d08aff', '#8affc8'], tuft: '#5c5a84', ambient: '#b0a0ff', darkness: 0.2, tint: '#e8e2ff',
    ice: ['#7aa8d8', '#d8eaff'],
  },
  skyreach: {
    grass: ['#7aa566', '#9ac27e', '#58864c'], high: ['#c2c6ce', '#9aa0aa'], road: ['#b8a888', '#8c7c60'], roadStyle: 'dirt',
    causeway: ['#e0dccf', '#aea898'], water: ['#1b2458', '#4e66b8'], shore: '#f4f6ff', lava: '#ff7a1a', lavaCrust: '#3a2b25',
    bog: ['#5a6a50', '#3a4834'], rock: '#9ea4b4', leaf: ['#2c583c', '#478856', '#8cc68a'], trunk: '#5a4632', tree: 'oak',
    flowers: ['#ffffff', '#fff0a0', '#a8dcff'], tuft: '#558849', ambient: '#d0e0ff', darkness: 0.06, tint: '#eef0ff',
    ice: ['#a8c8f0', '#f0f6ff'], skyWater: true,
  },
};

// ---------------- material fields ----------------

type Mat = 'road' | 'causeway' | 'water' | 'lava' | 'bog' | 'high' | 'ice';
const MATS: Mat[] = ['road', 'causeway', 'water', 'lava', 'bog', 'high', 'ice'];
const BLUR: Record<Mat, number> = { road: 5, causeway: 3, water: 9, lava: 8, bog: 10, high: 3, ice: 4 };

function matOf(k: TileKind, m: Mat): boolean {
  switch (m) {
    case 'road':
      return k === 'road' || k === 'keep' || k === 'portal';
    case 'causeway':
      return k === 'causeway';
    case 'water':
      return k === 'water';
    case 'lava':
      return k === 'lava';
    case 'bog':
      return k === 'bog';
    case 'high':
      return k === 'high';
    case 'ice':
      return k === 'ice';
  }
}

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r <= 0) return src;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const span = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))] as number;
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / span;
      acc += (src[y * w + Math.min(w - 1, x + r + 1)] as number) - (src[y * w + Math.max(0, x - r)] as number);
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x] as number;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / span;
      acc += (tmp[Math.min(h - 1, y + r + 1) * w + x] as number) - (tmp[Math.max(0, y - r) * w + x] as number);
    }
  }
  return out;
}

function buildFields(grid: Grid): Record<Mat, Float32Array> {
  const W = WORLD_W;
  const H = WORLD_H;
  const out = {} as Record<Mat, Float32Array>;
  for (const m of MATS) {
    const f = new Float32Array(W * H);
    for (let ty = 0; ty < ROWS; ty++)
      for (let tx = 0; tx < COLS; tx++) {
        if (!matOf(grid.kind(tx, ty), m)) continue;
        for (let y = ty * TILE; y < (ty + 1) * TILE; y++) f.fill(1, y * W + tx * TILE, y * W + (tx + 1) * TILE);
      }
    out[m] = boxBlur(boxBlur(f, W, H, BLUR[m]), W, H, Math.ceil(BLUR[m] / 2));
  }
  return out;
}

function sample(f: Float32Array, x: number, y: number): number {
  const xi = Math.max(0, Math.min(WORLD_W - 2, Math.floor(x)));
  const yi = Math.max(0, Math.min(WORLD_H - 2, Math.floor(y)));
  const fx = Math.max(0, Math.min(1, x - xi));
  const fy = Math.max(0, Math.min(1, y - yi));
  const i = yi * WORLD_W + xi;
  const a = f[i] as number;
  const b = f[i + 1] as number;
  const c = f[i + WORLD_W] as number;
  const d = f[i + WORLD_W + 1] as number;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

const sstep = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

type RGB = [number, number, number];
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------------- ground shading ----------------

function paintGround(ctx: Ctx, grid: Grid, pal: BiomePalette, K: number, seed: number): void {
  const W = WORLD_W * K;
  const H = WORLD_H * K;
  const fields = buildFields(grid);
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const G = pal.grass.map(rgb) as [RGB, RGB, RGB];
  const HI = pal.high.map(rgb) as [RGB, RGB];
  const RD = pal.road.map(rgb) as [RGB, RGB];
  const CW = pal.causeway.map(rgb) as [RGB, RGB];
  const WA = pal.water.map(rgb) as [RGB, RGB];
  const SH = rgb(pal.shore);
  const LV = rgb(pal.lava);
  const LC = rgb(pal.lavaCrust);
  const BG = pal.bog.map(rgb) as [RGB, RGB];
  const TI = rgb(pal.tint);
  const IC = (pal.ice ?? ['#9ac8e0', '#e8f6ff']).map(rgb) as [RGB, RGB];
  const sky = !!pal.skyWater;
  const cobble = pal.roadStyle === 'cobble';

  // Coarse noise lattice (every 2 world px) interpolated per pixel keeps the bake fast.
  const CW2 = Math.ceil(WORLD_W / 2) + 2;
  const CH2 = Math.ceil(WORLD_H / 2) + 2;
  const nBase = new Float32Array(CW2 * CH2);
  const nWarpX = new Float32Array(CW2 * CH2);
  const nWarpY = new Float32Array(CW2 * CH2);
  const nDetail = new Float32Array(CW2 * CH2);
  for (let j = 0; j < CH2; j++)
    for (let i = 0; i < CW2; i++) {
      const x = i * 2;
      const y = j * 2;
      const k = j * CW2 + i;
      nBase[k] = fbm(x / 90, y / 90, 4, seed);
      nWarpX[k] = fbm(x / 40, y / 40, 3, seed + 101) - 0.5;
      nWarpY[k] = fbm(x / 40, y / 40, 3, seed + 202) - 0.5;
      nDetail[k] = fbm(x / 14, y / 14, 3, seed + 303);
    }
  const lat = (arr: Float32Array, x: number, y: number): number => {
    const gx = x / 2;
    const gy = y / 2;
    const xi = Math.min(CW2 - 2, Math.floor(gx));
    const yi = Math.min(CH2 - 2, Math.floor(gy));
    const fx = gx - xi;
    const fy = gy - yi;
    const i = yi * CW2 + xi;
    const a = arr[i] as number;
    const b = arr[i + 1] as number;
    const c = arr[i + CW2] as number;
    const d = arr[i + CW2 + 1] as number;
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };

  let p = 0;
  for (let py = 0; py < H; py++) {
    const wy = (py + 0.5) / K;
    for (let px = 0; px < W; px++) {
      const wx = (px + 0.5) / K;
      const base = lat(nBase, wx, wy);
      const detail = lat(nDetail, wx, wy);
      const grain = hash2(px, py, seed) - 0.5;
      const sx = wx + lat(nWarpX, wx, wy) * 15;
      const sy = wy + lat(nWarpY, wx, wy) * 15;

      // grass: two-tone mottling plus fine grain
      let c: RGB = lerp3(G[2], G[0], sstep(0.25, 0.55, base));
      c = lerp3(c, G[1], sstep(0.55, 0.85, base * 0.7 + detail * 0.4));
      const lum = 1 + grain * 0.09 + (detail - 0.5) * 0.12;

      // high ground plateaus with lit north rims and shaded south cliffs
      const hi = sample(fields.high, sx, sy);
      if (hi > 0.02) {
        const hc = lerp3(HI[1], HI[0], sstep(0.3, 0.7, detail));
        const t = sstep(0.42, 0.58, hi);
        c = lerp3(c, hc, t);
        const below = sample(fields.high, sx, sy + 4);
        const above = sample(fields.high, sx, sy - 3);
        if (t > 0.3 && below < hi - 0.08) c = lerp3(c, [c[0] * 0.55, c[1] * 0.5, c[2] * 0.5], Math.min(1, (hi - below) * 3));
        if (t > 0.3 && above < hi - 0.08) c = lerp3(c, [255, 250, 230], Math.min(0.35, (hi - above) * 1.2));
        if (t < 0.5 && hi > 0.2 && below > hi) c = lerp3(c, [0, 0, 0], 0.18 * sstep(0.2, 0.5, hi)); // ambient occlusion at cliff base
      }

      // water with shallows, foam and a sandy shore
      const edgeN = (base - 0.5) * 0.45 + (detail - 0.5) * 0.18;
      const organic = (v: number): number => v + edgeN * 4 * v * (1 - v);
      const wa = organic(sample(fields.water, sx, sy));
      if (wa > 0.15) {
        const shore = sstep(0.15, 0.4, wa) * (1 - sstep(0.45, 0.55, wa));
        c = lerp3(c, SH, shore * 0.85);
        const t = sstep(0.46, 0.54, wa);
        if (t > 0) {
          const depth = sstep(0.55, 0.95, wa + (detail - 0.5) * 0.2);
          let wc = lerp3(WA[1], WA[0], depth);
          // wet dark lip at the waterline, broken foam only in places, soft sky reflections
          wc = lerp3(wc, [wc[0] * 0.6, wc[1] * 0.6, wc[2] * 0.62], (1 - sstep(0.5, 0.62, wa)) * 0.6);
          const foam = (1 - Math.min(1, Math.abs(wa - 0.57) * 16)) * sstep(0.55, 0.75, detail);
          if (foam > 0) wc = lerp3(wc, [215, 232, 230], foam * 0.3);
          const ripple = Math.sin(wx * 0.3 + wy * 0.1 + detail * 7) * 0.5 + 0.5;
          wc = lerp3(wc, [235, 245, 255], ripple * ripple * ripple * 0.07 * depth);
          if (sky) {
            // open sky beneath the isles: soft cloud banks near the rim, stars further down
            const cloud = sstep(0.45, 0.8, base * 0.6 + detail * 0.5) * (1 - depth * 0.7);
            wc = lerp3(wc, [226, 232, 252], cloud * 0.55);
            if (depth > 0.5 && hash2(px, py, seed + 31) > 0.9965) wc = [255, 252, 230];
          }
          c = lerp3(c, wc, t);
        }
      }

      // bog: dark mud with glossy puddles
      const bg = organic(sample(fields.bog, sx, sy));
      if (bg > 0.2) {
        const t = sstep(0.35, 0.6, bg);
        let bc = lerp3(BG[0], BG[1], sstep(0.4, 0.7, detail));
        if (detail > 0.62) bc = lerp3(bc, [70, 90, 80], 0.35);
        c = lerp3(c, bc, t);
      }

      // lava fields: crusted rock with glowing fissures
      const lv = organic(sample(fields.lava, sx, sy));
      if (lv > 0.15) {
        const t = sstep(0.3, 0.55, lv);
        let lc: RGB = lerp3(LC, [LC[0] * 0.6, LC[1] * 0.6, LC[2] * 0.6], detail);
        const crack = 1 - Math.min(1, Math.abs(detail - 0.5) * 18);
        const pool = sstep(0.7, 0.95, lv) * sstep(0.45, 0.65, base);
        const heat = Math.max(crack * sstep(0.45, 0.7, lv), pool);
        lc = lerp3(lc, LV, heat);
        if (heat > 0.6) lc = lerp3(lc, [255, 230, 140], (heat - 0.6) * 1.5);
        c = lerp3(c, lc, t);
        if (lv > 0.1 && t < 0.5) c = lerp3(c, [LV[0] * 0.6, LV[1] * 0.3, LV[2] * 0.2], 0.25 * sstep(0.1, 0.3, lv)); // scorched rim
      }

      // ice sheets: glassy blue-white with crack lines and a cold sheen
      const ic = organic(sample(fields.ice, sx, sy));
      if (ic > 0.2) {
        const t = sstep(0.38, 0.55, ic);
        let icc = lerp3(IC[0], IC[1], sstep(0.3, 0.8, detail * 0.7 + base * 0.3));
        const crack = 1 - Math.min(1, Math.abs(fbm(wx / 9, wy / 9, 2, seed + 77) - 0.5) * 30);
        icc = lerp3(icc, [IC[0][0] * 0.7, IC[0][1] * 0.75, IC[0][2] * 0.85], crack * 0.7);
        const sheen = Math.max(0, Math.sin((wx - wy) * 0.09 + detail * 2));
        icc = lerp3(icc, [255, 255, 255], sheen * sheen * sheen * 0.35);
        c = lerp3(c, icc, t);
        if (t > 0 && t < 1) c = lerp3(c, [255, 255, 255], (1 - Math.abs(t - 0.5) * 2) * 0.25);
      }

      // roads: worn dirt or cobbles with darker ruts at the edges
      const rd = sample(fields.road, sx, sy);
      const cw = sample(fields.causeway, sx, sy);
      const pathW = Math.max(rd, cw);
      if (pathW > 0.2) {
        const isCause = cw > rd;
        const PAL = isCause ? CW : RD;
        const t = sstep(0.42, 0.55, pathW);
        let rc = lerp3(PAL[1], PAL[0], sstep(0.3, 0.7, detail * 0.6 + base * 0.4));
        if (cobble || isCause) {
          const sz = isCause ? 7 : 4.5;
          const row = Math.floor(wy / sz);
          const ox = (row % 2) * sz * 0.5;
          const col = Math.floor((wx + ox) / (sz * 1.3));
          const u = ((wx + ox) % (sz * 1.3)) / (sz * 1.3);
          const v = (wy % sz) / sz;
          const edge = Math.min(u, 1 - u, v * 1.3, (1 - v) * 1.3);
          const stone = hash2(col, row, seed + 7);
          rc = lerp3(rc, lerp3(PAL[0], [255, 255, 255], 0.12), stone * 0.5);
          if (edge < 0.12) rc = lerp3(rc, PAL[1], 0.8 * (1 - edge / 0.12));
          else if (v < 0.35) rc = lerp3(rc, [255, 255, 255], 0.06);
        } else {
          const rut = 1 - Math.min(1, Math.abs(pathW - 0.62) * 9);
          rc = lerp3(rc, PAL[1], rut * 0.45);
          if (hash2(px >> 1, py >> 1, seed + 9) > 0.985) rc = lerp3(rc, [235, 225, 205], 0.5);
        }
        c = lerp3(c, rc, t);
        if (t > 0 && t < 1) c = lerp3(c, [c[0] * 0.75, c[1] * 0.75, c[2] * 0.7], (1 - Math.abs(t - 0.5) * 2) * 0.35);
      }

      // global mood tint and grain
      data[p] = Math.min(255, (c[0] * TI[0] * lum) / 255);
      data[p + 1] = Math.min(255, (c[1] * TI[1] * lum) / 255);
      data[p + 2] = Math.min(255, (c[2] * TI[2] * lum) / 255);
      data[p + 3] = 255;
      p += 4;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ---------------- vector details ----------------

/** Ley crystal: a rune ring set in the ground with small violet crystals at its rim. Towers built here hit 20% harder. */
function drawLey(ctx: Ctx, x: number, y: number): void {
  const cx = x + TILE / 2;
  const cy = y + TILE / 2 + 2;
  ctx.save();
  ctx.fillStyle = 'rgba(30,14,50,0.45)';
  ellipse(ctx, cx, cy, 13, 8);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
  g.addColorStop(0, 'rgba(200,140,255,0.55)');
  g.addColorStop(1, 'rgba(120,60,220,0)');
  ctx.fillStyle = g;
  ellipse(ctx, cx, cy, 14, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,180,255,0.85)';
  ctx.lineWidth = 0.9;
  ellipse(ctx, cx, cy, 11, 6.5);
  ctx.stroke();
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rx = cx + Math.cos(a) * 8.5;
    const ry = cy + Math.sin(a) * 5;
    ctx.beginPath();
    ctx.moveTo(rx - 1, ry - 1);
    ctx.lineTo(rx + 1, ry + 1);
    ctx.moveTo(rx + 1, ry - 1);
    ctx.lineTo(rx - 1, ry + 1);
    ctx.stroke();
  }
  ctx.restore();
  // rim crystals
  for (const [ox, oy, h] of [[-11, 1, 7], [10, 2, 6], [-6, -5, 5], [7, -5, 5.5]] as const) {
    const bx = cx + ox;
    const by = cy + oy;
    ctx.fillStyle = '#b48aff';
    ctx.beginPath();
    ctx.moveTo(bx - 1.8, by);
    ctx.lineTo(bx - 0.4, by - h);
    ctx.lineTo(bx, by + 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a2e9a';
    ctx.beginPath();
    ctx.moveTo(bx + 1.8, by);
    ctx.lineTo(bx - 0.4, by - h);
    ctx.lineTo(bx, by + 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,255,0.9)';
    ctx.fillRect(bx - 0.9, by - h * 0.7, 0.6, h * 0.4);
  }
}

export function drawTree(ctx: Ctx, style: TreeStyle, pal: Pick<BiomePalette, 'leaf' | 'trunk'>, x: number, y: number, s: number, rnd: () => number): void {
  const [dark, mid, light] = pal.leaf;
  if (style === 'snowpine') {
    // a dark pine with heavy snow resting on each tier
    softShadow(ctx, x + 6 * s, y + 1, 13 * s, 5 * s, 0.32);
    ctx.fillStyle = pal.trunk;
    ctx.fillRect(x - 1.6 * s, y - 7 * s, 3.2 * s, 8 * s);
    for (let i = 0; i < 4; i++) {
      const ty = y - 6 * s - i * 7 * s;
      const w = (13 - i * 2.6) * s;
      const h = 13 * s;
      const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, mid);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, ty - h);
      ctx.quadraticCurveTo(x - w * 0.4, ty - h * 0.4, x - w, ty);
      ctx.quadraticCurveTo(x, ty + 3 * s, x + w, ty);
      ctx.quadraticCurveTo(x + w * 0.4, ty - h * 0.4, x, ty - h);
      ctx.fill();
      // snow cap: a lumpy white band on the upper slope of the tier
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(x, ty - h);
      ctx.quadraticCurveTo(x - w * 0.35, ty - h * 0.45, x - w * 0.85, ty - 1.5 * s);
      for (let k = 0; k <= 4; k++) {
        const kx = x - w * 0.85 + (k / 4) * w * 1.5;
        ctx.quadraticCurveTo(kx - w * 0.1, ty - 3.6 * s - rnd() * 1.6 * s, kx + w * 0.08, ty - 2.2 * s - (k % 2) * 1.4 * s);
      }
      ctx.quadraticCurveTo(x + w * 0.4, ty - h * 0.5, x, ty - h);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,180,210,0.45)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.35, ty - 3 * s, w * 0.35, 1.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (style === 'cactus') {
    softShadow(ctx, x + 5 * s, y + 1, 9 * s, 3.5 * s, 0.4);
    const arm = (ax: number, ay: number, dir: number, len: number): void => {
      ctx.lineWidth = 4.2 * s;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dir * 5 * s, ay);
      ctx.quadraticCurveTo(ax + dir * 6.5 * s, ay, ax + dir * 6.5 * s, ay - 2 * s);
      ctx.lineTo(ax + dir * 6.5 * s, ay - len);
      ctx.stroke();
    };
    const h = (16 + rnd() * 8) * s;
    ctx.lineCap = 'round';
    ctx.strokeStyle = darken(mid, 0.25);
    ctx.lineWidth = 6.4 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h);
    ctx.stroke();
    arm(x, y - h * 0.45, -1, 7 * s);
    if (rnd() < 0.7) arm(x, y - h * 0.62, 1, 5 * s);
    ctx.strokeStyle = mid;
    ctx.lineWidth = 5.2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 0.3 * s, y);
    ctx.lineTo(x - 0.3 * s, y - h);
    ctx.stroke();
    // ribs and a lit edge
    ctx.strokeStyle = rgba(light, 0.75);
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.moveTo(x - 1.6 * s, y - 1);
    ctx.lineTo(x - 1.6 * s, y - h + 1);
    ctx.stroke();
    ctx.strokeStyle = rgba(dark, 0.6);
    ctx.beginPath();
    ctx.moveTo(x + 0.8 * s, y - 1);
    ctx.lineTo(x + 0.8 * s, y - h + 1);
    ctx.stroke();
    if (rnd() < 0.5) {
      ctx.fillStyle = rnd() < 0.5 ? '#ff8aa8' : '#ffd86a';
      ctx.beginPath();
      ctx.arc(x, y - h - 1.5 * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (style === 'crystal') {
    // a cluster of faceted ley crystals, lit from the upper left and glowing at the core
    softShadow(ctx, x + 5 * s, y + 1, 11 * s, 4 * s, 0.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y - 10 * s, 0, x, y - 10 * s, 16 * s);
    halo.addColorStop(0, rgba(mid, 0.35));
    halo.addColorStop(1, rgba(mid, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(x - 16 * s, y - 26 * s, 32 * s, 32 * s);
    ctx.restore();
    const n = 3 + Math.floor(rnd() * 3);
    const spires: { ox: number; h: number; w: number; lean: number }[] = [];
    for (let i = 0; i < n; i++) spires.push({ ox: (rnd() - 0.5) * 12 * s, h: (9 + rnd() * 17) * s, w: (2.4 + rnd() * 2.4) * s, lean: (rnd() - 0.5) * 7 * s });
    spires.sort((a, b) => b.h - a.h);
    for (const sp of spires) {
      const bx = x + sp.ox;
      const tx = bx + sp.lean;
      const ty = y - sp.h;
      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.moveTo(bx - sp.w, y);
      ctx.lineTo(tx - sp.w * 0.6, ty + sp.w * 1.4);
      ctx.lineTo(tx, ty);
      ctx.lineTo(bx, y + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(bx + sp.w, y);
      ctx.lineTo(tx + sp.w * 0.6, ty + sp.w * 1.4);
      ctx.lineTo(tx, ty);
      ctx.lineTo(bx, y + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(light, 0.9);
      ctx.lineWidth = 0.6 * s;
      ctx.beginPath();
      ctx.moveTo(bx - sp.w * 0.5, y - 1);
      ctx.lineTo(tx - sp.w * 0.3, ty + sp.w * 1.5);
      ctx.stroke();
      ctx.fillStyle = rgba(light, 0.9);
      ctx.beginPath();
      ctx.arc(tx - 0.2 * s, ty + 1.6 * s, 0.7 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (style === 'pine') {
    softShadow(ctx, x + 6 * s, y + 1, 13 * s, 5 * s, 0.4);
    ctx.fillStyle = pal.trunk;
    ctx.fillRect(x - 1.6 * s, y - 7 * s, 3.2 * s, 8 * s);
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const ty = y - 6 * s - i * 7 * s;
      const w = (13 - i * 2.6) * s;
      const h = 13 * s;
      const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, light);
      g.addColorStop(0.45, mid);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, ty - h);
      ctx.quadraticCurveTo(x - w * 0.4, ty - h * 0.4, x - w, ty);
      ctx.quadraticCurveTo(x, ty + 3 * s, x + w, ty);
      ctx.quadraticCurveTo(x + w * 0.4, ty - h * 0.4, x, ty - h);
      ctx.fill();
      ctx.fillStyle = rgba(dark, 0.45);
      ctx.beginPath();
      ctx.moveTo(x - w, ty);
      ctx.quadraticCurveTo(x, ty + 3 * s, x + w, ty);
      ctx.quadraticCurveTo(x, ty - 2 * s, x - w, ty);
      ctx.fill();
    }
    return;
  }
  if (style === 'dead') {
    softShadow(ctx, x + 5 * s, y + 1, 11 * s, 4 * s, 0.35);
    ctx.strokeStyle = pal.trunk;
    ctx.lineCap = 'round';
    const branch = (bx: number, by: number, ang: number, len: number, w: number, depth: number): void => {
      const ex = bx + Math.cos(ang) * len;
      const ey = by + Math.sin(ang) * len;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo((bx + ex) / 2 + (rnd() - 0.5) * 4 * s, (by + ey) / 2, ex, ey);
      ctx.stroke();
      if (depth > 0) {
        branch(ex, ey, ang - 0.5 - rnd() * 0.3, len * 0.65, w * 0.6, depth - 1);
        branch(ex, ey, ang + 0.45 + rnd() * 0.3, len * 0.6, w * 0.6, depth - 1);
      }
    };
    branch(x, y, -Math.PI / 2 + (rnd() - 0.5) * 0.3, 14 * s, 3.6 * s, 3);
    ctx.strokeStyle = rgba(lighten(pal.trunk, 0.3), 0.6);
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.moveTo(x - 0.8 * s, y);
    ctx.lineTo(x - 0.8 * s, y - 12 * s);
    ctx.stroke();
    return;
  }
  if (style === 'spike') {
    softShadow(ctx, x + 5 * s, y + 1, 10 * s, 4 * s, 0.45);
    const shards = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < shards; i++) {
      const ox = (rnd() - 0.5) * 12 * s;
      const h = (12 + rnd() * 16) * s;
      const w = (3 + rnd() * 2.5) * s;
      const lean = (rnd() - 0.5) * 6 * s;
      const g = ctx.createLinearGradient(x + ox - w, 0, x + ox + w, 0);
      g.addColorStop(0, '#5b4a72');
      g.addColorStop(0.5, '#2a2234');
      g.addColorStop(1, '#16121c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + ox - w, y);
      ctx.lineTo(x + ox + lean, y - h);
      ctx.lineTo(x + ox + w, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,120,255,0.55)';
      ctx.lineWidth = 0.6 * s;
      ctx.beginPath();
      ctx.moveTo(x + ox, y - 1);
      ctx.lineTo(x + ox + lean * 0.9, y - h * 0.9);
      ctx.stroke();
    }
    return;
  }
  // oak: layered canopy lit from the upper left
  softShadow(ctx, x + 8 * s, y + 1, 16 * s, 6 * s, 0.4);
  ctx.fillStyle = pal.trunk;
  ctx.beginPath();
  ctx.moveTo(x - 2.5 * s, y + 1);
  ctx.quadraticCurveTo(x - 1.2 * s, y - 6 * s, x - 1.5 * s, y - 11 * s);
  ctx.lineTo(x + 1.8 * s, y - 11 * s);
  ctx.quadraticCurveTo(x + 1.2 * s, y - 6 * s, x + 2.8 * s, y + 1);
  ctx.closePath();
  ctx.fill();
  const cy = y - 19 * s;
  ctx.fillStyle = dark;
  lumpy(ctx, x, cy + 2 * s, 14 * s, 11 * s, 11, 0.35, rnd);
  ctx.fill();
  const g = ctx.createRadialGradient(x - 5 * s, cy - 6 * s, 1, x, cy, 15 * s);
  g.addColorStop(0, light);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  lumpy(ctx, x - 0.8 * s, cy - 0.5 * s, 12.5 * s, 10 * s, 10, 0.32, rnd);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 8 * s;
    ctx.fillStyle = rgba(i % 2 ? light : lighten(light, 0.15), 0.35);
    lumpy(ctx, x - 3 * s + Math.cos(a) * r, cy - 3 * s + Math.sin(a) * r * 0.7, 3.5 * s, 2.8 * s, 6, 0.4, rnd);
    ctx.fill();
  }
}

function drawRock(ctx: Ctx, color: string, x: number, y: number, s: number, rnd: () => number): void {
  softShadow(ctx, x + 3 * s, y + 1.5 * s, 11 * s, 4 * s, 0.45);
  const g = ctx.createLinearGradient(x - 9 * s, y - 12 * s, x + 8 * s, y + 2 * s);
  g.addColorStop(0, lighten(color, 0.35));
  g.addColorStop(0.5, color);
  g.addColorStop(1, darken(color, 0.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y + 1 * s);
  ctx.lineTo(x - 8 * s, y - 6 * s);
  ctx.lineTo(x - 3 * s, y - 10 * s - rnd() * 2 * s);
  ctx.lineTo(x + 4 * s, y - 9 * s);
  ctx.lineTo(x + 9 * s, y - 3 * s);
  ctx.lineTo(x + 9 * s, y + 1.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(darken(color, 0.6), 0.5);
  ctx.lineWidth = 0.7 * s;
  ctx.stroke();
  ctx.strokeStyle = rgba(lighten(color, 0.5), 0.4);
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y - 5 * s);
  ctx.lineTo(x - 3 * s, y - 8.5 * s);
  ctx.lineTo(x + 3 * s, y - 7.5 * s);
  ctx.stroke();
  ctx.strokeStyle = rgba(darken(color, 0.5), 0.5);
  ctx.beginPath();
  ctx.moveTo(x - 1 * s, y - 8 * s);
  ctx.lineTo(x + 1 * s, y - 2 * s);
  ctx.stroke();
}

function drawPillar(ctx: Ctx, pal: BiomePalette, x: number, y: number): void {
  const dark = pal.tree === 'spike';
  const c = dark ? '#3a3246' : '#bdb8aa';
  softShadow(ctx, x + 5, y + 1, 12, 4.5, 0.45);
  const g = ctx.createLinearGradient(x - 7, 0, x + 7, 0);
  g.addColorStop(0, lighten(c, 0.25));
  g.addColorStop(0.4, c);
  g.addColorStop(1, darken(c, 0.5));
  ctx.fillStyle = darken(c, 0.2);
  ctx.fillRect(x - 9, y - 4, 18, 5);
  ctx.fillStyle = g;
  ctx.fillRect(x - 6.5, y - 26, 13, 23);
  ctx.strokeStyle = rgba(darken(c, 0.5), 0.5);
  ctx.lineWidth = 0.6;
  for (const fx of [-3, 0, 3]) {
    ctx.beginPath();
    ctx.moveTo(x + fx, y - 25);
    ctx.lineTo(x + fx, y - 4);
    ctx.stroke();
  }
  // broken top
  ctx.fillStyle = lighten(c, 0.15);
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 26);
  ctx.lineTo(x - 2, y - 30);
  ctx.lineTo(x + 2, y - 27);
  ctx.lineTo(x + 7, y - 29);
  ctx.lineTo(x + 7, y - 25);
  ctx.lineTo(x - 7, y - 25);
  ctx.closePath();
  ctx.fill();
  if (dark) {
    ctx.fillStyle = 'rgba(200,120,255,0.85)';
    ctx.fillRect(x - 1, y - 20, 2, 6);
    ctx.fillRect(x - 3, y - 18, 6, 1.5);
  } else {
    ctx.fillStyle = rgba('#4f7a3a', 0.6);
    lumpy(ctx, x - 4, y - 6, 4, 3, 6, 0.5, seeded(x * 7 + y));
    ctx.fill();
  }
}

function drawFountain(ctx: Ctx, x: number, y: number): void {
  // x, y: top-left of the 2x2 tile area
  const cx = x + TILE;
  const cy = y + TILE + 4;
  softShadow(ctx, cx + 4, cy + 6, 30, 14, 0.4);
  ctx.fillStyle = '#9d988a';
  ellipse(ctx, cx, cy + 3, 29, 20);
  ctx.fill();
  const rim = ctx.createLinearGradient(cx - 28, cy - 20, cx + 28, cy + 20);
  rim.addColorStop(0, '#ece6d6');
  rim.addColorStop(1, '#a8a292');
  ctx.fillStyle = rim;
  ellipse(ctx, cx, cy, 28, 19);
  ctx.fill();
  const water = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 24);
  water.addColorStop(0, '#9fe4ff');
  water.addColorStop(0.5, '#3fa1d0');
  water.addColorStop(1, '#1d5c86');
  ctx.fillStyle = water;
  ellipse(ctx, cx, cy, 23, 15);
  ctx.fill();
  ctx.fillStyle = '#d6d0c0';
  ellipse(ctx, cx, cy + 1, 6, 4);
  ctx.fill();
  ctx.fillStyle = vgradSimple(ctx, cx - 3, cx + 3, '#f0ead8', '#a8a292');
  ctx.fillRect(cx - 2.5, cy - 16, 5, 17);
  ctx.fillStyle = '#e8e2d2';
  ellipse(ctx, cx, cy - 16, 8, 3.5);
  ctx.fill();
  ctx.fillStyle = '#7fe0ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 27);
  ctx.lineTo(cx + 3.5, cy - 20);
  ctx.lineTo(cx, cy - 17);
  ctx.lineTo(cx - 3.5, cy - 20);
  ctx.closePath();
  ctx.fill();
}

function vgradSimple(ctx: Ctx, x0: number, x1: number, a: string, b: string): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

function drawPlaza(ctx: Ctx, tx: number, ty: number, pal: BiomePalette): void {
  const x = tx * TILE - 6;
  const y = ty * TILE - 2;
  const w = TILE * 2 + 12;
  const h = TILE * 2 + 8;
  const stone = pal.tree === 'spike' ? '#5a5266' : '#b9b3a3';
  softShadow(ctx, x + w / 2, y + h / 2 + 2, w * 0.62, h * 0.6, 0.3);
  ctx.fillStyle = darken(stone, 0.25);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  const rnd = seeded(tx * 31 + ty);
  for (let yy = y + 2; yy < y + h - 2; yy += 7) {
    const off = ((yy - y) / 7) % 2 ? 0 : 5;
    for (let xx = x + 2 - off; xx < x + w - 2; xx += 10) {
      const sx = Math.max(x + 2, xx);
      const ex = Math.min(x + w - 2, xx + 9);
      if (ex - sx < 2) continue;
      ctx.fillStyle = mix(stone, rnd() > 0.5 ? '#ffffff' : '#000000', rnd() * 0.12);
      ctx.fillRect(sx, yy, ex - sx, 6);
    }
  }
}

function drawPortalBase(ctx: Ctx, tx: number, ty: number): void {
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
  g.addColorStop(0, 'rgba(20,5,35,0.95)');
  g.addColorStop(0.6, 'rgba(40,10,60,0.7)');
  g.addColorStop(1, 'rgba(40,10,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176,96,255,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = 'rgba(210,150,255,0.7)';
    ctx.fillRect(cx + Math.cos(a) * 13 - 1, cy + Math.sin(a) * 13 - 1, 2, 2);
  }
}

interface Deco {
  y: number;
  draw: () => void;
}

/** Bakes a map's static terrain at K device pixels per world pixel. */
export function bakeTerrain(grid: Grid, biome: Biome, K = 2): HTMLCanvasElement {
  const pal = BIOMES[biome];
  const seed = biome.length * 131 + COLS * 7;
  const [c, ctx] = makeCanvas(WORLD_W * K, WORLD_H * K);
  paintGround(ctx, grid, pal, K, seed);
  ctx.save();
  ctx.scale(K, K);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const rnd = seeded(seed + grid.buildableCount());

  // grass tufts and flowers on open ground
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const k = grid.kind(tx, ty);
      if (k !== 'grass' && k !== 'high' && k !== 'tree') continue;
      // Scattered single blades in a few shades read as texture, not as stamped clumps.
      const n = (k === 'tree' ? 14 : 30) * (pal.softGround ? 0.35 : 1);
      for (let i = 0; i < n; i++) {
        const x = tx * TILE + rnd() * TILE;
        const y = ty * TILE + rnd() * TILE;
        const shade = rnd();
        ctx.strokeStyle = shade < 0.45 ? rgba(pal.tuft, 0.35 + rnd() * 0.25) : rgba(lighten(pal.grass[1], 0.1 + shade * 0.2), 0.22 + rnd() * 0.2);
        ctx.lineWidth = 0.35 + rnd() * 0.35;
        const len = 1.6 + rnd() * 2.6;
        const lean = (rnd() - 0.5) * 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
        ctx.stroke();
      }
      // an occasional fuller clump, never the same shape twice
      if (rnd() < 0.3) {
        const x = tx * TILE + 4 + rnd() * (TILE - 8);
        const y = ty * TILE + 6 + rnd() * (TILE - 8);
        const blades = 4 + Math.floor(rnd() * 5);
        ctx.strokeStyle = rgba(pal.tuft, 0.55);
        ctx.lineWidth = 0.55;
        for (let b = 0; b < blades; b++) {
          const a = -Math.PI / 2 + (rnd() - 0.5) * 1.6;
          const len = 2.5 + rnd() * 3;
          const bx = x + (rnd() - 0.5) * 3;
          ctx.beginPath();
          ctx.moveTo(bx, y);
          ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.4, y + Math.sin(a) * len * 0.6, bx + Math.cos(a) * len, y + Math.sin(a) * len);
          ctx.stroke();
        }
      }
      if (k === 'grass' && rnd() < 0.35) {
        const fx = tx * TILE + 4 + rnd() * (TILE - 8);
        const fy = ty * TILE + 4 + rnd() * (TILE - 8);
        const col = pal.flowers[Math.floor(rnd() * pal.flowers.length)] ?? '#ffffff';
        for (let f = 0; f < 3; f++) {
          const ox = fx + (rnd() - 0.5) * 6;
          const oy = fy + (rnd() - 0.5) * 5;
          ctx.fillStyle = col;
          for (let pt = 0; pt < 5; pt++) {
            const a = (pt / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(ox + Math.cos(a) * 0.9, oy + Math.sin(a) * 0.9, 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#ffd86a';
          ctx.beginPath();
          ctx.arc(ox, oy, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

  // pebbles along dirt roads
  if (pal.roadStyle === 'dirt') {
    for (let ty = 0; ty < ROWS; ty++)
      for (let tx = 0; tx < COLS; tx++) {
        if (grid.kind(tx, ty) !== 'road') continue;
        for (let i = 0; i < 3; i++) {
          const x = tx * TILE + 4 + rnd() * (TILE - 8);
          const y = ty * TILE + 4 + rnd() * (TILE - 8);
          const r = 0.6 + rnd() * 1.1;
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ellipse(ctx, x + 0.4, y + 0.5, r, r * 0.7);
          ctx.fill();
          ctx.fillStyle = mix(pal.road[0], '#ffffff', 0.15 + rnd() * 0.2);
          ellipse(ctx, x, y, r, r * 0.7);
          ctx.fill();
        }
      }
  }

  // tall objects, painted back-to-front
  const decos: Deco[] = [];
  let fountainDone = false;
  let keepDone = false;
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const k = grid.kind(tx, ty);
      const x = tx * TILE;
      const y = ty * TILE;
      if (k === 'tree') {
        const count = pal.tree === 'pine' ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const ox = x + TILE / 2 + (rnd() - 0.5) * 12 + (count > 1 ? (i - 0.5) * 10 : 0);
          const oy = y + TILE - 5 - rnd() * 6 - (count > 1 ? i * 6 : 0);
          const s = 0.85 + rnd() * 0.35;
          const r2 = seeded(tx * 97 + ty * 13 + i);
          decos.push({ y: oy, draw: () => drawTree(ctx, pal.tree, pal, ox, oy, s, r2) });
        }
      } else if (k === 'rock' && pal.tree === 'crystal') {
        // in the Glimmerdeep, "rocks" are great crystal outcrops
        const r2 = seeded(tx * 53 + ty * 29);
        decos.push({ y: y + TILE - 4, draw: () => {
          drawRock(ctx, darken(pal.rock, 0.15), x + TILE / 2, y + TILE - 5, 0.9, r2);
          drawTree(ctx, 'crystal', pal, x + TILE / 2 + (r2() - 0.5) * 6, y + TILE - 6, 0.75 + r2() * 0.3, r2);
        } });
      } else if (k === 'rock') {
        const r2 = seeded(tx * 53 + ty * 29);
        decos.push({ y: y + TILE - 8, draw: () => {
          drawRock(ctx, pal.rock, x + TILE / 2 + 2, y + TILE - 8, 1.1, r2);
          drawRock(ctx, darken(pal.rock, 0.1), x + 8, y + TILE - 4, 0.55, r2);
        } });
      } else if (k === 'ley') {
        decos.push({ y: y + 2, draw: () => drawLey(ctx, x, y) });
      } else if (k === 'pillar') {
        decos.push({ y: y + TILE - 6, draw: () => drawPillar(ctx, pal, x + TILE / 2, y + TILE - 6) });
      } else if (k === 'fountain' && !fountainDone) {
        fountainDone = true;
        decos.push({ y: y + TILE, draw: () => drawFountain(ctx, x, y) });
      } else if (k === 'keep' && !keepDone) {
        keepDone = true;
        drawPlaza(ctx, tx, ty, pal);
      } else if (k === 'portal') {
        drawPortalBase(ctx, tx, ty);
      }
    }
  decos.sort((a, b) => a.y - b.y);
  for (const d of decos) d.draw();

  // soft vignette for depth
  const vg = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.45, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.restore();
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
