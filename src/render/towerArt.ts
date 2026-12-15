import type { TowerKind } from '../types';
import { makeCanvas, outlined, shade } from './pixel';

/** Art canvas is 20x30; drawn at 2x and anchored bottom-centre on the tile. */
export const TOWER_ART_W = 20;
export const TOWER_ART_H = 30;

type Ctx = CanvasRenderingContext2D;

function r(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

function foundation(ctx: Ctx, tier: number): void {
  const stone = tier >= 5 ? '#c9c2b0' : tier >= 3 ? '#9a958a' : '#7d776c';
  r(ctx, 2, 25, 16, 5, stone);
  r(ctx, 2, 28, 16, 2, shade(stone, -28));
  for (let x = 4; x < 18; x += 4) r(ctx, x, 26, 1, 2, shade(stone, -22));
  r(ctx, 2, 25, 16, 1, tier >= 5 ? '#e8c34a' : tier >= 3 ? '#d0d4dc' : shade(stone, 18));
}

function watchtower(ctx: Ctx, t: number): void {
  const wood = t >= 3 ? '#a39c8e' : '#8a5a34';
  r(ctx, 6, 11, 8, 14, wood);
  r(ctx, 12, 11, 2, 14, shade(wood, -30));
  r(ctx, 8, 14, 4, 3, '#20160e');
  r(ctx, 9, 14, 1, 1, '#3f8f3a');
  r(ctx, 9, 15, 1, 1, '#f0c8a0');
  r(ctx, 11, 15, 1, 2, '#d9b36a');
  if (t >= 2) r(ctx, 6, 19, 8, 1, '#d0d4dc');
  r(ctx, 4, 9, 12, 2, t >= 3 ? '#8c857a' : '#6b4423');
  const roof = t >= 5 ? '#e3b341' : '#2f8f4a';
  for (let i = 0; i < 8; i++) {
    const w = 2 + i * 2;
    r(ctx, 10 - w / 2, 1 + i, w, 1, roof);
    r(ctx, 10, 1 + i, w / 2, 1, shade(roof, -30));
  }
  if (t >= 3) {
    r(ctx, 3, 11, 2, 5, '#3a6fd8');
    r(ctx, 15, 11, 2, 5, '#3a6fd8');
    r(ctx, 3, 15, 1, 1, '#e8c34a');
    r(ctx, 16, 15, 1, 1, '#e8c34a');
  }
  if (t >= 4) r(ctx, 9, 0, 2, 2, '#6ff0ff');
  if (t >= 5) {
    r(ctx, 10, 0, 1, 1, '#fff6a0');
    r(ctx, 8, 3, 4, 1, '#fff6a0');
  }
}

function mortar(ctx: Ctx, t: number): void {
  const stone = '#6e6a66';
  r(ctx, 3, 16, 14, 9, stone);
  r(ctx, 13, 16, 4, 9, shade(stone, -25));
  r(ctx, 2, 15, 16, 2, shade(stone, -40));
  r(ctx, 8, 20, 4, 5, '#2a1d12');
  if (t >= 2) r(ctx, 9, 18, 2, 1, '#e8c34a');
  const iron = t >= 5 ? '#4a4d58' : '#3a3d44';
  const len = t >= 5 ? 8 : 7;
  for (let i = 0; i < len; i++) r(ctx, 8 + i, 14 - i, 3, 3, iron);
  r(ctx, 7 + len, 6 - (len - 7), 3, 3, '#16181c');
  if (t >= 5) {
    r(ctx, 10, 11, 2, 1, '#e8c34a');
    r(ctx, 13, 8, 2, 1, '#e8c34a');
  }
  if (t >= 3) for (let i = 0; i < 4; i++) r(ctx, 6 - i, 14 - i, 2, 2, '#4a4d55');
  if (t >= 4) {
    r(ctx, 4, 22, 2, 2, '#ff7a1a');
    r(ctx, 14, 22, 2, 2, '#ff7a1a');
    r(ctx, 4, 21, 1, 1, '#ffd23a');
    r(ctx, 15, 21, 1, 1, '#ffd23a');
  }
}

function frostweaver(ctx: Ctx, t: number): void {
  const light = '#9be8ff';
  const dark = '#4fb3e8';
  const top = t >= 4 ? 1 : 4;
  for (let y = top; y < 25; y++) {
    const p = (y - top) / (25 - top);
    const w = Math.max(2, Math.round((p < 0.4 ? p / 0.4 : 1 - (p - 0.4) * 0.5) * (t >= 5 ? 8 : 6)));
    r(ctx, 10 - w / 2, y, w / 2, 1, light);
    r(ctx, 10, y, w / 2, 1, dark);
  }
  r(ctx, 9, top + 3, 1, 10, '#ffffff');
  const shards = t >= 2 ? 2 : 1;
  for (let s = 0; s < shards; s++) {
    const h = 6 - s * 2;
    r(ctx, 5 - s, 24 - h, 2, h, s ? dark : light);
    r(ctx, 13 + s, 24 - h, 2, h, dark);
  }
  if (t >= 3) {
    r(ctx, 4, 6, 2, 3, light);
    r(ctx, 15, 8, 2, 3, light);
  }
  if (t >= 5) {
    r(ctx, 9, 12, 2, 4, '#ffffff');
    r(ctx, 3, 2, 1, 1, '#ffffff');
    r(ctx, 17, 4, 1, 1, '#ffffff');
  }
}

function arcane(ctx: Ctx, t: number): void {
  const stone = '#3b2a5a';
  r(ctx, 7, 10, 6, 15, stone);
  r(ctx, 11, 10, 2, 15, shade(stone, -20));
  for (let y = 12; y < 24; y += 3) r(ctx, 9, y, 1, 1, '#c58aff');
  r(ctx, 6, 9, 8, 1, '#5a4480');
  const orb = t >= 5 ? '#fff3b0' : '#d070ff';
  const os = t >= 2 ? 5 : 4;
  r(ctx, 10 - os / 2, 3, os, os, orb);
  r(ctx, 10 - os / 2, 3, 1, 1, '#ffffff');
  r(ctx, 10 - os / 2 + 1, 4, 1, 1, '#ffffff');
  if (t >= 3) {
    r(ctx, 5, 5, 1, 1, '#ffb6ff');
    r(ctx, 14, 5, 1, 1, '#ffb6ff');
    r(ctx, 10, 1, 1, 1, '#ffb6ff');
  }
  if (t >= 4) {
    r(ctx, 4, 8, 1, 1, '#e8c34a');
    r(ctx, 15, 2, 1, 1, '#e8c34a');
  }
  if (t >= 5) {
    r(ctx, 7, 5, 6, 1, '#fff3b0');
    r(ctx, 10, 0, 1, 9, '#fff3b0');
  }
}

function thornward(ctx: Ctx, a: number, b: number): void {
  const bark = '#6b4a2b';
  const tw = b >= 2 ? 6 : 4;
  r(ctx, 10 - tw / 2, 14, tw, 11, bark);
  r(ctx, 10, 14, tw / 2, 11, shade(bark, -20));
  r(ctx, 5, 23, 10, 2, shade(bark, -10));
  const leaf = '#3f9a3a';
  for (let y = 4; y < 15; y++) {
    const w = Math.round(14 - Math.abs(y - 9) * 1.6);
    r(ctx, 10 - w / 2, y, w, 1, leaf);
  }
  r(ctx, 5, 6, 2, 2, '#6bd04f');
  r(ctx, 12, 5, 2, 2, '#6bd04f');
  r(ctx, 13, 11, 2, 2, '#2c6e2a');
  for (let i = 0; i < a; i++) {
    r(ctx, 4 + i * 3, 7 + (i % 2) * 4, 2, 2, '#d050d0');
    r(ctx, 5 + i * 3, 7 + (i % 2) * 4, 1, 1, '#ffb0ff');
  }
  if (a >= 3) {
    r(ctx, 2, 2, 2, 2, '#b6ff6a');
    r(ctx, 16, 1, 2, 2, '#b6ff6a');
  }
  if (b >= 1) {
    r(ctx, 9, 18, 1, 1, b >= 2 ? '#ffcc33' : '#1a120a');
    r(ctx, 11, 18, 1, 1, b >= 2 ? '#ffcc33' : '#1a120a');
  }
  if (b >= 3) {
    r(ctx, 3, 15, 4, 2, bark);
    r(ctx, 13, 15, 4, 2, bark);
    r(ctx, 7, 14, 6, 1, '#7fc35a');
  }
}

function stormcaller(ctx: Ctx, a: number, b: number): void {
  const wood = '#7a5230';
  r(ctx, 7, 8, 6, 17, wood);
  r(ctx, 11, 8, 2, 17, shade(wood, -22));
  for (const y of [10, 15, 20]) {
    r(ctx, 7, y, 6, 1, shade(wood, -35));
    r(ctx, 8, y + 1, 1, 1, '#3a8fd8');
    r(ctx, 11, y + 1, 1, 1, '#3a8fd8');
    r(ctx, 9, y + 3, 2, 1, '#e8e0d0');
  }
  const span = 7 + Math.min(2, a);
  for (let i = 0; i < span; i++) {
    r(ctx, 10 - 1 - i, 6 - Math.floor(i / 3), 1, 2 + (i % 2), '#5ab0ff');
    r(ctx, 10 + i, 6 - Math.floor(i / 3), 1, 2 + (i % 2), '#2a5fa8');
  }
  r(ctx, 9, 3, 2, 3, '#f0d080');
  r(ctx, 10, 2, 1, 1, '#fff36a');
  if (a >= 3) {
    r(ctx, 2, 9, 1, 3, '#bfe8ff');
    r(ctx, 17, 9, 1, 3, '#bfe8ff');
  }
  if (b >= 1) {
    r(ctx, 5, 0, 10, 3, '#5a5f70');
    r(ctx, 6, 0, 8, 1, '#7a8090');
    if (b >= 3) {
      r(ctx, 12, 3, 1, 2, '#fff36a');
      r(ctx, 11, 5, 1, 2, '#fff36a');
    }
  }
}

function alchemist(ctx: Ctx, a: number, b: number): void {
  const sand = '#c9a46a';
  r(ctx, 5, 10, 10, 15, sand);
  r(ctx, 12, 10, 3, 15, shade(sand, -30));
  r(ctx, 9, 14, 2, 3, '#ffd23a');
  r(ctx, 5, 20, 10, 1, shade(sand, -45));
  r(ctx, 5, 5, 10, 5, '#c87a3a');
  r(ctx, 11, 5, 4, 5, '#8f5228');
  r(ctx, 6, 4, 8, 1, '#c87a3a');
  const liquid = a > b ? '#ff4a1a' : b > a ? '#3affc8' : '#ff9a2a';
  r(ctx, 9, 0, 2, 4, '#bfe9ff');
  r(ctx, 9, 2, 2, 2, liquid);
  if (a >= 2) {
    r(ctx, 3, 18, 2, 3, '#ff6a1a');
    r(ctx, 15, 18, 2, 3, '#ff6a1a');
    r(ctx, 3, 17, 1, 1, '#ffd23a');
  }
  if (b >= 2) {
    r(ctx, 3, 12, 2, 2, '#3affc8');
    r(ctx, 15, 14, 2, 2, '#3affc8');
    r(ctx, 16, 11, 1, 1, '#c8fff0');
  }
}

function paladin(ctx: Ctx, t: number, a: number, b: number): void {
  const stone = '#e6e2d6';
  r(ctx, 4, 12, 12, 13, stone);
  r(ctx, 12, 12, 4, 13, shade(stone, -40));
  r(ctx, 9, 19, 2, 6, '#6b4a2b');
  r(ctx, 9, 18, 2, 1, '#8a6a4b');
  const roof = t >= 5 ? '#e3b341' : '#2f5fae';
  for (let i = 0; i < 6; i++) {
    const w = 4 + i * 2;
    r(ctx, 10 - w / 2, 6 + i, w, 1, roof);
    r(ctx, 10, 6 + i, w / 2, 1, shade(roof, -30));
  }
  r(ctx, 9, 14, 2, 2, '#ffd23a');
  r(ctx, 8, 15, 1, 1, '#ffe98a');
  r(ctx, 11, 14, 1, 1, '#ffe98a');
  if (a >= 1) {
    r(ctx, 10, 0, 1, 6, '#dfe6f0');
    r(ctx, 8, 4, 5, 1, '#e8c34a');
  } else {
    r(ctx, 10, 2, 1, 4, '#e8c34a');
    r(ctx, 9, 3, 3, 1, '#e8c34a');
  }
  if (b >= 1) {
    r(ctx, 5, 13, 3, 4, '#3a6fd8');
    r(ctx, 6, 14, 1, 2, '#ffd23a');
  }
  if (b >= 3) {
    r(ctx, 12, 13, 3, 4, '#3a6fd8');
    r(ctx, 13, 14, 1, 2, '#ffd23a');
  }
}

/** Renders a tower sprite for its current upgrade state (outlined, 22x32). */
export function drawTowerSprite(kind: TowerKind, tier: number, pathA: number, pathB: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(TOWER_ART_W, TOWER_ART_H);
  const dualTier = 1 + Math.max(pathA, pathB);
  const t = kind === 'thornward' || kind === 'stormcaller' || kind === 'alchemist' || kind === 'paladin' ? dualTier : tier;
  foundation(ctx, t);
  switch (kind) {
    case 'watchtower': watchtower(ctx, t); break;
    case 'mortar': mortar(ctx, t); break;
    case 'frostweaver': frostweaver(ctx, t); break;
    case 'arcane': arcane(ctx, t); break;
    case 'thornward': thornward(ctx, pathA, pathB); break;
    case 'stormcaller': stormcaller(ctx, pathA, pathB); break;
    case 'alchemist': alchemist(ctx, pathA, pathB); break;
    case 'paladin': paladin(ctx, t, pathA, pathB); break;
  }
  return outlined(c);
}
