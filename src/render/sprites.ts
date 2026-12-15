import type { EnemyKind, TowerKind } from '../types';
import { ENEMY_LOOKS, humanoid, paintEnemyFrame, paintStatusIcon, WALK_FRAMES } from './enemyArt';
import { darken, edged, glowBlob, lighten, lumpy, makeCanvas, paintSprite, rgba, seeded, softShadow, tinted, type Ctx, type Sprite } from './paint';
import { drawTowerSprite } from './towerArt';

export interface EnemySpriteSet {
  frames: Sprite[];
  flash: Sprite[];
  frozen: Sprite[];
  alpha: number;
}

// ---------- the Astral Keep ----------

function keepTower(ctx: Ctx, cx: number, base: number, top: number, rx: number, stone: string, roof: string, roofH: number): void {
  const ry = rx * 0.38;
  const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  g.addColorStop(0, lighten(stone, 0.2));
  g.addColorStop(0.4, stone);
  g.addColorStop(1, darken(stone, 0.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - rx, top);
  ctx.lineTo(cx - rx, base);
  ctx.ellipse(cx, base, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(cx + rx, top);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba(darken(stone, 0.5), 0.25);
  ctx.lineWidth = 0.5;
  for (let y = top + 5; y < base + ry; y += 5) {
    ctx.beginPath();
    ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  // lit windows
  for (let y = top + 6; y < base - 8; y += 12) {
    ctx.fillStyle = '#1e1a26';
    ctx.beginPath();
    ctx.roundRect(cx - rx * 0.35 - 1, y, 2.4, 5, [1.2, 1.2, 0, 0]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,130,0.95)';
    ctx.fillRect(cx - rx * 0.35 - 0.4, y + 1.2, 1.2, 3.4);
  }
  // roof
  const rg = ctx.createLinearGradient(cx - rx - 2, 0, cx + rx + 2, 0);
  rg.addColorStop(0, lighten(roof, 0.3));
  rg.addColorStop(0.45, roof);
  rg.addColorStop(1, darken(roof, 0.5));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(cx, top - roofH);
  ctx.lineTo(cx - rx - 2, top + 1);
  ctx.ellipse(cx, top + 1, rx + 2, ry + 1, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e2c26a';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(cx, top + 1, rx + 2, ry + 1, 0, 0, Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#e2c26a';
  ctx.fillRect(cx - 0.5, top - roofH - 5, 1, 5);
}

function paintKeep(): Sprite {
  const W = 128;
  const H = 128;
  const ax = W / 2;
  const ay = H - 22;
  return paintSprite(W, H, ax, ay, (ctx) => {
    const stone = '#d9d3c4';
    const roof = '#2f5ea8';
    softShadow(ctx, ax + 10, ay + 2, 48, 16, 0.5);
    // curtain wall
    const wallTop = ay - 22;
    const wg = ctx.createLinearGradient(0, wallTop, 0, ay + 6);
    wg.addColorStop(0, lighten(stone, 0.1));
    wg.addColorStop(1, darken(stone, 0.25));
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(ax - 34, wallTop);
    ctx.lineTo(ax + 34, wallTop);
    ctx.lineTo(ax + 34, ay + 2);
    ctx.quadraticCurveTo(ax, ay + 10, ax - 34, ay + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(darken(stone, 0.5), 0.3);
    ctx.lineWidth = 0.5;
    for (let y = wallTop + 5; y < ay + 4; y += 5) {
      ctx.beginPath();
      ctx.moveTo(ax - 34, y);
      ctx.quadraticCurveTo(ax, y + ((y - wallTop) / 30) * 8, ax + 34, y);
      ctx.stroke();
    }
    for (let x = ax - 33; x < ax + 33; x += 5) {
      ctx.fillStyle = lighten(stone, 0.15);
      ctx.fillRect(x, wallTop - 3.5, 3, 4);
    }
    // gate
    ctx.fillStyle = '#2a1e14';
    ctx.beginPath();
    ctx.moveTo(ax - 6, ay + 5);
    ctx.lineTo(ax - 6, ay - 8);
    ctx.arc(ax, ay - 8, 6, Math.PI, 0);
    ctx.lineTo(ax + 6, ay + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6a4a2a';
    ctx.lineWidth = 0.8;
    for (let x = ax - 4.5; x <= ax + 4.5; x += 3) {
      ctx.beginPath();
      ctx.moveTo(x, ay - 12);
      ctx.lineTo(x, ay + 5);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, ax, ay - 2, 10, '#ffb04a', 0.35);
    ctx.globalCompositeOperation = 'source-over';
    // side towers and great keep
    keepTower(ctx, ax - 33, ay + 2, ay - 40, 8, stone, roof, 18);
    keepTower(ctx, ax + 33, ay + 2, ay - 40, 8, darken(stone, 0.08), roof, 18);
    keepTower(ctx, ax, wallTop + 2, ay - 66, 12, lighten(stone, 0.05), roof, 26);
    // banners
    for (const [bx, col] of [[ax - 18, '#2f5ea8'], [ax + 18, '#2f5ea8']] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(bx - 3, wallTop + 2);
      ctx.lineTo(bx + 3, wallTop + 2);
      ctx.lineTo(bx + 3, wallTop + 14);
      ctx.lineTo(bx, wallTop + 11);
      ctx.lineTo(bx - 3, wallTop + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e2c26a';
      ctx.beginPath();
      ctx.arc(bx, wallTop + 6.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // the astral crystal
    const cy = ay - 100;
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, ax, cy, 18, '#7fe0ff', 0.9);
    ctx.globalCompositeOperation = 'source-over';
    const cg = ctx.createLinearGradient(ax - 4, cy - 8, ax + 4, cy + 8);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.5, '#9fe8ff');
    cg.addColorStop(1, '#3a8ad0');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(ax, cy - 9);
    ctx.lineTo(ax + 4, cy);
    ctx.lineTo(ax, cy + 7);
    ctx.lineTo(ax - 4, cy);
    ctx.closePath();
    ctx.fill();
  });
}

// ---------- guardians ----------

function paintWarden(): Sprite {
  return paintSprite(28, 30, 14, 27, (ctx) => {
    ctx.translate(14, 27);
    softShadow(ctx, 0, 0, 7, 2.5, 0.4);
    humanoid(ctx, 0.25, {
      h: 20, build: 1, skin: '#d8b08a', cloth: '#3f7a3a', pants: '#4a3a28', boots: '#3a2a1a', stride: 0.2,
      head: (c, x, y, r) => {
        c.fillStyle = '#2f6a2a';
        c.beginPath();
        c.arc(x, y - r * 0.2, r * 1.05, Math.PI * 1.05, Math.PI * 1.95);
        c.lineTo(x + r * 1.3, y - r * 0.6);
        c.closePath();
        c.fill();
        c.fillStyle = '#1a1410';
        c.beginPath();
        c.arc(x + r * 0.45, y, r * 0.14, 0, Math.PI * 2);
        c.fill();
      },
      weapon: (c, x, y) => {
        c.strokeStyle = '#6a4a2a';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x - 1, y + 4);
        c.lineTo(x + 2, y - 14);
        c.stroke();
        c.fillStyle = '#d8dce4';
        c.beginPath();
        c.moveTo(x + 2, y - 18);
        c.lineTo(x + 3.2, y - 13.5);
        c.lineTo(x + 0.8, y - 13.8);
        c.closePath();
        c.fill();
      },
    });
  });
}

function paintTreant(): Sprite {
  return paintSprite(56, 60, 28, 56, (ctx) => {
    ctx.translate(28, 56);
    softShadow(ctx, 2, 0, 18, 5, 0.45);
    const bark = '#6a4a30';
    const rnd = seeded(77);
    // legs
    for (const lx of [-6, 6]) {
      const g = ctx.createLinearGradient(lx - 4, 0, lx + 4, 0);
      g.addColorStop(0, lighten(bark, 0.2));
      g.addColorStop(1, darken(bark, 0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(lx - 4, 0);
      ctx.lineTo(lx - 3, -16);
      ctx.lineTo(lx + 3, -16);
      ctx.lineTo(lx + 4.5, 0);
      ctx.closePath();
      ctx.fill();
    }
    // trunk body
    const tg = ctx.createLinearGradient(-12, 0, 12, 0);
    tg.addColorStop(0, lighten(bark, 0.25));
    tg.addColorStop(0.5, bark);
    tg.addColorStop(1, darken(bark, 0.5));
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.quadraticCurveTo(-13, -30, -9, -40);
    ctx.lineTo(9, -40);
    ctx.quadraticCurveTo(13, -30, 11, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(darken(bark, 0.6), 0.5);
    ctx.lineWidth = 0.8;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4, -15);
      ctx.quadraticCurveTo(i * 4 + 2, -27, i * 3.5, -39);
      ctx.stroke();
    }
    // arms
    ctx.strokeStyle = bark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-9, -34);
    ctx.quadraticCurveTo(-20, -30, -19, -18);
    ctx.moveTo(9, -34);
    ctx.quadraticCurveTo(20, -32, 21, -20);
    ctx.stroke();
    // face
    ctx.fillStyle = '#1a120a';
    ctx.beginPath();
    ctx.ellipse(-3.5, -32, 2, 1.4, 0, 0, Math.PI * 2);
    ctx.ellipse(3.5, -32, 2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glowBlob(ctx, -3.5, -32, 4, '#ffd24a', 0.9);
    glowBlob(ctx, 3.5, -32, 4, '#ffd24a', 0.9);
    ctx.globalCompositeOperation = 'source-over';
    // canopy
    ctx.fillStyle = '#24502a';
    lumpy(ctx, 0, -45, 18, 11, 12, 0.35, rnd);
    ctx.fill();
    const cg = ctx.createRadialGradient(-6, -50, 1, 0, -45, 18);
    cg.addColorStop(0, '#8fd06a');
    cg.addColorStop(0.55, '#3f8a3a');
    cg.addColorStop(1, '#24502a');
    ctx.fillStyle = cg;
    lumpy(ctx, -1, -46, 16, 9.5, 11, 0.3, rnd);
    ctx.fill();
  });
}

function paintCrown(): Sprite {
  return paintSprite(26, 20, 13, 18, (ctx) => {
    const g = ctx.createLinearGradient(0, 2, 0, 18);
    g.addColorStop(0, '#fff2b0');
    g.addColorStop(0.45, '#e8b84a');
    g.addColorStop(1, '#8a5a18');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(3, 17);
    ctx.lineTo(2, 6);
    ctx.lineTo(7.5, 10.5);
    ctx.lineTo(13, 2.5);
    ctx.lineTo(18.5, 10.5);
    ctx.lineTo(24, 6);
    ctx.lineTo(23, 17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,6,0.8)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = '#c8902a';
    ctx.fillRect(3, 14, 20, 3);
    for (const [x, y, c] of [[2, 5.5, '#ffffff'], [13, 2, '#ffffff'], [24, 5.5, '#ffffff'], [8, 15.5, '#ff3a5a'], [13, 15.5, '#3affc8'], [18, 15.5, '#5a8aff']] as const) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, c === '#ffffff' ? 1.3 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Lazily builds and caches every procedural sprite. */
export class SpriteCache {
  private readonly enemies = new Map<EnemyKind, EnemySpriteSet>();
  private readonly towers = new Map<string, Sprite>();
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private readonly statuses = new Map<string, Sprite | null>();
  private readonly urls = new Map<string, string>();
  private keepSprite: Sprite | null = null;
  private wardenSprite: Sprite | null = null;
  private treantSprite: Sprite | null = null;
  private crownSprite: Sprite | null = null;

  enemy(kind: EnemyKind): EnemySpriteSet {
    let s = this.enemies.get(kind);
    if (s) return s;
    const frames: Sprite[] = [];
    for (let i = 0; i < WALK_FRAMES; i++) frames.push(edged(paintEnemyFrame(kind, i)));
    s = {
      frames,
      flash: frames.map((f) => tinted(f, '#ffffff', 0.85)),
      frozen: frames.map((f) => tinted(f, '#9fe6ff', 0.65)),
      alpha: ENEMY_LOOKS[kind].alpha ?? 1,
    };
    this.enemies.set(kind, s);
    return s;
  }

  tower(kind: TowerKind, tier: number, a: number, b: number): Sprite {
    const key = `${kind}:${tier}:${a}:${b}`;
    let c = this.towers.get(key);
    if (!c) {
      c = drawTowerSprite(kind, tier, a, b);
      this.towers.set(key, c);
    }
    return c;
  }

  /** Soft radial glow texture, drawn with 'lighter' compositing. */
  glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) {
      const [c, ctx] = makeCanvas(64, 64);
      glowBlob(ctx, 32, 32, 32, color, 1);
      g = c;
      this.glows.set(color, g);
    }
    return g;
  }

  status(name: string): Sprite | null {
    if (!this.statuses.has(name)) this.statuses.set(name, paintStatusIcon(name));
    return this.statuses.get(name) ?? null;
  }

  guardian(big: boolean): Sprite {
    if (big) return (this.treantSprite ??= paintTreant());
    return (this.wardenSprite ??= paintWarden());
  }

  crown(): Sprite {
    return (this.crownSprite ??= paintCrown());
  }

  keep(): Sprite {
    return (this.keepSprite ??= paintKeep());
  }

  /** Data URL of a sprite for DOM images (HUD, inspector, codex). */
  iconUrl(key: string, make: () => HTMLCanvasElement): string {
    let u = this.urls.get(key);
    if (!u) {
      u = make().toDataURL();
      this.urls.set(key, u);
    }
    return u;
  }

  towerIcon(kind: TowerKind, tier = 1, a = 0, b = 0): string {
    return this.iconUrl(`t:${kind}:${tier}:${a}:${b}`, () => this.tower(kind, tier, a, b).canvas);
  }

  enemyIcon(kind: EnemyKind): string {
    return this.iconUrl(`e:${kind}`, () => (this.enemy(kind).frames[1] as Sprite).canvas);
  }

  statusIcon(name: string): string {
    return this.iconUrl(`s:${name}`, () => this.status(name)?.canvas ?? makeCanvas(1, 1)[0]);
  }

  crownIcon(): string {
    return this.iconUrl('crown', () => this.crown().canvas);
  }
}

export const sprites = new SpriteCache();
