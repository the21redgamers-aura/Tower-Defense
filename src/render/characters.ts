import type { EnemyKind } from '../types';
import { INK, TAU, almondEye, bladeShape, capsule, cel, crease, darken, eyeDot, glow, oval, poly, rrect, smooth } from './ink';
import { paintSprite, type Ctx, type Sprite } from './paint';
import { ENEMY_LOOKS_II } from './characters2';

/**
 * The cast, drawn in the inked cel style (see ink.ts). Every creature faces right
 * in a 3/4 side view with its feet at (0, 0); the renderer mirrors it when walking left.
 * Each one is built around one dominant shape so it reads from its silhouette alone:
 * goblin = triangles, hound = a long low wedge, orc = a block, wraith = a teardrop,
 * ogre = a ball, golem = stacked slabs, spiders = a circle and spokes.
 */

export const WALK_FRAMES = 8;

export interface EnemyLook {
  /** Square sprite box size in world px. */
  box: number;
  draw: (ctx: Ctx, p: number) => void;
  /** Overall opacity (wraiths are translucent). */
  alpha?: number;
}

type Pt = readonly [number, number];

/** Rotates a point list around a pivot (for swinging parts). */
const rot = (pts: readonly Pt[], cx: number, cy: number, a: number): Pt[] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c] as const);
};

/** A biped leg: thigh and shin in one tapered stroke, plus a foot. */
function leg(ctx: Ctx, hx: number, hy: number, fx: number, fy: number, r: number, color: string, foot: string, footLen = 3): void {
  const kx = (hx + fx) / 2 + 1.2;
  const ky = (hy + fy) / 2;
  cel(ctx, capsule(hx, hy, kx, ky, r, r * 0.85), color, { shade: r * 0.7, line: 0.9 });
  cel(ctx, capsule(kx, ky, fx, fy - r * 0.6, r * 0.85, r * 0.7), color, { shade: r * 0.7, line: 0.9 });
  cel(ctx, oval(fx + footLen * 0.35, fy - r * 0.45, footLen, r * 0.75), foot, { shade: 0.8, line: 0.9 });
}

/** Two-segment arm from shoulder to hand. */
function arm(ctx: Ctx, sx: number, sy: number, hx: number, hy: number, r: number, color: string, bend = 1): void {
  const ex = (sx + hx) / 2 - bend;
  const ey = (sy + hy) / 2 + Math.abs(bend) * 0.4;
  cel(ctx, capsule(sx, sy, ex, ey, r, r * 0.85), color, { shade: r * 0.7, line: 0.9 });
  cel(ctx, capsule(ex, ey, hx, hy, r * 0.85, r * 0.8), color, { shade: r * 0.7, line: 0.9 });
}

const hand = (ctx: Ctx, x: number, y: number, r: number, color: string): void => cel(ctx, oval(x, y, r, r * 0.9), color, { shade: r * 0.6, line: 0.8 });

// ==================================================================================
// Goblin Skitterer: all triangles. Huge swept ears, hunched, sneaky grin, jagged knife.
// ==================================================================================
const goblin = (ctx: Ctx, p: number): void => {
  const sw = Math.sin(p * TAU);
  const bob = -Math.abs(Math.cos(p * TAU)) * 1.4;
  const skin = '#86b84c';
  const skinD = '#4e7a2c';
  const rag = '#7a5432';
  const hipY = -7.5 + bob;
  // back leg + back arm
  leg(ctx, -1.2, hipY, -1.2 - sw * 3.6, 0 - Math.max(0, sw) * 1.6, 1.5, skinD, '#3a2a1c', 2.6);
  arm(ctx, -1.5, hipY - 6, -4 + sw * 2.5, hipY - 1.5, 1.2, skinD, 1);
  // torso: a forward-leaning wedge of ragged tunic
  cel(ctx, smooth([[-5.5, hipY + 1], [-5.8, hipY - 5], [-2.5, hipY - 9.5], [3.2, hipY - 8.6], [4.4, hipY - 3], [2.6, hipY + 1.6]]), rag, { shade: 2 });
  // tunic hem zigzag
  cel(ctx, poly([[-5.6, hipY], [-4.4, hipY + 2.6], [-3, hipY + 0.8], [-1.6, hipY + 3], [-0.2, hipY + 1], [1.2, hipY + 2.8], [2.6, hipY + 0.6], [2.4, hipY - 1], [-5.4, hipY - 1.4]]), darken(rag, 0.15), { shade: 0.9, line: 0.8 });
  crease(ctx, [[-3, hipY - 7], [-1, hipY - 4], [0, hipY - 1]], 0.5);
  // belt with a tiny skull buckle
  cel(ctx, poly([[-5.6, hipY - 2.4], [3.9, hipY - 3.2], [4.1, hipY - 1.8], [-5.4, hipY - 1]]), '#3a2a1c', { shade: 0.6, line: 0.7, hi: null });
  cel(ctx, oval(1, hipY - 2.3, 1.1, 1), '#e8dcc0', { shade: 0.5, line: 0.6 });
  // front leg
  leg(ctx, 1.2, hipY, 1.2 + sw * 3.6, 0 - Math.max(0, -sw) * 1.6, 1.6, skin, '#4a3624', 2.8);
  // head: big, pointed nose forward, jaw jutting
  const hx = 4.2;
  const hy = hipY - 12.2 + sw * 0.3;
  const earFlap = sw * 0.12;
  // back ear (behind the head)
  cel(ctx, poly(rot([[hx - 2, hy - 1.5], [hx - 12.5, hy - 4.2], [hx - 2.2, hy + 1.5]], hx - 2, hy, earFlap)), skinD, { shade: 1.2 });
  cel(ctx, smooth([[hx - 4.6, hy - 1], [hx - 3.6, hy - 4.8], [hx + 0.6, hy - 5.6], [hx + 4.4, hy - 3.2], [hx + 7.8, hy - 0.4], [hx + 4.6, hy + 1.2], [hx + 3.8, hy + 4], [hx - 0.4, hy + 4.6], [hx - 4, hy + 2.6]]), skin, { shade: 2 });
  // front ear: long sweeping triangle with an inner fold
  const ear = rot([[hx - 1, hy - 2.4], [hx - 14, hy - 6], [hx - 0.4, hy + 0.6]], hx - 1, hy - 1, -earFlap);
  cel(ctx, poly(ear), skin, { shade: 1.4 });
  const inner = rot([[hx - 1.6, hy - 1.6], [hx - 11.2, hy - 4.8], [hx - 1.2, hy]], hx - 1, hy - 1, -earFlap);
  cel(ctx, poly(inner), '#c87a6a', { shade: 0.8, line: 0, hi: null });
  // brow ridge, eye, nose, grin
  crease(ctx, [[hx + 0.8, hy - 2.6], [hx + 3, hy - 3.4], [hx + 5.2, hy - 2]], 0.9);
  almondEye(ctx, hx + 3.1, hy - 0.9, 1.9, 1.1, '#ffd23a', 0.25);
  cel(ctx, poly([[hx + 5.2, hy - 1.4], [hx + 9.4, hy + 0.6], [hx + 5.4, hy + 1.6]]), skin, { shade: 0.9, line: 0.8 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(hx + 0.6, hy + 2.2);
  ctx.quadraticCurveTo(hx + 3.4, hy + 4.2, hx + 5.6, hy + 2.4);
  ctx.lineTo(hx + 5.2, hy + 3.2);
  ctx.quadraticCurveTo(hx + 3.2, hy + 4.9, hx + 1, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  for (const tx of [1.8, 3.2, 4.5]) {
    ctx.beginPath();
    ctx.moveTo(hx + tx - 0.5, hy + 2.6 + (tx - 3) * 0.05);
    ctx.lineTo(hx + tx + 0.5, hy + 2.7);
    ctx.lineTo(hx + tx, hy + 3.6);
    ctx.closePath();
    ctx.fill();
  }
  // front arm with a jagged knife held low and forward
  const handX = 6 + sw * -2.4;
  const handY = hipY - 2.5;
  arm(ctx, 1.8, hipY - 7, handX, handY, 1.3, skin, -1.2);
  bladeShape(ctx, handX, handY, 8.5, 2.2, -0.55 + sw * 0.08, '#b9c0c8', true);
  cel(ctx, poly([[handX - 0.8, handY - 1.6], [handX + 1.2, handY - 2.6], [handX + 1.6, handY + 0.2], [handX - 0.4, handY + 1.2]]), '#5a3a22', { shade: 0.5, line: 0.7 });
  hand(ctx, handX, handY, 1.4, skin);
};

// ==================================================================================
// Dreadhound: a long, low wedge. Bone spine spikes, red eyes, a gaping jaw.
// ==================================================================================
const dreadhound = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const fur = '#4a4060';
  const furD = '#2c2440';
  const bone = '#ddd0b4';
  const bob = Math.sin(a * 2) * 0.8;
  const legPair = (x: number, y: number, phase: number, color: string, len: number): void => {
    const sw = Math.sin(a + phase);
    const fx = x + sw * 4.2;
    const fy = Math.min(0, -Math.max(0, Math.cos(a + phase)) * 2.4);
    const kx = x + sw * 1.4 - 1.2;
    const ky = y + len * 0.55;
    cel(ctx, capsule(x, y, kx, ky, 2.4, 1.5), color, { shade: 1.4, line: 0.9 });
    cel(ctx, capsule(kx, ky, fx, fy - 1, 1.5, 1.1), color, { shade: 1, line: 0.9 });
    cel(ctx, oval(fx + 1, fy - 0.8, 2, 1.1), darken(color, 0.2), { shade: 0.6, line: 0.8 });
  };
  // far legs
  legPair(-8, -11 + bob, Math.PI, furD, 10);
  legPair(7, -12 + bob, 0, furD, 11);
  // tail: a bony whip
  cel(ctx, smooth([[-11, -15 + bob], [-17, -19 + bob + Math.sin(a) * 1.5], [-21, -17 + bob + Math.sin(a) * 2.5], [-16, -16 + bob], [-11, -12 + bob]]), furD, { shade: 1 });
  // body wedge: deep chest, tucked waist
  cel(ctx, smooth([[-12, -15 + bob], [-6, -18 + bob], [4, -20 + bob], [11, -18 + bob], [12, -11 + bob], [6, -8 + bob], [-3, -10 + bob], [-11, -9 + bob]]), fur, { shade: 2.4 });
  crease(ctx, [[2, -11 + bob], [5, -14 + bob], [9, -13 + bob]], 0.5);
  crease(ctx, [[-5, -11 + bob], [-3, -14 + bob]], 0.5);
  // spine spikes
  for (let i = 0; i < 5; i++) {
    const x = -9 + i * 4;
    const y = -16.5 - Math.sin((i / 4) * Math.PI) * 3 + bob;
    cel(ctx, poly([[x - 1.6, y + 1], [x - 0.6 - i * 0.2, y - 4 - (i === 2 ? 1 : 0)], [x + 1.4, y + 0.6]]), bone, { shade: 0.8, line: 0.8 });
  }
  // near legs
  legPair(-7, -11 + bob, 0, fur, 10);
  legPair(8, -12 + bob, Math.PI, fur, 11);
  // head: long snout, ears swept back, open jaw
  const hx = 12;
  const hy = -18 + bob - Math.sin(a * 2) * 0.4;
  const jaw = 1 + Math.max(0, Math.sin(a * 2)) * 1.4;
  cel(ctx, poly([[hx - 1, hy - 1], [hx - 6, hy - 7], [hx - 2, hy - 2.5]]), furD, { shade: 0.8 });
  cel(ctx, smooth([[hx - 4, hy + 2 + jaw], [hx + 2, hy + 1.6 + jaw], [hx + 8.6, hy + 2 + jaw], [hx + 7, hy + 3.4 + jaw], [hx - 2, hy + 4.4 + jaw]]), furD, { shade: 0.9 });
  cel(ctx, smooth([[hx - 4.5, hy + 2.5], [hx - 4, hy - 2.6], [hx, hy - 4.2], [hx + 4, hy - 2.4], [hx + 9.6, hy - 0.4], [hx + 9.6, hy + 1.8], [hx + 2, hy + 1.8], [hx - 2, hy + 4]]), fur, { shade: 1.8 });
  ctx.fillStyle = '#fff6dc';
  for (let i = 0; i < 4; i++) {
    const tx = hx + 2.5 + i * 1.7;
    ctx.beginPath();
    ctx.moveTo(tx - 0.5, hy + 1.8);
    ctx.lineTo(tx + 0.5, hy + 1.8);
    ctx.lineTo(tx, hy + 3);
    ctx.fill();
  }
  cel(ctx, poly([[hx - 1.5, hy - 2.5], [hx - 7.5, hy - 8], [hx - 0.2, hy - 4]]), fur, { shade: 1 });
  cel(ctx, oval(hx + 9.6, hy - 0.2, 1, 0.8), INK, { shade: 0, line: 0, hi: null });
  eyeDot(ctx, hx + 2.4, hy - 1.6, 0.95, '#ff3a2a', 0.9);
  crease(ctx, [[hx + 0.8, hy - 2.8], [hx + 3.6, hy - 2.6]], 0.8);
};

// ==================================================================================
// Ironbound Orc: a block. Wide iron shoulders, small head, tusks, a huge cleaver.
// ==================================================================================
const orc = (ctx: Ctx, p: number): void => {
  const sw = Math.sin(p * TAU);
  const bob = -Math.abs(Math.cos(p * TAU)) * 1.2;
  const skin = '#7f9a52';
  const skinD = '#4e6630';
  const iron = '#8c929c';
  const leather = '#5e3e26';
  const hipY = -10 + bob;
  leg(ctx, -2.4, hipY, -2.4 - sw * 3, 0, 2.6, darken(leather, 0.2), '#3a3a42', 3.6);
  arm(ctx, -5.5, hipY - 12, -7 + sw * 2, hipY - 2, 2.4, skinD, 1);
  hand(ctx, -7 + sw * 2, hipY - 2, 2.2, skinD);
  // torso block with an iron breastplate
  cel(ctx, smooth([[-8, hipY + 1], [-9.5, hipY - 13], [-4, hipY - 17], [6, hipY - 17], [9.5, hipY - 12], [8, hipY + 1]]), leather, { shade: 2.6 });
  cel(ctx, smooth([[-6.5, hipY - 2], [-7.4, hipY - 13], [5, hipY - 14.5], [8, hipY - 10], [6.5, hipY - 2]]), iron, { shade: 2.2, hi: '#dfe3ea' });
  crease(ctx, [[-0.5, hipY - 13.5], [0.2, hipY - 2.5]], 0.6);
  for (const [rx, ry] of [[-5, -11], [4.5, -11.5], [-5, -4], [4.5, -4]] as const) cel(ctx, oval(rx, hipY + ry, 0.7, 0.7), '#c9ced6', { shade: 0.3, line: 0.4 });
  cel(ctx, poly([[-8.4, hipY - 1.5], [8.4, hipY - 2], [8.6, hipY + 0.8], [-8.2, hipY + 1.4]]), '#3a2618', { shade: 0.6, line: 0.8, hi: null });
  cel(ctx, rrect(-1.6, hipY - 2.2, 3.2, 3, 0.6), '#c8a050', { shade: 0.5, line: 0.6 });
  leg(ctx, 2.4, hipY, 2.4 + sw * 3, 0, 2.7, leather, '#4a4a54', 3.8);
  // head: small, low between the shoulders
  const hx = 2.5;
  const hy = hipY - 19;
  cel(ctx, smooth([[hx - 4.2, hy + 3], [hx - 4.4, hy - 2.6], [hx - 1, hy - 4.6], [hx + 3.6, hy - 3.8], [hx + 5.4, hy - 0.6], [hx + 5.6, hy + 3.4], [hx + 1, hy + 4.6]]), skin, { shade: 1.8 });
  cel(ctx, poly([[hx - 2.5, hy - 4], [hx - 4.5, hy - 8.2], [hx - 0.5, hy - 4.4]]), '#2a1e14', { shade: 0.8, line: 0.8 });
  crease(ctx, [[hx + 0.6, hy - 1.8], [hx + 3, hy - 1], [hx + 5.4, hy - 1.6]], 1.1);
  eyeDot(ctx, hx + 3.3, hy - 0.2, 0.75, '#ff4a2a', 0.5);
  cel(ctx, poly([[hx + 2.4, hy + 3.4], [hx + 2.2, hy + 0.6], [hx + 3.4, hy + 3]]), '#fff2d0', { shade: 0.3, line: 0.6 });
  cel(ctx, poly([[hx + 4.6, hy + 3.4], [hx + 4.8, hy + 0.9], [hx + 5.6, hy + 3]]), '#fff2d0', { shade: 0.3, line: 0.6 });
  // shoulder plates
  cel(ctx, smooth([[-10.5, hipY - 12], [-10, hipY - 17], [-5, hipY - 19], [-2.6, hipY - 14], [-6, hipY - 11]]), iron, { shade: 1.6, hi: '#e6eaf0' });
  cel(ctx, smooth([[3, hipY - 13.5], [3.8, hipY - 19.5], [9.5, hipY - 18.5], [11.5, hipY - 13], [7.4, hipY - 11]]), iron, { shade: 1.6, hi: '#e6eaf0' });
  for (const sx of [-6.4, 7.6]) cel(ctx, poly([[sx - 1, hipY - 18.4], [sx, hipY - 22], [sx + 1, hipY - 18.2]]), '#d8dce4', { shade: 0.5, line: 0.7 });
  // front arm raising the cleaver
  const hdx = 10 + sw * -1.5;
  const hdy = hipY - 7;
  arm(ctx, 7, hipY - 13, hdx, hdy, 2.4, skin, -1);
  cel(ctx, capsule(hdx, hdy + 3, hdx, hdy - 5, 0.9, 0.9), '#4a3020', { shade: 0.6, line: 0.7 });
  cel(ctx, poly([[hdx - 1, hdy - 4], [hdx + 1, hdy - 14], [hdx + 7.5, hdy - 15.5], [hdx + 6.5, hdy - 9], [hdx + 1, hdy - 3]]), '#aeb4bd', { shade: 1.6, hi: '#ffffff' });
  crease(ctx, [[hdx + 2, hdy - 12.5], [hdx + 6, hdy - 13.5]], 0.5);
  hand(ctx, hdx, hdy, 2.3, skin);
};

// ==================================================================================
// Shadow Wraith: a teardrop of tattered cloth with a void for a face.
// ==================================================================================
const wraith = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const lift = -4 - Math.sin(a) * 1.6;
  const robe = '#433a78';
  const robeD = '#1d183c';
  const ghost = '#8ff4ff';
  ctx.save();
  ctx.translate(0, lift);
  glow(ctx, 0, -14, 16, '#5a6aff', 0.35);
  // tattered tail streaming back
  const t1 = Math.sin(a) * 1.5;
  const t2 = Math.sin(a + 1.4) * 1.5;
  const body: Pt[] = [[1, -30], [6.5, -25.5], [7, -17], [5, -9], [2, -4], [-2, -1 + t1], [-4, -5], [-8, -2 + t2], [-9.5, -7], [-14, -4 + t1], [-12, -12], [-8, -20], [-4, -27]];
  cel(ctx, smooth(body), robe, { shade: 3, dark: robeD, hi: '#7a70c0' });
  crease(ctx, [[-2, -18], [-4, -10], [-6, -5]], 0.6, robeD, 1);
  crease(ctx, [[1, -16], [0, -8], [-1, -3]], 0.6, robeD, 1);
  // hood opening: a black void with two eyes
  cel(ctx, smooth([[0.5, -26.5], [4.8, -24.5], [5, -19.5], [1.5, -18], [-1, -21.5]]), '#07050f', { shade: 0, line: 0.6, hi: null });
  eyeDot(ctx, 2.2, -22.6, 0.75, ghost, 1);
  eyeDot(ctx, 4.1, -22.2, 0.65, ghost, 1);
  // a skeletal hand reaching forward
  const reach = Math.sin(a + 0.6) * 1.2;
  cel(ctx, capsule(4, -15, 9 + reach, -15.5, 1.6, 1), robe, { shade: 1, dark: robeD });
  ctx.strokeStyle = '#d8e2f0';
  ctx.lineWidth = 0.7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(9 + reach, -16 + i * 0.8);
    ctx.quadraticCurveTo(11.5 + reach, -17 + i * 1.1, 12.5 + reach, -15 + i * 1.3);
    ctx.stroke();
  }
  ctx.restore();
};

// ==================================================================================
// Bone Necromancer: a tall narrow robe, a skull face, a staff of green fire.
// ==================================================================================
const necromancer = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sway = Math.sin(a) * 1;
  const robe = '#463058';
  const robeD = '#241834';
  const trim = '#8fd45a';
  // staff behind the near side
  const sx = 9 + Math.sin(a) * 0.6;
  cel(ctx, capsule(sx - 1, -1, sx + 1, -33, 0.8, 0.8), '#5a3a26', { shade: 0.6, line: 0.8 });
  // feet stepping under the hem
  cel(ctx, oval(-2 - Math.sin(a) * 2.4, -0.8, 2.4, 1.1), '#2a1e22', { shade: 0.6, line: 0.8 });
  cel(ctx, oval(2 + Math.sin(a) * 2.4, -0.8, 2.4, 1.1), '#3a2a2e', { shade: 0.6, line: 0.8 });
  // robe: long trapezoid, hem swaying
  cel(ctx, smooth([[-6.5 + sway, -1.5], [-5.5, -14], [-4, -24], [3, -25], [5.5, -14], [8 + sway, -1.5], [2, -0.5]]), robe, { shade: 2.6, dark: robeD });
  cel(ctx, poly([[-6.6 + sway, -2.6], [8.1 + sway, -2.6], [8 + sway, -1.4], [-6.5 + sway, -1.4]]), trim, { shade: 0.4, line: 0.6, hi: null });
  crease(ctx, [[0, -22], [-0.5, -12], [0.5, -2]], 0.6, robeD, 1);
  // sash with a hanging bone charm
  cel(ctx, poly([[-5.4, -13.5], [5.6, -14.4], [5.7, -12.6], [-5.4, -11.8]]), trim, { shade: 0.5, line: 0.7 });
  cel(ctx, oval(-3.4, -9.6, 1, 1.4), '#e6dcc4', { shade: 0.4, line: 0.5 });
  // pointed hood with a skull inside
  cel(ctx, smooth([[-5, -22], [-4.8, -29], [-1.5, -34], [0.5, -30], [5.5, -28], [5.6, -22], [0, -20]]), robe, { shade: 2, dark: robeD });
  cel(ctx, smooth([[0.2, -28.5], [4.6, -27.2], [4.8, -22.2], [1.6, -21], [-0.4, -24]]), '#e8e0cc', { shade: 1, line: 0.7 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(2.2, -25.4, 0.9, 1.1, 0, 0, TAU);
  ctx.ellipse(4.2, -25.2, 0.7, 1, 0, 0, TAU);
  ctx.fill();
  eyeDot(ctx, 2.2, -25.3, 0.45, trim, 1);
  eyeDot(ctx, 4.2, -25.1, 0.4, trim, 1);
  crease(ctx, [[1.6, -22.6], [4.2, -22.4]], 0.5);
  // front arm holding the staff, skull finial, green flame
  arm(ctx, 2.5, -21, sx, -15, 1.6, robe, -1);
  hand(ctx, sx, -15, 1.2, '#e8e0cc');
  cel(ctx, oval(sx + 1, -34.5, 2.2, 2), '#e8e0cc', { shade: 0.9, line: 0.7 });
  ctx.fillStyle = INK;
  ctx.fillRect(sx + 0.8, -35.2, 1, 1);
  ctx.fillRect(sx + 2.1, -35.1, 0.8, 0.9);
  const f = Math.sin(a * 2);
  glow(ctx, sx + 1, -38, 7, trim, 0.7);
  cel(ctx, smooth([[sx - 1, -36], [sx + 1 + f * 0.5, -42], [sx + 3, -36.5]]), '#c8ff8a', { shade: 0.8, dark: '#5ab43a', line: 0.6, hi: '#ffffff' });
};

// ==================================================================================
// Skeleton Walker: thin sticks, a ribcage, a rusty blade and a battered shield.
// ==================================================================================
const skeleton = (ctx: Ctx, p: number): void => {
  const sw = Math.sin(p * TAU);
  const bob = -Math.abs(Math.cos(p * TAU)) * 1;
  const bone = '#e9dfc6';
  const boneD = '#b8aa8a';
  const hipY = -10 + bob;
  const boneLeg = (hx: number, fx: number, lift: number, c: string): void => {
    const kx = (hx + fx) / 2 + 1;
    const ky = hipY / 2 - lift;
    cel(ctx, capsule(hx, hipY, kx, ky, 0.9, 0.8), c, { shade: 0.5, line: 0.8 });
    cel(ctx, oval(kx, ky, 1.2, 1.1), c, { shade: 0.5, line: 0.7 });
    cel(ctx, capsule(kx, ky, fx, -1 - lift, 0.8, 0.7), c, { shade: 0.5, line: 0.8 });
    cel(ctx, oval(fx + 1, -0.9 - lift, 1.9, 0.9), c, { shade: 0.5, line: 0.8 });
  };
  boneLeg(-1, -1 - sw * 3.2, Math.max(0, sw) * 1.2, boneD);
  // round shield on the far arm
  const shx = -5 + sw * 1.5;
  cel(ctx, oval(shx, hipY - 7, 4.6, 5.2), '#6e4a2a', { shade: 1.6 });
  cel(ctx, oval(shx, hipY - 7, 4.6, 5.2), 'rgba(0,0,0,0)', { shade: 0, line: 0, hi: null });
  ctx.strokeStyle = '#8a8e96';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(shx, hipY - 7, 3.9, 4.5, 0, 0, TAU);
  ctx.stroke();
  cel(ctx, oval(shx, hipY - 7, 1.3, 1.3), '#a4a8b0', { shade: 0.6, line: 0.6 });
  // pelvis, spine, ribcage
  cel(ctx, smooth([[-2.6, hipY + 1], [-3, hipY - 1.2], [2.8, hipY - 1.4], [2.8, hipY + 1]]), bone, { shade: 0.7, line: 0.8 });
  cel(ctx, capsule(0, hipY - 1, 0.6, hipY - 8, 0.7, 0.7), boneD, { shade: 0.3, line: 0.7 });
  cel(ctx, smooth([[-3.2, hipY - 7], [-3, hipY - 12.5], [1, hipY - 14], [4.4, hipY - 12], [3.8, hipY - 7.4], [0.6, hipY - 6.4]]), bone, { shade: 1.2 });
  for (let i = 0; i < 3; i++) crease(ctx, [[-2.8, hipY - 8.4 - i * 1.6], [0.8, hipY - 9.4 - i * 1.6], [3.6, hipY - 8.4 - i * 1.5]], 0.55);
  boneLeg(1, 1 + sw * 3.2, Math.max(0, -sw) * 1.2, bone);
  // skull: round cranium, hollow eyes, separate jaw
  const hx = 2.4;
  const hy = hipY - 18;
  const jaw = Math.max(0, Math.sin(p * TAU * 2)) * 0.6;
  cel(ctx, smooth([[hx - 1.2, hy + 2.6 + jaw], [hx + 3.6, hy + 2.2 + jaw], [hx + 3.4, hy + 4 + jaw], [hx - 0.6, hy + 4.2 + jaw]]), bone, { shade: 0.6, line: 0.8 });
  cel(ctx, smooth([[hx - 3.4, hy + 1.4], [hx - 3.6, hy - 2.6], [hx, hy - 4.6], [hx + 3.6, hy - 2.8], [hx + 4.4, hy + 1.2], [hx + 2.2, hy + 3], [hx - 1.2, hy + 3]]), bone, { shade: 1.4 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(hx + 0.8, hy - 0.4, 1.1, 1.3, 0, 0, TAU);
  ctx.ellipse(hx + 3.2, hy - 0.3, 0.8, 1.1, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 2.2, hy + 1.1);
  ctx.lineTo(hx + 2.8, hy + 2.2);
  ctx.lineTo(hx + 1.7, hy + 2.2);
  ctx.fill();
  eyeDot(ctx, hx + 0.9, hy - 0.3, 0.35, '#ff5a3a', 0.6);
  // sword arm
  const handX = 6 + sw * -1.5;
  const handY = hipY - 6;
  cel(ctx, capsule(2.6, hipY - 12.6, 4.5, hipY - 9, 0.75, 0.7), bone, { shade: 0.4, line: 0.7 });
  cel(ctx, capsule(4.5, hipY - 9, handX, handY, 0.7, 0.65), bone, { shade: 0.4, line: 0.7 });
  bladeShape(ctx, handX, handY, 10, 1.8, -1.05 + sw * 0.1, '#9a8a74');
  cel(ctx, capsule(handX - 1.4, handY + 0.8, handX + 1.4, handY - 0.8, 0.5, 0.5), '#5a4030', { shade: 0.3, line: 0.6 });
  cel(ctx, oval(handX, handY, 1, 0.9), bone, { shade: 0.4, line: 0.6 });
};

// ==================================================================================
// Blood Cultist: a crimson spike of a hood, a pale mask, a ritual sickle.
// ==================================================================================
const cultist = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sway = Math.sin(a) * 1.1;
  const robe = '#9a2230';
  const robeD = '#4e0c16';
  cel(ctx, oval(-2 - Math.sin(a) * 2.2, -0.8, 2.2, 1), '#2a1a1a', { shade: 0.5, line: 0.8 });
  cel(ctx, oval(2 + Math.sin(a) * 2.2, -0.8, 2.2, 1), '#3a2222', { shade: 0.5, line: 0.8 });
  arm(ctx, -2.5, -18, -5 + Math.sin(a) * 1.5, -10, 1.4, robeD, 1);
  cel(ctx, smooth([[-6.5 + sway, -1.5], [-5, -13], [-3.5, -20], [3.5, -20.5], [5.5, -12], [7.5 + sway, -1.5], [1, -0.4]]), robe, { shade: 2.4, dark: robeD });
  // rope belt and a glowing sigil
  cel(ctx, poly([[-5.2, -11], [5.6, -11.8], [5.6, -10.3], [-5.1, -9.6]]), '#c8a868', { shade: 0.4, line: 0.6 });
  crease(ctx, [[3, -10], [3.6, -6], [2.8, -4]], 0.8, '#c8a868', 1);
  glow(ctx, 0.5, -15.5, 4, '#ff3a3a', 0.8);
  ctx.strokeStyle = '#ffb0a0';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(0.5, -18);
  ctx.lineTo(-1.6, -14);
  ctx.lineTo(2.6, -14);
  ctx.closePath();
  ctx.stroke();
  // tall hood ending in a hooked point
  cel(ctx, smooth([[-4.4, -18], [-4.6, -25], [-3.2, -30], [-5.5, -34.5], [0.5, -31], [4.6, -26.5], [5, -19.5], [0.4, -17.4]]), robe, { shade: 2, dark: robeD });
  cel(ctx, smooth([[0.2, -27.6], [4.2, -26], [4.4, -21], [1.4, -19.8], [-0.6, -23]]), '#140608', { shade: 0, line: 0.5, hi: null });
  cel(ctx, smooth([[1, -26.4], [4, -25], [4, -21.6], [1.8, -21], [0.6, -23.4]]), '#efe6d6', { shade: 0.8, line: 0.6 });
  crease(ctx, [[1.6, -24], [2.8, -23.6]], 0.7);
  crease(ctx, [[3.2, -23.8], [3.9, -23.4]], 0.7);
  ctx.strokeStyle = '#b01e2a';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(2.6, -26);
  ctx.lineTo(2.4, -21.4);
  ctx.stroke();
  // sickle in the near hand
  const hx = 7 + Math.sin(a) * -1;
  const hy = -12;
  arm(ctx, 2.5, -18.5, hx, hy, 1.4, robe, -1);
  cel(ctx, capsule(hx, hy + 2, hx + 0.5, hy - 4, 0.6, 0.6), '#4a2a1a', { shade: 0.4, line: 0.6 });
  ctx.save();
  ctx.translate(hx + 0.5, hy - 4);
  cel(ctx, (c) => {
    c.arc(3, 0, 4, Math.PI * 1.05, Math.PI * 1.95);
    c.arc(3.4, 0.8, 2.8, Math.PI * 1.9, Math.PI * 1.1, true);
    c.closePath();
  }, '#d6dae2', { shade: 0.6, line: 0.7, hi: '#ffffff' });
  ctx.restore();
  hand(ctx, hx, hy, 1.2, '#e8d4c4');
};

// ==================================================================================
// Hexbark Shaman: an antlered mask over a hunched bark cloak, a lantern staff of wardlight.
// ==================================================================================
const shaman = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sw = Math.sin(a);
  const bob = -Math.abs(Math.cos(a)) * 1;
  const bark = '#6a4e32';
  const barkD = '#3a2818';
  const moss = '#7aa040';
  const ward = '#9affb0';
  // legs: thin, wrapped
  leg(ctx, -1, -8 + bob, -1 - sw * 2.6, 0, 1.2, '#4a3828', '#2a2018', 2.2);
  // cloak: a hunched hump of overlapping bark plates
  cel(ctx, smooth([[-7, -5 + bob], [-8, -14 + bob], [-4, -21 + bob], [3, -21 + bob], [6, -15 + bob], [5.5, -5 + bob], [0, -3.5 + bob]]), bark, { shade: 2.2, dark: barkD });
  for (let i = 0; i < 3; i++) crease(ctx, [[-7 + i * 0.6, -8 - i * 4.5 + bob], [-2, -9 - i * 4 + bob], [4.8 - i * 0.6, -8 - i * 4.3 + bob]], 0.55);
  cel(ctx, smooth([[-7.5, -15 + bob], [-4, -21.5 + bob], [2, -22 + bob], [-1, -18 + bob], [-5, -16 + bob]]), moss, { shade: 0.8, line: 0.7 });
  leg(ctx, 1, -8 + bob, 1 + sw * 2.6, 0, 1.25, '#5a4630', '#2a2018', 2.3);
  // antlered skull mask
  const hx = 3.2;
  const hy = -24 + bob;
  for (const [side, c] of [[-1, '#c8b48a'], [1, '#e4d4ac']] as const) {
    const bx = hx + side * 1.6;
    crease(ctx, [[bx, hy - 2.6], [bx + side * 2.5 - 1, hy - 7], [bx + side * 4 - 1.5, hy - 11]], 1.3, INK, 1);
    crease(ctx, [[bx, hy - 2.6], [bx + side * 2.5 - 1, hy - 7], [bx + side * 4 - 1.5, hy - 11]], 0.7, c, 1);
    crease(ctx, [[bx + side * 2 - 0.8, hy - 5.8], [bx + side * 4.4 - 0.6, hy - 7.2]], 1.2, INK, 1);
    crease(ctx, [[bx + side * 2 - 0.8, hy - 5.8], [bx + side * 4.4 - 0.6, hy - 7.2]], 0.6, c, 1);
  }
  cel(ctx, smooth([[hx - 3, hy + 1], [hx - 3, hy - 2.6], [hx, hy - 4], [hx + 3.2, hy - 2.6], [hx + 4.4, hy + 0.6], [hx + 2.4, hy + 4], [hx - 0.6, hy + 3.4]]), '#ece0c4', { shade: 1.2 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(hx + 0.6, hy - 0.4, 0.9, 1.1, 0, 0, TAU);
  ctx.ellipse(hx + 2.9, hy - 0.2, 0.75, 1, 0, 0, TAU);
  ctx.fill();
  eyeDot(ctx, hx + 0.6, hy - 0.3, 0.4, ward, 1);
  eyeDot(ctx, hx + 2.9, hy - 0.1, 0.35, ward, 1);
  crease(ctx, [[hx + 1.8, hy - 3.6], [hx + 1.8, hy - 1.6]], 0.6, '#3a8a4a', 1);
  // staff with a hanging wardlight lantern
  const sx = 8 + sw * -0.6;
  cel(ctx, smooth([[sx - 1, 0], [sx - 0.2, -14], [sx + 1, -24], [sx + 2.4, -25.6], [sx + 1.6, -23], [sx + 0.8, -14], [sx + 0.4, 0]]), '#5a4028', { shade: 0.6, line: 0.8 });
  const lx = sx + 3.4 + Math.sin(a * 2) * 0.5;
  const ly = -20.5;
  crease(ctx, [[sx + 2.2, -25], [lx, ly - 2.4]], 0.45);
  glow(ctx, lx, ly, 8, ward, 0.85);
  cel(ctx, smooth([[lx - 1.6, ly - 2], [lx + 1.6, ly - 2], [lx + 1.9, ly + 1.4], [lx, ly + 2.4], [lx - 1.9, ly + 1.4]]), '#d8ffd8', { shade: 0.6, dark: '#5ad07a', line: 0.7, hi: '#ffffff' });
  // gnarled arm gripping the staff
  arm(ctx, 2, -17 + bob, sx + 0.2, -12, 1.2, barkD, -0.8);
  hand(ctx, sx + 0.2, -12, 1.1, '#8a9a5a');
};

// ==================================================================================
// Gargoyle: stone bat wings in an M, a crouched body, horns, ember eyes.
// ==================================================================================
const gargoyle = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const flap = Math.sin(a);
  const stone = '#858b98';
  const stoneD = '#4c5160';
  const wing = (front: boolean): void => {
    const lift = flap * 8;
    const sx = front ? 1 : -1;
    const tip: Pt = [sx * 3 - (front ? 15 : 13), -24 - lift];
    const pts: Pt[] = [[sx * 1.5, -15], [tip[0] * 0.5, -21 - lift * 0.7], tip, [tip[0] + 2.5, -16 - lift * 0.35], [tip[0] * 0.75 + 1, -15 - lift * 0.25], [tip[0] * 0.6 + 2, -12 - lift * 0.15], [tip[0] * 0.35 + 2, -12.5], [-1, -11]];
    cel(ctx, smooth(pts), front ? stone : stoneD, { shade: 1.8, dark: front ? stoneD : '#30333e' });
    crease(ctx, [[sx * 1.5, -15], [tip[0] + 2.5, -16 - lift * 0.35]], 0.5);
    crease(ctx, [[sx * 1.5, -15], [tip[0] * 0.6 + 2, -12 - lift * 0.15]], 0.5);
  };
  wing(false);
  // tail curling under
  cel(ctx, smooth([[-3, -9], [-8, -6], [-9, -2], [-6, -3.5], [-2, -7]]), stoneD, { shade: 0.8 });
  // crouched body and tucked legs
  cel(ctx, oval(0.5, -11, 5, 6, 0.35), stone, { shade: 2 });
  cel(ctx, capsule(-1, -7, 1, -3, 1.6, 1.3), stoneD, { shade: 0.8, line: 0.8 });
  cel(ctx, capsule(2, -7, 4, -3.4, 1.6, 1.3), stone, { shade: 0.8, line: 0.8 });
  // head: horns, heavy brow, ember eyes
  const hx = 4.5;
  const hy = -17.5;
  cel(ctx, poly([[hx - 1.8, hy - 2], [hx - 4.5, hy - 7], [hx - 0.2, hy - 3]]), '#d8d0bc', { shade: 0.6, line: 0.7 });
  cel(ctx, smooth([[hx - 3.4, hy + 1.6], [hx - 3.2, hy - 2.6], [hx + 0.6, hy - 3.6], [hx + 4.2, hy - 1.6], [hx + 4.6, hy + 1.8], [hx + 0.8, hy + 3.4]]), stone, { shade: 1.6 });
  cel(ctx, poly([[hx + 0.4, hy - 2.6], [hx - 1, hy - 7.6], [hx + 2, hy - 3]]), '#e8e0cc', { shade: 0.6, line: 0.7 });
  crease(ctx, [[hx + 0.4, hy - 1.2], [hx + 4, hy - 0.6]], 0.9);
  eyeDot(ctx, hx + 2.4, hy - 0.1, 0.6, '#ffae3a', 1);
  ctx.fillStyle = '#fff2d0';
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy + 1.8);
  ctx.lineTo(hx + 2.6, hy + 3.2);
  ctx.lineTo(hx + 3.2, hy + 1.6);
  ctx.fill();
  wing(true);
};

// ==================================================================================
// Blight Ogre: a ball of a belly, a tiny head, boils, a club on the shoulder.
// ==================================================================================
const ogre = (ctx: Ctx, p: number): void => {
  const sw = Math.sin(p * TAU);
  const bob = -Math.abs(Math.cos(p * TAU)) * 1.6;
  const skin = '#aab35c';
  const skinD = '#6a7234';
  const hipY = -12 + bob;
  leg(ctx, -5, hipY, -5 - sw * 3.4, 0, 3.8, skinD, '#4a3a2a', 4.4);
  arm(ctx, -9, hipY - 20, -14 + sw * 2, hipY - 4, 3.4, skinD, 2);
  hand(ctx, -14 + sw * 2, hipY - 4, 3, skinD);
  // belly: the dominant circle
  cel(ctx, smooth([[-13, hipY - 4], [-14, hipY - 18], [-8, hipY - 27], [5, hipY - 27], [13, hipY - 18], [13.5, hipY - 5], [6, hipY + 3], [-6, hipY + 3]]), skin, { shade: 3.4, dark: skinD });
  crease(ctx, [[-6, hipY - 6], [0, hipY - 3], [7, hipY - 6]], 0.7);
  cel(ctx, oval(2, hipY - 9, 1.1, 1.4), skinD, { shade: 0, line: 0.6, hi: null });
  for (const [bx, by, br] of [[-8, -16, 1.5], [7, -20, 1.2], [9, -10, 1], [-3, -22, 0.9]] as const) cel(ctx, oval(bx, hipY + by, br, br), '#d8d07a', { shade: br * 0.5, line: 0.6, hi: '#fff8c0' });
  // loincloth
  cel(ctx, poly([[-11, hipY - 1], [11.5, hipY - 1.5], [9, hipY + 5], [2, hipY + 3], [-4, hipY + 6], [-10, hipY + 3]]), '#6e4a2a', { shade: 1.2 });
  leg(ctx, 5, hipY, 5 + sw * 3.4, 0, 3.9, skin, '#5a4632', 4.6);
  // tiny head sunk into the shoulders
  const hx = 6;
  const hy = hipY - 29;
  cel(ctx, smooth([[hx - 4, hy + 3], [hx - 4.2, hy - 2], [hx, hy - 4], [hx + 4, hy - 2.4], [hx + 5, hy + 2], [hx + 2, hy + 4.2]]), skin, { shade: 1.6, dark: skinD });
  crease(ctx, [[hx + 0.4, hy - 1.6], [hx + 4.4, hy - 0.6]], 1);
  eyeDot(ctx, hx + 2.6, hy - 0.2, 0.55, '#2a1a10');
  cel(ctx, poly([[hx + 2.8, hy + 3.4], [hx + 3.4, hy + 0.8], [hx + 4.2, hy + 3]]), '#fff2d0', { shade: 0.3, line: 0.6 });
  // club arm: the club rests on the shoulder
  const hdx = 12 + sw * -1;
  const hdy = hipY - 14;
  ctx.save();
  ctx.translate(hdx, hdy);
  ctx.rotate(-1.15 + sw * 0.05);
  cel(ctx, smooth([[0, -1.6], [14, -3.6], [19, -3], [19.5, 3], [14, 3.6], [0, 1.6]]), '#7a5432', { shade: 1.6 });
  for (const [kx, ky] of [[15, -3.4], [18, 3], [16.5, 0.2]] as const) cel(ctx, poly([[kx - 1, ky], [kx, ky + (ky < 0 ? -2.6 : 2.6)], [kx + 1, ky]]), '#c9ced6', { shade: 0.4, line: 0.6 });
  ctx.restore();
  arm(ctx, 8, hipY - 22, hdx, hdy, 3.4, skin, -2);
  hand(ctx, hdx, hdy, 3, skin);
};

// ==================================================================================
// Runic Golem: stacked slabs, glowing runes in its cracks, moss on its shoulders.
// ==================================================================================
const golem = (ctx: Ctx, p: number): void => {
  const sw = Math.sin(p * TAU);
  const bob = -Math.abs(Math.cos(p * TAU)) * 1.4;
  const rock = '#8e939e';
  const rockD = '#565a66';
  const rune = '#5fd0ff';
  const moss = '#6e9a3a';
  const slab = (pts: Pt[], c = rock): void => cel(ctx, poly(pts), c, { shade: 2.2, dark: rockD, hi: '#c6cad2' });
  const hipY = -11 + bob;
  slab([[-7 - sw * 2, hipY], [-2 - sw * 2, hipY], [-1.5 - sw * 3, 0], [-8 - sw * 3, 0]], rockD);
  slab([[-13, hipY - 21], [-8, hipY - 23], [-6 + sw * 1.5, hipY - 6], [-12 + sw * 1.5, hipY - 4]], rockD);
  // torso: a broad slab
  slab([[-10, hipY + 1], [-12, hipY - 20], [-3, hipY - 25], [9, hipY - 23], [11, hipY - 4], [5, hipY + 1.5]]);
  cel(ctx, smooth([[-11, hipY - 20], [-6, hipY - 24], [-1, hipY - 23], [-4, hipY - 21]]), moss, { shade: 0.8, line: 0.6 });
  glow(ctx, -0.5, hipY - 12, 9, rune, 0.55);
  ctx.strokeStyle = rune;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, hipY - 17);
  ctx.lineTo(-0.5, hipY - 12);
  ctx.lineTo(3, hipY - 17);
  ctx.moveTo(-0.5, hipY - 12);
  ctx.lineTo(-0.5, hipY - 6);
  ctx.moveTo(-6, hipY - 5);
  ctx.lineTo(-3, hipY - 8);
  ctx.stroke();
  crease(ctx, [[5, hipY - 20], [3, hipY - 14], [6, hipY - 8]], 0.6);
  slab([[2 + sw * 2, hipY], [7 + sw * 2, hipY], [8 + sw * 3, 0], [1 + sw * 3, 0]]);
  // head: a small block set low
  slab([[-1, hipY - 23], [0, hipY - 30], [7, hipY - 31], [8, hipY - 24]], '#9ca1ab');
  eyeDot(ctx, 5.2, hipY - 27.4, 0.9, rune, 1);
  crease(ctx, [[2.6, hipY - 28.8], [6.6, hipY - 29.4]], 0.9);
  // near arm: a hanging slab with a fist
  slab([[7, hipY - 22], [12.5, hipY - 21], [13.5 - sw * 1.5, hipY - 6], [8 - sw * 1.5, hipY - 5]]);
  slab([[7.4 - sw * 1.5, hipY - 6.5], [14 - sw * 1.5, hipY - 7], [14.5 - sw * 1.5, hipY - 1], [7.8 - sw * 1.5, hipY - 0.5]], '#9ca1ab');
  cel(ctx, smooth([[7, hipY - 22], [10, hipY - 24], [13, hipY - 21.5], [10, hipY - 20]]), moss, { shade: 0.6, line: 0.6 });
};

// ==================================================================================
// Spiders: a round body on eight jointed legs. Broodlings are small and fast.
// ==================================================================================
function spider(ctx: Ctx, p: number, size: number, body: string, bodyD: string, mark: string, eye: string, crown: boolean): void {
  const a = p * TAU;
  const k = size / 10;
  const leg = (i: number, near: boolean): void => {
    const phase = a * 2 + i * 1.3 + (near ? 0 : Math.PI);
    const spread = (i - 1.5) / 1.5; // -1 (rear) .. 1 (front)
    const rx = spread * 3 * k - 1 * k;
    const lift = Math.max(0, Math.sin(phase)) * 1.6 * k;
    const kx = rx + spread * 4.2 * k + Math.cos(phase) * 0.8 * k;
    const ky = -10.5 * k - lift * 0.5 + Math.abs(spread) * 1.5 * k;
    const fx = rx + spread * 8 * k + Math.cos(phase) * 1.4 * k;
    const fy = -lift * 0.6;
    const c = near ? body : bodyD;
    const w = Math.max(0.42, 0.7 * k);
    cel(ctx, capsule(rx, -5.5 * k, kx, ky, w, w * 0.8), c, { shade: w * 0.5, line: 0.7 });
    cel(ctx, capsule(kx, ky, fx, fy, w * 0.8, w * 0.45), c, { shade: w * 0.4, line: 0.7 });
  };
  for (let i = 0; i < 4; i++) leg(i, false);
  // abdomen (behind) and head (front)
  cel(ctx, oval(-4.4 * k, -6.4 * k, 5.6 * k, 4.6 * k, -0.15), body, { shade: 1.6 * k, dark: bodyD });
  ctx.fillStyle = mark;
  ctx.beginPath();
  ctx.moveTo(-6.4 * k, -8.6 * k);
  ctx.lineTo(-4 * k, -6.4 * k);
  ctx.lineTo(-6.4 * k, -4.2 * k);
  ctx.lineTo(-4.6 * k, -6.4 * k);
  ctx.closePath();
  ctx.fill();
  if (crown) {
    glow(ctx, -4.4 * k, -6.4 * k, 6 * k, mark, 0.5);
    for (const [ex, ey] of [[-7, -7], [-3, -9], [-2.4, -4.8]] as const) cel(ctx, oval(ex * k, ey * k, 0.9 * k, 0.8 * k), '#ffd0e0', { shade: 0.3 * k, line: 0.5 });
  }
  cel(ctx, oval(2.2 * k, -5.2 * k, 3 * k, 2.6 * k), body, { shade: 1 * k, dark: bodyD });
  if (crown) for (let i = 0; i < 4; i++) cel(ctx, poly([[(0.4 + i * 1.2) * k, -7.2 * k], [(0.9 + i * 1.2) * k, (-10 - (i % 2) * 1.2) * k], [(1.4 + i * 1.2) * k, -7.2 * k]]), '#e8dcc4', { shade: 0.3 * k, line: 0.5 });
  for (const [ex, ey, er] of [[3.4, -6.2, 0.55], [4.4, -5.4, 0.45], [2.6, -5.2, 0.4]] as const) eyeDot(ctx, ex * k, ey * k, er * k, eye, 0.7);
  cel(ctx, poly([[4.4 * k, -3.6 * k], [5.2 * k, -1.4 * k], [3.6 * k, -3.2 * k]]), '#f0e6d0', { shade: 0.2, line: 0.5 });
  for (let i = 0; i < 4; i++) leg(i, true);
}

const spiderling = (ctx: Ctx, p: number): void => spider(ctx, p, 8.5, '#a82a3a', '#4a0e18', '#ff8a3a', '#ffd23a', false);
const arachna = (ctx: Ctx, p: number): void => spider(ctx, p, 28, '#3e1428', '#1e0812', '#ff3a8a', '#ff5a7a', true);

// ==================================================================================
// Lich King Malakor: a towering robe, an iron crown, a soul-orb staff.
// ==================================================================================
const malakor = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const lift = -3 - Math.sin(a) * 1.5;
  const robe = '#3c2a5c';
  const robeD = '#1c1230';
  const gold = '#d9b45a';
  const soul = '#c08aff';
  ctx.save();
  ctx.translate(0, lift);
  glow(ctx, 0, -30, 30, '#7a3aff', 0.3);
  // cape behind
  cel(ctx, smooth([[-6, -44], [-16, -30], [-20, -6], [-14, -3 + Math.sin(a) * 1.5], [-10, -6], [-6, -2 + Math.sin(a + 1) * 1.5], [-2, -20]]), robeD, { shade: 2, dark: '#0e0818' });
  // staff
  const sx = 14 + Math.sin(a) * 0.5;
  cel(ctx, capsule(sx - 1, 2, sx + 1, -54, 1, 1.1), '#2e2238', { shade: 0.8, line: 0.9 });
  // robe body with tattered hem
  cel(ctx, smooth([[-11, -2], [-10, -24], [-6, -42], [5, -43], [10, -24], [12, -2], [8, 1 + Math.sin(a) * 1.2], [4, -2], [0, 1.5 + Math.sin(a + 1) * 1.2], [-4, -2], [-8, 1]]), robe, { shade: 3.2, dark: robeD });
  cel(ctx, smooth([[-2, -42], [2.6, -42], [3.6, -10], [1, -4], [-1.6, -10]]), gold, { shade: 0.8, line: 0.7 });
  crease(ctx, [[-6, -30], [-7, -16], [-8, -4]], 0.7, robeD, 1);
  crease(ctx, [[7, -30], [8, -16], [9, -4]], 0.7, robeD, 1);
  // shoulder mantle of bone
  cel(ctx, smooth([[-10, -38], [-8, -45], [8, -46], [12, -39], [0, -36]]), '#e4dac4', { shade: 1.6 });
  for (let i = 0; i < 4; i++) cel(ctx, poly([[-8 + i * 5.4, -44], [-6.5 + i * 5.4, -50 - (i % 2) * 2], [-4.5 + i * 5.4, -44.4]]), '#e4dac4', { shade: 0.6, line: 0.7 });
  // skull with crown
  const hx = 2;
  const hy = -51;
  cel(ctx, smooth([[hx - 5, hy + 2], [hx - 5, hy - 3.5], [hx, hy - 6.4], [hx + 5.4, hy - 3.6], [hx + 6, hy + 2], [hx + 3, hy + 5], [hx - 2, hy + 5]]), '#ece4d0', { shade: 1.8 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(hx + 0.4, hy - 0.4, 1.6, 1.9, 0, 0, TAU);
  ctx.ellipse(hx + 4, hy - 0.2, 1.2, 1.6, 0, 0, TAU);
  ctx.fill();
  eyeDot(ctx, hx + 0.5, hy - 0.3, 0.7, soul, 1);
  eyeDot(ctx, hx + 4, hy - 0.1, 0.55, soul, 1);
  crease(ctx, [[hx - 1, hy + 3.2], [hx + 4.4, hy + 3]], 0.7);
  for (let i = 0; i < 4; i++) crease(ctx, [[hx - 0.2 + i * 1.3, hy + 2.4], [hx - 0.2 + i * 1.3, hy + 3.8]], 0.4);
  cel(ctx, poly([[hx - 5.6, hy - 3.4], [hx - 5.4, hy - 9.4], [hx - 3, hy - 6.6], [hx - 0.5, hy - 11], [hx + 2, hy - 6.8], [hx + 4.6, hy - 10.6], [hx + 6.2, hy - 3.8]]), gold, { shade: 1.2, hi: '#fff2c0' });
  eyeDot(ctx, hx + 0.6, hy - 5.6, 0.9, '#ff3a6a', 0.6);
  // arm to the staff and the soul orb
  arm(ctx, 7, -40, sx, -30, 2.2, robe, -1.5);
  cel(ctx, capsule(sx - 1.2, -30, sx + 1.4, -31, 0.9, 0.9), '#ece4d0', { shade: 0.4, line: 0.6 });
  glow(ctx, sx, -58, 12, soul, 0.9);
  cel(ctx, oval(sx, -58, 3.6, 3.6), '#e8d0ff', { shade: 1.4, dark: '#8a4ad8', line: 0.8, hi: '#ffffff' });
  for (let i = 0; i < 3; i++) {
    const t = a + (i * TAU) / 3;
    glow(ctx, sx + Math.cos(t) * 7, -58 + Math.sin(t) * 3, 3, soul, 0.9);
  }
  ctx.restore();
};

// ==================================================================================
// Abyssal Dreadlord: horns, bat wings, black plate, a sword of fire.
// ==================================================================================
const dreadlord = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sw = Math.sin(a) * 0.7;
  const bob = -Math.abs(Math.cos(a)) * 1.6;
  const skin = '#9a2e22';
  const skinD = '#541410';
  const plate = '#2e2630';
  const fire = '#ff8a2a';
  const hipY = -26 + bob;
  // wings behind, spread wide
  for (const side of [-1, 1] as const) {
    const fl = Math.sin(a) * 3;
    const ox = side * 3;
    const pts: Pt[] = [[ox, hipY - 26], [ox + side * 16, hipY - 44 - fl], [ox + side * 34, hipY - 42 - fl], [ox + side * 30, hipY - 32 - fl * 0.5], [ox + side * 32, hipY - 24], [ox + side * 24, hipY - 22], [ox + side * 22, hipY - 14], [ox + side * 12, hipY - 18], [ox, hipY - 16]];
    cel(ctx, smooth(pts), side > 0 ? '#5a1a1e' : '#3a0e12', { shade: 3, dark: '#22070a' });
    crease(ctx, [[ox, hipY - 26], [ox + side * 30, hipY - 32 - fl * 0.5]], 0.7);
    crease(ctx, [[ox, hipY - 26], [ox + side * 22, hipY - 14]], 0.7);
  }
  // tail
  cel(ctx, smooth([[-6, hipY], [-18, hipY + 6], [-26, hipY + 2 + Math.sin(a) * 2], [-22, hipY + 8], [-12, hipY + 10], [-4, hipY + 4]]), skinD, { shade: 1.6 });
  cel(ctx, poly([[-26, hipY + 2], [-31, hipY - 1], [-27.5, hipY + 4.4]]), '#1a1012', { shade: 0.6, line: 0.8 });
  // legs: digitigrade, hooved
  const hoofLeg = (x: number, phase: number, c: string): void => {
    const s2 = Math.sin(a + phase);
    const fx = x + s2 * 6;
    const fy = -Math.max(0, Math.cos(a + phase)) * 3;
    cel(ctx, capsule(x, hipY, x + 4, hipY + 12, 4.4, 3.2), c, { shade: 2.2, line: 1 });
    cel(ctx, capsule(x + 4, hipY + 12, fx - 1, fy - 8, 3.2, 2.2), c, { shade: 1.6, line: 1 });
    cel(ctx, capsule(fx - 1, fy - 8, fx, fy - 2, 2.2, 1.8), c, { shade: 1.2, line: 1 });
    cel(ctx, poly([[fx - 2.6, fy - 2.6], [fx + 3, fy - 2.6], [fx + 3.6, fy], [fx - 3, fy]]), '#1a1012', { shade: 0.6, line: 0.9 });
  };
  hoofLeg(-4, Math.PI, skinD);
  arm(ctx, -8, hipY - 22, -14 + sw * 3, hipY - 6, 3.4, skinD, 2);
  hand(ctx, -14 + sw * 3, hipY - 6, 3, skinD);
  // torso: armoured V
  cel(ctx, smooth([[-10, hipY + 2], [-13, hipY - 20], [-6, hipY - 29], [8, hipY - 29], [14, hipY - 20], [9, hipY + 2]]), skin, { shade: 3.2, dark: skinD });
  cel(ctx, smooth([[-8, hipY], [-10, hipY - 18], [0, hipY - 22], [10, hipY - 18], [7, hipY]]), plate, { shade: 2.4, hi: '#6a5a70' });
  glow(ctx, 0, hipY - 12, 6, fire, 0.7);
  cel(ctx, poly([[0, hipY - 17], [2.6, hipY - 12], [0, hipY - 7], [-2.6, hipY - 12]]), '#ffcf6a', { shade: 0.8, dark: '#ff6a1a', line: 0.7, hi: '#ffffff' });
  cel(ctx, poly([[-9, hipY - 1], [8, hipY - 1], [10, hipY + 8], [-11, hipY + 8]]), '#1e181e', { shade: 1, hi: null });
  hoofLeg(4, 0, skin);
  // pauldrons with spikes
  for (const [px, c] of [[-9, plate], [10, plate]] as const) {
    cel(ctx, smooth([[px - 7, hipY - 22], [px - 6, hipY - 29], [px + 1, hipY - 31], [px + 7, hipY - 26], [px + 5, hipY - 21]]), c, { shade: 2, hi: '#6a5a70' });
    cel(ctx, poly([[px - 2, hipY - 29.5], [px + 0.5, hipY - 37], [px + 2.4, hipY - 29.6]]), '#e0d4bc', { shade: 0.8, line: 0.8 });
  }
  // head: horned, glowing eyes, fanged scowl
  const hx = 3;
  const hy = hipY - 35;
  for (const side of [-1, 1] as const) {
    cel(ctx, smooth([[hx + side * 2.4, hy - 3], [hx + side * 7.5, hy - 7], [hx + side * 8.5, hy - 15], [hx + side * 6, hy - 8.5], [hx + side * 1, hy - 5]]), '#e4d6b8', { shade: 1, line: 0.9 });
  }
  cel(ctx, smooth([[hx - 5, hy + 3], [hx - 5.4, hy - 3], [hx, hy - 6], [hx + 5.4, hy - 3.4], [hx + 6.4, hy + 2], [hx + 3, hy + 5.6], [hx - 2, hy + 5.4]]), skin, { shade: 2, dark: skinD });
  crease(ctx, [[hx - 1, hy - 2.4], [hx + 2.4, hy - 0.8], [hx + 6, hy - 2.6]], 1.1);
  eyeDot(ctx, hx + 1.4, hy - 0.4, 0.8, '#ffe14a', 1);
  eyeDot(ctx, hx + 4.4, hy - 0.4, 0.7, '#ffe14a', 1);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(hx + 0.4, hy + 2.6);
  ctx.quadraticCurveTo(hx + 3, hy + 3.6, hx + 5.4, hy + 2.4);
  ctx.lineTo(hx + 5, hy + 3.4);
  ctx.quadraticCurveTo(hx + 3, hy + 4.6, hx + 0.8, hy + 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff2d0';
  for (const fx of [1.4, 4.4]) {
    ctx.beginPath();
    ctx.moveTo(fx + hx - 0.5, hy + 2.8);
    ctx.lineTo(fx + hx + 0.5, hy + 2.8);
    ctx.lineTo(fx + hx, hy + 4.4);
    ctx.fill();
  }
  // sword arm: a jagged blade wreathed in fire
  const hdx = 14 - sw * 2;
  const hdy = hipY - 10;
  arm(ctx, 10, hipY - 23, hdx, hdy, 3.4, skin, -2);
  glow(ctx, hdx + 8, hdy - 18, 16, fire, 0.55);
  bladeShape(ctx, hdx, hdy, 34, 4.6, -1.2 + sw * 0.04, '#3a2a2e', true);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,170,60,0.95)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hdx + 1, hdy - 2);
  ctx.lineTo(hdx + Math.cos(-1.2) * 32, hdy + Math.sin(-1.2) * 32);
  ctx.stroke();
  ctx.restore();
  cel(ctx, capsule(hdx - 4, hdy + 1.5, hdx + 4, hdy - 1.5, 1, 1), '#c8a050', { shade: 0.6, line: 0.8 });
  hand(ctx, hdx, hdy, 3, skin);
};

// ==================================================================================
// Warden: the Paladin's summoned guardian (an ally). Blue tabard, kite shield, spear.
// ==================================================================================
export const warden = (ctx: Ctx, p: number): void => {
  const sw = Math.sin(p * TAU) * 0.4;
  const skin = '#e0b48c';
  const steel = '#b8c0cc';
  const tabard = '#2f5ea8';
  const hipY = -8;
  leg(ctx, -1.2, hipY, -1.6 - sw * 2, 0, 1.4, '#3a3040', '#2a2228', 2.4);
  // kite shield on the far arm
  cel(ctx, smooth([[-7, -15], [-2.4, -16], [-2, -9], [-4.6, -4], [-7.4, -9]]), tabard, { shade: 1.4, hi: '#6a9ae0' });
  crease(ctx, [[-4.6, -15.4], [-4.6, -5]], 0.8, '#e6c169', 1);
  crease(ctx, [[-7, -11.4], [-2.2, -11.6]], 0.8, '#e6c169', 1);
  cel(ctx, smooth([[-3.6, hipY + 1], [-4, hipY - 7.5], [3.6, hipY - 8], [3.6, hipY + 1]]), steel, { shade: 1.2, hi: '#ffffff' });
  cel(ctx, poly([[-2.4, hipY - 7], [2.6, hipY - 7.4], [2.4, hipY + 3], [0, hipY + 4.4], [-2.2, hipY + 3]]), tabard, { shade: 1, hi: '#6a9ae0' });
  leg(ctx, 1.2, hipY, 1.6 + sw * 2, 0, 1.4, '#4a4050', '#2a2228', 2.4);
  // helmeted head with a plume
  const hx = 1;
  const hy = hipY - 11;
  cel(ctx, smooth([[hx - 3, hy - 4], [hx - 5.4, hy - 6.4], [hx - 2, hy - 7.2], [hx + 1, hy - 4.6]]), '#c8302a', { shade: 0.6, line: 0.7 });
  cel(ctx, smooth([[hx - 3, hy + 2], [hx - 3.2, hy - 2.4], [hx, hy - 4.6], [hx + 3, hy - 2.6], [hx + 3.4, hy + 2], [hx + 0.4, hy + 3]]), steel, { shade: 1.2, hi: '#ffffff' });
  cel(ctx, rrect(hx + 0.6, hy - 1.2, 2.8, 3.2, 0.6), skin, { shade: 0.6, line: 0.6 });
  eyeDot(ctx, hx + 2.2, hy - 0.2, 0.4, '#2a1a10');
  // spear
  const sx = 4.5;
  cel(ctx, capsule(sx - 0.4, 0, sx + 1, -22, 0.5, 0.5), '#6a4a2a', { shade: 0.3, line: 0.6 });
  cel(ctx, poly([[sx + 0.2, -21.5], [sx + 1.2, -26.5], [sx + 2.2, -21.4]]), '#e6eaf0', { shade: 0.5, line: 0.6, hi: '#ffffff' });
  arm(ctx, 1.5, hipY - 6.5, sx, hipY - 3, 1.1, steel, -0.8);
  hand(ctx, sx, hipY - 3, 1, skin);
};


// ==================================================================================
// Mirror Wisp: no body at all, just a slow orbit of angular glass shards around a cold core.
// The silhouette is a diamond burst, unlike anything else in the host.
// ==================================================================================
const mirrorwisp = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const lift = -9 - Math.sin(a) * 1.8;
  ctx.save();
  ctx.translate(0, lift);
  glow(ctx, 0, -6, 13, '#9fd8ff', 0.45);
  const shard = (ang: number, dist: number, len: number, w: number, tint: string): void => {
    const cx = Math.cos(ang) * dist;
    const cy = -6 + Math.sin(ang) * dist * 0.75;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang) * 0.75;
    const px = -uy;
    const py = ux;
    cel(ctx, poly([
      [cx - ux * len * 0.4, cy - uy * len * 0.4],
      [cx + px * w, cy + py * w],
      [cx + ux * len, cy + uy * len],
      [cx - px * w * 0.7, cy - py * w * 0.7],
    ]), tint, { shade: 0.7, line: 0.7, hi: '#ffffff' });
  };
  // back ring of shards (drawn darker, behind the core)
  for (let i = 0; i < 5; i++) {
    const ang = a * 0.5 + (i / 5) * TAU + 0.3;
    if (Math.sin(ang) > 0) continue;
    shard(ang, 7.5, 5, 1.6, '#6f8fb4');
  }
  // core: a faceted gem with an eye-like glint
  cel(ctx, poly([[0, -12.5], [4.2, -7], [2.6, -1.6], [-2.6, -1.6], [-4.2, -7]]), '#d6ecff', { shade: 1.6, dark: '#5a7aa0', hi: '#ffffff' });
  crease(ctx, [[0, -12.5], [0.6, -6.5], [2.6, -1.6]], 0.45, '#5a7aa0', 0.9);
  crease(ctx, [[-4.2, -7], [0.6, -6.5], [4.2, -7]], 0.45, '#5a7aa0', 0.9);
  eyeDot(ctx, 1.4, -7.4, 0.9, '#2a3a6a', 0);
  eyeDot(ctx, 1.7, -7.7, 0.35, '#ffffff', 0);
  // front ring of shards
  for (let i = 0; i < 5; i++) {
    const ang = a * 0.5 + (i / 5) * TAU + 0.3;
    if (Math.sin(ang) <= 0) continue;
    shard(ang, 7.5, 5.5, 1.8, '#c4e2ff');
  }
  ctx.restore();
  // faint reflection on the ground
  ctx.globalAlpha = 0.25;
  cel(ctx, oval(0, -0.6, 4.5, 1.1), '#9fd8ff', { shade: 0, line: 0, hi: null });
  ctx.globalAlpha = 1;
};

// ==================================================================================
// Lantern Bearer: a stooped lamplighter, all diagonals, under a long pole that hangs
// a cage lantern out in front. The lantern's green light is what speeds the host.
// ==================================================================================
const lanternbearer = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sw = Math.sin(a);
  const bob = -Math.abs(Math.cos(a)) * 1;
  const coat = '#4a4038';
  const coatD = '#221c18';
  const skin = '#b8a890';
  const hipY = -9 + bob;
  leg(ctx, -1, hipY, -1 - sw * 3, 0, 1.5, coatD, '#1a1410', 2.6);
  // pole: from the back hand up and forward, lantern swinging from its tip
  const tipX = 12;
  const tipY = -31 + bob;
  cel(ctx, capsule(-3, hipY - 4, tipX, tipY, 0.7, 0.55), '#5a3e24', { shade: 0.3, line: 0.6 });
  const swing = Math.sin(a + 0.8) * 0.18;
  const lx = tipX + Math.sin(swing) * 6;
  const ly = tipY + Math.cos(swing) * 6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(lx, ly - 2.6);
  ctx.stroke();
  glow(ctx, lx, ly, 11, '#8aff6a', 0.55);
  cel(ctx, rrect(lx - 2.2, ly - 2.6, 4.4, 5.6, 1), '#d8ff9a', { shade: 0.4, line: 0.7, hi: '#ffffff' });
  ctx.strokeStyle = '#2a2018';
  ctx.lineWidth = 0.55;
  for (const ox of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lx + ox, ly - 2.6);
    ctx.lineTo(lx + ox, ly + 3);
    ctx.stroke();
  }
  cel(ctx, poly([[lx - 2.8, ly - 2.4], [lx, ly - 4.4], [lx + 2.8, ly - 2.4]]), '#3a2e22', { shade: 0.3, line: 0.6 });
  // hunched coat: long, heavy, tails flapping
  cel(ctx, smooth([[-7 - sw * 0.8, hipY + 6], [-6.5, hipY - 3], [-4, hipY - 10], [1.5, hipY - 12], [5, hipY - 8], [5.2, hipY - 1], [3.2, hipY + 5.5], [-2, hipY + 6.5]]), coat, { shade: 2.2, dark: coatD });
  crease(ctx, [[-3, hipY - 6], [-2, hipY], [-2.6, hipY + 5]], 0.6, coatD, 1);
  cel(ctx, poly([[-6.6, hipY - 1], [5.2, hipY - 1.8], [5.2, hipY - 0.4], [-6.6, hipY + 0.4]]), '#6a4a2a', { shade: 0.4, line: 0.6 });
  leg(ctx, 1.5, hipY + 3, 1.5 + sw * 3, 0, 1.6, coat, '#221a14', 2.8);
  // head jutting forward under a wide drooping hat
  const hx = 5.8;
  const hy = hipY - 12.5;
  cel(ctx, oval(hx, hy, 2.8, 2.6), skin, { shade: 1 });
  eyeDot(ctx, hx + 1.5, hy - 0.3, 0.55, '#8aff6a', 1);
  crease(ctx, [[hx + 0.8, hy + 1.4], [hx + 2.2, hy + 1.2]], 0.5);
  cel(ctx, smooth([[hx - 6.5, hy - 0.4], [hx - 3, hy - 2.8], [hx - 1, hy - 6], [hx + 2.4, hy - 5.6], [hx + 3, hy - 2.6], [hx + 6.5, hy - 1.2], [hx + 1, hy - 1.6]]), '#2e2620', { shade: 1, dark: '#141010' });
  // near arm on the pole
  const gx = 4.5;
  const gy = hipY - 9.5;
  arm(ctx, 1.5, hipY - 9, gx + 2, gy - 3, 1.2, coat, -0.6);
  hand(ctx, gx + 2, gy - 3, 1.1, skin);
};

// ==================================================================================

export const ENEMY_LOOKS: Readonly<Record<EnemyKind, EnemyLook>> = {
  goblin: { box: 32, draw: goblin },
  dreadhound: { box: 44, draw: dreadhound },
  orc: { box: 44, draw: orc },
  wraith: { box: 38, draw: wraith, alpha: 0.92 },
  necromancer: { box: 46, draw: necromancer },
  skeleton: { box: 36, draw: skeleton },
  cultist: { box: 40, draw: cultist },
  shaman: { box: 40, draw: shaman },
  gargoyle: { box: 44, draw: gargoyle },
  ogre: { box: 56, draw: ogre },
  golem: { box: 50, draw: golem },
  spiderling: { box: 24, draw: spiderling },
  arachna: { box: 84, draw: arachna },
  malakor: { box: 80, draw: malakor },
  dreadlord: { box: 110, draw: dreadlord },
  mirrorwisp: { box: 34, draw: mirrorwisp },
  lanternbearer: { box: 46, draw: lanternbearer },
  ...ENEMY_LOOKS_II,
};

/** Paints one animation frame of an enemy. Feet sit 3px above the box bottom. */
export function paintEnemyFrame(kind: EnemyKind, frame: number): Sprite {
  const look = ENEMY_LOOKS[kind];
  const b = look.box;
  return paintSprite(b, b, b / 2, b - 3, (ctx) => {
    ctx.translate(b / 2, b - 3);
    look.draw(ctx, frame / WALK_FRAMES);
  });
}

