import { INK, TAU, capsule, cel, crease, darken, eyeDot, glow, lighten, oval, poly, smooth } from './ink';
import type { Ctx } from './paint';
import type { EnemyLook } from './characters';

/**
 * Campaign II cast, in the same inked cel style as characters.ts. Each faces right with its feet
 * at (0, 0) and is built around one dominant shape: troll = a boulder, burrower = an arch of
 * segments, harpy = a wing fan, beetle = a dome, Rimeclaw = a glacier, Ozhar = a rearing wyrm,
 * the Hollow Star = a black sun.
 */

type Pt = readonly [number, number];

function leg(ctx: Ctx, hx: number, hy: number, fx: number, fy: number, r: number, color: string, foot: string, footLen = 3): void {
  const kx = (hx + fx) / 2 + 1.2;
  const ky = (hy + fy) / 2;
  cel(ctx, capsule(hx, hy, kx, ky, r, r * 0.85), color, { shade: r * 0.7, line: 0.9 });
  cel(ctx, capsule(kx, ky, fx, fy - r * 0.6, r * 0.85, r * 0.7), color, { shade: r * 0.7, line: 0.9 });
  cel(ctx, oval(fx + footLen * 0.35, fy - r * 0.45, footLen, r * 0.75), foot, { shade: 0.8, line: 0.9 });
}

function arm(ctx: Ctx, sx: number, sy: number, hx: number, hy: number, r: number, color: string, bend = 1): void {
  const ex = (sx + hx) / 2 - bend;
  const ey = (sy + hy) / 2 + Math.abs(bend) * 0.4;
  cel(ctx, capsule(sx, sy, ex, ey, r, r * 0.85), color, { shade: r * 0.7, line: 0.9 });
  cel(ctx, capsule(ex, ey, hx, hy, r * 0.85, r * 0.8), color, { shade: r * 0.7, line: 0.9 });
}

const hand = (ctx: Ctx, x: number, y: number, r: number, color: string): void => cel(ctx, oval(x, y, r, r * 0.9), color, { shade: r * 0.6, line: 0.8 });

/** A faceted spike (ice, crystal, cinder) from a base point at an angle. */
function spike(ctx: Ctx, x: number, y: number, len: number, ang: number, w: number, col: string, dark: string): void {
  const tx = x + Math.cos(ang) * len;
  const ty = y + Math.sin(ang) * len;
  const nx = -Math.sin(ang) * w;
  const ny = Math.cos(ang) * w;
  cel(ctx, poly([[x + nx, y + ny], [tx, ty], [x - nx, y - ny]]), col, { shade: w * 0.5, dark, line: 0.8, hi: '#ffffff' });
}

function dustPuff(ctx: Ctx, x: number, y: number, r: number, col: string): void {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = col;
  for (const [ox, oy, rr] of [[-r, 0, r * 0.7], [0, -r * 0.3, r * 0.9], [r, 0, r * 0.65]] as const) {
    ctx.beginPath();
    ctx.ellipse(x + ox, y + oy, rr, rr * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ==================================================================================
// Frost Troll: a hunched boulder of a back with ice spikes, tiny head, knuckle-dragging arms.
// ==================================================================================
const frosttroll = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sw = Math.sin(a);
  const bob = -Math.abs(Math.cos(a)) * 1.5;
  const skin = '#8aa4b4';
  const skinD = '#4e6676';
  const moss = '#5f7d4c';
  const hipY = -11 + bob;
  leg(ctx, -3, hipY, -3 - sw * 3.4, 0 - Math.max(0, sw) * 1.4, 2.6, skinD, '#3a4a56', 3.4);
  arm(ctx, -4, hipY - 12, -8 + sw * 3, -3, 2.2, skinD, 2);
  hand(ctx, -8 + sw * 3, -3, 2.4, skinD);
  cel(ctx, smooth([[-10, hipY + 2], [-12.5, hipY - 8], [-8, hipY - 18], [0, hipY - 21.5], [8, hipY - 17], [10.5, hipY - 8], [7, hipY + 2], [-2, hipY + 4]]), skin, { shade: 3, dark: skinD });
  cel(ctx, oval(3.5, hipY - 6, 5, 6, 0.2), '#b8cad4', { shade: 1.5, line: 0.7 });
  crease(ctx, [[1, hipY - 8], [4, hipY - 6.5], [6, hipY - 8]], 0.5);
  cel(ctx, smooth([[-11.5, hipY - 9], [-9, hipY - 17], [-1, hipY - 21.5], [6, hipY - 18.5], [2, hipY - 15], [-4, hipY - 13.5], [-8.5, hipY - 8]]), moss, { shade: 1.4, dark: '#3a5030' });
  for (const [x, y, len, ang] of [[-9.5, hipY - 13, 7, -2.5], [-6, hipY - 18.5, 8.5, -2.05], [-1, hipY - 21, 6.5, -1.75], [3, hipY - 19.5, 4.5, -1.4]] as const) {
    spike(ctx, x, y, len, ang, 1.9, '#d8f0ff', '#7ab0d0');
  }
  leg(ctx, 3, hipY, 3 + sw * 3.4, 0 - Math.max(0, -sw) * 1.4, 2.8, skin, '#3a4a56', 3.6);
  const hx = 9.5;
  const hy = hipY - 13;
  cel(ctx, smooth([[hx - 4, hy - 3], [hx, hy - 5.2], [hx + 5, hy - 3.2], [hx + 6.4, hy + 1], [hx + 3, hy + 4.2], [hx - 2, hy + 3.6], [hx - 4.5, hy + 1]]), skin, { shade: 1.6, dark: skinD });
  crease(ctx, [[hx - 1, hy - 2.6], [hx + 3, hy - 2.4], [hx + 5.8, hy - 1]], 1);
  eyeDot(ctx, hx + 2.9, hy - 1.2, 0.65, '#9ff2ff', 1);
  cel(ctx, poly([[hx + 3, hy + 2.8], [hx + 4.7, hy - 0.8], [hx + 5, hy + 2.6]]), '#f4eedc', { shade: 0.5, line: 0.7 });
  cel(ctx, poly([[hx + 0.4, hy + 3], [hx + 1.7, hy + 0.1], [hx + 2.4, hy + 3]]), '#f4eedc', { shade: 0.5, line: 0.7 });
  const kx = 12.5 - sw * 2.5;
  const ky = -3.5;
  arm(ctx, 3, hipY - 14, kx, ky, 2.6, skin, -2);
  hand(ctx, kx, ky, 2.9, skin);
  spike(ctx, kx + 0.5, ky - 2, 4, -1.2, 1.3, '#d8f0ff', '#7ab0d0');
};

// ==================================================================================
// Sand Burrower: an arch of chitin segments surfacing from the dune, hooded head, hooked mandibles.
// ==================================================================================
const burrower = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const shell = '#c99a5a';
  const shellD = '#7a5630';
  const belly = '#ead0a4';
  dustPuff(ctx, -13, -0.5, 4, '#d8bc88');
  const segs = 7;
  let hx = 0;
  let hy = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const x = -14 + t * 21;
    const y = -1.5 - Math.sin(t * Math.PI * 0.85) * 11 - Math.sin(a + t * 4) * 1.3 * t;
    const r = 2.6 + t * 2.4;
    cel(ctx, oval(x, y, r * 1.15, r), i % 2 ? shell : lighten(shell, 0.08), { shade: r * 0.7, dark: shellD, line: 0.9 });
    cel(ctx, oval(x + r * 0.25, y + r * 0.45, r * 0.75, r * 0.4), belly, { shade: 0.4, line: 0, hi: null });
    if (i < segs - 1) crease(ctx, [[x + r * 0.9, y - r * 0.7], [x + r * 1.05, y + r * 0.5]], 0.6);
    hx = x;
    hy = y;
  }
  hx += 3;
  hy -= 3;
  // hood: a flared chitin fan behind the head
  cel(ctx, smooth([[hx - 5, hy + 5], [hx - 8, hy - 3], [hx - 4, hy - 10], [hx + 2.5, hy - 10.5], [hx + 6, hy - 5], [hx + 3, hy + 2]]), shellD, { shade: 2, dark: '#4a3218' });
  for (const k of [-0.6, 0, 0.6]) crease(ctx, [[hx - 1, hy - 2], [hx - 1 + Math.cos(-1.6 + k) * 8, hy - 2 + Math.sin(-1.6 + k) * 8]], 0.5, '#2a1a0a', 0.6);
  // eyeless face with sensory pits
  cel(ctx, smooth([[hx - 3, hy - 4], [hx + 2, hy - 5.5], [hx + 6.5, hy - 2.5], [hx + 6, hy + 2], [hx + 1, hy + 3], [hx - 3, hy + 1]]), belly, { shade: 1.6, dark: '#b08c60' });
  for (const [ox, oy] of [[2.5, -3], [4.4, -2], [3.3, -0.6]] as const) eyeDot(ctx, hx + ox, hy + oy, 0.45, '#ff7a3a', 0.6);
  const snap = Math.sin(a * 2) * 0.25;
  for (const side of [-1, 1] as const) {
    const base: Pt = [hx + 5.5, hy + 1 + side * 0.6];
    cel(ctx, smooth([base, [base[0] + 4, base[1] + side * (1.5 + snap * 4)], [base[0] + 5.5, base[1] + side * (3.5 + snap * 4) - 1], [base[0] + 3, base[1] + side * 0.8]]), '#3a2614', { shade: 0.6, line: 0.8 });
  }
  dustPuff(ctx, -1, -0.3, 3, '#d8bc88');
};

// ==================================================================================
// Storm Harpy: a fan of wings around a crone's face, wild white hair, hooked talons.
// ==================================================================================
const harpy = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const flap = Math.sin(a);
  const feather = '#6c6aa0';
  const featherD = '#3a3866';
  const skin = '#d8b8a0';
  const hov = -16 + Math.sin(a * 2) * 1.2;
  const wing = (front: boolean): void => {
    const lift = flap * 9;
    const sx = front ? 1 : -1;
    const tipX = -16 + sx * 2;
    const tipY = hov - 10 - lift;
    const col = front ? feather : featherD;
    const pts: Pt[] = [[sx * 1.5, hov + 1], [tipX * 0.45, hov - 6 - lift * 0.7], [tipX, tipY], [tipX + 1, tipY + 5], [tipX * 0.8 + 1, hov - 1 - lift * 0.4], [tipX * 0.6 + 1, hov + 2 - lift * 0.25], [tipX * 0.35 + 1, hov + 3.5], [0, hov + 4]];
    cel(ctx, smooth(pts), col, { shade: 1.8, dark: front ? featherD : '#24223e' });
    for (let k = 1; k <= 3; k++) crease(ctx, [[sx * 1.5, hov + 1], [tipX * (0.35 + k * 0.2) + 1, hov + 3 - lift * (0.1 + k * 0.12)]], 0.45);
    // storm-blue flight feather tips
    cel(ctx, poly([[tipX, tipY], [tipX - 2.6, tipY + 1.6], [tipX + 1, tipY + 5]]), '#8ad0ff', { shade: 0.5, line: 0.7 });
  };
  wing(false);
  // tail fan
  cel(ctx, poly([[-2, hov + 3], [-9, hov + 7], [-8, hov + 9.5], [-5, hov + 8], [-4, hov + 10], [-1, hov + 6]]), featherD, { shade: 0.8 });
  // body
  cel(ctx, oval(0.5, hov + 1, 4.2, 5.4, 0.3), feather, { shade: 1.8, dark: featherD });
  cel(ctx, oval(1.8, hov + 2, 2.4, 3.4, 0.3), '#b8b0d8', { shade: 0.8, line: 0.6 });
  // talons tucked under
  for (const ox of [-0.5, 2.2]) {
    cel(ctx, capsule(ox, hov + 5, ox + 1.2, hov + 9, 1, 0.8), '#c8a84a', { shade: 0.5, line: 0.7 });
    cel(ctx, poly([[ox + 0.2, hov + 9], [ox + 2.8, hov + 10.4], [ox + 1.4, hov + 8.6]]), INK, { shade: 0, line: 0.5, hi: null });
  }
  // head: crone face, hooked nose, wild hair streaming back
  const hx = 4.6;
  const hy = hov - 5.5;
  cel(ctx, smooth([[hx - 3, hy - 2], [hx - 9, hy - 4 + flap], [hx - 11, hy - 1 + flap * 1.2], [hx - 8, hy + 0.5], [hx - 10, hy + 2.6 + flap], [hx - 5, hy + 2.6], [hx - 2, hy + 3]]), '#eceaf4', { shade: 1, dark: '#a8a6c0' });
  cel(ctx, oval(hx, hy, 3, 3.2), skin, { shade: 1.2, dark: '#a07a60' });
  cel(ctx, poly([[hx + 2.4, hy - 0.6], [hx + 5, hy + 1.6], [hx + 2.6, hy + 1.6]]), skin, { shade: 0.5, line: 0.7 });
  crease(ctx, [[hx - 0.4, hy - 1.6], [hx + 2.4, hy - 1]], 0.8);
  eyeDot(ctx, hx + 1.3, hy - 0.5, 0.55, '#ffe24a', 1);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(hx + 0.2, hy + 1.9);
  ctx.lineTo(hx + 2.6, hy + 2.4);
  ctx.lineTo(hx + 0.6, hy + 2.8);
  ctx.closePath();
  ctx.fill();
  wing(true);
};

// ==================================================================================
// Bastion Beetle: a high dome carrying three violet crystal plates, six scuttling legs.
// ==================================================================================
const beetle = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const shell = '#3e5a6a';
  const shellD = '#223440';
  const legC = '#1e2a32';
  const lift = Math.abs(Math.sin(a * 2)) * 0.8;
  const legs = (far: boolean): void => {
    for (let i = 0; i < 3; i++) {
      const x = -6 + i * 6;
      const ph = a + i * 2.1 + (far ? Math.PI : 0);
      const fx = x + Math.sin(ph) * 3 + (far ? -1 : 1);
      const fy = -Math.max(0, Math.cos(ph)) * 1.6;
      cel(ctx, capsule(x, -6, x + (far ? -2 : 2), -8.5, 1.2, 1), legC, { shade: 0.4, line: 0.8 });
      cel(ctx, capsule(x + (far ? -2 : 2), -8.5, fx, fy, 1, 0.7), legC, { shade: 0.4, line: 0.8 });
    }
  };
  legs(true);
  const by = -9 - lift;
  cel(ctx, smooth([[-12, by + 3], [-11, by - 5], [-4, by - 10.5], [5, by - 10], [11, by - 4], [12, by + 2.5], [0, by + 4.5]]), shell, { shade: 3, dark: shellD, hi: '#8ab0c4' });
  crease(ctx, [[0, by - 10], [-0.5, by + 4]], 0.7);
  // crystal plates
  for (const [x, y, h, ang] of [[-6, by - 6, 7, -2.1], [0, by - 9, 8, -1.62], [6, by - 6.5, 6.5, -1.15]] as const) {
    spike(ctx, x, y, h, ang, 2.6, '#b48aff', '#5a2e9a');
  }
  glow(ctx, 0, by - 12, 6, '#b48aff', 0.35);
  legs(false);
  // head with heavy mandibles
  const hx = 12;
  const hy = by + 0.5;
  cel(ctx, oval(hx, hy, 3.6, 3.2), shellD, { shade: 1.2 });
  eyeDot(ctx, hx + 1.4, hy - 1, 0.6, '#c8a2ff', 1);
  const snap = Math.sin(a * 2) * 0.6;
  cel(ctx, smooth([[hx + 2.5, hy + 0.5], [hx + 6.5, hy - 1 - snap], [hx + 7, hy + 1], [hx + 3, hy + 2]]), '#121a20', { shade: 0.4, line: 0.7 });
  cel(ctx, smooth([[hx + 2.5, hy + 2], [hx + 6.5, hy + 3.4 + snap], [hx + 6.2, hy + 4.6], [hx + 2.6, hy + 3]]), '#121a20', { shade: 0.4, line: 0.7 });
};

// ==================================================================================
// Rimeclaw, the Hoarfrost Colossus: a walking glacier with a troll's grin and one great claw.
// ==================================================================================
const rimeclaw = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const sw = Math.sin(a) * 0.8;
  const bob = -Math.abs(Math.cos(a)) * 2;
  const ice = '#bfe2f4';
  const iceD = '#6a9cc0';
  const rock = '#5e6e80';
  const hipY = -24 + bob;
  const stump = (x: number, ph: number, c: string): void => {
    const s2 = Math.sin(a + ph);
    const fx = x + s2 * 5;
    const fy = -Math.max(0, Math.cos(a + ph)) * 2.4;
    cel(ctx, capsule(x, hipY, fx, fy - 5, 6, 5.4), c, { shade: 3, dark: darken(c, 0.35) });
    cel(ctx, oval(fx + 1.5, fy - 2.6, 7, 3.4), rock, { shade: 1.4 });
  };
  stump(-8, Math.PI, iceD);
  // back arm: a stubby glacier fist
  arm(ctx, -12, hipY - 22, -20 + sw * 4, hipY - 4, 5, iceD, 3);
  hand(ctx, -20 + sw * 4, hipY - 4, 5, iceD);
  // body: stacked glacier slabs
  cel(ctx, smooth([[-20, hipY + 4], [-23, hipY - 14], [-16, hipY - 34], [0, hipY - 40], [16, hipY - 34], [21, hipY - 14], [16, hipY + 4], [0, hipY + 7]]), ice, { shade: 5, dark: iceD, hi: '#ffffff' });
  for (const pts of [[[-18, hipY - 12], [-6, hipY - 16], [6, hipY - 12]], [[-14, hipY - 26], [0, hipY - 30], [12, hipY - 25]], [[-4, hipY + 2], [8, hipY - 3], [17, hipY]]] as const) crease(ctx, pts, 0.8, '#3a6a90', 0.8);
  // dark rock core showing through cracks
  cel(ctx, smooth([[-6, hipY - 4], [-4, hipY - 12], [4, hipY - 13], [7, hipY - 5], [2, hipY - 1]]), rock, { shade: 1.6 });
  glow(ctx, 1, hipY - 8, 7, '#7ad8ff', 0.6);
  // icicle crown along the shoulders
  for (const [x, y, len, ang] of [[-17, hipY - 30, 12, -2.3], [-10, hipY - 37, 15, -1.95], [-2, hipY - 40, 13, -1.7], [7, hipY - 38, 11, -1.4], [14, hipY - 33, 9, -1.1]] as const) {
    spike(ctx, x, y, len, ang, 3.2, '#e8f8ff', '#8ac4e4');
  }
  stump(8, 0, ice);
  // head: low and forward, a troll's grin full of icicle teeth
  const hx = 17;
  const hy = hipY - 24;
  cel(ctx, smooth([[hx - 7, hy - 4], [hx, hy - 9], [hx + 9, hy - 6], [hx + 11, hy + 1], [hx + 6, hy + 7], [hx - 3, hy + 6], [hx - 8, hy + 2]]), ice, { shade: 2.4, dark: iceD });
  crease(ctx, [[hx - 2, hy - 4.5], [hx + 4, hy - 4], [hx + 9, hy - 2]], 1.4);
  eyeDot(ctx, hx + 4.5, hy - 2, 1.1, '#5af2ff', 1);
  ctx.fillStyle = '#1a3a5a';
  ctx.beginPath();
  ctx.moveTo(hx - 1, hy + 2.5);
  ctx.quadraticCurveTo(hx + 4, hy + 6, hx + 9.5, hy + 2);
  ctx.lineTo(hx + 8.5, hy + 4.2);
  ctx.quadraticCurveTo(hx + 4, hy + 8, hx, hy + 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const tx of [1, 3.5, 6, 8]) {
    ctx.beginPath();
    ctx.moveTo(hx + tx - 0.8, hy + 2.8);
    ctx.lineTo(hx + tx + 0.8, hy + 2.8);
    ctx.lineTo(hx + tx, hy + 5);
    ctx.fill();
  }
  // great claw: three ice talons
  const cx = 26 - sw * 3;
  const cy = hipY - 2;
  arm(ctx, 10, hipY - 26, cx, cy, 5.4, ice, -4);
  hand(ctx, cx, cy, 5.5, ice);
  for (const ang of [-0.4, 0.15, 0.7]) spike(ctx, cx + 3, cy + 1, 10, ang, 2, '#ffffff', '#8ac4e4');
};

// ==================================================================================
// Ozhar, the Dune Tyrant: a sand wyrm rearing out of the dune, crowned with sun-temple gold.
// ==================================================================================
const ozhar = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const scale = '#c48a42';
  const scaleD = '#6e4420';
  const belly = '#f0d29a';
  const gold = '#ffcf4a';
  dustPuff(ctx, -24, -1, 9, '#d8bc88');
  dustPuff(ctx, 4, -1, 8, '#d8bc88');
  // tail coil behind
  cel(ctx, smooth([[-34, 0], [-36, -8], [-28, -14], [-20, -10], [-22, -4], [-16, 0]]), scaleD, { shade: 2.4 });
  const segs = 9;
  let hx = 0;
  let hy = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const x = -22 + t * 30 - Math.sin(t * Math.PI) * 6;
    const y = -3 - Math.sin(t * Math.PI * 0.65) * 46 - Math.sin(a + t * 3.5) * 2 * t;
    const r = 7 + Math.sin(t * Math.PI * 0.9) * 4;
    cel(ctx, oval(x, y, r * 1.1, r), i % 2 ? scale : lighten(scale, 0.07), { shade: r * 0.6, dark: scaleD, line: 1 });
    cel(ctx, oval(x + r * 0.45, y + r * 0.15, r * 0.55, r * 0.75), belly, { shade: 0.6, line: 0, hi: null });
    if (i % 2 === 0) spike(ctx, x - r * 0.4, y - r * 0.8, 5, -2.2, 1.6, '#e8d4a8', '#9a7a48');
    hx = x;
    hy = y;
  }
  hx += 8;
  hy -= 6;
  // crown: a broken sun-disc of temple gold behind the head
  glow(ctx, hx - 4, hy - 10, 14, '#ffcf4a', 0.35);
  for (let k = 0; k < 7; k++) {
    const ang = -Math.PI * 0.95 + (k / 6) * Math.PI * 0.9;
    spike(ctx, hx - 4 + Math.cos(ang) * 8, hy - 6 + Math.sin(ang) * 8, 7, ang, 1.8, gold, '#a8741a');
  }
  cel(ctx, oval(hx - 4, hy - 6, 8, 8), gold, { shade: 2, dark: '#a8741a', hi: '#fff6c0' });
  // head: a long wedge with a gaping jaw
  const jaw = 0.25 + Math.sin(a * 2) * 0.08;
  cel(ctx, smooth([[hx - 8, hy + 2], [hx - 6, hy - 6], [hx + 4, hy - 8], [hx + 15, hy - 4], [hx + 16, hy], [hx + 4, hy + 1]]), scale, { shade: 2.6, dark: scaleD });
  cel(ctx, smooth([[hx - 6, hy + 2], [hx + 4, hy + 2], [hx + 14, hy + 2 + jaw * 14], [hx + 12, hy + 5 + jaw * 14], [hx, hy + 7], [hx - 6, hy + 5]]), scaleD, { shade: 1.6 });
  ctx.fillStyle = '#4a1408';
  ctx.beginPath();
  ctx.moveTo(hx + 2, hy + 1.5);
  ctx.lineTo(hx + 15, hy);
  ctx.lineTo(hx + 13, hy + 2 + jaw * 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff4d8';
  for (let k = 0; k < 4; k++) {
    const tx = hx + 5 + k * 2.4;
    ctx.beginPath();
    ctx.moveTo(tx - 0.8, hy + 0.6);
    ctx.lineTo(tx + 0.8, hy + 0.4);
    ctx.lineTo(tx, hy + 3);
    ctx.fill();
  }
  crease(ctx, [[hx - 1, hy - 5], [hx + 5, hy - 5.5], [hx + 10, hy - 4]], 1.3);
  eyeDot(ctx, hx + 6, hy - 3.4, 1.2, '#ff6a1a', 1);
};

// ==================================================================================
// The Hollow Star: a black sun ringed with cinder spikes and a cracked crown, one burning eye.
// It floats; its "feet" are the shadow on the ground.
// ==================================================================================
const hollowstar = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const float = -46 + Math.sin(a) * 3;
  const core = '#1a1630';
  const rim = '#ffb24a';
  // ground shadow and falling embers
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -2, 18, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (let k = 0; k < 6; k++) {
    const t = (p * 2 + k / 6) % 1;
    glow(ctx, Math.sin(k * 2.3) * 14, float + 22 + t * 20, 2.2, '#ff8a3a', 0.8 * (1 - t));
  }
  // corona of cinder spikes, slowly turning
  const turn = a * 0.25;
  for (let k = 0; k < 14; k++) {
    const ang = turn + (k / 14) * TAU;
    const len = k % 2 ? 12 : 18;
    spike(ctx, Math.cos(ang) * 19, float + Math.sin(ang) * 19, len, ang, 3, k % 2 ? '#3a2a4a' : '#5a3a5a', '#120c1a');
  }
  glow(ctx, 0, float, 30, '#ff7a2a', 0.45);
  cel(ctx, oval(0, float, 21, 21), core, { shade: 6, dark: '#05040a', hi: '#5a4a8a', line: 1.2 });
  // burning rim, eclipse style
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, float, 20.5, -2.6, 0.9);
  ctx.stroke();
  ctx.restore();
  // cracks of light
  for (const pts of [[[-12, float - 8], [-6, float - 3], [-9, float + 6]], [[10, float - 12], [6, float - 5], [12, float + 2]], [[-3, float + 12], [2, float + 7], [7, float + 14]]] as const) {
    crease(ctx, pts, 1.1, '#ff9a3a', 0.9);
  }
  // cracked crown floating above
  for (let k = 0; k < 5; k++) {
    const x = -10 + k * 5;
    const hgt = k === 2 ? 10 : k % 2 ? 6 : 8;
    cel(ctx, poly([[x - 2.2, float - 22], [x, float - 22 - hgt], [x + 2.2, float - 22]]), '#d8a83a', { shade: 0.8, dark: '#7a5a1a', line: 0.8 });
  }
  cel(ctx, poly([[-12.5, float - 23], [12.5, float - 23], [11, float - 20.5], [-11, float - 20.5]]), '#c89a2a', { shade: 0.6, dark: '#7a5a1a', line: 0.8 });
  // single eye
  cel(ctx, oval(3, float - 1, 7, 4.2), '#ffe8b0', { shade: 1, dark: '#ff9a3a', line: 1 });
  const look = Math.sin(a) * 1.5;
  cel(ctx, oval(4 + look, float - 1, 2.6, 3.6), '#ff4a1a', { shade: 0.6, line: 0.6, hi: null });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(4 + look, float - 1, 0.9, 2.6, 0, 0, TAU);
  ctx.fill();
};

// ==================================================================================
// Vespera, the Drowned Bell: a great verdigris bell hanging from nothing, kelp in its crown,
// a drowned sister's face singing from its mouth and a swinging clapper below. It floats.
// ==================================================================================
const vespera = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const float = -40 + Math.sin(a) * 2.5;
  const sway = Math.sin(a) * 0.06;
  const bronze = '#4f8a78';
  const bronzeD = '#24473e';
  const rim = '#c9a050';
  // shadow and dripping water
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.33)';
  ctx.beginPath();
  ctx.ellipse(0, -2, 17, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (let k = 0; k < 5; k++) {
    const t = (p * 1.5 + k / 5) % 1;
    const x = -12 + k * 6 + Math.sin(k * 3.1) * 2;
    glow(ctx, x, float + 18 + t * 22, 1.6, '#8fe0e8', 0.75 * (1 - t));
  }
  // ghostly choir wisps circling the bell
  for (let k = 0; k < 3; k++) {
    const ang = a * 0.5 + (k / 3) * TAU;
    const wx = Math.cos(ang) * 26;
    const wy = float - 4 + Math.sin(ang) * 9;
    glow(ctx, wx, wy, 6, '#9af0d8', 0.35);
    cel(ctx, smooth([[wx - 3, wy + 4], [wx - 3, wy - 2], [wx, wy - 5], [wx + 3, wy - 2], [wx + 3, wy + 4], [wx, wy + 2]]), '#d8fff2', { shade: 0.8, dark: '#7ac8b0', line: 0.6, alpha: 0.85 });
    eyeDot(ctx, wx - 1, wy - 1.5, 0.5, INK, 0);
    eyeDot(ctx, wx + 1, wy - 1.5, 0.5, INK, 0);
  }
  ctx.save();
  ctx.translate(0, float);
  ctx.rotate(sway);
  // clapper on its chain, swinging opposite the bell
  const cl = -sway * 40;
  crease(ctx, [[0, 8], [cl * 0.5, 16], [cl, 22]], 1.1, '#3a2c1a', 1);
  cel(ctx, oval(cl, 24, 4.2, 5), '#6a5a3a', { shade: 1.4, dark: '#2a2012', line: 0.9 });
  // crown loop and kelp
  cel(ctx, oval(0, -27, 5, 4.5), bronzeD, { shade: 1, dark: '#122620', line: 1 });
  ctx.fillStyle = '#0e1c18';
  ctx.beginPath();
  ctx.ellipse(0, -27, 2.4, 2, 0, 0, TAU);
  ctx.fill();
  for (const [x0, len] of [[-9, 22], [-4, 14], [6, 26], [11, 16]] as const) {
    const sx = Math.sin(a + x0) * 2;
    crease(ctx, [[x0, -22], [x0 + sx - 1, -22 + len * 0.4], [x0 + sx * 1.5, -22 + len * 0.75], [x0 + sx, -22 + len]], 1.6, '#3f6a2a', 0.95);
  }
  // the bell body: narrow shoulders flaring to a heavy lip
  cel(ctx, smooth([[-9, -24], [9, -24], [13, -14], [15, -2], [21, 8], [22, 11], [-22, 11], [-21, 8], [-15, -2], [-13, -14]]), bronze, { shade: 5, dark: bronzeD, hi: '#9ad8c0', line: 1.2 });
  // gilded bands and raised lettering
  cel(ctx, poly([[-13.5, -15], [13.5, -15], [14, -12.5], [-14, -12.5]]), rim, { shade: 0.6, dark: '#7a5a22', line: 0.7 });
  cel(ctx, smooth([[-22, 8], [22, 8], [23, 12], [-23, 12]]), rim, { shade: 0.9, dark: '#7a5a22', line: 0.9 });
  for (let k = 0; k < 7; k++) {
    const x = -10 + k * 3.4;
    crease(ctx, [[x, -10], [x + 1, -8.5]], 0.7, '#1e3a32', 0.8);
  }
  // patina streaks
  crease(ctx, [[-8, -12], [-10, -4], [-13, 5]], 1.1, '#8fd8b8', 0.55);
  crease(ctx, [[10, -11], [12, -3]], 0.9, '#1e3a32', 0.6);
  // mouth of the bell: dark hollow with the drowned face singing inside
  ctx.fillStyle = '#081210';
  ctx.beginPath();
  ctx.ellipse(0, 11, 19, 4.2, 0, 0, TAU);
  ctx.fill();
  glow(ctx, 0, 2, 12, '#9af0d8', 0.4);
  cel(ctx, smooth([[-6, -6], [0, -9], [6, -6], [7, 2], [4, 8], [0, 9.5], [-4, 8], [-7, 2]]), '#cfe8e0', { shade: 1.6, dark: '#7aa8a0', hi: '#ffffff', line: 0.9 });
  // veil of hair, wet against the face
  cel(ctx, smooth([[-7.5, -5], [-4, -9.5], [3, -10], [8, -5], [8.5, 4], [6.5, 1], [5, -5], [0, -7], [-5, -5], [-6.5, 1], [-8.5, 4]]), '#2a3a44', { shade: 1, dark: '#101a20', line: 0.8 });
  // closed eyes and an open, singing mouth
  crease(ctx, [[-4.2, -1.5], [-2.8, -0.6], [-1.4, -1.4]], 0.8, INK, 0.9);
  crease(ctx, [[1.4, -1.4], [2.8, -0.6], [4.2, -1.5]], 0.8, INK, 0.9);
  const sing = 1.6 + Math.sin(a * 2) * 0.6;
  cel(ctx, oval(0, 4.2, 1.6, sing), '#2a1018', { shade: 0.4, line: 0.6, hi: null });
  ctx.restore();
};

// Bell Echo: a little green-bronze bell with a ghost's trailing tail and two pin-prick eyes.
const bellecho = (ctx: Ctx, p: number): void => {
  const a = p * TAU;
  const float = -15 + Math.sin(a * 2) * 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, -1, 6, 1.8, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  glow(ctx, 0, float, 10, '#9af0d8', 0.4);
  // ghost tail
  const wav = Math.sin(a * 3) * 2;
  cel(ctx, smooth([[-4, float + 2], [4, float + 2], [3 + wav, float + 8], [wav, float + 12], [-3 + wav, float + 8]]), '#d8fff2', { shade: 1, dark: '#7ac8b0', line: 0.6, alpha: 0.8, hi: null });
  // bell
  cel(ctx, smooth([[-3, float - 7], [3, float - 7], [4.5, float - 2], [7, float + 3], [-7, float + 3], [-4.5, float - 2]]), '#5a9a84', { shade: 1.6, dark: '#24473e', hi: '#aee8d0', line: 0.9 });
  cel(ctx, poly([[-7.2, float + 2], [7.2, float + 2], [7.6, float + 4], [-7.6, float + 4]]), '#c9a050', { shade: 0.4, dark: '#7a5a22', line: 0.6 });
  cel(ctx, oval(0, float - 8, 1.8, 1.5), '#24473e', { shade: 0.4, line: 0.6, hi: null });
  eyeDot(ctx, -2, float - 2, 0.8, '#eafff8', 1);
  eyeDot(ctx, 2, float - 2, 0.8, '#eafff8', 1);
};

export const ENEMY_LOOKS_II = {
  frosttroll: { box: 52, draw: frosttroll },
  burrower: { box: 42, draw: burrower },
  harpy: { box: 42, draw: harpy },
  beetle: { box: 46, draw: beetle },
  rimeclaw: { box: 104, draw: rimeclaw },
  ozhar: { box: 116, draw: ozhar },
  hollowstar: { box: 116, draw: hollowstar },
  vespera: { box: 108, draw: vespera },
  bellecho: { box: 36, draw: bellecho },
} satisfies Record<string, EnemyLook>;
