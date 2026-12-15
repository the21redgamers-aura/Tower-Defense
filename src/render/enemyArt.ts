import type { EnemyKind } from '../types';
import { darken, ellipse, glowBlob, lighten, mix, paintSprite, rgba, type Ctx, type Sprite } from './paint';

/**
 * Enemy art: painted creatures in a 3/4 side view facing right (the renderer mirrors them),
 * animated over WALK_FRAMES frames. Every function draws with the feet at (0, 0).
 */

export const WALK_FRAMES = 8;

interface EnemyLook {
  /** Square sprite box size in world px. */
  box: number;
  draw: (ctx: Ctx, p: number) => void;
  /** Overall opacity (wraiths are translucent). */
  alpha?: number;
}

const TAU = Math.PI * 2;
const OUT = 'rgba(14,8,6,0.6)';

function shaded(ctx: Ctx, x: number, y: number, r: number, base: string): CanvasGradient {
  const g = ctx.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.1, x, y, r * 1.15);
  g.addColorStop(0, lighten(base, 0.35));
  g.addColorStop(0.55, base);
  g.addColorStop(1, darken(base, 0.45));
  return g;
}

function fillOutline(ctx: Ctx, fill: string | CanvasGradient, w = 0.8): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w;
  ctx.stroke();
}

function limb(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w + 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function eye(ctx: Ctx, x: number, y: number, r: number, color: string, glow = false): void {
  if (glow) {
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, x, y, r * 4, color, 0.8);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export interface HumanoidOpts {
  h: number; // total height
  build: number; // width multiplier
  skin: string;
  cloth: string;
  pants?: string;
  boots?: string;
  head?: (ctx: Ctx, hx: number, hy: number, hr: number) => void;
  weapon?: (ctx: Ctx, hx: number, hy: number) => void;
  backItem?: (ctx: Ctx, cx: number, cy: number) => void;
  stride?: number;
}

/** Generic walking biped: legs, torso, arms, head. */
export function humanoid(ctx: Ctx, p: number, o: HumanoidOpts): void {
  const s = o.h / 24;
  const bob = -Math.abs(Math.sin(p * TAU)) * 1.1 * s;
  const swing = Math.sin(p * TAU) * (o.stride ?? 0.55);
  const hipY = -9 * s + bob;
  const legL = 9 * s;
  const footA = [Math.sin(swing) * legL, hipY + Math.cos(swing) * legL] as const;
  const footB = [Math.sin(-swing) * legL, hipY + Math.cos(-swing) * legL] as const;
  const legW = 3.2 * s * o.build;
  const pants = o.pants ?? darken(o.cloth, 0.25);
  // back leg
  limb(ctx, -0.5 * s, hipY, footB[0] - 0.5 * s, Math.min(0, footB[1]), legW, darken(pants, 0.25));
  if (o.boots) limb(ctx, footB[0] - 0.5 * s, Math.min(0, footB[1]) - 1.5 * s, footB[0] + 0.8 * s, Math.min(0, footB[1]), legW * 0.95, darken(o.boots, 0.25));
  // back arm
  const shY = hipY - 8 * s;
  const armL = 7 * s;
  const handB = [Math.sin(swing) * armL * 0.8 - 1 * s, shY + Math.cos(swing) * armL] as const;
  if (o.backItem) o.backItem(ctx, 0, shY + 4 * s);
  limb(ctx, -1 * s, shY + 1 * s, handB[0], handB[1], 2.6 * s * o.build, darken(o.skin, 0.25));
  // front leg
  limb(ctx, 0.5 * s, hipY, footA[0] + 0.5 * s, Math.min(0, footA[1]), legW, pants);
  if (o.boots) limb(ctx, footA[0] + 0.5 * s, Math.min(0, footA[1]) - 1.5 * s, footA[0] + 1.8 * s, Math.min(0, footA[1]), legW * 0.95, o.boots);
  // torso
  const tw = 5.2 * s * o.build;
  ctx.beginPath();
  ctx.ellipse(0, hipY - 4 * s, tw, 6 * s, 0, 0, TAU);
  fillOutline(ctx, shaded(ctx, 0, hipY - 4 * s, tw * 1.1, o.cloth), 0.8);
  ctx.fillStyle = darken(o.cloth, 0.45);
  ctx.fillRect(-tw * 0.95, hipY - 1.2 * s, tw * 1.9, 1.4 * s);
  ctx.fillStyle = '#c8a050';
  ctx.fillRect(-0.8 * s, hipY - 1.4 * s, 1.6 * s, 1.8 * s);
  // head
  const hr = 3.6 * s * Math.min(1.25, 0.9 + o.build * 0.1);
  const hx = 1 * s;
  const hy = shY - hr * 0.95;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, TAU);
  fillOutline(ctx, shaded(ctx, hx, hy, hr, o.skin));
  if (o.head) o.head(ctx, hx, hy, hr);
  // front arm + weapon
  const handA = [Math.sin(-swing) * armL * 0.8 + 2 * s, shY + Math.cos(-swing) * armL] as const;
  limb(ctx, 1.5 * s, shY + 1 * s, handA[0], handA[1], 2.6 * s * o.build, o.skin);
  if (o.weapon) o.weapon(ctx, handA[0], handA[1]);
}

interface RobeOpts {
  h: number;
  robe: string;
  trim: string;
  hood: string;
  face: (ctx: Ctx, hx: number, hy: number, hr: number) => void;
  staff?: { color: string; gem: string };
  float?: boolean;
}

/** Robed caster: swaying robe, hood, optional staff. */
function robed(ctx: Ctx, p: number, o: RobeOpts): void {
  const s = o.h / 24;
  const sway = Math.sin(p * TAU) * 1.2 * s;
  const lift = o.float ? -3 * s - Math.sin(p * TAU) * 1.2 * s : -Math.abs(Math.sin(p * TAU)) * 0.6 * s;
  const top = -18 * s + lift;
  if (o.staff) {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(6 * s, lift);
    ctx.lineTo(7 * s + sway * 0.3, top - 6 * s);
    ctx.stroke();
    ctx.strokeStyle = o.staff.color;
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, 7 * s + sway * 0.3, top - 7 * s, 6 * s, o.staff.gem, 0.9);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = lighten(o.staff.gem, 0.5);
    ctx.beginPath();
    ctx.arc(7 * s + sway * 0.3, top - 7 * s, 1.6 * s, 0, TAU);
    ctx.fill();
  }
  // robe body
  ctx.beginPath();
  ctx.moveTo(-3.5 * s, top + 3 * s);
  ctx.quadraticCurveTo(-7 * s, -6 * s + lift, -8 * s - sway, lift);
  if (o.float) {
    for (let i = 0; i < 5; i++) {
      const x = -8 * s - sway + (i + 0.5) * 3.4 * s;
      ctx.lineTo(x, lift + (i % 2 ? -2.5 : 1.5) * s);
    }
    ctx.lineTo(8 * s - sway, lift);
  } else {
    ctx.quadraticCurveTo(0, 1.5 * s + lift, 8 * s - sway, lift);
  }
  ctx.quadraticCurveTo(7 * s, -6 * s + lift, 3.5 * s, top + 3 * s);
  ctx.closePath();
  const g = ctx.createLinearGradient(-8 * s, 0, 8 * s, 0);
  g.addColorStop(0, lighten(o.robe, 0.25));
  g.addColorStop(0.5, o.robe);
  g.addColorStop(1, darken(o.robe, 0.5));
  fillOutline(ctx, g);
  ctx.strokeStyle = o.trim;
  ctx.lineWidth = 0.9 * s;
  ctx.beginPath();
  ctx.moveTo(0.5 * s, top + 4 * s);
  ctx.lineTo(1 * s - sway * 0.5, lift);
  ctx.stroke();
  // sleeve
  ctx.beginPath();
  ctx.ellipse(3.5 * s, top + 8 * s, 2.4 * s, 4.5 * s, -0.5, 0, TAU);
  fillOutline(ctx, darken(o.robe, 0.15));
  // hood + face
  const hr = 4.2 * s;
  const hx = 0.5 * s;
  const hy = top + 0.5 * s;
  ctx.beginPath();
  ctx.moveTo(hx - hr, hy + hr * 0.9);
  ctx.quadraticCurveTo(hx - hr * 1.1, hy - hr * 1.2, hx + hr * 0.2, hy - hr * 1.35);
  ctx.quadraticCurveTo(hx + hr * 1.3, hy - hr * 0.6, hx + hr * 1.05, hy + hr * 0.9);
  ctx.closePath();
  fillOutline(ctx, shaded(ctx, hx, hy, hr, o.hood));
  ctx.fillStyle = 'rgba(8,4,10,0.9)';
  ctx.beginPath();
  ctx.ellipse(hx + hr * 0.3, hy + hr * 0.15, hr * 0.55, hr * 0.62, 0, 0, TAU);
  ctx.fill();
  o.face(ctx, hx + hr * 0.3, hy + hr * 0.15, hr * 0.55);
}

// ---------- specific enemies ----------

function blade(ctx: Ctx, x: number, y: number, len: number, ang: number, metal = '#d0d4dc'): void {
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = metal;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(ang) * len * 0.3, y + Math.sin(ang) * len * 0.3 - 0.3);
  ctx.lineTo(ex, ey - 0.3);
  ctx.stroke();
}

const goblin = (ctx: Ctx, p: number): void =>
  humanoid(ctx, p, {
    h: 19, build: 0.95, skin: '#6fae3e', cloth: '#7a5a36', pants: '#5a4630', boots: '#3a2a1c', stride: 0.7,
    head: (c, x, y, r) => {
      c.fillStyle = '#6fae3e';
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.moveTo(x + sx * r * 0.6, y - r * 0.2);
        c.lineTo(x + sx * r * 2, y - r * 0.9);
        c.lineTo(x + sx * r * 0.7, y + r * 0.3);
        c.closePath();
        fillOutline(c, sx < 0 ? '#5a9232' : '#7cbd48', 0.6);
      }
      eye(c, x + r * 0.45, y - r * 0.1, r * 0.22, '#ffd23a', true);
      c.fillStyle = '#2a1a0c';
      c.fillRect(x + r * 0.2, y + r * 0.45, r * 0.6, r * 0.15);
    },
    weapon: (c, x, y) => blade(c, x, y, 6, -0.9),
  });

const orc = (ctx: Ctx, p: number): void =>
  humanoid(ctx, p, {
    h: 25, build: 1.35, skin: '#7d8a5a', cloth: '#6f7482', pants: '#4a3a2a', boots: '#2e2620', stride: 0.45,
    head: (c, x, y, r) => {
      c.fillStyle = '#5a6070';
      c.beginPath();
      c.arc(x, y - r * 0.15, r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
      c.closePath();
      fillOutline(c, shaded(c, x, y - r * 0.4, r, '#7d8290'), 0.6);
      eye(c, x + r * 0.45, y + r * 0.05, r * 0.18, '#ff5a3a', true);
      c.fillStyle = '#efe6c8';
      c.beginPath();
      c.moveTo(x + r * 0.55, y + r * 0.55);
      c.lineTo(x + r * 0.7, y + r * 0.15);
      c.lineTo(x + r * 0.85, y + r * 0.55);
      c.fill();
    },
    weapon: (c, x, y) => {
      c.strokeStyle = '#5a3a22';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x - 1, y + 2);
      c.lineTo(x + 3, y - 9);
      c.stroke();
      c.beginPath();
      c.moveTo(x + 2.5, y - 9);
      c.quadraticCurveTo(x + 9, y - 10, x + 8, y - 3);
      c.lineTo(x + 3, y - 5);
      c.closePath();
      fillOutline(c, shaded(c, x + 5, y - 7, 4, '#b8bcc8'), 0.6);
    },
    backItem: (c, x, y) => {
      c.beginPath();
      c.ellipse(x - 5, y, 4.5, 6.5, 0, 0, TAU);
      fillOutline(c, shaded(c, x - 5, y, 6, '#7a4a2a'));
      c.fillStyle = '#c0c4cc';
      c.beginPath();
      c.arc(x - 5, y, 1.3, 0, TAU);
      c.fill();
    },
  });

const skeleton = (ctx: Ctx, p: number): void =>
  humanoid(ctx, p, {
    h: 21, build: 0.75, skin: '#e8e2cc', cloth: '#d8d2bc', pants: '#cfc8b0', stride: 0.6,
    head: (c, x, y, r) => {
      c.fillStyle = '#1a1410';
      c.beginPath();
      c.arc(x + r * 0.35, y - r * 0.05, r * 0.28, 0, TAU);
      c.arc(x - r * 0.25, y - r * 0.05, r * 0.24, 0, TAU);
      c.fill();
      eye(c, x + r * 0.35, y - r * 0.05, r * 0.1, '#7affc8', true);
      c.fillRect(x - r * 0.1, y + r * 0.5, r * 0.7, r * 0.12);
    },
    weapon: (c, x, y) => blade(c, x, y, 8, -1.1, '#a8acb4'),
  });

const ogre = (ctx: Ctx, p: number): void =>
  humanoid(ctx, p, {
    h: 34, build: 1.7, skin: '#b4a868', cloth: '#7a5a3a', pants: '#5a4030', boots: '#3a2c20', stride: 0.35,
    head: (c, x, y, r) => {
      eye(c, x + r * 0.4, y - r * 0.1, r * 0.13, '#2a1a0a');
      c.fillStyle = '#8a7a48';
      c.beginPath();
      c.ellipse(x + r * 0.75, y + r * 0.15, r * 0.3, r * 0.2, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#f0e8cc';
      c.fillRect(x + r * 0.3, y + r * 0.55, r * 0.15, r * 0.3);
    },
    weapon: (c, x, y) => {
      c.beginPath();
      c.moveTo(x - 1, y + 2);
      c.lineTo(x + 2, y - 4);
      c.quadraticCurveTo(x + 6, y - 14, x + 9, y - 13);
      c.quadraticCurveTo(x + 10, y - 9, x + 3, y - 1);
      c.closePath();
      fillOutline(c, shaded(c, x + 5, y - 8, 7, '#7a5232'), 0.8);
    },
  });

const cultist = (ctx: Ctx, p: number): void =>
  robed(ctx, p, {
    h: 22, robe: '#8a1e2a', trim: '#e0b050', hood: '#6a1420',
    face: (c, x, y, r) => {
      eye(c, x + r * 0.35, y - r * 0.1, r * 0.2, '#ff5a5a', true);
      eye(c, x - r * 0.25, y - r * 0.1, r * 0.17, '#ff5a5a', true);
    },
  });

const necromancer = (ctx: Ctx, p: number): void =>
  robed(ctx, p, {
    h: 25, robe: '#3e2a5a', trim: '#7affc8', hood: '#2a1c40', staff: { color: '#5a4a3a', gem: '#7affc8' },
    face: (c, x, y, r) => {
      c.fillStyle = '#d8d0c0';
      c.beginPath();
      c.arc(x, y + r * 0.1, r * 0.75, 0, TAU);
      c.fill();
      eye(c, x + r * 0.3, y, r * 0.18, '#7affc8', true);
      eye(c, x - r * 0.25, y, r * 0.16, '#7affc8', true);
    },
  });

const malakor = (ctx: Ctx, p: number): void => {
  robed(ctx, p, {
    h: 46, robe: '#1e3a3a', trim: '#e2c26a', hood: '#16282a', staff: { color: '#c8c0a8', gem: '#7affc8' }, float: true,
    face: (c, x, y, r) => {
      c.fillStyle = '#e4dccb';
      c.beginPath();
      c.arc(x, y + r * 0.1, r * 0.8, 0, TAU);
      c.fill();
      eye(c, x + r * 0.3, y, r * 0.18, '#7affc8', true);
      eye(c, x - r * 0.25, y, r * 0.16, '#7affc8', true);
      // crown
      c.fillStyle = '#e2c26a';
      c.beginPath();
      c.moveTo(x - r * 1.6, y - r * 1.2);
      for (let i = 0; i <= 4; i++) {
        c.lineTo(x - r * 1.6 + i * r * 0.8, y - r * (i % 2 ? 1.7 : 2.5));
        c.lineTo(x - r * 1.6 + i * r * 0.8 + r * 0.4, y - r * 1.6);
      }
      c.lineTo(x + r * 1.6, y - r * 1.2);
      c.closePath();
      fillOutline(c, shaded(c, x, y - r * 1.8, r * 1.5, '#e2c26a'), 0.6);
      eye(c, x, y - r * 1.9, r * 0.2, '#7affc8', true);
    },
  });
};

const wraith = (ctx: Ctx, p: number): void => {
  const s = 1;
  const lift = -4 - Math.sin(p * TAU) * 1.5;
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, 0, lift - 12, 16, '#9fd8ff', 0.35);
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(-4, lift - 20);
  ctx.quadraticCurveTo(-10, lift - 10, -9, lift);
  for (let i = 0; i < 6; i++) {
    const x = -9 + (i + 1) * 3;
    const wav = Math.sin(p * TAU + i) * 1.5;
    ctx.quadraticCurveTo(x - 1.5, lift + 5 + wav, x, lift + (i % 2 ? 1 : 3) + wav);
  }
  ctx.quadraticCurveTo(10, lift - 10, 4, lift - 20);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, lift - 22, 0, lift + 5);
  g.addColorStop(0, 'rgba(225,240,255,0.95)');
  g.addColorStop(0.6, 'rgba(150,190,230,0.75)');
  g.addColorStop(1, 'rgba(120,160,220,0)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1 * s, lift - 17, 4.5, 5, 0, 0, TAU);
  ctx.fillStyle = 'rgba(200,225,255,0.95)';
  ctx.fill();
  ctx.fillStyle = 'rgba(10,15,40,0.9)';
  ctx.beginPath();
  ctx.ellipse(2, lift - 16.5, 2.6, 3.2, 0, 0, TAU);
  ctx.fill();
  eye(ctx, 3, lift - 17, 0.9, '#bff3ff', true);
  // reaching arm
  ctx.strokeStyle = 'rgba(200,225,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(3, lift - 11);
  ctx.quadraticCurveTo(9, lift - 12 + Math.sin(p * TAU) * 2, 12, lift - 9);
  ctx.stroke();
};

const dreadhound = (ctx: Ctx, p: number): void => {
  const run = p * TAU;
  const bob = -Math.abs(Math.sin(run)) * 1.6;
  const body = '#4a3e6a';
  const legs = (phase: number, x: number, front: boolean): void => {
    const a = Math.sin(run + phase) * 0.8;
    const kx = x + Math.sin(a) * 3;
    const ky = -5 + bob;
    limb(ctx, x, -8 + bob, kx, ky, 2.4, front ? darken(body, 0.1) : darken(body, 0.35));
    limb(ctx, kx, ky, kx + Math.sin(a + 0.6) * 3, Math.min(0, ky + 5), 2, front ? darken(body, 0.15) : darken(body, 0.4));
  };
  legs(Math.PI, -6, false);
  legs(0, 6, false);
  // tail
  ctx.strokeStyle = darken(body, 0.2);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -10 + bob);
  ctx.quadraticCurveTo(-14, -13 + bob + Math.sin(run) * 2, -16, -9 + bob);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -10 + bob, 10, 4.6, -0.05, 0, TAU);
  fillOutline(ctx, shaded(ctx, 0, -10 + bob, 10, body));
  // mane spikes
  ctx.fillStyle = darken(body, 0.35);
  for (let i = 0; i < 5; i++) {
    const x = -4 + i * 2.6;
    ctx.beginPath();
    ctx.moveTo(x - 1.4, -13.5 + bob);
    ctx.lineTo(x, -17 + bob - (i % 2));
    ctx.lineTo(x + 1.4, -13.5 + bob);
    ctx.fill();
  }
  legs(0, -6, true);
  legs(Math.PI, 6, true);
  // head
  ctx.beginPath();
  ctx.moveTo(7, -14 + bob);
  ctx.quadraticCurveTo(12, -16 + bob, 16, -12 + bob);
  ctx.lineTo(17, -10 + bob);
  ctx.quadraticCurveTo(12, -8 + bob, 7, -8 + bob);
  ctx.closePath();
  fillOutline(ctx, shaded(ctx, 11, -12 + bob, 5, body));
  ctx.fillStyle = darken(body, 0.3);
  ctx.beginPath();
  ctx.moveTo(9, -14.5 + bob);
  ctx.lineTo(10, -18 + bob);
  ctx.lineTo(12, -14.5 + bob);
  ctx.fill();
  eye(ctx, 13, -12.5 + bob, 0.9, '#ff3a5a', true);
  ctx.fillStyle = '#f0e8d0';
  ctx.fillRect(14.5, -10.2 + bob, 0.6, 1.2);
};

function spider(ctx: Ctx, p: number, size: number, body: string, mark: string, eyes: string): void {
  const s = size / 10;
  const run = p * TAU;
  const bob = -Math.abs(Math.sin(run * 2)) * 0.6 * s;
  const leg = (i: number, back: boolean): void => {
    const side = back ? -1 : 1;
    const ph = run + i * 1.4 + (back ? Math.PI : 0);
    const hx = (i - 1.5) * 1.6 * s;
    const kx = hx + (i - 1.5) * 3.2 * s + Math.sin(ph) * 1.5 * s;
    const ky = -7.5 * s + bob - side * 0.5 * s;
    const fx = hx + (i - 1.5) * 5.5 * s + Math.sin(ph) * 2 * s;
    limb(ctx, hx, -4 * s + bob, kx, ky, 1.1 * s, back ? darken(body, 0.45) : darken(body, 0.15));
    limb(ctx, kx, ky, fx, 0, 0.9 * s, back ? darken(body, 0.45) : darken(body, 0.15));
  };
  for (let i = 0; i < 4; i++) leg(i, true);
  softShadowLocal(ctx, 0, 0, 8 * s);
  ctx.beginPath();
  ctx.ellipse(-4 * s, -5.5 * s + bob, 5.5 * s, 4.5 * s, -0.2, 0, TAU);
  fillOutline(ctx, shaded(ctx, -4 * s, -6 * s + bob, 5 * s, body), 0.6 * s);
  ctx.fillStyle = mark;
  ctx.beginPath();
  ctx.moveTo(-4 * s, -9 * s + bob);
  ctx.lineTo(-2.5 * s, -6 * s + bob);
  ctx.lineTo(-4 * s, -3 * s + bob);
  ctx.lineTo(-5.5 * s, -6 * s + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2.5 * s, -4.5 * s + bob, 3 * s, 2.6 * s, 0, 0, TAU);
  fillOutline(ctx, shaded(ctx, 2.5 * s, -5 * s + bob, 3 * s, darken(body, 0.1)), 0.6 * s);
  for (let i = 0; i < 3; i++) eye(ctx, 4 * s + i * 0.6 * s, -5.6 * s + bob + i * 0.7 * s, 0.45 * s, eyes, size > 20);
  for (let i = 0; i < 4; i++) leg(i, false);
}

function softShadowLocal(ctx: Ctx, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
  ctx.fill();
}

const spiderling = (ctx: Ctx, p: number): void => spider(ctx, p, 8, '#8a1e2a', '#ff6a3a', '#ffd23a');

const arachna = (ctx: Ctx, p: number): void => {
  spider(ctx, p, 30, '#4a1420', '#ff3a5a', '#ff5a7a');
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, -12, -18, 10, '#ff3a5a', 0.4);
  ctx.globalCompositeOperation = 'source-over';
};

const gargoyle = (ctx: Ctx, p: number): void => {
  const flap = Math.sin(p * TAU);
  const stone = '#7d8290';
  const wing = (front: boolean): void => {
    const tipY = -22 - flap * 9;
    ctx.beginPath();
    ctx.moveTo(-1, -14);
    ctx.quadraticCurveTo(-9, tipY - 2, -17, tipY + 2);
    ctx.lineTo(-14, -13 + flap * 2);
    ctx.lineTo(-11, -12 + flap * 1.5);
    ctx.lineTo(-7, -10);
    ctx.closePath();
    fillOutline(ctx, front ? shaded(ctx, -8, -16, 8, mix(stone, '#4a5060', 0.3)) : darken(stone, 0.45));
    ctx.strokeStyle = rgba(darken(stone, 0.6), 0.6);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-3, -14);
    ctx.lineTo(-14, -13 + flap * 2);
    ctx.moveTo(-3, -14);
    ctx.lineTo(-10, -12);
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(2, 0);
  ctx.scale(-1, 1);
  wing(false);
  ctx.restore();
  // body
  ctx.beginPath();
  ctx.ellipse(0, -11, 4.5, 6, 0.25, 0, TAU);
  fillOutline(ctx, shaded(ctx, 0, -11, 5, stone));
  limb(ctx, -1, -6, -2, -2, 2, darken(stone, 0.2));
  limb(ctx, 2, -6, 3, -2.5, 2, darken(stone, 0.1));
  ctx.beginPath();
  ctx.arc(3, -17.5, 3.4, 0, TAU);
  fillOutline(ctx, shaded(ctx, 3, -17.5, 3.4, stone));
  ctx.fillStyle = darken(stone, 0.3);
  for (const hx of [1.5, 4.5]) {
    ctx.beginPath();
    ctx.moveTo(hx - 0.8, -20);
    ctx.lineTo(hx - 1.5, -24);
    ctx.lineTo(hx + 0.8, -20.5);
    ctx.fill();
  }
  eye(ctx, 4.5, -17.8, 0.7, '#ffb03a', true);
  wing(true);
};

const golem = (ctx: Ctx, p: number): void => {
  const step = Math.sin(p * TAU);
  const bob = -Math.abs(step) * 1.2;
  const rock = '#7a7f88';
  const rune = '#58c7ff';
  const block = (x: number, y: number, w: number, h: number, base: string): void => {
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.3);
    fillOutline(ctx, shaded(ctx, x, y, Math.max(w, h) * 0.6, base), 0.9);
  };
  block(-3.5 + step * 2.5, -4, 6, 8, darken(rock, 0.25));
  block(-6, -20 + bob, 5.5, 11, darken(rock, 0.25));
  block(0, -16 + bob, 17, 15, rock);
  block(3.5 - step * 2.5, -4, 6.5, 8, rock);
  block(2, -27 + bob, 9, 7.5, lighten(rock, 0.05));
  block(8, -17 + bob - step, 6, 12, rock);
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, 0, -16 + bob, 8, rune, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rune;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3, -19 + bob);
  ctx.lineTo(0, -14 + bob);
  ctx.lineTo(3, -19 + bob);
  ctx.moveTo(0, -14 + bob);
  ctx.lineTo(0, -11 + bob);
  ctx.stroke();
  eye(ctx, 4.5, -27.5 + bob, 1, rune, true);
};

const dreadlord = (ctx: Ctx, p: number): void => {
  const flap = Math.sin(p * TAU) * 0.5;
  // wings behind
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -34);
    ctx.scale(side, 1);
    ctx.rotate(-0.2 + flap * 0.25);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -22, 26, -20);
    ctx.lineTo(22, -10);
    ctx.lineTo(24, -2);
    ctx.lineTo(16, 2);
    ctx.lineTo(14, 10);
    ctx.quadraticCurveTo(6, 4, 0, 6);
    ctx.closePath();
    fillOutline(ctx, side > 0 ? shaded(ctx, 12, -8, 14, '#5a1a1a') : '#3a1010', 1);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, 0, -28, 28, '#ff5a1a', 0.35);
  ctx.globalCompositeOperation = 'source-over';
  humanoid(ctx, p, {
    h: 54, build: 1.55, skin: '#8a2a1e', cloth: '#2a1e22', pants: '#2a1a1a', boots: '#1a1012', stride: 0.35,
    head: (c, x, y, r) => {
      c.fillStyle = '#e8dcc0';
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.moveTo(x + sx * r * 0.5, y - r * 0.6);
        c.quadraticCurveTo(x + sx * r * 1.6, y - r * 1.4, x + sx * r * 1.3, y - r * 2.4);
        c.quadraticCurveTo(x + sx * r * 1.1, y - r * 1.3, x + sx * r * 0.1, y - r * 0.8);
        c.closePath();
        fillOutline(c, shaded(c, x + sx * r, y - r * 1.5, r, '#d8ccb0'), 0.6);
      }
      eye(c, x + r * 0.45, y - r * 0.05, r * 0.16, '#ffd23a', true);
      eye(c, x - r * 0.15, y - r * 0.05, r * 0.14, '#ffd23a', true);
      c.fillStyle = '#1a0806';
      c.fillRect(x - r * 0.1, y + r * 0.45, r * 0.8, r * 0.14);
    },
    weapon: (c, x, y) => {
      c.globalCompositeOperation = 'lighter';
      glowBlob(c, x + 5, y - 12, 12, '#ff7a1a', 0.6);
      c.globalCompositeOperation = 'source-over';
      blade(c, x, y + 2, 26, -1.25, '#3a2a2a');
      c.strokeStyle = 'rgba(255,140,40,0.9)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x + 1, y - 2);
      c.lineTo(x + Math.cos(-1.25) * 24, y + 2 + Math.sin(-1.25) * 24);
      c.stroke();
    },
  });
};

export const ENEMY_LOOKS: Readonly<Record<EnemyKind, EnemyLook>> = {
  goblin: { box: 32, draw: goblin },
  dreadhound: { box: 40, draw: dreadhound },
  orc: { box: 40, draw: orc },
  wraith: { box: 36, draw: wraith, alpha: 0.9 },
  necromancer: { box: 40, draw: necromancer },
  skeleton: { box: 36, draw: skeleton },
  cultist: { box: 36, draw: cultist },
  gargoyle: { box: 44, draw: gargoyle },
  ogre: { box: 52, draw: ogre },
  golem: { box: 48, draw: golem },
  spiderling: { box: 24, draw: spiderling },
  arachna: { box: 80, draw: arachna },
  malakor: { box: 72, draw: malakor },
  dreadlord: { box: 96, draw: dreadlord },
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

// ---------- status icons ----------

export const STATUS_NAMES = ['poison', 'burn', 'chill', 'freeze', 'shred', 'stun', 'vuln', 'shield'] as const;

/** Small round status badges (10x10 world px). */
export function paintStatusIcon(name: string): Sprite | null {
  const colors: Record<string, string> = {
    poison: '#6ad03a', burn: '#ff7a1a', chill: '#7fd0ff', freeze: '#bff3ff', shred: '#c8b48a', stun: '#ffe36a', vuln: '#ff4a6a', shield: '#cfe8ff',
  };
  const col = colors[name];
  if (!col) return null;
  return paintSprite(10, 10, 5, 5, (ctx) => {
    ctx.translate(5, 5);
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, TAU);
    ctx.fillStyle = 'rgba(16,12,20,0.85)';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.9;
    switch (name) {
      case 'poison':
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.quadraticCurveTo(2.6, 0.2, 0, 2.6);
        ctx.quadraticCurveTo(-2.6, 0.2, 0, -3);
        ctx.fill();
        break;
      case 'burn':
        ctx.beginPath();
        ctx.moveTo(0, -3.2);
        ctx.quadraticCurveTo(3, 0, 1.2, 2.8);
        ctx.quadraticCurveTo(0, 1, -1.2, 2.8);
        ctx.quadraticCurveTo(-3, 0, 0, -3.2);
        ctx.fill();
        ctx.fillStyle = '#ffe36a';
        ellipse(ctx, 0, 1.2, 0.8, 1.3);
        ctx.fill();
        break;
      case 'chill':
      case 'freeze':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
          ctx.lineTo(-Math.cos(a) * 3, -Math.sin(a) * 3);
          ctx.stroke();
        }
        if (name === 'freeze') {
          ctx.strokeRect(-1.4, -1.4, 2.8, 2.8);
        }
        break;
      case 'shred':
        ctx.beginPath();
        ctx.moveTo(-2.5, -2.5);
        ctx.lineTo(2.5, -2.5);
        ctx.lineTo(2.5, 0);
        ctx.quadraticCurveTo(2.5, 2.5, 0, 3);
        ctx.quadraticCurveTo(-2.5, 2.5, -2.5, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0.6, -2.5);
        ctx.lineTo(-0.6, 0);
        ctx.lineTo(0.8, 0.8);
        ctx.lineTo(-0.2, 3);
        ctx.strokeStyle = '#ff4a4a';
        ctx.stroke();
        break;
      case 'stun':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU - 0.5;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0.9, 0, TAU);
          ctx.fill();
        }
        break;
      case 'vuln':
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, TAU);
        ctx.moveTo(-3.5, 0);
        ctx.lineTo(3.5, 0);
        ctx.moveTo(0, -3.5);
        ctx.lineTo(0, 3.5);
        ctx.stroke();
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(-2.5, -2.6);
        ctx.lineTo(2.5, -2.6);
        ctx.lineTo(2.5, 0);
        ctx.quadraticCurveTo(2.5, 2.4, 0, 3.1);
        ctx.quadraticCurveTo(-2.5, 2.4, -2.5, 0);
        ctx.closePath();
        ctx.fill();
        break;
    }
  });
}
