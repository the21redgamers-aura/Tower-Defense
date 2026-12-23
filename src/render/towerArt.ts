import type { TowerKind } from '../types';
import { stepGradients } from './ink';
import { darken, ellipse, glowBlob, lighten, lumpy, mix, paintSprite, rgba, seeded, softShadow, type Ctx, type Sprite } from './paint';

/**
 * Tower art: painted 3/4-view buildings lit from the upper left. Each tower grows taller and
 * more ornate with its level (linear tier, or 1 + highest dual path), and dual towers take an
 * accent colour from their dominant path.
 */

export const TOWER_W = 48;
export const TOWER_H = 84;
/** Ground contact point inside the sprite. */
export const TOWER_AX = 24;
export const TOWER_AY = 74;

const CX = TOWER_AX;
const GY = TOWER_AY;

// ---------- primitives ----------

/** A vertical cylinder (tower body) with masonry or plank texture. */
function drum(ctx: Ctx, cx: number, top: number, bottom: number, rx: number, base: string, texture: 'stone' | 'wood' | 'marble' | 'none' = 'stone'): void {
  const ry = rx * 0.38;
  const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  g.addColorStop(0, lighten(base, 0.18));
  g.addColorStop(0.35, lighten(base, 0.05));
  g.addColorStop(0.75, darken(base, 0.3));
  g.addColorStop(1, darken(base, 0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - rx, top);
  ctx.lineTo(cx - rx, bottom);
  ctx.ellipse(cx, bottom, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(cx + rx, top);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (texture === 'stone' || texture === 'marble') {
    const rowH = texture === 'marble' ? 7 : 4.5;
    ctx.strokeStyle = rgba(darken(base, 0.55), texture === 'marble' ? 0.18 : 0.38);
    ctx.lineWidth = 0.55;
    let row = 0;
    for (let y = top + rowH; y < bottom + ry; y += rowH, row++) {
      ctx.beginPath();
      ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = ((k + (row % 2) * 0.5) / 4) * Math.PI;
        const x = cx + Math.cos(a) * rx;
        const yy = y + Math.sin(a) * ry;
        ctx.beginPath();
        ctx.moveTo(x, yy - rowH);
        ctx.lineTo(x, yy);
        ctx.stroke();
      }
    }
  } else if (texture === 'wood') {
    ctx.strokeStyle = rgba(darken(base, 0.6), 0.35);
    ctx.lineWidth = 0.5;
    for (let k = 1; k < 7; k++) {
      const x = cx - rx + (k / 7) * rx * 2;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom + ry);
      ctx.stroke();
    }
  }
  ctx.restore();
  // top face
  ctx.fillStyle = lighten(base, 0.12);
  ellipse(ctx, cx, top, rx, ry);
  ctx.fill();
  ctx.strokeStyle = rgba(darken(base, 0.6), 0.5);
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

/** Crenellated rim on top of a drum. */
function battlements(ctx: Ctx, cx: number, top: number, rx: number, base: string, n = 8): void {
  const ry = rx * 0.38;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (i / (n - 1));
    const x = cx - Math.cos(a) * rx * 0.92;
    const y = top + Math.sin(a) * ry * 0.92;
    const shade = x < cx ? lighten(base, 0.1) : darken(base, 0.25);
    ctx.fillStyle = shade;
    ctx.fillRect(x - 1.8, y - 4, 3.6, 4.5);
    ctx.fillStyle = lighten(base, 0.25);
    ctx.fillRect(x - 1.8, y - 4, 3.6, 0.9);
  }
}

/** Conical roof with shingle rows. */
function cone(ctx: Ctx, cx: number, baseY: number, height: number, rx: number, color: string, trim?: string): void {
  const ry = rx * 0.38;
  const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  g.addColorStop(0, lighten(color, 0.25));
  g.addColorStop(0.4, color);
  g.addColorStop(1, darken(color, 0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height);
  ctx.lineTo(cx - rx, baseY);
  ctx.ellipse(cx, baseY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba(darken(color, 0.55), 0.45);
  ctx.lineWidth = 0.5;
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - height * (1 - t), rx * t, ry * t, 0, 0, Math.PI);
    ctx.stroke();
  }
  for (let k = -3; k <= 3; k++) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - height);
    ctx.lineTo(cx + (k / 3) * rx, baseY + Math.sqrt(Math.max(0, 1 - (k / 3) ** 2)) * ry);
    ctx.stroke();
  }
  ctx.restore();
  if (trim) {
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
  }
}

function finial(ctx: Ctx, x: number, y: number, color: string, glow: boolean): void {
  if (glow) {
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, x, y, 9, color, 0.8);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.fillStyle = '#d9b45a';
  ctx.fillRect(x - 0.5, y, 1, 5);
  ctx.fillStyle = glow ? lighten(color, 0.5) : '#f1d27a';
  ctx.beginPath();
  ctx.moveTo(x, y - 3.5);
  ctx.lineTo(x + 2, y);
  ctx.lineTo(x, y + 2);
  ctx.lineTo(x - 2, y);
  ctx.closePath();
  ctx.fill();
}

function banner(ctx: Ctx, x: number, y: number, color: string, emblem: string): void {
  ctx.strokeStyle = '#4a3420';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 14);
  ctx.stroke();
  const g = ctx.createLinearGradient(x, 0, x + 8, 0);
  g.addColorStop(0, lighten(color, 0.15));
  g.addColorStop(1, darken(color, 0.3));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y - 13.5);
  ctx.quadraticCurveTo(x + 5, y - 14.5, x + 9, y - 12.5);
  ctx.quadraticCurveTo(x + 7, y - 10, x + 9, y - 7);
  ctx.quadraticCurveTo(x + 5, y - 8.5, x, y - 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = emblem;
  ctx.beginPath();
  ctx.arc(x + 4.2, y - 10.6, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

function windowSlit(ctx: Ctx, x: number, y: number, h: number, lit: string | null): void {
  ctx.fillStyle = '#1b130d';
  ctx.beginPath();
  ctx.moveTo(x - 1.3, y + h);
  ctx.lineTo(x - 1.3, y + 1.3);
  ctx.arc(x, y + 1.3, 1.3, Math.PI, 0);
  ctx.lineTo(x + 1.3, y + h);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    ctx.fillStyle = rgba(lit, 0.85);
    ctx.fillRect(x - 0.7, y + 1.5, 1.4, h - 1.8);
  }
}

/** Stone foundation shared by most towers. */
function foundation(ctx: Ctx, rx: number, color: string, height = 5): void {
  softShadow(ctx, CX + 5, GY + 1, rx + 9, (rx + 9) * 0.38, 0.5);
  drum(ctx, CX, GY - height, GY, rx, color, 'stone');
}

function sparkle(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, x, y, r * 3, color, 0.6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.25, y - r * 0.25);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.25, y + r * 0.25);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.25, y + r * 0.25);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.25, y - r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- towers ----------

function watchtower(ctx: Ctx, L: number): void {
  const stone = '#9d978a';
  const wood = '#8a5a34';
  const roof = L >= 4 ? '#2f7a55' : '#3d7a3a';
  foundation(ctx, 13, stone, 6);
  const shaftTop = GY - 18 - L * 4;
  drum(ctx, CX, shaftTop, GY - 6, 9.5, stone, 'stone');
  windowSlit(ctx, CX - 3, GY - 18, 6, null);
  // timber gallery
  const gal = shaftTop - 8;
  drum(ctx, CX, gal, shaftTop + 1, 12, wood, 'wood');
  ctx.fillStyle = darken(wood, 0.2);
  for (let i = -2; i <= 2; i++) ctx.fillRect(CX + i * 4.5 - 0.6, gal + 2, 1.2, 7);
  windowSlit(ctx, CX - 4, gal + 1.5, 5, '#ffd27a');
  windowSlit(ctx, CX + 3, gal + 1.5, 5, '#ffd27a');
  if (L >= 3) {
    ctx.strokeStyle = '#5a3a20';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(CX, gal + 4, 13.5, 5, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  cone(ctx, CX, gal - 1, 15 + L * 2, 14.5, roof, L >= 4 ? '#e2c26a' : undefined);
  finial(ctx, CX, gal - 17 - L * 2, '#fff2a8', L >= 5);
  if (L >= 2) banner(ctx, CX + 11, gal + 3, '#2f6a3a', '#f1d27a');
  if (L >= 5) sparkle(ctx, CX - 8, gal - 8, 2.2, '#fff2a8');
}

function mortar(ctx: Ctx, L: number): void {
  const stone = '#7f7a72';
  const bronze = L >= 4 ? '#c9893a' : '#a86d34';
  foundation(ctx, 16, darken(stone, 0.1), 5);
  const top = GY - 16 - L * 2.5;
  drum(ctx, CX, top, GY - 5, 15, stone, 'stone');
  battlements(ctx, CX, top, 15, stone, 9);
  ctx.fillStyle = '#2a2420';
  ctx.beginPath();
  ctx.ellipse(CX, top, 11.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // door
  ctx.fillStyle = '#3a2616';
  ctx.beginPath();
  ctx.moveTo(CX - 3, GY - 3);
  ctx.lineTo(CX - 3, GY - 9);
  ctx.arc(CX, GY - 9, 3, Math.PI, 0);
  ctx.lineTo(CX + 3, GY - 3);
  ctx.closePath();
  ctx.fill();
  const barrel = (bx: number, tilt: number, size: number): void => {
    ctx.save();
    ctx.translate(bx, top - 1);
    ctx.rotate(tilt);
    const g = ctx.createLinearGradient(-size, 0, size, 0);
    g.addColorStop(0, lighten(bronze, 0.35));
    g.addColorStop(0.45, bronze);
    g.addColorStop(1, darken(bronze, 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-size, 2);
    ctx.lineTo(-size * 0.85, -size * 1.5);
    ctx.lineTo(size * 0.85, -size * 1.5);
    ctx.lineTo(size, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darken(bronze, 0.3);
    ellipse(ctx, 0, -size * 1.5, size * 0.95, size * 0.4);
    ctx.fill();
    ctx.fillStyle = '#120c08';
    ellipse(ctx, 0, -size * 1.5, size * 0.65, size * 0.26);
    ctx.fill();
    if (L >= 3) {
      ctx.fillStyle = '#3c3632';
      ctx.fillRect(-size * 0.95, -size * 0.6, size * 1.9, 1.4);
      ctx.fillStyle = '#d8c8a0';
      for (const rx of [-0.6, 0, 0.6]) {
        ctx.beginPath();
        ctx.arc(rx * size, -size * 0.6 + 0.7, 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };
  const size = 5 + L * 0.6;
  if (L >= 5) {
    barrel(CX - 5, -0.35, size * 0.85);
    barrel(CX + 5, 0.35, size * 0.85);
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, CX, top - size * 1.5, 8, '#ff8a2a', 0.5);
    ctx.globalCompositeOperation = 'source-over';
  } else barrel(CX + 1, 0.25, size);
  if (L >= 2) {
    ctx.fillStyle = '#2a2a2e';
    for (const [x, y] of [[CX - 10, GY - 6], [CX - 6.5, GY - 4.5], [CX - 8.3, GY - 8]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a4a52';
      ctx.beginPath();
      ctx.arc(x - 0.6, y - 0.6, 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a2a2e';
    }
  }
  if (L >= 4) banner(ctx, CX - 13, top + 2, '#8a2a24', '#e8c060');
}

function crystal(ctx: Ctx, x: number, base: number, h: number, w: number, lean: number, hue: string): void {
  const tipX = x + lean;
  const tipY = base - h;
  const left = ctx.createLinearGradient(x - w, base, tipX, tipY);
  left.addColorStop(0, rgba(lighten(hue, 0.25), 0.95));
  left.addColorStop(1, rgba(lighten(hue, 0.75), 0.95));
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(x - w, base);
  ctx.lineTo(x - w * 0.8, base - h * 0.75);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(x + w * 0.05, base - h * 0.72);
  ctx.lineTo(x, base + 1);
  ctx.closePath();
  ctx.fill();
  const right = ctx.createLinearGradient(x, base, tipX, tipY);
  right.addColorStop(0, rgba(darken(hue, 0.35), 0.95));
  right.addColorStop(1, rgba(hue, 0.95));
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(x, base + 1);
  ctx.lineTo(x + w * 0.05, base - h * 0.72);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(x + w * 0.8, base - h * 0.75);
  ctx.lineTo(x + w, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.8, base - h * 0.75);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
}

function frostweaver(ctx: Ctx, L: number): void {
  const stone = '#b9c2c8';
  foundation(ctx, 13, '#8f989e', 4);
  // hexagonal plinth
  const top = GY - 11;
  drum(ctx, CX, top, GY - 4, 11, stone, 'marble');
  ctx.fillStyle = 'rgba(240,250,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(CX - 2, top + 0.5, 9, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  const ice = L >= 4 ? '#7fd8ff' : '#8ccfee';
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, CX, top - 14 - L * 2, 18 + L * 2, '#7fd8ff', 0.35);
  ctx.globalCompositeOperation = 'source-over';
  const h = 22 + L * 4;
  if (L >= 3) crystal(ctx, CX - 7, top + 1, h * 0.5, 3.2, -3, ice);
  if (L >= 2) crystal(ctx, CX + 7, top + 1, h * 0.58, 3.4, 3, ice);
  crystal(ctx, CX, top + 2, h, 5.5, 0, ice);
  if (L >= 4) crystal(ctx, CX - 3, top + 3, h * 0.38, 2.6, -1.5, lighten(ice, 0.2));
  // orbiting shards
  const shards = Math.min(4, L - 1);
  for (let i = 0; i < shards; i++) {
    const a = (i / Math.max(1, shards)) * Math.PI * 2 + 0.6;
    const sx = CX + Math.cos(a) * 12;
    const sy = top - h * 0.6 + Math.sin(a) * 4;
    crystal(ctx, sx, sy + 3, 6, 1.6, 0, lighten(ice, 0.2));
  }
  if (L >= 5) sparkle(ctx, CX, top - h + 2, 2.6, '#bff3ff');
}

function arcane(ctx: Ctx, L: number): void {
  const stone = '#4a4458';
  foundation(ctx, 12, '#5a5466', 5);
  const top = GY - 26 - L * 4;
  // tapering obelisk
  const g = ctx.createLinearGradient(CX - 9, 0, CX + 9, 0);
  g.addColorStop(0, lighten(stone, 0.25));
  g.addColorStop(0.45, stone);
  g.addColorStop(1, darken(stone, 0.55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(CX - 8.5, GY - 5);
  ctx.lineTo(CX - 5, top);
  ctx.lineTo(CX + 5, top);
  ctx.lineTo(CX + 8.5, GY - 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = darken(stone, 0.15);
  ctx.beginPath();
  ctx.moveTo(CX - 5, top);
  ctx.lineTo(CX, top - 3);
  ctx.lineTo(CX + 5, top);
  ctx.closePath();
  ctx.fill();
  // glowing runes
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(214,130,255,0.95)';
  ctx.lineWidth = 0.9;
  const runes = 1 + L;
  for (let i = 0; i < runes; i++) {
    const y = GY - 10 - i * ((GY - 10 - top - 4) / runes);
    ctx.beginPath();
    ctx.moveTo(CX - 2, y);
    ctx.lineTo(CX, y - 2.5);
    ctx.lineTo(CX + 2, y);
    if (i % 2) {
      ctx.moveTo(CX, y - 2.5);
      ctx.lineTo(CX, y + 1);
    }
    ctx.stroke();
  }
  // floating orb
  const oy = top - 10 - L;
  glowBlob(ctx, CX, oy, 14 + L * 2, '#c070ff', 0.7);
  ctx.globalCompositeOperation = 'source-over';
  const orb = ctx.createRadialGradient(CX - 2, oy - 2, 0.5, CX, oy, 5.5);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.35, '#f0c8ff');
  orb.addColorStop(1, '#8a3ad0');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(CX, oy, 5 + L * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,200,255,0.8)';
  ctx.lineWidth = 0.7;
  for (let r = 0; r < Math.min(3, L - 1); r++) {
    ctx.beginPath();
    ctx.ellipse(CX, oy, 9 + r * 3, 2.5 + r, (r - 1) * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // floating side stones
  if (L >= 3) {
    for (const sx of [-1, 1]) {
      ctx.fillStyle = darken(stone, 0.1);
      ctx.beginPath();
      ctx.moveTo(CX + sx * 11, top + 6);
      ctx.lineTo(CX + sx * 13, top + 2);
      ctx.lineTo(CX + sx * 11, top - 3);
      ctx.lineTo(CX + sx * 9, top + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(214,130,255,0.9)';
      ctx.fillRect(CX + sx * 11 - 0.5, top, 1, 3);
    }
  }
}

function thornward(ctx: Ctx, L: number, pathB: boolean): void {
  const bark = '#5d4330';
  const accent = pathB ? '#ffb84a' : '#b8f05a';
  softShadow(ctx, CX + 5, GY + 1, 22, 8, 0.5);
  const rnd = seeded(L * 7 + (pathB ? 3 : 0));
  // roots
  ctx.strokeStyle = darken(bark, 0.15);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.05 + i * 0.22);
    ctx.lineWidth = 2.6 - i * 0.2;
    ctx.beginPath();
    ctx.moveTo(CX, GY - 6);
    ctx.quadraticCurveTo(CX - Math.cos(a) * 8, GY - 1, CX - Math.cos(a) * 15, GY + Math.sin(a) * 2);
    ctx.stroke();
  }
  // twisted trunk
  const top = GY - 26 - L * 4;
  const g = ctx.createLinearGradient(CX - 8, 0, CX + 8, 0);
  g.addColorStop(0, lighten(bark, 0.25));
  g.addColorStop(0.5, bark);
  g.addColorStop(1, darken(bark, 0.55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(CX - 8, GY - 2);
  ctx.bezierCurveTo(CX - 3, GY - 14, CX - 9, top + 12, CX - 5, top);
  ctx.lineTo(CX + 5, top);
  ctx.bezierCurveTo(CX + 9, top + 12, CX + 3, GY - 14, CX + 8, GY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(darken(bark, 0.6), 0.55);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(CX - 6 + i * 4, GY - 3);
    ctx.bezierCurveTo(CX + 4 - i * 3, GY - 15, CX - 5 + i * 2, top + 14, CX - 2 + i * 2, top + 2);
    ctx.stroke();
  }
  // thorny vines
  ctx.strokeStyle = '#3e5a2a';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let y = GY - 6; y > top + 4; y -= 3) ctx.lineTo(CX + Math.sin(y * 0.45) * 7, y);
  ctx.stroke();
  ctx.fillStyle = '#c8d8a0';
  for (let y = GY - 8; y > top + 6; y -= 6) {
    const x = CX + Math.sin(y * 0.45) * 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2.2, y - 1);
    ctx.lineTo(x + 0.4, y + 0.8);
    ctx.fill();
  }
  // canopy crown
  const cy = top - 6;
  ctx.fillStyle = '#1f4a22';
  lumpy(ctx, CX, cy + 1, 16, 10, 12, 0.35, rnd);
  ctx.fill();
  const cg = ctx.createRadialGradient(CX - 5, cy - 6, 1, CX, cy, 16);
  cg.addColorStop(0, '#8fd06a');
  cg.addColorStop(0.5, '#3f8a3a');
  cg.addColorStop(1, '#1f4a22');
  ctx.fillStyle = cg;
  lumpy(ctx, CX - 1, cy - 1, 14, 8.5, 11, 0.3, rnd);
  ctx.fill();
  // fruit / blossoms carry the path accent
  const n = 2 + L;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 4 + rnd() * 8;
    const x = CX + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.55;
    glowBlob(ctx, x, y, 3.5, accent, 0.7);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 4 + rnd() * 8;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(CX + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (L >= 4) {
    ctx.fillStyle = '#ffe9a8';
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, CX - 2, top + 12, 5, accent, 0.9);
    ctx.globalCompositeOperation = 'source-over';
  }
}

function stormcaller(ctx: Ctx, L: number, pathB: boolean): void {
  const wood = '#6d4a32';
  const accent = pathB ? '#ffe36a' : '#7fd0ff';
  foundation(ctx, 12, '#6f6a62', 5);
  const top = GY - 28 - L * 4;
  // carved totem pole: stacked faces
  const faces = 2 + Math.floor(L / 2);
  const segH = (GY - 5 - top) / faces;
  for (let i = 0; i < faces; i++) {
    const y0 = GY - 5 - (i + 1) * segH;
    const col = i % 2 ? mix(wood, '#2f5a7a', 0.35) : wood;
    drum(ctx, CX, y0, y0 + segH, 7.5 - i * 0.4, col, 'none');
    // eyes and mouth
    const ex = 2.6;
    const ey = y0 + segH * 0.38;
    ctx.fillStyle = '#1a120c';
    ctx.beginPath();
    ctx.ellipse(CX - ex, ey, 1.6, 1.1, 0, 0, Math.PI * 2);
    ctx.ellipse(CX + ex, ey, 1.6, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(CX - ex, ey, 0.6, 0, Math.PI * 2);
    ctx.arc(CX + ex, ey, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(CX - 2.2, y0 + segH * 0.68, 4.4, 1.3);
    ctx.fillStyle = '#e8d8b0';
    ctx.fillRect(CX - 1.6, y0 + segH * 0.68, 0.8, 0.9);
    ctx.fillRect(CX + 0.8, y0 + segH * 0.68, 0.8, 0.9);
  }
  // wings / horns
  ctx.fillStyle = mix(wood, '#c8a070', 0.3);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(CX + s * 6, top + 6);
    ctx.quadraticCurveTo(CX + s * 15, top + 2, CX + s * 16, top - 5);
    ctx.quadraticCurveTo(CX + s * 11, top + 1, CX + s * 6, top + 1);
    ctx.closePath();
    ctx.fill();
  }
  // copper rods
  ctx.strokeStyle = '#c87a3a';
  ctx.lineWidth = 1.1;
  for (const s of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(CX + s * 3, top + 1);
    ctx.lineTo(CX + s * 4.5, top - 8 - (s === 0 ? 3 : 0));
    ctx.stroke();
  }
  // storm cloud orb
  const oy = top - 16 - L;
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, CX, oy, 16 + L * 2, accent, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  const rnd = seeded(L * 13 + (pathB ? 1 : 0));
  ctx.fillStyle = '#4a5468';
  lumpy(ctx, CX, oy, 9 + L * 0.6, 5, 9, 0.4, rnd);
  ctx.fill();
  ctx.fillStyle = '#8a96ac';
  lumpy(ctx, CX - 1.5, oy - 1.5, 7 + L * 0.4, 3.5, 8, 0.4, rnd);
  ctx.fill();
  ctx.strokeStyle = lighten(accent, 0.4);
  ctx.lineWidth = 0.9;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < Math.min(3, L); i++) {
    const sx = CX + (rnd() - 0.5) * 10;
    ctx.beginPath();
    ctx.moveTo(sx, oy + 3);
    ctx.lineTo(sx + 2, oy + 6);
    ctx.lineTo(sx - 1, oy + 8);
    ctx.lineTo(sx + 1.5, oy + 12);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function alchemist(ctx: Ctx, L: number, pathB: boolean): void {
  const brick = '#9a6a4e';
  const accent = pathB ? '#3affc8' : '#ff7a2a';
  foundation(ctx, 14, '#7a6a5e', 5);
  const top = GY - 20 - L * 3;
  drum(ctx, CX, top, GY - 5, 12, brick, 'stone');
  windowSlit(ctx, CX - 4, top + 6, 6, accent);
  // copper dome alembic
  const dome = ctx.createRadialGradient(CX - 4, top - 9, 1, CX, top - 4, 14);
  dome.addColorStop(0, '#ffd0a0');
  dome.addColorStop(0.35, '#d0884a');
  dome.addColorStop(1, '#6a3818');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(CX, top, 12, 4.5, 0, 0, Math.PI);
  ctx.bezierCurveTo(CX - 12, top - 10, CX - 4, top - 14, CX, top - 14);
  ctx.bezierCurveTo(CX + 4, top - 14, CX + 12, top - 10, CX + 12, top);
  ctx.fill();
  // spout pipe
  ctx.strokeStyle = '#b8743a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CX, top - 14);
  ctx.lineTo(CX, top - 18);
  ctx.quadraticCurveTo(CX, top - 21, CX + 6, top - 21);
  ctx.lineTo(CX + 12, top - 16);
  ctx.stroke();
  // flasks on the parapet
  const flask = (x: number, y: number, s: number, col: string): void => {
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, x, y - 2 * s, 5 * s, col, 0.6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(220,240,255,0.55)';
    ctx.beginPath();
    ctx.arc(x, y - 2 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 0.8 * s, y - 6.5 * s, 1.6 * s, 3 * s);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y - 2 * s, 2.1 * s, 0.1, Math.PI - 0.1);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(x - 1.3 * s, y - 3.3 * s, 0.7 * s, 0.9 * s);
  };
  flask(CX - 13, GY - 6, 0.9, accent);
  if (L >= 2) flask(CX + 13, GY - 5, 0.8, pathB ? '#a0ff60' : '#ffcf3a');
  if (L >= 3) flask(CX + 12, top + 2, 1, accent);
  if (L >= 4) {
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, CX + 12, top - 16, 6, accent, 0.8);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (L >= 5) sparkle(ctx, CX, top - 20, 2.4, accent);
}

function paladin(ctx: Ctx, L: number, pathB: boolean): void {
  const marble = '#e6e1d4';
  const accent = pathB ? '#5aa0ff' : '#ffd24a';
  softShadow(ctx, CX + 6, GY + 1, 24, 9, 0.5);
  // stepped base
  drum(ctx, CX, GY - 4, GY, 16, '#b8b2a2', 'marble');
  const top = GY - 22 - L * 3;
  drum(ctx, CX, top, GY - 4, 13, marble, 'marble');
  // pillars
  for (const px of [-9, -3, 3, 9]) {
    const g = ctx.createLinearGradient(CX + px - 1.5, 0, CX + px + 1.5, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#a8a292');
    ctx.fillStyle = g;
    ctx.fillRect(CX + px - 1.4, top + 3, 2.8, GY - 7 - top - 3 + Math.abs(px) * 0.12);
  }
  // arched doorway
  ctx.fillStyle = '#2a2016';
  ctx.beginPath();
  ctx.moveTo(CX - 2.3, GY - 4.5);
  ctx.lineTo(CX - 2.3, GY - 11);
  ctx.arc(CX, GY - 11, 2.3, Math.PI, 0);
  ctx.lineTo(CX + 2.3, GY - 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba(accent, 0.7);
  ctx.fillRect(CX - 1.4, GY - 11, 2.8, 6);
  // gold dome
  const dome = ctx.createRadialGradient(CX - 4, top - 8, 1, CX, top - 3, 14);
  dome.addColorStop(0, '#fff6c8');
  dome.addColorStop(0.4, '#e2b84a');
  dome.addColorStop(1, '#7a5218');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(CX, top, 13, 4.9, 0, 0, Math.PI);
  ctx.bezierCurveTo(CX - 13, top - 9, CX - 6, top - 14, CX, top - 14);
  ctx.bezierCurveTo(CX + 6, top - 14, CX + 13, top - 9, CX + 13, top);
  ctx.fill();
  // spire with emblem
  ctx.fillStyle = '#e2b84a';
  ctx.fillRect(CX - 0.7, top - 22, 1.4, 9);
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, CX, top - 23, 7 + L * 1.5, accent, 0.85);
  ctx.globalCompositeOperation = 'source-over';
  if (pathB) {
    ctx.fillStyle = '#d8e8ff';
    ctx.beginPath();
    ctx.moveTo(CX - 3, top - 26);
    ctx.lineTo(CX + 3, top - 26);
    ctx.lineTo(CX + 3, top - 23);
    ctx.quadraticCurveTo(CX + 3, top - 19.5, CX, top - 18.5);
    ctx.quadraticCurveTo(CX - 3, top - 19.5, CX - 3, top - 23);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(CX - 0.6, top - 25.5, 1.2, 6);
  } else {
    ctx.fillStyle = '#fff2b0';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(CX, top - 23);
      ctx.lineTo(CX + Math.cos(a - 0.18) * 2, top - 23 + Math.sin(a - 0.18) * 2);
      ctx.lineTo(CX + Math.cos(a) * 4.5, top - 23 + Math.sin(a) * 4.5);
      ctx.lineTo(CX + Math.cos(a + 0.18) * 2, top - 23 + Math.sin(a + 0.18) * 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(CX, top - 23, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (L >= 3) {
    banner(ctx, CX - 15, GY - 4, pathB ? '#2a4a8a' : '#e8e2d0', accent);
    banner(ctx, CX + 14, GY - 3, pathB ? '#2a4a8a' : '#e8e2d0', accent);
  }
}

/** Skyhook Ballista: a squat stone bastion with a great crossbow on a turntable, aimed at the sky. */
function ballista(ctx: Ctx, L: number): void {
  const stone = '#8c8a86';
  const wood = '#7a4e2a';
  const steel = L >= 5 ? '#f0d27a' : '#c9ced6';
  foundation(ctx, 14, stone, 5);
  const top = GY - 13 - L * 2;
  drum(ctx, CX, top, GY - 5, 12.5, stone, 'stone');
  if (L >= 3) battlements(ctx, CX, top, 12.5, stone, 8);
  // turntable
  drum(ctx, CX, top - 3, top + 1, 10, darken(wood, 0.15), 'wood');
  const rail = (oy: number, scale: number): void => {
    const sx = CX - 11 * scale;
    const sy = top - 4 + oy;
    const ex = CX + 12 * scale;
    const ey = top - 15 * scale + oy;
    // stock
    ctx.strokeStyle = darken(wood, 0.35);
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = wood;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 0.4);
    ctx.lineTo(ex, ey - 0.4);
    ctx.stroke();
    // bow limbs, perpendicular to the stock near its front
    const fx = sx + (ex - sx) * 0.72;
    const fy = sy + (ey - sy) * 0.72;
    const dx = ex - sx;
    const dy = ey - sy;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    const span = (8 + L) * scale;
    const back = 3.2;
    const tipA = [fx + nx * span - (dx / len) * back, fy + ny * span - (dy / len) * back] as const;
    const tipB = [fx - nx * span - (dx / len) * back, fy - ny * span - (dy / len) * back] as const;
    ctx.strokeStyle = '#2a1a0e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tipA[0], tipA[1]);
    ctx.quadraticCurveTo(fx + (dx / len) * 3, fy + (dy / len) * 3, tipB[0], tipB[1]);
    ctx.stroke();
    ctx.strokeStyle = L >= 4 ? '#5a4a6a' : '#6a4a2a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // drawn string back to the nut
    const nutX = sx + (ex - sx) * 0.28;
    const nutY = sy + (ey - sy) * 0.28;
    ctx.strokeStyle = 'rgba(240,230,200,0.85)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(tipA[0], tipA[1]);
    ctx.lineTo(nutX, nutY);
    ctx.lineTo(tipB[0], tipB[1]);
    ctx.stroke();
    // the bolt with a steel head
    ctx.strokeStyle = '#d8c8a0';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(nutX, nutY - 1.6);
    ctx.lineTo(ex + (dx / len) * 3, ey + (dy / len) * 3 - 1.6);
    ctx.stroke();
    const hx = ex + (dx / len) * 3;
    const hy = ey + (dy / len) * 3 - 1.6;
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.moveTo(hx + (dx / len) * 4, hy + (dy / len) * 4);
    ctx.lineTo(hx + nx * 1.8, hy + ny * 1.8);
    ctx.lineTo(hx - nx * 1.8, hy - ny * 1.8);
    ctx.closePath();
    ctx.fill();
    if (L >= 5) sparkle(ctx, hx + (dx / len) * 4, hy + (dy / len) * 4, 1.8, '#fff2a8');
  };
  if (L >= 4) rail(-5, 0.85);
  rail(0, 1);
  // winch wheel at the back
  ctx.fillStyle = darken(wood, 0.25);
  ctx.beginPath();
  ctx.arc(CX - 9, top - 4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a46a';
  ctx.lineWidth = 0.7;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(CX - 9 + Math.cos(a) * 3, top - 4 + Math.sin(a) * 3);
    ctx.lineTo(CX - 9 - Math.cos(a) * 3, top - 4 - Math.sin(a) * 3);
    ctx.stroke();
  }
  if (L >= 2) banner(ctx, CX - 13, top + 6, '#3a5a8a', '#e8dcc0');
}

/** Paints a tower sprite. `tier` is the linear tier; dual towers pass their path levels. */
export function drawTowerSprite(kind: TowerKind, tier: number, a: number, b: number): Sprite {
  const dual = kind === 'thornward' || kind === 'stormcaller' || kind === 'alchemist' || kind === 'paladin';
  const L = Math.max(1, Math.min(5, dual ? 1 + Math.max(a, b) : tier));
  const pathB = b > a;
  return paintSprite(TOWER_W, TOWER_H, TOWER_AX, TOWER_AY, (ctx) => {
    stepGradients(ctx);
    switch (kind) {
      case 'watchtower':
        watchtower(ctx, L);
        break;
      case 'mortar':
        mortar(ctx, L);
        break;
      case 'frostweaver':
        frostweaver(ctx, L);
        break;
      case 'arcane':
        arcane(ctx, L);
        break;
      case 'thornward':
        thornward(ctx, L, pathB);
        break;
      case 'stormcaller':
        stormcaller(ctx, L, pathB);
        break;
      case 'alchemist':
        alchemist(ctx, L, pathB);
        break;
      case 'paladin':
        paladin(ctx, L, pathB);
        break;
      case 'ballista':
        ballista(ctx, L);
        break;
    }
  });
}
