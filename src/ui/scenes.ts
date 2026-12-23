import { drawSprite, fbm, glowBlob, hash2, lighten, mix, rgb, seeded } from '../render/paint';
import { sprites } from '../render/sprites';
import { BIOMES, drawTree } from '../render/tileset';
import type { Biome } from '../types';
import { CAMPAIGNS, campaignMaps } from '../data/campaigns';

/** Painted twilight landscape behind the main menu: sky, ranges, forest and the Astral Keep. */
export function paintMenuScene(canvas: HTMLCanvasElement): void {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const W = Math.max(320, Math.round(canvas.clientWidth * dpr));
  const H = Math.max(240, Math.round(canvas.clientHeight * dpr));
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const u = H / 720;
  const horizon = H * 0.66;

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#070a1c');
  sky.addColorStop(0.45, '#1a1d44');
  sky.addColorStop(0.78, '#4a3560');
  sky.addColorStop(0.93, '#b0605a');
  sky.addColorStop(1, '#e89a68');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // stars
  const rnd = seeded(91);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W;
    const y = Math.pow(rnd(), 1.6) * horizon * 0.8;
    const r = (rnd() < 0.08 ? 1.3 : 0.6) * u * 1.4;
    ctx.globalAlpha = 0.3 + rnd() * 0.7 * (1 - y / horizon);
    ctx.fillStyle = rnd() < 0.15 ? '#ffe6b0' : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // astral aurora over the keep
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, W * 0.68, horizon * 0.42, H * 0.45, '#3a5aa8', 0.35);
  glowBlob(ctx, W * 0.72, horizon * 0.3, H * 0.3, '#7a4ab0', 0.25);
  glowBlob(ctx, W * 0.5, horizon, W * 0.45, '#ff9a5a', 0.25);
  ctx.globalCompositeOperation = 'source-over';

  // mountain ranges with atmospheric perspective
  const ranges: [number, number, string, number][] = [
    [horizon - 150 * u, 110 * u, '#3f3a66', 0.004],
    [horizon - 80 * u, 90 * u, '#2c2a4e', 0.006],
    [horizon - 20 * u, 70 * u, '#1c1b34', 0.009],
  ];
  ranges.forEach(([base, amp, color, freq], i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const n = fbm((x / u) * freq, i * 9.3, 5, 40 + i);
      const peak = Math.pow(n, 1.6) * 2.2;
      ctx.lineTo(x, base - peak * amp);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // haze at the base of each range
    const haze = ctx.createLinearGradient(0, base - amp * 0.4, 0, base + 30 * u);
    haze.addColorStop(0, 'rgba(232,154,104,0)');
    haze.addColorStop(1, `rgba(232,154,104,${0.16 - i * 0.04})`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, base - amp * 0.4, W, amp * 0.4 + 30 * u);
  });

  // the keep on its hill
  const kx = W * 0.79;
  const ky = horizon + 30 * u;
  ctx.fillStyle = '#151428';
  ctx.beginPath();
  ctx.moveTo(kx - 260 * u, H);
  ctx.quadraticCurveTo(kx - 120 * u, ky - 10 * u, kx, ky - 14 * u);
  ctx.quadraticCurveTo(kx + 140 * u, ky - 10 * u, kx + 300 * u, H);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, kx, ky - 140 * u, 170 * u, '#7fd0ff', 0.28);
  ctx.globalCompositeOperation = 'source-over';
  const keep = sprites.keep();
  ctx.save();
  ctx.filter = 'brightness(0.62) saturate(0.8)';
  drawSprite(ctx, keep, kx, ky - 8 * u, 2.1 * u);
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  glowBlob(ctx, kx, ky - 8 * u - (keep.ay - 6) * 2.1 * u, 40 * u, '#9fe8ff', 0.9);
  ctx.globalCompositeOperation = 'source-over';

  // foreground forest silhouettes
  const fg = '#0c0c1a';
  const pal = { leaf: [fg, fg, '#14142a'] as [string, string, string], trunk: fg };
  const tr = seeded(7);
  for (let i = 0; i < 46; i++) {
    const x = tr() * W;
    if (Math.abs(x - kx) < 150 * u) continue;
    const y = H - (tr() * 70 + 10) * u;
    drawTree(ctx, 'pine', pal, x, y, (2.4 + tr() * 2.2) * u, tr);
  }
  const ground = ctx.createLinearGradient(0, H - 90 * u, 0, H);
  ground.addColorStop(0, 'rgba(8,8,18,0)');
  ground.addColorStop(1, 'rgba(8,8,18,0.95)');
  ctx.fillStyle = ground;
  ctx.fillRect(0, H - 90 * u, W, 90 * u);

  // drifting mist and fireflies
  for (let i = 0; i < 4; i++) {
    const y = horizon + (i * 26 - 20) * u;
    const g = ctx.createLinearGradient(0, y - 20 * u, 0, y + 20 * u);
    g.addColorStop(0, 'rgba(180,170,220,0)');
    g.addColorStop(0.5, 'rgba(180,170,220,0.07)');
    g.addColorStop(1, 'rgba(180,170,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 20 * u, W, 40 * u);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) glowBlob(ctx, rnd() * W, H - rnd() * 160 * u, 5 * u, '#ffe28a', 0.7);
  ctx.globalCompositeOperation = 'source-over';

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

const REGION: Record<Biome, string> = {
  meadow: '#78a24e', forest: '#3a7040', volcanic: '#6a5446', abbey: '#7c9478', mire: '#5a6440', citadel: '#3e3150',
  tundra: '#c8d4de', dunes: '#cfa968', crystal: '#56507a', skyreach: '#8ab0d0',
};

/** Painted continent of Eldoria for the campaign screen (704x416 logical, drawn at 2x). */
export function paintWorldMap(canvas: HTMLCanvasElement, cleared: (id: number) => boolean, campaign = 0): void {
  const camp = CAMPAIGNS[campaign] ?? CAMPAIGNS[0];
  const list = campaignMaps(campaign);
  const second = campaign === 1;
  const LW = 704;
  const LH = 416;
  const K = 2;
  canvas.width = LW * K;
  canvas.height = LH * K;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const nodes = list.map((m) => ({ id: m.id, x: m.overworld[0] * LW, y: m.overworld[1] * LH, col: rgb(REGION[m.biome]), biome: m.biome }));
  const landSeed = second ? 29 : 11;

  // per-pixel base at logical resolution
  const base = document.createElement('canvas');
  base.width = LW;
  base.height = LH;
  const bctx = base.getContext('2d');
  if (!bctx) return;
  const img = bctx.createImageData(LW, LH);
  const d = img.data;
  const height = new Float32Array(LW * LH);
  for (let y = 0; y < LH; y++)
    for (let x = 0; x < LW; x++) {
      // land: noise plus pull toward the map nodes, falling off at the edges
      let near = 0;
      for (const n of nodes) near = Math.max(near, 1 - Math.hypot(x - n.x, (y - n.y) * 1.2) / 230);
      const edge = Math.min(x, LW - x, y * 1.5, (LH - y) * 1.5) / 90;
      const h = fbm(x / 120, y / 120, 5, landSeed) * 0.75 + near * 0.55 + Math.min(0, edge - 1) * 0.6 - 0.32;
      height[y * LW + x] = h;
    }
  let p = 0;
  for (let y = 0; y < LH; y++)
    for (let x = 0; x < LW; x++) {
      const h = height[y * LW + x] as number;
      let c: [number, number, number];
      if (h < 0.18) {
        const depth = Math.min(1, (0.18 - h) * 3);
        c = rgb(mix('#2c6f86', '#0f2c44', depth));
        if (h > 0.15) c = rgb(mix('#e2dcc0', '#2c6f86', (0.18 - h) / 0.03));
        const wave = Math.sin(x * 0.12 + y * 0.05 + fbm(x / 30, y / 30, 2, 5) * 8);
        if (wave > 0.96 && depth < 0.7) c = [c[0] + 18, c[1] + 22, c[2] + 24];
      } else {
        // blend the two nearest regions
        let b1 = 1e9;
        let b2 = 1e9;
        let c1 = nodes[0]?.col ?? [100, 140, 80];
        let c2 = c1;
        for (const n of nodes) {
          const dd = Math.hypot(x - n.x, y - n.y) + fbm(x / 40, y / 40, 2, 3) * 60;
          if (dd < b1) {
            b2 = b1;
            c2 = c1;
            b1 = dd;
            c1 = n.col;
          } else if (dd < b2) {
            b2 = dd;
            c2 = n.col;
          }
        }
        const t = Math.max(0, Math.min(0.5, 0.5 - (b2 - b1) / 60));
        c = [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
        if (h < 0.21) c = [c[0] * 0.6 + 226 * 0.4, c[1] * 0.6 + 212 * 0.4, c[2] * 0.6 + 168 * 0.4];
        // hillshade from the upper left
        const hx = (height[y * LW + Math.min(LW - 1, x + 1)] as number) - (height[y * LW + Math.max(0, x - 1)] as number);
        const hy = (height[Math.min(LH - 1, y + 1) * LW + x] as number) - (height[Math.max(0, y - 1) * LW + x] as number);
        const shade = 1 - (hx + hy) * 14;
        const alt = 1 + (h - 0.4) * 0.5;
        const grain = 1 + (hash2(x, y, 4) - 0.5) * 0.06;
        c = [c[0] * shade * alt * grain, c[1] * shade * alt * grain, c[2] * shade * alt * grain];
      }
      d[p++] = c[0];
      d[p++] = c[1];
      d[p++] = c[2];
      d[p++] = 255;
    }
  bctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(base, 0, 0, LW * K, LH * K);
  ctx.scale(K, K);

  // regional details
  const rnd = seeded(5);
  const land = (x: number, y: number): number => height[Math.max(0, Math.min(LH - 1, Math.round(y))) * LW + Math.max(0, Math.min(LW - 1, Math.round(x)))] as number;
  const nearestBiome = (x: number, y: number): Biome => {
    let best = Infinity;
    let b: Biome = 'meadow';
    for (const n of nodes) {
      const dd = Math.hypot(x - n.x, y - n.y);
      if (dd < best) {
        best = dd;
        b = n.biome;
      }
    }
    return b;
  };
  const decos: { y: number; f: () => void }[] = [];
  for (let i = 0; i < 520; i++) {
    const x = rnd() * LW;
    const y = rnd() * LH;
    const h = land(x, y);
    if (h < 0.24) continue;
    const b = nearestBiome(x, y);
    const pal = BIOMES[b];
    if (b === 'tundra') {
      const r2 = seeded(i);
      if (rnd() < 0.45) decos.push({ y, f: () => mountain(ctx, x, y, 9 + rnd() * 11, '#9aa6b4', false) });
      else decos.push({ y, f: () => drawTree(ctx, 'snowpine', pal, x, y, 0.3 + rnd() * 0.1, r2) });
    } else if (b === 'dunes') {
      if (rnd() < 0.55) decos.push({ y, f: () => dune(ctx, x, y, 8 + rnd() * 10) });
      else if (rnd() < 0.4) {
        const r2 = seeded(i);
        decos.push({ y, f: () => drawTree(ctx, 'cactus', pal, x, y, 0.35, r2) });
      }
    } else if (b === 'crystal' || b === 'skyreach') {
      const r2 = seeded(i);
      if (rnd() < 0.5) decos.push({ y, f: () => drawTree(ctx, b === 'crystal' ? 'crystal' : 'oak', pal, x, y, 0.4 + rnd() * 0.1, r2) });
    } else if (b === 'volcanic' || (h > 0.62 && rnd() < 0.6)) {
      if (rnd() < 0.5) decos.push({ y, f: () => mountain(ctx, x, y, 10 + rnd() * 10, b === 'volcanic' ? '#7a665a' : '#8a8a84', b === 'volcanic' && rnd() < 0.3) });
    } else if (b === 'forest' || (b !== 'citadel' && rnd() < 0.35)) {
      const r2 = seeded(i);
      decos.push({ y, f: () => drawTree(ctx, b === 'forest' ? 'pine' : pal.tree, pal, x, y, 0.32 + rnd() * 0.1, r2) });
    } else if (b === 'citadel' && rnd() < 0.5) {
      const r2 = seeded(i);
      decos.push({ y, f: () => drawTree(ctx, 'spike', pal, x, y, 0.4, r2) });
    }
  }
  decos.sort((a, b) => a.y - b.y);
  for (const dd of decos) dd.f();

  // the threat spills from the northeast: the Shadow Veil, or the dark hole the Hollow Star leaves in the sky
  const veil = ctx.createRadialGradient(LW, 0, 10, LW, 0, 330);
  const vc = second ? '20,24,70' : '70,20,100';
  veil.addColorStop(0, `rgba(${vc},0.8)`);
  veil.addColorStop(0.6, `rgba(${vc},0.25)`);
  veil.addColorStop(1, `rgba(${vc},0)`);
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, LW, LH);
  if (second) {
    // falling stars streaking out of the dark corner, and an aurora over the north
    const sr = seeded(91);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const sx = LW - 40 - sr() * 300;
      const sy = 10 + sr() * 150;
      const g2 = ctx.createLinearGradient(sx, sy, sx + 34, sy - 20);
      g2.addColorStop(0, 'rgba(255,240,200,0.9)');
      g2.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.strokeStyle = g2;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 34, sy - 20);
      ctx.stroke();
      glowBlob(ctx, sx, sy, 3, '#fff2c0', 0.9);
    }
    for (let b2 = 0; b2 < 3; b2++) {
      ctx.strokeStyle = `rgba(${b2 === 1 ? '140,120,255' : '90,255,190'},0.16)`;
      ctx.lineWidth = 14 - b2 * 3;
      ctx.beginPath();
      for (let x = 0; x <= LW * 0.6; x += 8) {
        const y = 22 + b2 * 9 + Math.sin(x / 40 + b2) * 8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // campaign road
  for (let i = 0; i + 1 < nodes.length; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    if (!a || !b) continue;
    // a winding trail: a gentle bend plus a small meander, sampled as a polyline
    const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.08;
    const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.08;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / (len || 1);
    const ny = (b.x - a.x) / (len || 1);
    const steps = Math.max(12, Math.round(len / 6));
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const qx = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
      const qy = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y;
      const wob = Math.sin(t * Math.PI * 3 + i * 1.7) * Math.sin(t * Math.PI) * 5;
      if (k === 0) ctx.moveTo(qx + nx * wob, qy + ny * wob);
      else ctx.lineTo(qx + nx * wob, qy + ny * wob);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(20,12,6,0.45)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = cleared(a.id) ? 'rgba(240,208,128,0.95)' : 'rgba(216,200,160,0.75)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // labels
  ctx.font = '700 15px Cinzel, Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,240,200,0.85)';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(camp.land, 18, LH - 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(220,180,255,0.9)';
  ctx.fillText(camp.threat, LW - 18, 26);
  ctx.shadowBlur = 0;

  // compass rose
  compass(ctx, 48, 52);

  // aged edges
  const vg = ctx.createRadialGradient(LW / 2, LH / 2, LH * 0.35, LW / 2, LH / 2, LW * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,6,2,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, LW, LH);
}

function mountain(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, smoke: boolean): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.3, y, s * 1.1, s * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lighten(color, 0.15);
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x, y - s * 1.3);
  ctx.lineTo(x + 0.1 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(color, '#000000', 0.35);
  ctx.beginPath();
  ctx.moveTo(x, y - s * 1.3);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + 0.1 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = smoke ? '#ff7a2a' : '#f4f2ee';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.28, y - s * 0.95);
  ctx.lineTo(x, y - s * 1.3);
  ctx.lineTo(x + s * 0.28, y - s * 0.95);
  ctx.lineTo(x + s * 0.05, y - s * 1.05);
  ctx.closePath();
  ctx.fill();
}

function dune(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillStyle = 'rgba(120,80,30,0.28)';
  ctx.beginPath();
  ctx.moveTo(x - s * 1.4, y);
  ctx.quadraticCurveTo(x - s * 0.2, y - s * 0.9, x + s * 1.2, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,190,0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - s * 1.2, y - 0.5);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.85, x + s * 0.4, y - s * 0.45);
  ctx.stroke();
}

function compass(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255,235,190,0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = i % 2 ? 'rgba(255,235,190,0.8)' : 'rgba(200,170,110,0.8)';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.font = '700 8px Cinzel, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -25);
  ctx.restore();
}
