import { WORLD_H, WORLD_W } from '../engine/constants';
import type { GameEvent } from '../engine/events';
import { Pool, type Poolable } from '../engine/pool';
import type { EnemyKind, TowerKind } from '../types';
import { sprites } from './sprites';

class Particle implements Poolable {
  active = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;
  max = 1;
  size = 2;
  color = '#ffffff';
  glow = false;
  grav = 0;
}

class FloatText implements Poolable {
  active = false;
  x = 0;
  y = 0;
  vy = -20;
  life = 0;
  max = 1;
  text = '';
  color = '#ffffff';
  size = 8;
}

interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  max: number;
  width: number;
  color: string;
}

interface Zap {
  pts: number[];
  life: number;
  max: number;
  heavy: boolean;
}

const DEATH_COLORS: Partial<Record<EnemyKind, string>> = {
  goblin: '#5cbf4a', dreadhound: '#5b4a85', orc: '#7d8491', wraith: '#c6e8ff', necromancer: '#6a3d94', skeleton: '#e9e4d0',
  cultist: '#c7364a', gargoyle: '#8a8f99', ogre: '#a6b85a', golem: '#58c7ff', spiderling: '#ff4060', arachna: '#b0203a',
  malakor: '#7affc8', dreadlord: '#ff6a1a', mirrorwisp: '#cfe8ff', lanternbearer: '#9aff6a',
};

const MUZZLE: Record<TowerKind, string> = {
  watchtower: '#f4e7b0', mortar: '#ffb347', frostweaver: '#bff3ff', arcane: '#e08aff', thornward: '#9be36a',
  stormcaller: '#bfe8ff', alchemist: '#ff9a2a', paladin: '#ffe680',
  ballista: '#e8dcc0',
};

export interface EffectOptions {
  floatingText: boolean;
  screenShake: boolean;
}

/** Purely visual: particles, floating numbers, rings, beams and screen shake. Never touches the sim. */
export class Effects {
  readonly particles = new Pool<Particle>(() => new Particle(), 3000);
  readonly floats = new Pool<FloatText>(() => new FloatText(), 220);
  readonly rings: Ring[] = [];
  readonly beams: Beam[] = [];
  readonly zaps: Zap[] = [];
  shake = 0;
  flash = 0;
  private readonly namedReactions = new Set<string>();
  flashColor = '#ffffff';
  private seed = 1;

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  burst(x: number, y: number, n: number, color: string, speed: number, life: number, size = 2, glow = false, grav = 0): void {
    for (let i = 0; i < n; i++) {
      const p = this.particles.acquire();
      if (!p) return;
      const a = this.rand() * Math.PI * 2;
      const s = speed * (0.3 + this.rand() * 0.7);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s;
      p.life = p.max = life * (0.6 + this.rand() * 0.6);
      p.size = size;
      p.color = color;
      p.glow = glow;
      p.grav = grav;
    }
  }

  float(x: number, y: number, text: string, color: string, size = 8, life = 0.9): void {
    const f = this.floats.acquire();
    if (!f) return;
    f.x = x + (this.rand() - 0.5) * 6;
    f.y = y;
    f.vy = -26;
    f.life = f.max = life;
    f.text = text;
    f.color = color;
    f.size = size;
  }

  /** A Skyhook bolt: a pale streak that snaps out and fades, with splinters at the far end. */
  bolt(x1: number, y1: number, x2: number, y2: number): void {
    if (this.beams.length < 80) this.beams.push({ x1, y1, x2, y2, life: 0.16, max: 0.16, width: 1.6, color: '#f4ead0' });
    this.burst(x2, y2, 3, '#d8c8a0', 40, 0.3, 1.4);
  }

  ring(x: number, y: number, r0: number, r1: number, color: string, life: number, width = 2): void {
    if (this.rings.length > 120) return;
    this.rings.push({ x, y, r0, r1, life, max: life, color, width });
  }

  handle(ev: GameEvent, opt: EffectOptions): void {
    switch (ev.t) {
      case 'fire':
        this.burst(ev.x, ev.y - 18, 2, MUZZLE[ev.tower], 30, 0.2, 2, true);
        break;
      case 'hit':
        this.burst(ev.x, ev.y, 3, ev.color, 50, 0.25, 2);
        break;
      case 'explode':
        this.burst(ev.x, ev.y, 14, ev.fire ? '#ff7a1a' : '#ffb347', 110, 0.45, 3, true);
        this.burst(ev.x, ev.y, 8, '#5a5048', 60, 0.6, 3, false, -20);
        this.ring(ev.x, ev.y, 4, ev.r, ev.fire ? '#ff5a1a' : '#ffd08a', 0.3, 3);
        break;
      case 'pulse':
        this.ring(ev.x, ev.y, 6, ev.r, ev.color, 0.4, 2);
        break;
      case 'beam': {
        const big = ev.power > 1;
        this.beams.push({ x1: ev.x1, y1: ev.y1, x2: ev.x2, y2: ev.y2, life: big ? 0.5 : 0.14, max: big ? 0.5 : 0.14, width: big ? 8 : 1.5 + ev.power * 2.5, color: big ? '#f5d8ff' : '#d070ff' });
        this.burst(ev.x2, ev.y2, big ? 0 : 3, '#e8b0ff', 40, 0.2, 2, true);
        break;
      }
      case 'zap':
        if (this.zaps.length < 60) this.zaps.push({ pts: ev.pts, life: 0.16, max: 0.16, heavy: ev.heavy });
        break;
      case 'damage':
        // Damage numbers are drawn (sized by damage and merged per target) by the juice layer.
        break;
      case 'death':
        this.burst(ev.x, ev.y, ev.boss ? 60 : 8, DEATH_COLORS[ev.kind] ?? '#ffffff', ev.boss ? 160 : 70, ev.boss ? 1.2 : 0.5, ev.boss ? 4 : 2, ev.boss);
        if (ev.gilded) {
          this.burst(ev.x, ev.y, 26, '#ffd34a', 120, 0.9, 3, true);
          this.ring(ev.x, ev.y, 4, 40, '#ffe066', 0.5, 3);
          this.float(ev.x, ev.y - 18, `+${ev.bounty} TREASURE`, '#ffe066', 11, 1.4);
        } else if (opt.floatingText) this.float(ev.x, ev.y - 10, `+${ev.bounty}`, '#ffd23a', 7, 0.8);
        if (ev.boss) {
          this.flash = 0.6;
          this.flashColor = '#ffffff';
        }
        break;
      case 'leak':
        this.flash = Math.max(this.flash, 0.35);
        this.flashColor = '#ff2030';
        break;
      case 'gold':
        if (opt.floatingText) this.float(ev.x, ev.y, `+${ev.amount}g`, '#ffd23a', 8, 1);
        break;
      case 'bossAbility':
        if (ev.name === 'Toll of the Deep') {
          // three expanding sound rings of seawater instead of the usual red flash
          for (let i = 0; i < 3; i++) this.ring(ev.x, ev.y - 30, 10 + i * 8, ev.r + i * 6, '#7ae0e8', 0.7 + i * 0.25, 3 - i * 0.7);
          this.burst(ev.x, ev.y - 10, 24, '#9fe6f4', 110, 0.8, 2.2, false, 160);
          this.float(ev.x, ev.y - 40, ev.name.toUpperCase(), '#9ff0ff', 10, 1.4);
          break;
        }
        this.ring(ev.x, ev.y, 6, ev.r, '#ff4060', 0.6, 3);
        this.float(ev.x, ev.y - 40, ev.name.toUpperCase(), '#ff8090', 10, 1.4);
        break;
      case 'discord':
        // the echo's broken note flies back and cracks the bell
        if (this.beams.length < 80) this.beams.push({ x1: ev.x1, y1: ev.y1 - 20, x2: ev.x2, y2: ev.y2 - 30, life: 0.35, max: 0.35, width: 2.2, color: '#9af0d8' });
        this.burst(ev.x1, ev.y1 - 20, 10, '#d8fff2', 70, 0.5, 2, true);
        this.ring(ev.x2, ev.y2 - 30, 12, 40, '#9af0d8', 0.45, 2.5);
        if (opt.floatingText && ev.amount >= 1) this.float(ev.x2 + 14, ev.y2 - 58, `CRACK -${Math.round(ev.amount)}`, '#9ff0e0', 9, 1.0);
        break;
      case 'freeze':
        this.burst(ev.x, ev.y, 6, '#bff3ff', 50, 0.4, 2, true);
        break;
      case 'bolt':
        this.bolt(ev.x1, ev.y1, ev.x2, ev.y2);
        if (ev.hits >= 3) this.float((ev.x1 + ev.x2) / 2, (ev.y1 + ev.y2) / 2 - 10, `SKEWER x${ev.hits}`, '#f4e7b0', 8, 0.8);
        break;
      case 'burrow':
        this.burst(ev.x, ev.y + 4, ev.big ? 26 : 10, '#d8bc88', ev.big ? 90 : 50, 0.6, ev.big ? 3 : 2, false, 120);
        if (ev.big) this.ring(ev.x, ev.y, 6, 50, '#e8cc90', 0.5, 3);
        break;
      case 'regrow':
        this.burst(ev.x, ev.y - 6, 4, '#9aff8a', 20, 0.6, 1.6, true, -40);
        break;
      case 'plateBreak':
        this.burst(ev.x, ev.y, 7, '#c8a2ff', 70, 0.45, 2, true, 80);
        break;
      case 'heal':
        this.ring(ev.x, ev.y, 4, 64, '#ff3050', 0.5, 2);
        this.burst(ev.x, ev.y, 6, '#ff6080', 30, 0.6, 2, true, -40);
        break;
      case 'ward':
        this.ring(ev.x, ev.y, 4, 72, '#8fe0a0', 0.55, 2);
        this.burst(ev.x, ev.y, 8, '#c8ffb0', 36, 0.6, 2, true, -30);
        break;
      case 'summon':
        this.burst(ev.x, ev.y, 10, '#9a5ad0', 50, 0.5, 2, true);
        break;
      case 'phase':
        this.burst(ev.x, ev.y, 8, '#c6e8ff', 40, 0.5, 2, true, -30);
        break;
      case 'build':
        this.burst(ev.x, ev.y + 10, 12, '#c8b48a', 60, 0.5, 2);
        break;
      case 'upgrade':
        this.burst(ev.x, ev.y, 16, '#ffd23a', 60, 0.8, 2, true, -60);
        this.ring(ev.x, ev.y, 4, 30, '#ffd23a', 0.4, 2);
        break;
      case 'sell':
        this.burst(ev.x, ev.y, 12, '#ffd23a', 70, 0.6, 2, true);
        if (opt.floatingText) this.float(ev.x, ev.y - 20, `+${ev.refund}g`, '#ffd23a', 9, 1.1);
        break;
      case 'crown':
        this.ring(ev.x, ev.y, 4, 80, '#ffd23a', 0.8, 4);
        this.burst(ev.x, ev.y - 20, 40, '#ffe98a', 120, 1, 3, true, -30);
        this.flash = 0.4;
        this.flashColor = '#ffe98a';
        break;
      case 'levelUp':
        this.ring(ev.x, ev.y, 4, 46, '#ffd23a', 0.6, 3);
        this.float(ev.x, ev.y - 50, `LEVEL ${ev.level}!`, '#ffe98a', 10, 1.4);
        break;
      case 'courierEscaped':
        this.float(ev.x, ev.y - 16, 'Courier escaped', '#c8b88a', 8, 1.2);
        break;
      case 'veteran':
        this.ring(ev.x, ev.y, 4, 36, '#e8b84a', 0.5, 2);
        this.float(ev.x, ev.y - 50, ev.rank >= 3 ? 'ELITE VETERAN' : 'VETERAN', '#ffe08a', 9, 1.2);
        break;
      case 'ability':
        this.ring(ev.x, ev.y, 6, 140, '#fff2a8', 0.7, 4);
        this.flash = Math.max(this.flash, 0.3);
        this.flashColor = ev.id === 'absoluteZero' || ev.id === 'iceShatter' ? '#bff3ff' : ev.id === 'plagueBloom' ? '#9be36a' : '#fff2a8';
        if (ev.id === 'arrowStorm') {
          for (let i = 0; i < 60; i++) {
            const p = this.particles.acquire();
            if (!p) break;
            p.x = this.rand() * WORLD_W;
            p.y = -this.rand() * 200;
            p.vx = 40;
            p.vy = 520;
            p.life = p.max = 0.8;
            p.size = 2;
            p.color = '#f4e7b0';
            p.glow = true;
            p.grav = 0;
          }
        }
        break;
      case 'starfall':
        this.burst(ev.x, ev.y - 30, 10, '#fff6a0', 60, 0.5, 2, true);
        break;
      case 'reaction':
        this.burst(ev.x, ev.y, 10, ev.color, 80, 0.45, 2, true);
        // Name a reaction the first time it happens this match; after that the burst says enough.
        if (opt.floatingText && !this.namedReactions.has(ev.name)) {
          this.namedReactions.add(ev.name);
          this.float(ev.x, ev.y - 24, ev.name, ev.color, 10, 1.1);
        }
        break;
      case 'bossTelegraph':
        this.float(ev.x, ev.y - 46, `${ev.name.toUpperCase()}!`, '#ff8090', 10, ev.dur);
        break;
      case 'mirror':
        this.burst(ev.x, ev.y - 8, 8, ev.dmg === 'physical' ? '#ffe28a' : '#d8a0ff', 60, 0.35, 2, true);
        if (opt.floatingText) this.float(ev.x, ev.y - 22, ev.dmg === 'physical' ? 'Mirrors steel' : 'Mirrors magic', ev.dmg === 'physical' ? '#ffe28a' : '#d8a0ff', 8, 0.9);
        break;
      case 'shrineReady':
        this.ring(ev.x, ev.y, 4, 40, '#dff0ff', 0.7, 2);
        this.burst(ev.x, ev.y - 12, 10, '#dff0ff', 40, 0.7, 2, true, -30);
        break;
      case 'shrine':
        this.ring(ev.x, ev.y, 6, ev.choice === 'slow' ? 220 : 70, ev.choice === 'gold' ? '#ffd23a' : '#bfe0ff', 0.8, 3);
        this.burst(ev.x, ev.y - 12, 24, ev.choice === 'gold' ? '#ffe98a' : '#dff0ff', 90, 0.9, 2, true, -40);
        this.flash = Math.max(this.flash, 0.25);
        this.flashColor = ev.choice === 'gold' ? '#ffe98a' : '#cfe4ff';
        break;
      case 'shake':
        if (opt.screenShake) this.shake = Math.min(14, Math.max(this.shake, ev.amount));
        break;
      default:
        break;
    }
  }

  update(dt: number): void {
    for (const p of this.particles.active) {
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.grav * dt;
      p.vx *= 0.96;
      p.vy *= p.grav ? 1 : 0.96;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles.sweep();
    for (const f of this.floats.active) {
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.95;
    }
    this.floats.sweep();
    for (const list of [this.rings, this.beams, this.zaps] as { life: number }[][]) {
      let k = 0;
      for (const o of list) {
        o.life -= dt;
        if (o.life > 0) list[k++] = o;
      }
      list.length = k;
    }
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt * 1.6);
  }

  drawWorld(ctx: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const u = 1 - r.life / r.max;
      ctx.globalAlpha = Math.max(0, 1 - u) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * (1 - u * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * u, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.beams) {
      const a = b.life / b.max;
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * 2.2;
      ctx.globalAlpha = a * 0.35;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.globalAlpha = a;
      ctx.lineWidth = b.width;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, b.width / 3);
      ctx.stroke();
    }
    for (const z of this.zaps) {
      ctx.globalAlpha = z.life / z.max;
      ctx.strokeStyle = z.heavy ? '#fff36a' : '#bfe8ff';
      ctx.lineWidth = z.heavy ? 2.2 : 1.4;
      ctx.shadowColor = z.heavy ? '#ffd23a' : '#6fb8ff';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      for (let i = 0; i + 3 < z.pts.length; i += 2) {
        const x1 = z.pts[i] as number;
        const y1 = z.pts[i + 1] as number;
        const x2 = z.pts[i + 2] as number;
        const y2 = z.pts[i + 3] as number;
        ctx.moveTo(x1, y1);
        const mx = (x1 + x2) / 2 + (this.rand() - 0.5) * 12;
        const my = (y1 + y2) / 2 + (this.rand() - 0.5) * 12;
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (const p of this.particles.active) {
      const a = p.life / p.max;
      if (p.glow) {
        ctx.globalAlpha = a * 0.6;
        const g = sprites.glow(p.color);
        ctx.drawImage(g, p.x - p.size * 2.5, p.y - p.size * 2.5, p.size * 5, p.size * 5);
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.4, (p.size / 2) * (0.5 + a * 0.5)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  drawText(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floats.active) {
      const a = Math.min(1, (f.life / f.max) * 2);
      ctx.globalAlpha = a;
      ctx.font = `800 ${f.size + 1}px "Alegreya Sans", "Segoe UI", sans-serif`;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(14,8,6,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx: CanvasRenderingContext2D): void {
    if (this.flash <= 0) return;
    ctx.globalAlpha = Math.min(0.5, this.flash * 0.5);
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    ctx.globalAlpha = 1;
  }

  clear(): void {
    this.particles.clear();
    this.floats.clear();
    this.rings.length = 0;
    this.beams.length = 0;
    this.zaps.length = 0;
    this.shake = 0;
    this.flash = 0;
  }
}
