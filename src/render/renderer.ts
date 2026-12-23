import { TOWERS } from '../data/towers';
import { COLS, TILE, WORLD_H, WORLD_W } from '../engine/constants';
import type { Grid } from '../engine/grid';
import type { Blocker, Enemy, Projectile, Tower, Zone } from '../engine/entities';
import { bestNeighbor } from '../engine/flowfield';
import { SHRINE_CHARGE_TIME, type Shrine } from '../engine/shrines';
import { WIND_UP } from '../engine/telegraph';
import { towerRange } from '../engine/towers';
import type { World } from '../engine/world';
import { vetRank } from '../engine/veteran';
import type { Biome, TowerKind, Vec } from '../types';
import { Effects } from './effects';
import { KeepFx } from './keepStates';
import { Juice } from './juice';
import { drawSprite, softShadow, type Sprite } from './paint';
import { sprites } from './sprites';
import { BIOMES, animatedTiles, bakeTerrain, type AnimatedTile, type BiomePalette } from './tileset';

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
  /** Advisor marker: a tile or tower to point at. */
  hint?: { x: number; y: number; r: number } | null;
}

interface Drawable {
  y: number;
  kind: 0 | 1 | 2 | 3;
  ref: Tower | Enemy | Blocker | null;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const TAU = Math.PI * 2;
export const UI_FONT = '"Alegreya Sans", "Segoe UI", sans-serif';
export const TITLE_FONT = 'Cinzel, Georgia, serif';

/** Ground point of a tower inside its tile. */
const towerGround = (t: { ty: number }): number => t.ty * TILE + TILE - 7;

/** Canvas renderer: DPR-aware, smoothly scaled, painted sprites with soft lighting. */
/** Enemies are drawn a little larger than their hit radius so they read clearly next to towers. */
const enemyScale = (e: Enemy): number => (e.boss ? 1.1 : 1.3) * (e.elite ? 1.15 : 1) * (e.gilded ? 1.12 : 1);

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly effects = new Effects();
  readonly juice = new Juice(this.effects);
  scale = 1;
  private terrain: HTMLCanvasElement | null = null;

  /** The baked ground image (null until the first frame), used to fill the letterbox. */
  get terrainImage(): HTMLCanvasElement | null {
    return this.terrain;
  }
  private terrainK = 0;
  private grid: Grid | null = null;
  private biome: Biome = 'meadow';
  private anim: AnimatedTile[] = [];
  private pal: BiomePalette = BIOMES.meadow;
  private keepPos: Vec | null = null;
  private wispPaths: Vec[][] = [];
  private wispVersion = -1;
  private time = 0;
  private readonly drawables: Drawable[] = [];
  private readonly keepFx = new KeepFx();

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D not available');
    this.ctx = ctx;
  }

  setWorld(w: World): void {
    this.grid = w.grid;
    this.biome = w.map.biome;
    this.terrain = null;
    this.terrainK = 0;
    this.anim = animatedTiles(w.grid);
    this.pal = BIOMES[w.map.biome];
    const [kx, ky] = w.map.keep;
    this.keepPos = { x: (kx + 1) * TILE, y: (ky + 2) * TILE - 6 };
    this.wispVersion = -1;
    this.keepFx.reset();
    this.effects.clear();
    this.juice.clear();
    this.ensureTerrain();
  }

  private ensureTerrain(): void {
    if (!this.grid) return;
    const K = this.scale > 2.4 ? 3 : 2;
    if (this.terrain && this.terrainK >= K) return;
    this.terrain = bakeTerrain(this.grid, this.biome, K);
    this.terrainK = K;
  }

  /** Fits the canvas into a CSS box at full device resolution. */
  resize(cssW: number, cssH: number): void {
    const dpr = Math.max(1, Math.min(3, globalThis.devicePixelRatio || 1));
    const fit = Math.max(0.1, Math.min(cssW / WORLD_W, cssH / WORLD_H));
    const s = fit * dpr;
    this.scale = s;
    this.canvas.width = Math.round(WORLD_W * s);
    this.canvas.height = Math.round(WORLD_H * s);
    this.canvas.style.width = `${Math.round(WORLD_W * fit)}px`;
    this.canvas.style.height = `${Math.round(WORLD_H * fit)}px`;
    this.ensureTerrain();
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
    this.keepFx.update(w, dt);
    this.juice.update(dt, w);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#0b0a10';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const sh = this.effects.shake;
    const ox = sh > 0 ? (Math.random() - 0.5) * sh : 0;
    const oy = sh > 0 ? (Math.random() - 0.5) * sh : 0;
    ctx.setTransform(this.scale, 0, 0, this.scale, ox * this.scale, oy * this.scale);

    if (this.terrain) ctx.drawImage(this.terrain, 0, 0, WORLD_W, WORLD_H);
    this.drawAnimatedTiles(ctx);
    if (view.showWisps) {
      if (this.wispVersion !== w.fieldVersion) this.rebuildWisps(w);
      this.drawWisps(ctx);
    }
    for (const z of w.zones.active) if (z.active) this.drawZone(ctx, z);
    this.juice.drawGround(ctx);
    for (const sh of w.shrines.list) this.drawShrine(ctx, sh);
    for (const e of w.enemies) if (e.alive && e.windT > 0) this.drawWindUp(ctx, e, alpha);
    for (const e of w.enemies) if (e.alive && e.kind === 'lanternbearer') this.drawLanternPool(ctx, e, alpha);

    const ringTower = view.selected ?? view.hoverTower;
    if (ringTower && !ringTower.sold) this.drawRange(ctx, ringTower.x, ringTower.y, towerRange(w, ringTower), true);
    if (view.selected && !view.selected.sold) this.drawSelection(ctx, view.selected);
    if (view.ghost) this.drawGhostBase(ctx, w, view.ghost);

    // y-sorted world
    const list = this.drawables;
    list.length = 0;
    for (const t of w.towers) list.push({ y: towerGround(t), kind: 0, ref: t });
    for (const e of w.enemies) if (e.alive && !e.flying) list.push({ y: lerp(e.py, e.y, alpha) + e.radius * 0.7, kind: 1, ref: e });
    for (const b of w.blockers) if (b.alive) list.push({ y: b.y + 4, kind: 2, ref: b });
    if (this.keepPos) list.push({ y: this.keepPos.y, kind: 3, ref: null });
    list.sort((a, b) => a.y - b.y);
    for (const d of list) {
      if (d.kind === 0) this.drawTower(ctx, w, d.ref as Tower);
      else if (d.kind === 1) this.drawEnemy(ctx, d.ref as Enemy, alpha);
      else if (d.kind === 2) this.drawBlocker(ctx, d.ref as Blocker);
      else this.drawKeep(ctx);
    }
    if (view.ghost) this.drawGhostTower(ctx, view.ghost);
    for (const e of w.enemies) if (e.alive && e.flying) this.drawEnemy(ctx, e, alpha);
    for (const p of w.projectiles.active) if (p.active) this.drawProjectile(ctx, p, alpha);

    this.juice.drawWorld(ctx);
    this.effects.drawWorld(ctx);
    this.drawLighting(ctx, w);
    this.drawShelter(ctx, w, alpha);
    for (const e of w.enemies) if (e.alive) this.drawEnemyUi(ctx, e, alpha);
    if (view.hint) this.drawHint(ctx, view.hint);
    if (view.ghost && !view.ghost.ok && view.ghost.reason) this.drawGhostReason(ctx, view.ghost);
    this.effects.drawText(ctx);
    if (w.shrines.slowT > 0) this.drawHush(ctx, w.shrines.slowT);
    this.juice.drawText(ctx);
    this.effects.drawFlash(ctx);
    this.juice.drawOverlay(ctx, w);
  }

  /** A Moon Shrine: a small stone plinth holding a crescent crystal, ringed by its charge. */
  private drawShrine(ctx: CanvasRenderingContext2D, s: Shrine): void {
    const f = Math.min(1, s.charge / SHRINE_CHARGE_TIME);
    const ready = f >= 1;
    const t = this.time;
    softShadow(ctx, s.x, s.y + 9, 12, 4, 0.45);
    // plinth
    ctx.fillStyle = '#5d5a66';
    ctx.strokeStyle = '#1b120e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(s.x - 10, s.y + 1, 20, 8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7d7a88';
    ctx.beginPath();
    ctx.roundRect(s.x - 7, s.y - 4, 14, 6, 1.5);
    ctx.fill();
    ctx.stroke();
    // a pale pool of moonlight on the ground
    ctx.fillStyle = `rgba(190,215,255,${0.08 + f * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 5, 16, 6, 0, 0, TAU);
    ctx.fill();
    // crescent crystal, floating above the plinth
    const bob = Math.sin(t * (ready ? 3 : 1.2)) * (ready ? 2 : 0.8);
    const cy = s.y - 15 + bob;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ready ? 0.75 + 0.2 * Math.sin(t * 4) : 0.15 + f * 0.3;
    ctx.drawImage(sprites.glow('#9fc8ff'), s.x - 24, cy - 24, 48, 48);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = ready ? '#f2f8ff' : '#a9b8d8';
    ctx.beginPath();
    ctx.arc(s.x, cy, 8, 0, TAU);
    ctx.arc(s.x + 3.4, cy - 2, 6.6, TAU, 0, true);
    ctx.fill();
    ctx.strokeStyle = '#1b120e';
    ctx.lineWidth = 1;
    ctx.stroke();
    // charge ring
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(10,12,24,0.55)';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 2, 17, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = ready ? '#dff0ff' : '#7aa6e8';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 2, 17, -Math.PI / 2, -Math.PI / 2 + TAU * f);
    ctx.stroke();
    if (ready) {
      const k = (t * 0.8) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#dff0ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 2, 17 + k * 14, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** A boss is winding up: a red ring shows exactly what will be hit, filling until it fires. */
  private drawWindUp(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha);
    const f = 1 - Math.max(0, e.windT) / WIND_UP;
    const r = e.windR;
    ctx.fillStyle = `rgba(255,40,70,${0.08 + f * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r * f, 0, TAU);
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -this.time * 30;
    ctx.strokeStyle = `rgba(255,90,110,${0.55 + 0.35 * Math.sin(this.time * 18)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** The Lantern Bearer's Gravelight: a sickly green pool marking who it is hurrying along. */
  private drawLanternPool(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha);
    const g = ctx.createRadialGradient(x, y, 4, x, y, 64);
    g.addColorStop(0, 'rgba(150,255,110,0.22)');
    g.addColorStop(1, 'rgba(150,255,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 64, 0, TAU);
    ctx.fill();
  }

  /** Lunar Hush: a cool moonlit wash over the whole field while it lasts. */
  private drawHush(ctx: CanvasRenderingContext2D, left: number): void {
    ctx.fillStyle = `rgba(120,160,255,${Math.min(1, left) * 0.12})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  /** A pulsing golden ring with a bobbing arrow over the spot the advisor recommends. */
  private drawHint(ctx: CanvasRenderingContext2D, hint: { x: number; y: number; r: number }): void {
    const t = this.time;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 + 0.25 * pulse;
    ctx.drawImage(sprites.glow('#ffd36a'), hint.x - hint.r * 1.6, hint.y - hint.r * 1.6, hint.r * 3.2, hint.r * 3.2);
    ctx.restore();
    ctx.strokeStyle = `rgba(255,220,120,${0.6 + 0.4 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -t * 12;
    ctx.beginPath();
    ctx.ellipse(hint.x, hint.y, hint.r, hint.r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const ay = hint.y - hint.r - 16 - Math.abs(Math.sin(t * 3.2)) * 6;
    ctx.fillStyle = '#ffd36a';
    ctx.strokeStyle = '#3a2408';
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(hint.x, ay + 10);
    ctx.lineTo(hint.x - 7, ay + 2);
    ctx.lineTo(hint.x - 3, ay + 2);
    ctx.lineTo(hint.x - 3, ay - 6);
    ctx.lineTo(hint.x + 3, ay - 6);
    ctx.lineTo(hint.x + 3, ay + 2);
    ctx.lineTo(hint.x + 7, ay + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ---------- terrain animation ----------

  private drawAnimatedTiles(ctx: CanvasRenderingContext2D): void {
    const t = this.time;
    for (const a of this.anim) {
      const x = a.x * TILE;
      const y = a.y * TILE;
      if (a.kind === 'water') {
        ctx.strokeStyle = '#d8eef2';
        ctx.lineWidth = 0.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 2; i++) {
          const ph = t * 0.6 + a.x * 1.7 + a.y * 2.3 + i * 3.1;
          const px = x + 6 + (Math.sin(ph) * 0.5 + 0.5) * 20;
          const py = y + 8 + i * 12 + Math.sin(ph * 1.3) * 2;
          ctx.globalAlpha = 0.05 + 0.1 * (Math.sin(ph * 2) * 0.5 + 0.5);
          ctx.beginPath();
          ctx.moveTo(px - 3, py);
          ctx.quadraticCurveTo(px, py - 0.6, px + 3, py);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (a.kind === 'portal') {
        const cx = x + TILE / 2;
        const cy = y + TILE / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          ctx.rotate(t * (0.8 + i * 0.5));
          const g = ctx.createLinearGradient(-12, 0, 12, 0);
          g.addColorStop(0, 'rgba(176,80,255,0)');
          g.addColorStop(1, 'rgba(210,150,255,0.8)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 5 + i * 3.5, 0, Math.PI * 1.3);
          ctx.stroke();
        }
        ctx.restore();
      } else if (a.kind === 'fountain') {
        ctx.fillStyle = 'rgba(220,248,255,0.8)';
        for (let i = 0; i < 2; i++) {
          const ph = (t * 1.4 + i * 0.5 + a.x) % 1;
          const dir = (a.x + a.y + i) % 2 ? 1 : -1;
          ctx.globalAlpha = 1 - ph;
          ctx.beginPath();
          ctx.arc(x + (a.x % 2 ? 0 : TILE) + dir * ph * 8, y + (a.y % 2 ? 0 : TILE) - 10 + ph * ph * 14 - ph * 8, 0.9, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  private drawWisps(ctx: CanvasRenderingContext2D): void {
    ctx.globalCompositeOperation = 'lighter';
    const glow = sprites.glow('#c8a8ff');
    for (const path of this.wispPaths) {
      if (path.length < 2) continue;
      let total = 0;
      const seg: number[] = [0];
      for (let i = 1; i < path.length; i++) {
        total += Math.hypot((path[i] as Vec).x - (path[i - 1] as Vec).x, (path[i] as Vec).y - (path[i - 1] as Vec).y);
        seg.push(total);
      }
      if (total <= 0) continue;
      const count = Math.max(2, Math.floor(total / 70));
      for (let k = 0; k < count; k++) {
        const d = (this.time * 60 + (k * total) / count) % total;
        let i = 1;
        while (i < seg.length - 1 && (seg[i] as number) < d) i++;
        const a = path[i - 1] as Vec;
        const b = path[i] as Vec;
        const span = (seg[i] as number) - (seg[i - 1] as number) || 1;
        const u = (d - (seg[i - 1] as number)) / span;
        const x = a.x + (b.x - a.x) * u;
        const y = a.y + (b.y - a.y) * u;
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 3 + k * 1.7);
        ctx.globalAlpha = 0.18 + 0.12 * pulse;
        ctx.drawImage(glow, x - 6, y - 6, 12, 12);
        ctx.globalAlpha = 0.35 + 0.25 * pulse;
        ctx.drawImage(glow, x - 1.5, y - 1.5, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawZone(ctx: CanvasRenderingContext2D, z: Zone): void {
    const fade = Math.min(1, (z.dur - z.t) * 2);
    const fire = z.kind === 'fire';
    const g = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r);
    g.addColorStop(0, fire ? 'rgba(255,120,30,0.45)' : 'rgba(150,220,80,0.4)');
    g.addColorStop(0.7, fire ? 'rgba(200,50,10,0.25)' : 'rgba(90,160,50,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = fade;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.r, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const glow = sprites.glow(fire ? '#ffa040' : '#c8ff8a');
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7 + this.time * (fire ? 1.5 : 0.6);
      const rise = fire ? (this.time * 14 + i * 5) % 10 : Math.sin(this.time + i) * 2;
      const px = z.x + Math.cos(a) * z.r * 0.55;
      const py = z.y + Math.sin(a * 1.3) * z.r * 0.4 - rise;
      ctx.globalAlpha = Math.max(0, fade * (fire ? 0.8 - rise / 14 : 0.5));
      ctx.drawImage(glow, px - 4, py - 4, 8, 8);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  private drawRange(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ok: boolean): void {
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, ok ? 'rgba(255,240,200,0)' : 'rgba(255,80,90,0)');
    g.addColorStop(1, ok ? 'rgba(255,240,200,0.16)' : 'rgba(255,80,90,0.2)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ok ? 'rgba(255,236,180,0.75)' : 'rgba(255,110,120,0.8)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -this.time * 8;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawSelection(ctx: CanvasRenderingContext2D, t: Tower): void {
    const gy = towerGround(t);
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 4);
    ctx.strokeStyle = `rgba(255,220,120,${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(t.x, gy, 17, 7, 0, 0, TAU);
    ctx.stroke();
  }

  private drawGhostBase(ctx: CanvasRenderingContext2D, w: World, g: Ghost): void {
    const x = g.tx * TILE;
    const y = g.ty * TILE;
    ctx.fillStyle = g.ok ? 'rgba(120,255,150,0.22)' : 'rgba(255,70,80,0.28)';
    ctx.strokeStyle = g.ok ? 'rgba(160,255,180,0.85)' : 'rgba(255,120,130,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3, 5);
    ctx.fill();
    ctx.stroke();
    const def = TOWERS[g.kind];
    const high = w.grid.inBounds(g.tx, g.ty) && w.grid.kind(g.tx, g.ty) === 'high';
    const range = def.base.range * w.mods.range * (high ? 1.15 : 1);
    this.drawRange(ctx, x + TILE / 2, y + TILE / 2, range, g.ok);
  }

  private drawGhostTower(ctx: CanvasRenderingContext2D, g: Ghost): void {
    ctx.globalAlpha = g.ok ? 0.72 : 0.45;
    drawSprite(ctx, sprites.tower(g.kind, 1, 0, 0), g.tx * TILE + TILE / 2, g.ty * TILE + TILE - 7);
    ctx.globalAlpha = 1;
  }

  private drawGhostReason(ctx: CanvasRenderingContext2D, g: Ghost): void {
    ctx.font = `700 10px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(g.reason).width + 14;
    const tx = Math.min(WORLD_W - tw / 2 - 4, Math.max(tw / 2 + 4, g.tx * TILE + TILE / 2));
    const ty = Math.max(12, g.ty * TILE - 46);
    ctx.fillStyle = 'rgba(28,10,14,0.88)';
    ctx.strokeStyle = 'rgba(255,110,120,0.7)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(tx - tw / 2, ty - 8, tw, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffc8cc';
    ctx.fillText(g.reason, tx, ty + 0.5);
  }

  // ---------- entities ----------

  private drawKeep(ctx: CanvasRenderingContext2D): void {
    const k = this.keepPos;
    if (!k) return;
    const [jx, jy] = this.keepFx.offset();
    drawSprite(ctx, this.keepFx.sprite(sprites.keep()), k.x + jx, k.y + jy);
    this.keepFx.drawCrystalShade(ctx, k.x + jx, k.y + jy);
    this.keepFx.drawSmoke(ctx, k.x + jx, k.y + jy);
  }

  private drawTower(ctx: CanvasRenderingContext2D, w: World, t: Tower): void {
    const spr = sprites.tower(t.kind, t.tier, t.pathA, t.pathB);
    const gy = towerGround(t);
    const recoil = t.fireAnim > 0 ? 0.8 : 0;
    if (t.champion) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + pulse * 0.2;
      ctx.drawImage(sprites.glow('#ffd86a'), t.x - 36, gy - 50, 72, 72);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    const jt = this.juice.towerXform(t);
    if (jt.sx !== 1 || jt.sy !== 1 || jt.oy !== 0) {
      ctx.save();
      ctx.translate(t.x, gy + recoil + jt.oy);
      ctx.scale(jt.sx, jt.sy);
      drawSprite(ctx, spr, 0, 0);
      ctx.restore();
    } else drawSprite(ctx, spr, t.x, gy + recoil);
    if (t.drenchT > 0) this.drawDrench(ctx, t.x, gy, t.drenchT);
    if (t.stunT > 0) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#6a7080';
      ctx.beginPath();
      ctx.ellipse(t.x, gy - 24, 16, 30, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      const stun = sprites.status('stun');
      if (stun) {
        const a = this.time * 5;
        drawSprite(ctx, stun, t.x + Math.cos(a) * 10, gy - 58 + Math.sin(a) * 3, 0.9);
      }
    }
    if (t.champion) {
      const bob = Math.sin(this.time * 3) * 1.5;
      const top = gy - 70 + bob;
      drawSprite(ctx, sprites.crown(), t.x, top, 0.7);
      ctx.font = `800 9px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(30,20,6,0.9)';
      ctx.beginPath();
      ctx.arc(t.x + 12, top - 4, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(String(t.champion.level), t.x + 12, top - 3.5);
    }
    const rank = vetRank(t);
    if (rank > 0) this.drawVeteran(ctx, t.x, gy + 5, rank);
    if (t.haste > 1 || w.elixirT > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(this.time * 5 + t.id);
      ctx.drawImage(sprites.glow('#3affc8'), t.x - 16, gy - 4, 8, 8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  /** Bastion Beetle: one violet pip per remaining shell plate, above the head. */
  /** Drenched tower: a sheen of seawater and falling drips. */
  private drawDrench(ctx: CanvasRenderingContext2D, x: number, gy: number, left: number): void {
    const fade = Math.min(1, left / 0.6);
    ctx.save();
    ctx.globalAlpha = 0.28 * fade;
    ctx.fillStyle = '#2a8aa8';
    ctx.beginPath();
    ctx.ellipse(x, gy - 24, 15, 29, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.85 * fade;
    ctx.fillStyle = '#9fe6f4';
    for (let k = 0; k < 4; k++) {
      const t = (this.time * 0.9 + k / 4) % 1;
      const dx = x - 9 + k * 6;
      const dy = gy - 46 + t * 42;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 2.6);
      ctx.quadraticCurveTo(dx + 1.6, dy, dx, dy + 1.3);
      ctx.quadraticCurveTo(dx - 1.6, dy, dx, dy - 2.6);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Vespera's Choir's Shelter: a bubble around her and a ghostly tether to every living Bell Echo. */
  private drawShelter(ctx: CanvasRenderingContext2D, w: World, alpha: number): void {
    const boss = w.enemies.find((e) => e.alive && e.kind === 'vespera' && e.sheltered);
    if (!boss) return;
    const bx = lerp(boss.px, boss.x, alpha);
    const by = lerp(boss.py, boss.y, alpha) - 30;
    ctx.save();
    ctx.strokeStyle = 'rgba(154,240,216,0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 4]);
    ctx.lineDashOffset = -this.time * 20;
    for (const e of w.enemies) {
      if (!e.alive || e.kind !== 'bellecho') continue;
      const ex = lerp(e.px, e.x, alpha);
      const ey = lerp(e.py, e.y, alpha) - 20;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.quadraticCurveTo((ex + bx) / 2, Math.min(ey, by) - 18, bx, by);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(this.time * 4) * 0.04;
    const g = ctx.createRadialGradient(bx, by, 10, bx, by, 34 * pulse);
    g.addColorStop(0, 'rgba(154,240,216,0)');
    g.addColorStop(0.8, 'rgba(154,240,216,0.12)');
    g.addColorStop(1, 'rgba(200,255,240,0.45)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, 34 * pulse, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawPlates(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha) - e.radius * 2.6 - 6;
    for (let i = 0; i < 3; i++) {
      const px = x + (i - 1) * 6;
      const on = i < e.plates;
      ctx.fillStyle = on ? '#b48aff' : 'rgba(40,30,60,0.6)';
      ctx.strokeStyle = on ? '#2a1450' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(px, y - 3);
      ctx.lineTo(px + 2.4, y);
      ctx.lineTo(px, y + 3);
      ctx.lineTo(px - 2.4, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  /** Gilded Courier: a bulging coin sack with a twinkle, so it reads as treasure at a glance. */
  private drawCourierSack(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#6b4a1c';
    ctx.strokeStyle = '#2a1a06';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 5.5, 5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd34a';
    ctx.beginPath();
    ctx.arc(x - 1.5, y - 2.5, 2.2, 0, TAU);
    ctx.arc(x + 2, y - 3, 2, 0, TAU);
    ctx.fill();
    const tw = 0.5 + 0.5 * Math.sin(this.time * 7 + x);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(x + 3.5, y - 7, 1.2, 4);
    ctx.fillRect(x + 2.3, y - 5.6, 3.6, 1.2);
    ctx.globalAlpha = a;
  }

  /** Veteran rank: small gold chevrons on the tower's base plate. */
  private drawVeteran(ctx: CanvasRenderingContext2D, x: number, y: number, rank: number): void {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let i = 0; i < rank; i++) {
      const cy = y - i * 3.2;
      ctx.beginPath();
      ctx.moveTo(x - 5, cy);
      ctx.lineTo(x, cy - 3);
      ctx.lineTo(x + 5, cy);
      ctx.strokeStyle = 'rgba(30,18,4,0.85)';
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.strokeStyle = rank >= 3 ? '#ffe9a0' : '#e8b84a';
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    const set = sprites.enemy(e.kind);
    const jk = this.juice.enemyXform(e);
    const kx = jk.ox;
    const ksx = jk.sx;
    const ksy = jk.sy;
    const x = lerp(e.px, e.x, alpha) + kx;
    const y = lerp(e.py, e.y, alpha) + jk.oy;
    const scale = enemyScale(e);
    const n = set.frames.length;
    const fi = e.flying ? Math.floor(this.time * 9 + e.id) % n : Math.floor(e.anim * 7) % n;
    const frame = set.frames[fi] as Sprite;
    const feet = y + e.radius * 0.7;
    const lift = e.flying ? 18 + Math.sin(this.time * 3 + e.id) * 2 : 0;
    const flip = e.facing < 0;
    if (e.burrowT > 0) {
      this.drawBurrowMound(ctx, x, feet, e);
      return;
    }
    softShadow(ctx, x, feet, frame.w * 0.26 * scale * (e.flying ? 0.8 : 1), frame.w * 0.08 * scale + 1, e.flying ? 0.22 : 0.4);
    if (e.elite || e.boss || e.gilded) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (e.gilded ? 0.55 : 0.35) + 0.1 * Math.sin(this.time * (e.gilded ? 8 : 4) + e.id);
      const r = frame.w * (e.gilded ? 0.7 : 0.55) * scale;
      ctx.drawImage(sprites.glow(e.boss ? '#ff3a5a' : e.gilded ? '#ffe066' : '#ffd24a'), x - r, feet - lift - frame.h * 0.45 * scale - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    const squash = ksx !== 1 || ksy !== 1;
    if (squash) {
      ctx.save();
      ctx.translate(x, feet);
      ctx.scale(ksx, ksy);
      ctx.translate(-x, -feet);
    }
    ctx.globalAlpha = e.phaseT > 0 ? 0.35 : set.alpha;
    drawSprite(ctx, frame, x, feet - lift, scale, flip);
    if (e.gilded) {
      ctx.globalAlpha = 0.7 + 0.15 * Math.sin(this.time * 6 + e.id);
      drawSprite(ctx, sprites.gilded(e.kind)[fi] as Sprite, x, feet - lift, scale, flip);
      ctx.globalAlpha = 1;
    }
    if (e.gilded) this.drawCourierSack(ctx, x + (flip ? 7 : -7), feet - lift - frame.h * 0.5 * scale);
    if (e.frozenT > 0) {
      ctx.globalAlpha = 0.75;
      drawSprite(ctx, set.frozen[fi] as Sprite, x, feet - lift, scale, flip);
    } else if (e.slowT > 0) {
      ctx.globalAlpha = 0.3;
      drawSprite(ctx, set.frozen[fi] as Sprite, x, feet - lift, scale, flip);
    }
    if (e.hitFlash > 0) {
      ctx.globalAlpha = 0.7;
      drawSprite(ctx, set.flash[fi] as Sprite, x, feet - lift, scale, flip);
    }
    if (e.mirrorT > 0) {
      // Mirror Wisp: gold sheen when reflecting physical, violet when reflecting magic.
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.time * 10);
      const r = frame.w * 0.6 * scale;
      ctx.drawImage(sprites.glow(e.mirror === 1 ? '#ffd24a' : '#c070ff'), x - r, feet - lift - frame.h * 0.5 * scale - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (squash) ctx.restore();
    ctx.globalAlpha = 1;
    if (e.shield > 0) {
      const cy = feet - lift - frame.h * 0.4 * scale;
      const r = frame.w * 0.42 * scale;
      const g = ctx.createRadialGradient(x, cy, r * 0.6, x, cy, r);
      g.addColorStop(0, 'rgba(200,230,255,0)');
      g.addColorStop(1, 'rgba(200,230,255,0.45)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, TAU);
      ctx.fill();
    }
  }

  /** Health bars and status badges, drawn above everything else in the world. */
  /** A burrowed enemy is a travelling sand ridge: no sprite, no health bar, cannot be hit. */
  private drawBurrowMound(ctx: CanvasRenderingContext2D, x: number, y: number, e: Enemy): void {
    const big = e.boss ? 2.4 : 1;
    const w = 9 * big;
    const wob = Math.sin(this.time * 14 + e.id) * 0.8;
    const sand = this.biome === 'crystal' ? '#5a5678' : this.biome === 'tundra' ? '#c8d4de' : '#c9a468';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, w * 1.2, w * 0.35, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(x - w * 1.2, y + 1);
    ctx.quadraticCurveTo(x - w * 0.3, y - w * 0.75 + wob, x + w * 0.6, y - w * 0.45);
    ctx.quadraticCurveTo(x + w * 1.1, y - w * 0.2, x + w * 1.2, y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.9, y - 0.5);
    ctx.quadraticCurveTo(x - w * 0.3, y - w * 0.65 + wob, x + w * 0.4, y - w * 0.42);
    ctx.stroke();
    // kicked-up grains
    ctx.fillStyle = sand;
    for (let i = 0; i < 4; i++) {
      const t = (this.time * 3 + i * 0.25 + e.id * 0.1) % 1;
      ctx.globalAlpha = 1 - t;
      ctx.fillRect(x - w + i * w * 0.5 - t * 4, y - w * 0.5 - t * 6, 1.4 * big, 1.4 * big);
    }
    ctx.globalAlpha = 1;
  }

  private drawEnemyUi(ctx: CanvasRenderingContext2D, e: Enemy, alpha: number): void {
    if (e.burrowT > 0) return;
    if (e.kind === 'beetle') this.drawPlates(ctx, e, alpha);
    const showBar = e.hp < e.maxHp || e.shield > 0;
    const icons: string[] = [];
    if (e.poisonStacks > 0) icons.push('poison');
    if (e.burnT > 0) icons.push('burn');
    if (e.frozenT > 0) icons.push('freeze');
    else if (e.slowT > 0) icons.push('chill');
    if (e.shred > 0) icons.push('shred');
    if (e.stunT > 0) icons.push('stun');
    if (e.vuln > 0) icons.push('vuln');
    if (!showBar && icons.length === 0) return;
    const set = sprites.enemy(e.kind);
    const frame = set.frames[0] as Sprite;
    const scale = enemyScale(e);
    const x = lerp(e.px, e.x, alpha);
    const y = lerp(e.py, e.y, alpha);
    const lift = e.flying ? 18 : 0;
    const feet = y + e.radius * 0.7;
    const top = feet - lift - frame.h * 0.62 * scale - 2;
    if (showBar && !e.boss) {
      const bw = Math.max(16, Math.min(34, frame.w * 0.55 * scale));
      const f = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(12,8,10,0.8)';
      ctx.beginPath();
      ctx.roundRect(x - bw / 2 - 1, top - 1.5, bw + 2, 4, 2);
      ctx.fill();
      ctx.fillStyle = f > 0.6 ? '#5fd46a' : f > 0.3 ? '#f2c43a' : '#ef4a4a';
      ctx.beginPath();
      ctx.roundRect(x - bw / 2, top - 0.5, Math.max(0.5, bw * f), 2, 1);
      ctx.fill();
      if (e.shield > 0) {
        ctx.fillStyle = '#cfe8ff';
        ctx.fillRect(x - bw / 2, top + 1.6, bw * Math.min(1, e.shield / (e.maxHp * 0.15)), 0.9);
      }
    }
    const startX = x - ((icons.length - 1) * 9) / 2;
    for (let i = 0; i < icons.length; i++) {
      const s = sprites.status(icons[i] as string);
      if (s) drawSprite(ctx, s, startX + i * 9, top - 7, 0.85);
    }
  }

  private drawBlocker(ctx: CanvasRenderingContext2D, b: Blocker): void {
    const spr = sprites.guardian(b.big);
    const bob = Math.sin(b.anim * 6) * (b.engaged.length > 0 ? 1.2 : 0.4);
    drawSprite(ctx, spr, b.x, b.y + 4 + bob);
    if (b.hp < b.maxHp) {
      const bw = b.big ? 28 : 16;
      const f = Math.max(0, b.hp / b.maxHp);
      const top = b.y + 4 - spr.ay - 2;
      ctx.fillStyle = 'rgba(12,8,10,0.8)';
      ctx.beginPath();
      ctx.roundRect(b.x - bw / 2 - 1, top - 1.5, bw + 2, 4, 2);
      ctx.fill();
      ctx.fillStyle = '#8fe06a';
      ctx.fillRect(b.x - bw / 2, top - 0.5, bw * f, 2);
    }
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, alpha: number): void {
    const x = lerp(p.px, p.x, alpha);
    const y = lerp(p.py, p.y, alpha);
    this.juice.drawTrail(ctx, p, x, y);
    switch (p.kind) {
      case 'arrow': {
        const ang = Math.atan2(p.y - p.py, p.x - p.px) || Math.atan2(p.ty - p.y, p.tx - p.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        if (p.crit) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(sprites.glow('#ffd86a'), -12, -5, 16, 10);
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.strokeStyle = '#8a5a30';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.fillStyle = '#e8ecf2';
        ctx.beginPath();
        ctx.moveTo(2.5, 0);
        ctx.lineTo(-1, -1.6);
        ctx.lineTo(-1, 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.crit ? '#ffd86a' : '#e8e0d0';
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(-11, -2);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-11, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'thorn': {
        const ang = Math.atan2(p.y - p.py, p.x - p.px);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = '#8fd04a';
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(-4, -1.8);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-4, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'shell':
      case 'bomblet': {
        const r = p.kind === 'shell' ? 3.6 : 2.2;
        softShadow(ctx, x, y, r * 1.6, r * 0.6, 0.35);
        const cy = y - p.z;
        const g = ctx.createRadialGradient(x - r * 0.4, cy - r * 0.4, 0.2, x, cy, r);
        g.addColorStop(0, '#8a8a94');
        g.addColorStop(1, '#16161c');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8;
        ctx.drawImage(sprites.glow('#ff9a3a'), x + r * 0.3 - 3, cy - r - 3, 6, 6);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        break;
      }
      case 'flask': {
        const col = p.stats.hasteAura > 0 ? '#3affc8' : p.stats.vulnAmt > 0 ? '#ff4a2a' : '#ff9a2a';
        softShadow(ctx, x, y, 4, 1.5, 0.3);
        const cy = y - p.z;
        ctx.save();
        ctx.translate(x, cy);
        ctx.rotate(this.time * 8);
        ctx.fillStyle = 'rgba(220,240,255,0.7)';
        ctx.beginPath();
        ctx.arc(0, 1, 3, 0, TAU);
        ctx.fill();
        ctx.fillRect(-1, -4, 2, 3);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 1, 2.3, 0.2, Math.PI - 0.2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'starfall': {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(x - 10, y - 28, x, y);
        g.addColorStop(0, 'rgba(255,246,160,0)');
        g.addColorStop(1, 'rgba(255,246,200,1)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 28);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.drawImage(sprites.glow('#fff6a0'), x - 5, y - 5, 10, 10);
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'meteor': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(sprites.glow('#ff7a1a'), x - 22, y - 22, 44, 44);
        ctx.globalCompositeOperation = 'source-over';
        const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 9);
        g.addColorStop(0, '#fff2a0');
        g.addColorStop(0.4, '#ff9a2a');
        g.addColorStop(1, '#8a2a0a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, TAU);
        ctx.fill();
        break;
      }
    }
  }

  private drawLighting(ctx: CanvasRenderingContext2D, w: World): void {
    const dark = this.pal.darkness;
    if (dark > 0) {
      ctx.globalAlpha = dark;
      ctx.fillStyle = '#080614';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.8 + 0.2 * Math.sin(this.time * 2);
    if (this.keepPos) {
      ctx.globalAlpha = Math.min(1, 0.55 * pulse * this.keepFx.crystalGlow());
      ctx.drawImage(sprites.glow(this.keepFx.crystalColor()), this.keepPos.x - 36, this.keepPos.y - 136, 72, 72);
      ctx.globalAlpha = 0.18 + dark * 0.4;
      ctx.drawImage(sprites.glow('#ffd8a0'), this.keepPos.x - 60, this.keepPos.y - 70, 120, 90);
      this.keepFx.drawLights(ctx, this.keepPos.x, this.keepPos.y, (c) => sprites.glow(c));
    }
    for (const a of this.anim) {
      if (a.kind === 'lava') {
        ctx.globalAlpha = 0.22 + 0.12 * Math.sin(this.time * 1.6 + a.x * 0.9 + a.y);
        ctx.drawImage(sprites.glow(this.pal.lava), a.x * TILE - 14, a.y * TILE - 14, 60, 60);
      } else if (a.kind === 'portal') {
        ctx.globalAlpha = 0.55 + 0.15 * Math.sin(this.time * 3);
        ctx.drawImage(sprites.glow('#b050ff'), a.x * TILE - 20, a.y * TILE - 20, 72, 72);
      }
    }
    for (const p of w.projectiles.active) {
      if (!p.active) continue;
      if (p.kind === 'flask') {
        ctx.globalAlpha = 0.5;
        ctx.drawImage(sprites.glow('#ff9a2a'), p.x - 9, p.y - p.z - 9, 18, 18);
      }
    }
    if (dark > 0.05) {
      ctx.globalAlpha = Math.min(0.5, dark * 1.4);
      for (const t of w.towers) ctx.drawImage(sprites.glow(this.pal.ambient), t.x - 34, towerGround(t) - 50, 68, 68);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
