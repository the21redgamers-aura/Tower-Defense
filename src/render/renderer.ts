import { TOWERS } from '../data/towers';
import { COLS, ROWS, TILE, WORLD_H, WORLD_W } from '../engine/constants';
import type { Blocker, Enemy, Projectile, Tower, Zone } from '../engine/entities';
import { bestNeighbor } from '../engine/flowfield';
import { towerRange } from '../engine/towers';
import type { World } from '../engine/world';
import type { TowerKind, Vec } from '../types';
import { Effects } from './effects';
import { ENEMY_ART } from './enemyArt';
import { sprites } from './sprites';
import { ART_TILE, BIOMES, animatedTiles, bakeTerrain, type AnimatedTile, type BiomePalette } from './tileset';

export interface Ghost {
  kind: TowerKind;
  tx: number;
  ty: number;
  ok: boolean;
  reason: string;
}

export interface ViewState {
  ghost: Ghost | null;
  selected: Tower | null;
  hoverTower: Tower | null;
  showWisps: boolean;
}

interface Drawable {
  y: number;
  kind: 0 | 1 | 2;
  ref: Tower | Enemy | Blocker;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Canvas renderer: DPR-aware, integer-scaled when possible, pixel-crisp. */
export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly effects = new Effects();
  scale = 1;
  private terrain: HTMLCanvasElement | null = null;
  private anim: AnimatedTile[] = [];
  private pal: BiomePalette = BIOMES.meadow;
  private wispPaths: Vec[][] = [];
  private wispVersion = -1;
  private time = 0;
  private readonly drawables: Drawable[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D not available');
    this.ctx = ctx;
  }

  setWorld(w: World): void {
    this.terrain = bakeTerrain(w.grid, w.map.biome);
    this.anim = animatedTiles(w.grid);
    this.pal = BIOMES[w.map.biome];
    this.wispVersion = -1;
    this.effects.clear();
  }

  /** Fits the canvas into a CSS box, preferring integer device-pixel scales. */
  resize(cssW: number, cssH: number): void {
    const dpr = Math.max(1, Math.min(3, globalThis.devicePixelRatio || 1));
    const fit = Math.max(0.1, Math.min(cssW / WORLD_W, cssH / WORLD_H));
    let s = fit * dpr;
    if (s >= 2) s = Math.floor(s);
    this.scale = s;
    this.canvas.width = Math.round(WORLD_W * s);
    this.canvas.height = Math.round(WORLD_H * s);
    this.canvas.style.width = `${this.canvas.width / dpr}px`;
    this.canvas.style.height = `${this.canvas.height / dpr}px`;
  }

  /** Maps a pointer event to world pixels. */
  toWorld(clientX: number, clientY: number): Vec {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * WORLD_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * WORLD_H,
    };
  }

  private rebuildWisps(w: World): void {
    this.wispVersion = w.fieldVersion;
    const paths: Vec[][] = w.routes.map((r) => r.pts.map((p) => ({ x: p.x, y: p.y })));
    if (w.hasFlow) {
      for (const p of w.portalTiles) {
        const path: Vec[] = [];
        let cur = p;
        for (let i = 0; i < 300; i++) {
          const x = cur % COLS;
          const y = Math.floor(cur / COLS);
          path.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });
          if ((w.field[cur] as number) <= 0) break;
          const n = bestNeighbor(w.grid, w.field, x, y);
          if (n < 0) break;
          cur = n;
        }
        paths.push(path);
      }
    }
    this.wispPaths = paths;
  }

  draw(w: World, alpha: number, view: ViewState, dt: number): void {
    this.time += dt;
    this.effects.update(dt);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0b0a12';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const sh = this.effects.shake;
    const ox = sh > 0 ? (Math.random() - 0.5) * sh : 0;
    const oy = sh > 0 ? (Math.random() - 0.5) * sh : 0;
    ctx.setTransform(this.scale, 0, 0, this.scale, ox * this.scale, oy * this.scale);

    if (this.terrain) ctx.drawImage(this.terrain, 0, 0, COLS * ART_TILE, ROWS * ART_TILE, 0, 0, WORLD_W, WORLD_H);
    this.drawAnimatedTiles(ctx);
    if (view.showWisps) {
      if (this.wispVersion !== w.fieldVersion) this.rebuildWisps(w);
      this.drawWisps(ctx);
    }
    for (const z of w.zones.active) if (z.active) this.drawZone(ctx, z);

    const ringTower = view.selected ?? view.hoverTower;
    if (ringTower && !ringTower.sold) this.drawRange(ctx, ringTower.x, ringTower.y, towerRange(w, ringTower), '#ffffff');
    if (view.ghost) this.drawGhost(ctx, w, view.ghost);

    // y-sorted entities
    const list = this.drawables;
    list.length = 0;
    for (const t of w.towers) list.push({ y: t.y + 12, kind: 0, ref: t });
    for (const e of w.enemies) if (e.alive && !e.flying) list.push({ y: lerp(e.py, e.y, alpha), kind: 1, ref: e });
    for (const b of w.blockers) if (b.alive) list.push({ y: b.y, kind: 2, ref: b });
    list.sort((a, b) => a.y - b.y);
    for (const d of list) {
      if (d.kind === 0) this.drawTower(ctx, w, d.ref as Tower, d.ref === view.selected);
      else if (d.kind === 1) this.drawEnemy(ctx, d.ref as Enemy, alpha);
      else this.drawBlocker(ctx, d.ref as Blocker);
    }
    for (const e of w.enemies) if (e.alive && e.flying) this.drawEnemy(ctx, e, alpha);
    for (const p of w.projectiles.active) if (p.active) this.drawProjectile(ctx, p, alpha);

    this.effects.drawWorld(ctx);
    this.drawLighting(ctx, w);
    this.effects.drawText(ctx);
    this.effects.drawFlash(ctx);
  }

  private drawAnimatedTiles(ctx: CanvasRenderingContext2D): void {
    const t = this.time;
    for (const a of this.anim) {
      const x = a.x * TILE;
      const y = a.y * TILE;
      if (a.kind === 'water') {
        const f = Math.floor(t * 3 + a.x + a.y) % 4;
        ctx.fillStyle = this.pal.waterLight;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(x + 4 + f * 4, y + 8 + ((a.x + f) % 3) * 6, 8, 2);
        ctx.fillRect(x + 18 - f * 2, y + 20 - (f % 2) * 6, 6, 2);
        ctx.globalAlpha = 1;
      } else if (a.kind === 'lava') {
        const p = 0.5 + 0.5 * Math.sin(t * 2 + a.x * 1.7 + a.y);
        ctx.globalAlpha = 0.35 + p * 0.45;
        ctx.fillStyle = this.pal.lava;
        ctx.fillRect(x + 4, y + 6, 10, 2);
        ctx.fillRect(x + 16, y + 18, 12, 2);
        ctx.fillRect(x + 8, y + 26, 6, 2);
        ctx.globalAlpha = 1;
      } else if (a.kind === 'portal') {
        const cx = x + TILE / 2;
        const cy = y + TILE / 2;
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = i === 1 ? '#c070ff' : '#7a30c0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const ang = t * (2 + i) + i * 2;
          ctx.arc(cx, cy, 6 + i * 4, ang, ang + Math.PI * 1.2);
          ctx.stroke();
        }
      } else if (a.kind === 'fountain') {
        const f = Math.floor(t * 6) % 3;
        ctx.fillStyle = '#d8f4ff';
        ctx.fillRect(x + 8 + f * 2, y + 6 - f, 2, 2);
        ctx.fillRect(x + 20 - f * 2, y + 8 - f, 2, 2);
      }
    }
  }

  private drawWisps(ctx: CanvasRenderingContext2D): void {
    ctx.globalCompositeOperation = 'lighter';
    const glow = sprites.glow('#b48cff');
    for (const path of this.wispPaths) {
      if (path.length < 2) continue;
      let total = 0;
      const seg: number[] = [0];
      for (let i = 1; i < path.length; i++) {
        total += Math.hypot((path[i] as Vec).x - (path[i - 1] as Vec).x, (path[i] as Vec).y - (path[i - 1] as Vec).y);
        seg.push(total);
      }
      if (total <= 0) continue;
      const count = Math.max(2, Math.floor(total / 90));
      for (let k = 0; k < count; k++) {
        const d = (this.time * 70 + (k * total) / count) % total;
        let i = 1;
        while (i < seg.length - 1 && (seg[i] as number) < d) i++;
        const a = path[i - 1] as Vec;
        const b = path[i] as Vec;
        const span = (seg[i] as number) - (seg[i - 1] as number) || 1;
        const u = (d - (seg[i - 1] as number)) / span;
        const x = a.x + (b.x - a.x) * u;
        const y = a.y + (b.y - a.y) * u;
        ctx.globalAlpha = 0.55;
        ctx.drawImage(glow, x - 8, y - 8, 16, 16);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawZone(ctx: CanvasRenderingContext2D, z: Zone): void {
    const fade = Math.min(1, (z.dur - z.t) * 2);
    if (z.kind === 'fire') {
      ctx.globalAlpha = 0.28 * fade;
      ctx.fillStyle = '#ff5a1a';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = fade;
      for (let i = 0; i < 6; i++) {
        const a = i + this.time * 3;
        ctx.fillStyle = i % 2 ? '#ffd23a' : '#ff7a1a';
        ctx.fillRect(z.x + Math.cos(a) * z.r * 0.6, z.y + Math.sin(a * 1.3) * z.r * 0.5 - (this.time * 20 + i * 5) % 8, 2, 2);
      }
    } else {
      ctx.globalAlpha = 0.3 * fade;
      ctx.fillStyle = '#7ad04a';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6 * fade;
      ctx.fillStyle = '#c8ff8a';
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + this.time;
        ctx.fillRect(z.x + Math.cos(a) * z.r * 0.5, z.y + Math.sin(a) * z.r * 0.4, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawRange(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -this.time * 10;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  private drawGhost(ctx: CanvasRenderingContext2D, w: World, g: Ghost): void {
    const x = g.tx * TILE;
    const y = g.ty * TILE;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = g.ok ? '#40ff70' : '#ff3040';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g.ok ? '#80ffa0' : '#ff6070';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    const def = TOWERS[g.kind];
    const high = w.grid.inBounds(g.tx, g.ty) && w.grid.kind(g.tx, g.ty) === 'high';
    const range = def.base.range * w.mods.range * (high ? 1.15 : 1);
    this.drawRange(ctx, x + TILE / 2, y + TILE / 2, range, g.ok ? '#ffffff' : '#ff6070');
    const spr = sprites.tower(g.kind, 1, 0, 0);
    ctx.globalAlpha = 0.6;
    ctx.drawImage(spr, x + TILE / 2 - spr.width, y + TILE - spr.height * 2 + 2, spr.width * 2, spr.height * 2);
    ctx.globalAlpha = 1;
    if (!g.ok && g.reason) {
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const tx = Math.min(WORLD_W - 70, Math.max(70, x + TILE / 2));
      const ty = Math.max(14, y - 34);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#120810';
      ctx.strokeText(g.reason, tx, ty);
      ctx.fillStyle = '#ff7080';
      ctx.fillText(g.reason, tx, ty);
    }
  }

  private drawTower(ctx: CanvasRenderingContext2D, w: World, t: Tower, selected: boolean): void {
    const spr = sprites.tower(t.kind, t.tier, t.pathA, t.pathB);
    const sw = spr.width * 2;
    const sh = spr.height * 2;
    const bx = t.x - sw / 2;
    const by = t.ty * TILE + TILE - sh + 2 + (t.fireAnim > 0 ? 1 : 0);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(t.x, t.ty * TILE + TILE - 4, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (t.champion) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + pulse * 0.25;
      const g = sprites.glow('#ffd23a');
      ctx.drawImage(g, t.x - 34, t.y - 30, 68, 68);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    if (selected) {
      ctx.strokeStyle = '#ffe98a';
      ctx.lineWidth = 1;
      ctx.strokeRect(t.tx * TILE + 0.5, t.ty * TILE + 0.5, TILE - 1, TILE - 1);
    }
    ctx.drawImage(spr, bx, by, sw, sh);
    if (t.stunT > 0) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#8a90a0';
      ctx.fillRect(bx + 4, by + 4, sw - 8, sh - 8);
      ctx.globalAlpha = 1;
      const stun = sprites.status('stun');
      if (stun) {
        const a = this.time * 5;
        ctx.drawImage(stun, t.x + Math.cos(a) * 10 - 4, by + 2 + Math.sin(a) * 3, 8, 8);
      }
    }
    if (t.champion) {
      const crown = sprites.crown();
      const bob = Math.sin(this.time * 4) * 1.5;
      ctx.drawImage(crown, t.x - crown.width, by - 12 + bob, crown.width * 2, crown.height * 2);
      ctx.font = 'bold 8px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1a1206';
      ctx.strokeText(String(t.champion.level), t.x + 16, by - 4);
      ctx.fillStyle = '#ffe98a';
      ctx.fillText(String(t.champion.level), t.x + 16, by - 4);
    }
    if (t.haste > 1 || w.elixirT > 0) {
      ctx.fillStyle = '#3affc8';
      ctx.fillRect(t.x - 14, t.ty * TILE + TILE - 4, 3, 3);
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const set = sprites.enemy(e.kind);
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha);
    const scale = e.def.scale * (e.elite ? 1.2 : 1);
    const frames = e.facing < 0 ? set.framesL : set.frames;
    const fi = e.flying ? Math.floor(this.time * 6 + e.id) % frames.length : Math.floor(e.anim * 5) % frames.length;
    const img = frames[fi] as HTMLCanvasElement;
    const w = img.width * scale;
    const h = img.height * scale;
    const lift = e.flying ? 16 + Math.sin(this.time * 4 + e.id) * 2 : 0;
    const feet = y + e.radius * 0.7;
    // shadow
    ctx.globalAlpha = e.flying ? 0.25 : 0.3;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(x, feet, w * 0.32, Math.max(2, w * 0.1), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const dx = x - w / 2;
    const dy = feet - h - lift;
    if (e.elite || e.boss) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.45;
      ctx.drawImage(sprites.glow(e.boss ? '#ff3050' : '#ffd23a'), x - w * 0.7, dy + h / 2 - w * 0.7, w * 1.4, w * 1.4);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    const baseAlpha = ENEMY_ART[e.kind].alpha ?? 1;
    ctx.globalAlpha = e.phaseT > 0 ? 0.4 : baseAlpha;
    ctx.drawImage(img, dx, dy, w, h);
    if (e.frozenT > 0) {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(e.facing < 0 ? set.frozenL : set.frozen, dx, dy, w, h);
    } else if (e.slowT > 0) {
      ctx.globalAlpha = 0.25;
      ctx.drawImage(e.facing < 0 ? set.frozenL : set.frozen, dx, dy, w, h);
    }
    if (e.hitFlash > 0) {
      ctx.globalAlpha = 0.75;
      ctx.drawImage(e.facing < 0 ? set.flashL : set.flash, dx, dy, w, h);
    }
    ctx.globalAlpha = 1;
    if (e.shield > 0) {
      ctx.strokeStyle = '#cfe8ff';
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, dy + h / 2, w * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // health bar
    const top = dy - 3;
    if (e.hp < e.maxHp || e.shield > 0) {
      const bw = Math.max(14, Math.min(40, w * 0.8));
      const f = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#120810';
      ctx.fillRect(x - bw / 2 - 1, top - 1, bw + 2, 4);
      ctx.fillStyle = f > 0.6 ? '#4ade5a' : f > 0.3 ? '#f2c83a' : '#ef4444';
      ctx.fillRect(x - bw / 2, top, bw * f, 2);
      if (e.shield > 0) {
        ctx.fillStyle = '#cfe8ff';
        ctx.fillRect(x - bw / 2, top + 2, bw * Math.min(1, e.shield / (e.maxHp * 0.15)), 1);
      }
    }
    // status icons
    let ix = 0;
    const icons: string[] = [];
    if (e.poisonStacks > 0) icons.push('poison');
    if (e.burnT > 0) icons.push('burn');
    if (e.frozenT > 0) icons.push('freeze');
    else if (e.slowT > 0) icons.push('chill');
    if (e.shred > 0) icons.push('shred');
    if (e.stunT > 0) icons.push('stun');
    if (e.vuln > 0) icons.push('vuln');
    const startX = x - (icons.length * 8) / 2;
    for (const name of icons) {
      const s = sprites.status(name);
      if (s) ctx.drawImage(s, startX + ix * 8, top - 9, 7, 7);
      ix++;
    }
  }

  private drawBlocker(ctx: CanvasRenderingContext2D, b: Blocker): void {
    const spr = sprites.guardian(b.big);
    const s = b.big ? 3 : 2;
    const w = spr.width * s;
    const h = spr.height * s;
    const bob = Math.sin(b.anim * 6) * (b.engaged.length > 0 ? 1.5 : 0.5);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, w * 0.35, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(spr, b.x - w / 2, b.y + 6 - h + bob, w, h);
    if (b.hp < b.maxHp) {
      const bw = b.big ? 30 : 16;
      const f = Math.max(0, b.hp / b.maxHp);
      ctx.fillStyle = '#120810';
      ctx.fillRect(b.x - bw / 2 - 1, b.y + 4 - h - 4, bw + 2, 4);
      ctx.fillStyle = '#7fd05f';
      ctx.fillRect(b.x - bw / 2, b.y + 4 - h - 3, bw * f, 2);
    }
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, alpha: number): void {
    const x = lerp(p.px, p.x, alpha);
    const y = lerp(p.py, p.y, alpha);
    switch (p.kind) {
      case 'arrow': {
        const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
        ctx.strokeStyle = p.crit ? '#ffd23a' : '#f4e7b0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(ang) * 8, y - Math.sin(ang) * 8);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = '#e8e8f0';
        ctx.fillRect(x - 1, y - 1, 2, 2);
        break;
      }
      case 'thorn':
        ctx.fillStyle = '#7fd04a';
        ctx.fillRect(x - 2, y - 2, 4, 4);
        ctx.fillStyle = '#2a6a1a';
        ctx.fillRect(x - 1, y - 1, 2, 2);
        break;
      case 'shell':
      case 'bomblet': {
        const r = p.kind === 'shell' ? 4 : 2.5;
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#000000';
        ctx.fillRect(x - r, y - 1, r * 2, 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#2a2a30';
        ctx.beginPath();
        ctx.arc(x, y - p.z, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9a2a';
        ctx.fillRect(x - 1, y - p.z - r - 1, 2, 2);
        break;
      }
      case 'flask': {
        const col = p.stats.hasteAura > 0 ? '#3affc8' : p.stats.vulnAmt > 0 ? '#ff4a1a' : '#ff9a2a';
        ctx.fillStyle = '#bfe9ff';
        ctx.fillRect(x - 3, y - p.z - 4, 6, 6);
        ctx.fillStyle = col;
        ctx.fillRect(x - 2, y - p.z - 2, 4, 3);
        break;
      }
      case 'starfall':
        ctx.strokeStyle = '#fff6a0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 26);
        ctx.lineTo(x, y);
        ctx.stroke();
        break;
      case 'meteor':
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd23a';
        ctx.beginPath();
        ctx.arc(x - 2, y - 2, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
  }

  private drawLighting(ctx: CanvasRenderingContext2D, w: World): void {
    const dark = this.pal.darkness;
    if (dark > 0) {
      ctx.globalAlpha = dark;
      ctx.fillStyle = '#06040e';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 2);
    ctx.globalAlpha = 0.5 * pulse;
    ctx.drawImage(sprites.glow('#7fe0ff'), w.keepX - 40, w.keepY - 60, 80, 80);
    for (const a of this.anim) {
      if (a.kind === 'lava') {
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.time * 2 + a.x);
        ctx.drawImage(sprites.glow('#ff6a1a'), a.x * TILE - 12, a.y * TILE - 12, 56, 56);
      } else if (a.kind === 'portal') {
        ctx.globalAlpha = 0.5;
        ctx.drawImage(sprites.glow('#b050ff'), a.x * TILE - 16, a.y * TILE - 16, 64, 64);
      }
    }
    for (const p of w.projectiles.active) {
      if (!p.active) continue;
      if (p.kind === 'meteor' || p.kind === 'starfall' || p.kind === 'flask') {
        ctx.globalAlpha = 0.6;
        const s = p.kind === 'meteor' ? 70 : 20;
        ctx.drawImage(sprites.glow(p.kind === 'starfall' ? '#fff6a0' : '#ff9a2a'), p.x - s / 2, p.y - p.z - s / 2, s, s);
      }
    }
    if (dark > 0.1) {
      ctx.globalAlpha = 0.35;
      for (const t of w.towers) ctx.drawImage(sprites.glow(this.pal.ambient), t.x - 30, t.y - 34, 60, 60);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
