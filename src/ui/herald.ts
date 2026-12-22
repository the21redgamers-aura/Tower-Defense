import { audio } from '../audio/audio';
import { HERALD_LINES, HERALD_NAME, type HeraldLine, type HeraldTrigger } from '../data/herald';
import { FIXED_DT } from '../engine/constants';
import type { GameEvent } from '../engine/events';
import type { World } from '../engine/world';
import type { BossKind, EnemyKind } from '../types';
import { h } from './dom';

/** Triggers that bypass the global cooldown and the per-wave budget. */
const PRIORITY: ReadonlySet<HeraldTrigger> = new Set<HeraldTrigger>(['victory', 'flawlessVictory', 'defeat', 'bossArachna', 'bossMalakor', 'bossDreadlord', 'lowLives']);

/** Minimum seconds between two lines of the same trigger. */
const TRIGGER_COOLDOWN: Partial<Record<HeraldTrigger, number>> = {
  waveStart: 60,
  waveStartLate: 45,
  eliteWave: 45,
  newEnemy: 50,
  leak: 30,
  lowLives: 90,
  championLevelUp: 75,
  bigCombo: 50,
  towerSold: 90,
  idle: 80,
};

/** Chance a non-priority trigger actually speaks when allowed (keeps him from narrating everything). */
const CHANCE: Partial<Record<HeraldTrigger, number>> = {
  waveStart: 0.35,
  waveStartLate: 0.6,
  newEnemy: 0.7,
  leak: 0.7,
  championLevelUp: 0.5,
  towerSold: 0.5,
};

const GLOBAL_COOLDOWN = 9;
const IDLE_AFTER = 40;
const COMBO_KILLS = 8;
const COMBO_WINDOW = 1;
const BOSS_TRIGGER: Record<BossKind, HeraldTrigger> = { arachna: 'bossArachna', malakor: 'bossMalakor', dreadlord: 'bossDreadlord' };

let portraitUrl: string | null = null;

/** Brother Quill's tiny portrait: hooded old scribe-knight, spectacles, quill behind the ear. Bold ink, flat shading. */
export function heraldPortrait(): string {
  if (portraitUrl) return portraitUrl;
  const S = 96;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (!g) return '';
  const INK = '#1b120b';
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const shape = (fill: string, path: () => void, lw = 3.2): void => {
    g.beginPath();
    path();
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = lw;
    g.strokeStyle = INK;
    g.stroke();
  };
  // parchment medallion
  shape('#e9d6a6', () => g.arc(48, 48, 45, 0, Math.PI * 2), 3);
  g.save();
  g.beginPath();
  g.arc(48, 48, 43.5, 0, Math.PI * 2);
  g.clip();
  // quill (behind the hood, poking up past the ear)
  shape('#f4efe2', () => {
    g.moveTo(66, 52);
    g.quadraticCurveTo(84, 30, 90, 6);
    g.quadraticCurveTo(76, 22, 62, 46);
    g.closePath();
  }, 2.4);
  g.beginPath();
  g.moveTo(65, 50);
  g.quadraticCurveTo(80, 30, 89, 8);
  g.lineWidth = 1.4;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = '#b8352a';
  g.beginPath();
  g.moveTo(84, 18);
  g.quadraticCurveTo(88, 10, 90, 6);
  g.quadraticCurveTo(85, 12, 82, 16);
  g.fill();
  // shoulders: steel pauldrons with gold trim
  shape('#8d949a', () => {
    g.moveTo(6, 100);
    g.quadraticCurveTo(10, 72, 30, 68);
    g.lineTo(66, 68);
    g.quadraticCurveTo(86, 72, 90, 100);
    g.closePath();
  });
  g.beginPath();
  g.moveTo(14, 84);
  g.quadraticCurveTo(22, 74, 34, 73);
  g.moveTo(82, 84);
  g.quadraticCurveTo(74, 74, 62, 73);
  g.lineWidth = 2.4;
  g.strokeStyle = '#d9b25a';
  g.stroke();
  // hood
  shape('#4f5a3a', () => {
    g.moveTo(22, 80);
    g.quadraticCurveTo(14, 40, 30, 22);
    g.quadraticCurveTo(48, 6, 66, 22);
    g.quadraticCurveTo(82, 40, 74, 80);
    g.closePath();
  });
  // hood shadow (inner opening)
  shape('#2a2f1f', () => {
    g.moveTo(30, 76);
    g.quadraticCurveTo(25, 44, 36, 31);
    g.quadraticCurveTo(48, 20, 60, 31);
    g.quadraticCurveTo(71, 44, 66, 76);
    g.closePath();
  }, 2.2);
  // face
  shape('#e3b48c', () => g.ellipse(48, 50, 14, 16, 0, 0, Math.PI * 2), 2.6);
  // ear (quill tucked behind it)
  shape('#d8a27a', () => g.ellipse(62.5, 51, 3, 4.5, 0, 0, Math.PI * 2), 2);
  // beard
  shape('#ece7dc', () => {
    g.moveTo(34, 52);
    g.quadraticCurveTo(36, 62, 42, 62);
    g.quadraticCurveTo(48, 58, 54, 62);
    g.quadraticCurveTo(60, 62, 62, 52);
    g.quadraticCurveTo(66, 70, 56, 80);
    g.quadraticCurveTo(48, 86, 40, 80);
    g.quadraticCurveTo(30, 70, 34, 52);
    g.closePath();
  }, 2.6);
  // mustache
  shape('#ece7dc', () => {
    g.moveTo(48, 58);
    g.quadraticCurveTo(40, 55, 36, 61);
    g.quadraticCurveTo(43, 60, 48, 61);
    g.quadraticCurveTo(53, 60, 60, 61);
    g.quadraticCurveTo(56, 55, 48, 58);
    g.closePath();
  }, 2);
  // nose
  g.beginPath();
  g.moveTo(48, 47);
  g.quadraticCurveTo(51, 53, 47, 55);
  g.lineWidth = 2;
  g.strokeStyle = INK;
  g.stroke();
  // bushy brows
  g.fillStyle = '#ece7dc';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.moveTo(48 + sx * 3, 41);
    g.quadraticCurveTo(48 + sx * 9, 36, 48 + sx * 14, 41);
    g.quadraticCurveTo(48 + sx * 9, 40, 48 + sx * 3, 43);
    g.closePath();
    g.fill();
    g.lineWidth = 1.6;
    g.stroke();
  }
  // eyes + spectacles
  g.fillStyle = INK;
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.arc(48 + sx * 6.5, 47, 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = 2;
  g.strokeStyle = INK;
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.arc(48 + sx * 6.5, 47, 4.6, 0, Math.PI * 2);
    g.fillStyle = '#ffffff40';
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.moveTo(46, 46.5);
  g.quadraticCurveTo(48, 45, 50, 46.5);
  g.moveTo(59, 46);
  g.lineTo(62, 49);
  g.stroke();
  // lens glints
  g.strokeStyle = '#ffffffcc';
  g.lineWidth = 1.2;
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.arc(48 + sx * 6.5, 47, 3, -2.4, -1.6);
    g.stroke();
  }
  g.restore();
  // medallion rim
  g.beginPath();
  g.arc(48, 48, 45, 0, Math.PI * 2);
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();
  portraitUrl = c.toDataURL();
  return portraitUrl;
}

/**
 * The Herald: reacts to world events with short Chronicle lines, voiced from public/voice/<id>.mp3
 * when the file exists, and always subtitled on a small parchment scroll (unless subtitles are off).
 */
export class Herald {
  readonly el: HTMLElement;
  private readonly textEl: HTMLElement;
  private readonly lastUsed = new Map<HeraldTrigger, string>();
  private readonly lastAt = new Map<HeraldTrigger, number>();
  private readonly seenKinds = new Set<EnemyKind>();
  private readonly kills: number[] = [];
  private clock = 0;
  private lastLineAt = -Infinity;
  private idleT = 0;
  private spokenNonPriority = 0;
  private wavesStarted = 0;
  private started = false;
  private built = false;
  private shrineTold = false;
  private telegraphTold = 0;
  private lowWarned = false;
  private ended = false;
  /** Subtitle state. */
  private full = '';
  private typed = 0;
  private showT = 0;

  constructor(private readonly world: World, private readonly subtitles: () => boolean) {
    this.textEl = h('div', { class: 'herald-text' });
    this.el = h('div', { class: 'herald', 'aria-live': 'polite' },
      h('img', { class: 'herald-face', src: heraldPortrait(), alt: '' }),
      h('div', { class: 'herald-body' }, h('div', { class: 'herald-name' }, HERALD_NAME), this.textEl),
    );
  }

  /** Called once per frame with that frame's events. `paused` freezes the idle timer. */
  frame(dt: number, events: readonly GameEvent[], paused: boolean): void {
    const w = this.world;
    if (!this.started) {
      this.started = true;
      this.trigger('matchStart');
    }
    for (const ev of events) this.onEvent(ev);
    if (!paused && !this.ended) {
      this.clock += dt;
      const between = w.state === 'playing' && w.waves.counting && w.waves.running.length === 0 && w.enemies.length === 0;
      if (between) {
        this.idleT += dt;
        if (this.idleT >= IDLE_AFTER) {
          this.idleT = 0;
          this.trigger('idle');
        }
      } else this.idleT = 0;
    }
    this.updateSubtitle(dt);
  }

  private onEvent(ev: GameEvent): void {
    const w = this.world;
    switch (ev.t) {
      case 'waveStart': {
        this.wavesStarted++;
        this.idleT = 0;
        const plan = w.waves.plan(ev.wave);
        const fresh = plan.groups.some((g) => !this.seenKinds.has(g.kind) && !g.kind.match(/^(arachna|malakor|dreadlord)$/));
        for (const g of plan.groups) this.seenKinds.add(g.kind);
        if (ev.boss) break; // the boss gets its own line on spawn
        const total = w.waves.total;
        if (plan.groups.some((g) => g.elite) || ev.mutators.length > 0) this.trigger('eliteWave');
        else if (fresh && ev.wave > 1) this.trigger('newEnemy');
        else if (Number.isFinite(total) && ev.wave >= Math.ceil(total * 0.7)) this.trigger('waveStartLate');
        else if (ev.wave > 1) this.trigger('waveStart');
        break;
      }
      case 'bossSpawn':
        this.trigger(BOSS_TRIGGER[ev.kind]);
        break;
      case 'leak':
        if (!this.lowWarned && w.lives > 0 && w.lives <= w.maxLives * 0.25) {
          this.lowWarned = true;
          this.trigger('lowLives');
        } else this.trigger('leak');
        break;
      case 'waveClear':
        if (w.lives > w.maxLives * 0.5) this.lowWarned = false;
        break;
      case 'death': {
        const t = w.ticks * FIXED_DT;
        this.kills.push(t);
        while (this.kills.length && (this.kills[0] ?? 0) < t - COMBO_WINDOW) this.kills.shift();
        if (this.kills.length >= COMBO_KILLS) {
          this.kills.length = 0;
          this.trigger('bigCombo');
        }
        break;
      }
      case 'build':
        this.idleT = 0;
        if (!this.built) {
          this.built = true;
          this.trigger('firstBuild');
        }
        break;
      case 'crown':
        this.idleT = 0;
        this.trigger('championCrowned');
        break;
      case 'levelUp':
        this.trigger('championLevelUp');
        break;
      case 'sell':
        this.idleT = 0;
        this.trigger('towerSold');
        break;
      case 'shrineReady':
        if (!this.shrineTold) {
          this.shrineTold = true;
          this.trigger('shrineReady');
        }
        break;
      case 'bossTelegraph':
        if (this.telegraphTold < 2) {
          this.telegraphTold++;
          this.trigger('bossTelegraph');
        }
        break;
      case 'upgrade':
      case 'ability':
        this.idleT = 0;
        break;
      case 'victory':
        this.ended = true;
        this.trigger(w.lives >= w.maxLives ? 'flawlessVictory' : 'victory');
        break;
      case 'defeat':
        this.ended = true;
        this.trigger('defeat');
        break;
      default:
        break;
    }
  }

  private trigger(tr: HeraldTrigger): boolean {
    if (this.ended && tr !== 'victory' && tr !== 'flawlessVictory' && tr !== 'defeat') return false;
    const priority = PRIORITY.has(tr);
    const now = this.clock;
    const last = this.lastAt.get(tr);
    if (last !== undefined && now - last < (TRIGGER_COOLDOWN[tr] ?? 0)) return false;
    if (!priority) {
      if (now - this.lastLineAt < GLOBAL_COOLDOWN) return false;
      if (audio.speaking) return false;
      // Roughly one line per wave: allow a small head start for the opening chapters.
      if (this.spokenNonPriority >= this.wavesStarted + 2) return false;
      if (Math.random() > (CHANCE[tr] ?? 1)) return false;
    }
    const line = this.pick(tr);
    if (!line) return false;
    this.lastAt.set(tr, now);
    this.lastLineAt = now;
    if (!priority) this.spokenNonPriority++;
    audio.speak(line.id);
    this.show(line.text);
    return true;
  }

  private pick(tr: HeraldTrigger): HeraldLine | null {
    const lines = HERALD_LINES[tr];
    if (lines.length === 0) return null;
    const prev = this.lastUsed.get(tr);
    const pool = lines.length > 1 ? lines.filter((l) => l.id !== prev) : lines;
    const line = pool[Math.floor(Math.random() * pool.length)] ?? lines[0];
    if (line) this.lastUsed.set(tr, line.id);
    return line ?? null;
  }

  private show(text: string): void {
    if (!this.subtitles()) return;
    this.full = text;
    this.typed = 0;
    this.textEl.textContent = '';
    this.showT = 3.2 + text.length * 0.035;
    this.el.classList.add('show');
  }

  private updateSubtitle(dt: number): void {
    if (this.showT <= 0) return;
    if (!this.subtitles()) {
      this.showT = 0;
      this.el.classList.remove('show');
      return;
    }
    if (this.typed < this.full.length) {
      this.typed = Math.min(this.full.length, this.typed + dt * 55);
      this.textEl.textContent = this.full.slice(0, Math.ceil(this.typed));
    }
    this.showT -= dt;
    if (this.showT <= 0) this.el.classList.remove('show');
  }
}
