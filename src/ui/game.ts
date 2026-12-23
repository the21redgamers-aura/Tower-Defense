import { audio } from '../audio/audio';
import { DIFFICULTY } from '../data/difficulty';
import { BOSS_INTROS } from '../data/bossIntros';
import { ENEMIES } from '../data/enemies';
import { WIND_DEFS, bossMarks } from '../engine/telegraph';
import { MAPS } from '../data/maps';
import { CAMPAIGNS, isCampaignFinale } from '../data/campaigns';
import { MUTATORS } from '../data/mutators';
import { TOWERS, buildCost, resolveStats } from '../data/towers';
import { abilityCooldown, MAX_CHAMPION_LEVEL } from '../engine/champion';
import { CHAMPION_COST, COLS, ROWS, TILE } from '../engine/constants';
import { earlyCallBonus, starsFor, xpForLevel } from '../engine/economy';
import type { Tower } from '../engine/entities';
import type { GameEvent } from '../engine/events';
import { FixedLoop } from '../engine/loop';
import { towerDps, towerRange, towerRate } from '../engine/towers';
import { resonanceHint } from '../data/reactions';
import { totalReactions } from '../engine/resonance';
import { nextUpgrade, type PathId } from '../engine/upgrades';
import { World } from '../engine/world';
import { advise, type Hint } from '../engine/advisor';
import { Renderer, type Ghost } from '../render/renderer';
import { sprites } from '../render/sprites';
import { TARGET_MODES, TOWER_KINDS, type BossKind, type Difficulty, type MapDef, type TargetMode, type TowerKind } from '../types';
import type { App } from './app';
import { clear, h, img, setText } from './dom';
import { icon, starRow } from './icons';
import { BOON_BY_ID, CONSTELLATIONS, RARITY_NAME, REROLL_COST, type BoonDef } from '../data/boons';
import { canRerollBoons } from '../engine/boons';
import { diagnoseLeak, IntelUi } from './intel';
import { boonTargetTags, TAG_BLURB, tagBadge, towersWithTag, towerTypeBadges, vetLabel } from './tags';
import { VET_DMG, VET_KILLS } from '../engine/veteran';
import { SHRINE_CHARGE_TIME, SHRINE_CHOICES, SHRINE_INFO, type ShrineChoice } from '../engine/shrines';
import { commitMatchEnd, featContext, matchConfigFor, MatchTracker, type MatchOptions } from './matchTracker';
import { newFeats, type FeatDef } from '../data/feats';

/** True when the OS asks for less motion. */
function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const MODE_NAMES: Record<TargetMode, string> = { first: 'First', last: 'Last', strongest: 'Strongest', closest: 'Closest' };
const SPEEDS = [1, 2, 3] as const;

/** One battle: owns the World, the renderer, the fixed-step loop and the in-game DOM. */
export class GameSession {
  readonly world: World;
  private readonly renderer: Renderer;
  private readonly loop: FixedLoop;
  private readonly el: HTMLElement;
  private readonly stage: HTMLElement;
  /** Blurred copy of the map behind the canvas, so the letterbox shows the world, not black. */
  private readonly backdrop = h('canvas', { class: 'stage-bg', width: 176, height: 104 }) as HTMLCanvasElement;
  private backdropDone = false;
  private readonly side: HTMLElement;
  private paused = false;
  /** Advisor state: the running search, the hint on screen, and its card. */
  private hintJob: Generator<number, Hint, void> | null = null;
  private hint: Hint | null = null;
  private hintWasPaused = false;
  private hintCard!: HTMLElement;
  /** The last hint's marker, kept on the map after the card closes until the player acts. */
  private hintFollow: Hint | null = null;
  private hintFollowT = 0;
  private hBulb!: HTMLButtonElement;
  private speed = 1;
  private placing: TowerKind | null = null;
  private selected: Tower | null = null;
  private hoverTile: { tx: number; ty: number } | null = null;
  private hoverTower: Tower | null = null;
  private ended = false;
  private alpha = 0;
  private sideDirty = true;
  private sideKey = '';
  private toastT = 0;
  private readonly hAuto: HTMLElement;
  /** Sim time at which the field was last seen empty between waves (Auto-Wave). */
  private clearSince = -1;
  private featCheckT = 1;
  private bannerT = 0;
  private lastTap = { t: 0, tx: -1, ty: -1 };
  private readonly ro: ResizeObserver | null;
  /** Bestiary / personal-best tracking for this match. */
  private readonly tracker = new MatchTracker();
  private resultNotes: HTMLElement | null = null;
  private readonly unbind: (() => void)[] = [];

  // HUD refs
  private readonly hLives: HTMLElement;
  private readonly hGold: HTMLElement;
  private readonly hWave: HTMLElement;
  private readonly hCall: HTMLButtonElement;
  private readonly hPreview: HTMLElement;
  private readonly hSpeed: HTMLButtonElement[] = [];
  private readonly hPause: HTMLButtonElement;
  private readonly hMute: HTMLButtonElement;
  private readonly bossBar: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bossShield: HTMLElement;
  private readonly bossMarks: HTMLElement;
  private readonly bossStatus: HTMLElement;
  private bossMarkId = -1;
  private readonly bossIntro: HTMLElement;
  private bossIntroT = 0;
  private readonly banner: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly champBar: HTMLElement;
  private readonly champLv: HTMLElement;
  private readonly champXp: HTMLElement;
  private readonly abilBtns: { btn: HTMLButtonElement; mask: HTMLElement; txt: HTMLElement; name: HTMLElement }[] = [];
  private previewKey = '';
  /** An Astral Boon draft is on screen: the simulation waits for the pick. */
  private drafting = false;
  private readonly intel: IntelUi;
  /** Buttons whose enabled state depends on gold, refreshed every frame without rebuilding. */
  private gated: { el: HTMLButtonElement; ok: () => boolean }[] = [];

  constructor(
    private readonly app: App,
    el: HTMLElement,
    readonly map: MapDef,
    readonly diff: Difficulty,
    readonly endless: boolean,
    readonly opts: MatchOptions = {},
  ) {
    this.el = el;
    this.world = new World({
      map,
      difficulty: diff,
      endless,
      ...matchConfigFor(app, opts, (Date.now() ^ (map.id * 7919)) >>> 0),
    });
    this.world.floatingNumbers = app.save.settings.floatingText;
    this.loop = new FixedLoop(() => this.world.tick());

    // ---- HUD ----
    this.hLives = h('span', { class: 'v' });
    this.hGold = h('span', { class: 'v' });
    this.hWave = h('span', { class: 'v' });
    this.hCall = h('button', { class: 'callwave primary', title: 'Call the next wave early for bonus gold (N)', onclick: () => this.callWave() }, 'Call Wave');
    this.hAuto = h('button', { class: 'small autowave', title: 'Auto-Wave (A): call each next wave as soon as the field is clear, collecting the early-call bonus', onclick: () => this.toggleAutoWave() }, icon('refresh'), 'Auto');
    this.hAuto.classList.toggle('active', app.save.settings.autoWave);
    this.hPreview = h('div', { class: 'preview', title: 'Next wave' });
    const speedBox = h('div', { class: 'speed row' });
    for (const s of SPEEDS) {
      const b = h('button', { class: 'small', title: `Speed ${s}x (${s})`, onclick: () => this.setSpeed(s) }, `${s}x`);
      this.hSpeed.push(b);
      speedBox.append(b);
    }
    this.hPause = h('button', { class: 'small icon-btn', title: 'Pause (Space)', onclick: () => this.togglePause() }, icon('pause'));
    this.hMute = h('button', { class: 'small icon-btn', title: 'Mute', onclick: () => this.toggleMute() }, icon('sound'));
    this.hBulb = h('button', { class: 'hintbtn', title: 'Ask the advisor for the best next move (H)', onclick: () => this.askHint() }, icon('bulb'), 'Hint');
    const hud = h('div', { class: 'hud' },
      h('span', { class: 'mapname', title: map.name }, map.name, endless ? icon('infinity') : null),
      h('span', { class: 'stat lives', title: 'Lives' }, icon('heart'), this.hLives),
      h('span', { class: 'stat goldv', title: 'Gold' }, icon('coin'), this.hGold),
      h('span', { class: 'stat', title: 'Wave' }, icon('flag'), this.hWave),
      this.hPreview,
      h('div', { class: 'spacer' }),
      this.hBulb, this.hCall, this.hAuto, speedBox, this.hPause, this.hMute,
      h('button', { class: 'small icon-btn', title: 'Menu (Esc)', onclick: () => this.openPauseMenu() }, icon('menu')),
    );

    // ---- stage + overlays ----
    const canvas = h('canvas', { width: 704, height: 416 });
    this.renderer = new Renderer(canvas);
    this.renderer.setWorld(this.world);
    this.bossName = h('div', { class: 'nm' });
    this.bossFill = h('div', { class: 'fill' });
    this.bossShield = h('div', { class: 'shield' });
    this.bossMarks = h('div', { class: 'marks' });
    this.bossStatus = h('div', { class: 'st' });
    this.bossBar = h('div', { class: 'bossbar' }, this.bossName, h('div', { class: 'bar' }, this.bossFill, this.bossShield, this.bossMarks), this.bossStatus);
    this.bossIntro = h('div', { class: 'boss-intro', 'aria-live': 'polite' });
    this.banner = h('div', { class: 'banner' });
    this.toastEl = h('div', { class: 'toast' });
    this.champLv = h('div', { class: 'lv' });
    this.champXp = h('div');
    this.champBar = h('div', { class: 'champbar' },
      h('div', { class: 'champ-info' }, h('img', { src: sprites.crownIcon(), alt: '', class: 'champ-crown' }), this.champLv, h('div', { class: 'xp' }, this.champXp)),
    );
    for (const slot of [0, 1] as const) {
      const mask = h('div', { class: 'cdmask' });
      const txt = h('div', { class: 'cdtxt' });
      const name = h('span');
      const btn = h('button', { class: 'abil', onclick: () => this.ability(slot) }, h('span', { class: 'key' }, slot === 0 ? 'Q' : 'W'), name, mask, txt);
      this.abilBtns.push({ btn, mask, txt, name });
      this.champBar.append(btn);
    }
    this.hintCard = h('div', { class: 'hintcard' });
    this.intel = new IntelUi(this.world);
    this.stage = h('div', { class: 'stage' }, this.backdrop, canvas, h('div', { class: 'overlay-top' }, this.bossBar, this.banner), this.bossIntro, this.champBar, this.hintCard, this.toastEl, this.intel.el);
    this.side = h('div', { class: 'side' });
    el.append(hud, h('div', { class: 'game-main' }, this.stage, this.side));

    // ---- input ----
    const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement | Window, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions): void => {
      const f = fn as EventListener;
      target.addEventListener(type, f, opts);
      this.unbind.push(() => target.removeEventListener(type, f, opts));
    };
    on(canvas, 'pointermove', (e) => this.onPointerMove(e));
    on(canvas, 'pointerdown', (e) => this.onPointerDown(e));
    on(canvas, 'pointerleave', () => {
      this.hoverTile = null;
      this.hoverTower = null;
    });
    on(canvas, 'contextmenu', (e) => {
      e.preventDefault();
      this.deselect();
    });
    on(window, 'keydown', (e) => this.onKey(e));
    const onVis = (): void => {
      if (document.hidden && !this.paused && !this.ended) this.openPauseMenu();
    };
    document.addEventListener('visibilitychange', onVis);
    this.unbind.push(() => document.removeEventListener('visibilitychange', onVis));
    this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.fit()) : null;
    this.ro?.observe(this.stage);
    on(window, 'resize', () => this.fit());
    this.fit();
    this.setSpeed(1);
    this.updateHud(true);
    this.showBanner(endless ? 'Endless Skirmish' : map.name, `${DIFFICULTY[diff].name} · First wave in ${Math.ceil(this.world.waves.countdown)}s`);
  }

  // ---------- lifecycle ----------

  dispose(): void {
    for (const u of this.unbind) u();
    this.unbind.length = 0;
    this.ro?.disconnect();
    this.intel.dispose();
    clear(this.el);
  }

  onReturnFromMenu(): void {
    this.world.floatingNumbers = this.app.save.settings.floatingText;
    this.fit();
  }

  private fit(): void {
    const r = this.stage.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    this.renderer.resize(r.width, r.height);
    // Keep the overlays (wave banner, toasts, champion bar) on the map, not on the letterbox bars.
    const c = this.renderer.canvas.getBoundingClientRect();
    this.stage.style.setProperty('--pad-y', `${Math.max(0, (r.height - c.height) / 2)}px`);
    this.stage.style.setProperty('--pad-x', `${Math.max(0, (r.width - c.width) / 2)}px`);
  }

  frame(dt: number): void {
    if (!this.backdropDone) {
      const img = this.renderer.terrainImage;
      const bctx = this.backdrop.getContext('2d');
      if (img && bctx) {
        bctx.drawImage(img, 0, 0, this.backdrop.width, this.backdrop.height);
        this.backdropDone = true;
      }
    }
    // Boss kills get a brief slow-motion beat (presentation only: the fixed-step sim is unchanged).
    const slow = this.renderer.juice.timeScale(dt);
    if (!this.paused && !this.drafting && !this.ended) this.alpha = this.loop.advance(dt * slow);
    const evs = this.world.drainEvents();
    for (const ev of evs) this.onEvent(ev);
    this.tracker.observe(this.world);
    this.tickAutoWave();
    if (!this.ended && (this.featCheckT -= dt) <= 0) {
      this.featCheckT = 1;
      this.checkLiveFeats();
    }
    if (!this.ended && this.world.state !== 'playing') this.finish();
    if (!this.ended && !this.drafting && this.world.boons.draft) this.openDraft();
    if (this.selected && this.selected.sold) this.deselect();
    const fxDt = this.paused ? 0 : Math.min(0.05, dt) * this.speed;
    this.renderer.draw(this.world, this.alpha, {
      ghost: this.ghost(),
      selected: this.selected,
      hoverTower: this.placing ? null : this.hoverTower,
      showWisps: this.world.waves.counting || this.placing !== null,
      hint: this.hintMarker(),
    }, fxDt);
    this.stepHint();
    if (this.hintFollow && !this.paused && (this.hintFollowT -= dt) <= 0) this.hintFollow = null;
    this.intel.update(dt, this.paused || this.ended);
    this.updateHud(false);
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.toastEl.classList.remove('show');
    }
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner.classList.remove('show');
    }
    if (this.bossIntroT > 0 && !this.paused) {
      this.bossIntroT -= dt;
      if (this.bossIntroT <= 0) this.bossIntro.classList.remove('show');
    }
  }

  private onEvent(ev: GameEvent): void {
    this.tracker.onEvent(ev);
    const s = this.app.save.settings;
    const calm = s.reduceMotion || prefersReducedMotion();
    const juice = this.renderer.juice;
    juice.opt.floatingText = s.floatingText;
    juice.opt.screenShake = s.screenShake && !calm;
    juice.opt.reduceMotion = calm;
    this.renderer.effects.handle(ev, { floatingText: s.floatingText, screenShake: s.screenShake && !calm });
    juice.handle(ev);
    audio.onEvent(ev);
    this.intel.onEvent(ev);
    switch (ev.t) {
      case 'waveStart': {
        const sub = [ev.boss ? `${ENEMIES[ev.boss].name} approaches!` : '', ...ev.mutators.map((m) => MUTATORS[m].name)].filter(Boolean).join(' · ');
        this.showBanner(`Wave ${ev.wave}`, sub);
        this.sideDirty = true;
        break;
      }
      case 'waveClear':
        this.sideDirty = true;
        break;
      case 'error':
        this.toast(ev.message, true);
        break;
      case 'leak':
        break;
      case 'bossAbility':
        if (this.bossIntroT <= 0) this.showBanner(ev.name, ENEMIES[ev.kind].name);
        break;
      case 'bossSpawn':
        this.showBossIntro(ev.kind);
        break;
      case 'levelUp':
      case 'veteran':
      case 'crown':
      case 'build':
      case 'upgrade':
      case 'sell':
        this.hintFollow = null;
        this.sideDirty = true;
        break;
      default:
        break;
    }
  }

  // ---------- commands ----------

  private callWave(): void {
    const bonus = this.world.callNextWave();
    if (bonus < 0) return;
    if (bonus > 0) this.renderer.effects.float(this.world.keepX, this.world.keepY - 30, `+${bonus}g early`, '#ffd23a', 9, 1.2);
    audio.play('horn');
  }

  private toggleAutoWave(): void {
    const s = this.app.save.settings;
    s.autoWave = !s.autoWave;
    this.app.persist();
    this.hAuto.classList.toggle('active', s.autoWave);
    this.clearSince = -1;
    this.toast(s.autoWave ? 'Auto-Wave on: waves start as soon as the field is clear' : 'Auto-Wave off', false);
    audio.play('click');
  }

  /** Auto-Wave: after the first wave, call the next one ~1.5s (game time) after the field empties. */
  private tickAutoWave(): void {
    const w = this.world;
    if (!this.app.save.settings.autoWave || this.ended || this.paused || this.drafting || w.boons.draft) return;
    if (w.state !== 'playing' || w.waves.current < 1 || !w.waves.canCallEarly() || w.enemies.some((e) => e.alive)) {
      this.clearSince = -1;
      return;
    }
    if (this.clearSince < 0) this.clearSince = w.time;
    else if (w.time - this.clearSince >= 1.5) {
      this.clearSince = -1;
      this.callWave();
    }
  }

  private setSpeed(s: number): void {
    this.speed = s;
    this.loop.speed = s;
    this.hSpeed.forEach((b, i) => b.classList.toggle('active', SPEEDS[i] === s));
  }

  // ---------- advisor ----------

  private askHint(): void {
    if (this.ended || this.hintJob || this.world.state !== 'playing') return;
    audio.play('click');
    this.hintWasPaused = this.paused;
    if (!this.paused) this.togglePause();
    this.banner.classList.remove('show');
    this.hint = null;
    this.hintJob = advise(this.world);
    this.hBulb.disabled = true;
    this.showHintCard(h('div', { class: 'hc-title' }, icon('bulb'), 'The advisor is studying your battle\u2026'),
      h('div', { class: 'hc-bar' }, h('div', { class: 'hc-fill', style: 'width:0%' })),
      h('div', { class: 'hc-reason muted' }, 'Replaying your run and testing every move you can afford over the next waves.'));
  }

  /** Runs the advisor search for a few milliseconds per frame so the page stays smooth. */
  private stepHint(): void {
    const job = this.hintJob;
    if (!job) return;
    const until = performance.now() + 12;
    while (performance.now() < until) {
      const r = job.next();
      if (r.done) {
        this.hintJob = null;
        this.hBulb.disabled = false;
        this.presentHint(r.value);
        return;
      }
      const fill = this.hintCard.querySelector<HTMLElement>('.hc-fill');
      if (fill) fill.style.width = `${Math.round(r.value * 100)}%`;
    }
  }

  private presentHint(hint: Hint): void {
    this.hint = hint;
    audio.play('upgrade');
    // Advice only: the player makes the move themselves. The marker on the map shows where.
    const leak = this.intel.lastLeak;
    this.showHintCard(
      h('div', { class: 'hc-title' }, icon('bulb'), hint.title),
      h('div', { class: 'hc-reason' }, hint.reason),
      hint.cmd ? h('div', { class: 'hc-reason muted' }, 'The glowing ring on the map marks the spot.') : null,
      leak ? h('div', { class: 'hc-reason' }, h('b', null, `Last leak (${ENEMIES[leak].name}): `), diagnoseLeak(this.world, leak)) : null,
      hint.approximate ? h('div', { class: 'hc-reason muted' }, 'Best guess: this battle could not be replayed exactly.') : null,
      h('div', { class: 'row' }, h('div', { class: 'spacer' }), h('button', { class: 'primary small', onclick: () => this.closeHint() }, icon('check'), 'Got it')),
    );
  }

  private closeHint(): void {
    // Leave the marker up so the player can follow the advice themselves.
    if (this.hint?.cmd) { this.hintFollow = this.hint; this.hintFollowT = 15; }
    this.hint = null;
    this.hintCard.classList.remove('show');
    if (this.paused && !this.hintWasPaused) this.togglePause();
  }

  private showHintCard(...children: (HTMLElement | null)[]): void {
    clear(this.hintCard);
    for (const c of children) if (c) this.hintCard.append(c);
    // Keep the card clear of the highlighted spot: dock it at the top when the spot is low.
    const spot = this.hint ? this.hintMarker() : null;
    this.hintCard.classList.toggle('top', spot !== null && spot.y > 416 * 0.52);
    this.hintCard.classList.add('show');
  }

  private hintMarker(): { x: number; y: number; r: number } | null {
    const hint = this.hint ?? this.hintFollow;
    if (!hint) return null;
    if (hint.tx !== undefined && hint.ty !== undefined) return { x: hint.tx * TILE + TILE / 2, y: hint.ty * TILE + TILE / 2, r: 15 };
    if (hint.towerId !== undefined) {
      const t = this.world.towerById(hint.towerId);
      if (t) return { x: t.x, y: t.y, r: 17 };
    }
    return null;
  }

  private togglePause(): void {
    if (this.ended) return;
    this.paused = !this.paused;
    this.loop.reset();
    clear(this.hPause);
    this.hPause.append(icon(this.paused ? 'play' : 'pause'));
    this.hPause.classList.toggle('active', this.paused);
    if (this.paused) this.showBanner('Paused', 'Press Space to resume');
    else {
      this.banner.classList.remove('show');
      this.bannerT = 0;
    }
  }

  private toggleMute(): void {
    const s = this.app.save.settings;
    s.muted = !s.muted;
    this.app.applyAudioSettings();
    this.app.persist();
  }

  private ability(slot: 0 | 1): void {
    if (this.paused || this.ended) return;
    if (!this.world.useAbility(slot)) {
      const c = this.world.champion?.champion;
      if (c) this.toast('Ability recharging', true);
    }
  }

  private selectPlacing(kind: TowerKind): void {
    if (!this.world.mods.unlocked.has(kind)) {
      this.toast('Locked: unlock it in the Astral Skill Tree', true);
      audio.play('error');
      return;
    }
    this.placing = this.placing === kind ? null : kind;
    this.selected = null;
    this.sideDirty = true;
    audio.play('click');
  }

  private deselect(): void {
    this.placing = null;
    this.selected = null;
    this.sideDirty = true;
  }

  private tileAt(clientX: number, clientY: number): { tx: number; ty: number } | null {
    const p = this.renderer.toWorld(clientX, clientY);
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor(p.y / TILE);
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
    return { tx, ty };
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    this.hoverTile = this.tileAt(e.clientX, e.clientY);
    this.hoverTower = this.hoverTile ? this.world.towerAt(this.hoverTile.tx, this.hoverTile.ty) : null;
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.ended) return;
    if (e.button === 2) return;
    const tile = this.tileAt(e.clientX, e.clientY);
    if (!tile) return;
    const touch = e.pointerType === 'touch';
    if (touch) this.hoverTile = tile;
    const existing = this.world.towerAt(tile.tx, tile.ty);
    const shrine = this.world.shrines.at(tile.tx, tile.ty);
    if (shrine >= 0 && !existing) {
      this.placing = null;
      this.openShrine(shrine);
      return;
    }
    if (this.placing && !existing) {
      // Touch: first tap previews the ghost, second tap on the same tile confirms.
      if (touch) {
        const now = performance.now();
        const same = this.lastTap.tx === tile.tx && this.lastTap.ty === tile.ty && now - this.lastTap.t < 1500;
        this.lastTap = { t: now, tx: tile.tx, ty: tile.ty };
        if (!same) return;
        this.lastTap.t = 0;
      }
      const kind = this.placing;
      const t = this.world.build(kind, tile.tx, tile.ty);
      if (t) {
        if (!e.shiftKey) this.placing = null;
        this.selected = e.shiftKey ? null : t;
        this.sideDirty = true;
      } else {
        audio.play('error');
      }
      return;
    }
    if (existing) {
      this.placing = null;
      this.selected = existing;
      audio.play('click');
    } else {
      this.selected = null;
    }
    this.sideDirty = true;
  }

  private onKey(e: KeyboardEvent): void {
    if (this.app.current !== 'game' || this.ended) return;
    if (document.querySelector('.modal-back')) return;
    const k = e.key;
    let handled = true;
    if (k === ' ') this.togglePause();
    else if (k === '1' || k === '2' || k === '3') this.setSpeed(Number(k));
    else if (k === 'q' || k === 'Q') this.ability(0);
    else if (k === 'w' || k === 'W') this.ability(1);
    else if (k === 'n' || k === 'N') this.callWave();
    else if (k === 'a' || k === 'A') this.toggleAutoWave();
    else if (k === 'h' || k === 'H') this.askHint();
    else if (k === 'g' || k === 'G') this.openTowerGuide();
    else if (k === 'u' || k === 'U') this.upgradeSelected(null);
    else if (k === 'Backspace' || k === 'Delete') this.sellSelected();
    else if (k === 'Escape') {
      if (this.hintJob || this.hint) {
        this.hintJob = null;
        this.hBulb.disabled = false;
        this.closeHint();
      } else if (this.placing || this.selected) this.deselect();
      else this.openPauseMenu();
    } else handled = false;
    if (handled) e.preventDefault();
  }

  private upgradeSelected(path: PathId | null): void {
    const t = this.selected;
    if (!t || t.sold) return;
    let p = path;
    if (p === null && t.def.family === 'dual') {
      const a = nextUpgrade(t, 'A');
      const b = nextUpgrade(t, 'B');
      // U picks the path that is already ahead (or A), skipping locked paths.
      const prefer: PathId = t.pathB > t.pathA ? 'B' : 'A';
      const other: PathId = prefer === 'A' ? 'B' : 'A';
      const ok = (o: typeof a): boolean => !!o && o.allowed;
      p = ok(prefer === 'A' ? a : b) ? prefer : ok(other === 'A' ? a : b) ? other : null;
      if (!p) return;
    }
    if (this.world.upgrade(t, p)) this.sideDirty = true;
    else audio.play('error');
  }

  private sellSelected(): void {
    const t = this.selected;
    if (!t || t.sold) return;
    if (this.opts.purist) {
      this.toast('Purist: towers cannot be sold', true);
      return;
    }
    this.world.sell(t);
    this.selected = null;
    this.sideDirty = true;
  }

  private ghost(): Ghost | null {
    if (!this.placing || !this.hoverTile) return null;
    const { tx, ty } = this.hoverTile;
    if (this.world.towerAt(tx, ty)) return null;
    const chk = this.world.canPlace(this.placing, tx, ty);
    return { kind: this.placing, tx, ty, ok: chk.ok, reason: chk.reason };
  }

  // ---------- HUD ----------

  /**
   * Feats that need no victory (a big skewer, a caught courier...) are granted the moment they
   * happen, so quitting afterwards never loses them. Win-only feats wait for the results screen.
   */
  private checkLiveFeats(): void {
    if (this.app.save.settings.sandbox || this.world.state !== 'playing') return;
    const recs = this.app.save.records;
    const got = newFeats(recs.feats, featContext(this.app, { mapId: this.map.id, diff: this.diff, endless: this.endless, won: false, opts: this.opts, world: this.world, tracker: this.tracker }));
    if (!got.length) return;
    for (const f of got) recs.feats.push(f.id);
    this.app.persist();
    const f = got[got.length - 1] as FeatDef;
    this.toast(`Feat earned: ${f.name} (+${f.shards} shard${f.shards > 1 ? 's' : ''})`, false);
    this.toastEl.classList.add('feat');
    this.toastT = 3.5;
    audio.play('levelup');
  }

  private toast(msg: string, bad: boolean): void {
    this.toastEl.classList.remove('feat');
    setText(this.toastEl, msg);
    this.toastEl.style.borderColor = bad ? '' : 'var(--gold2)';
    this.toastEl.classList.add('show');
    this.toastT = 2.2;
  }

  /** The boss title card: herald line, name and one piece of advice, for about four seconds. */
  private showBossIntro(kind: BossKind): void {
    const intro = BOSS_INTROS[kind];
    clear(this.bossIntro);
    this.bossIntro.append(
      h('div', { class: 'herald' }, intro.herald),
      h('div', { class: 'name' }, ENEMIES[kind].name),
      h('div', { class: 'rule' }),
      h('div', { class: 'line' }, intro.line),
    );
    this.bossIntro.classList.remove('show');
    void this.bossIntro.offsetWidth;
    this.bossIntro.classList.add('show');
    this.bossIntroT = 4.2;
    this.banner.classList.remove('show');
    this.bannerT = 0;
  }

  private showBanner(title: string, sub: string): void {
    clear(this.banner);
    this.banner.append(title, sub ? h('small', null, sub) : '');
    this.banner.classList.add('show');
    this.bannerT = this.paused ? Infinity : 2.6;
  }

  private updateHud(force: boolean): void {
    const w = this.world;
    setText(this.hLives, String(w.lives));
    setText(this.hGold, String(Math.floor(w.gold)));
    const total = w.waves.total;
    setText(this.hWave, `Wave ${w.waves.current}${Number.isFinite(total) ? `/${total}` : ''}`);
    const canCall = w.waves.canCallEarly() && w.state === 'playing';
    this.hCall.disabled = !canCall;
    setText(this.hCall, canCall ? `Call Wave ${w.waves.next} (+${earlyCallBonus(w.waves.countdown)}g) ${Math.ceil(w.waves.countdown)}s` : 'Wave in progress');
    const muted = this.app.save.settings.muted;
    if (this.hMute.dataset.muted !== String(muted)) {
      this.hMute.dataset.muted = String(muted);
      clear(this.hMute);
      this.hMute.append(icon(muted ? 'mute' : 'sound'));
    }

    // next-wave preview
    const nextN = w.waves.allLaunched ? 0 : w.waves.next;
    const pk = `${nextN}`;
    if (force || pk !== this.previewKey) {
      this.previewKey = pk;
      clear(this.hPreview);
      if (nextN > 0) {
        const plan = w.waves.plan(nextN);
        this.intel.renderPreview(this.hPreview, plan);
        for (const m of plan.mutators) this.hPreview.append(h('span', { class: 'pv elite', title: MUTATORS[m].desc }, MUTATORS[m].name));
      }
    }

    // boss bar
    const boss = w.activeBoss;
    this.bossBar.classList.toggle('show', !!boss);
    audio.setBoss(boss && !this.ended ? (boss.kind as BossKind) : null);
    if (boss) {
      setText(this.bossName, boss.def.name);
      const frac = Math.max(0, boss.hp / boss.maxHp);
      this.bossFill.style.transform = `scaleX(${frac})`;
      this.bossShield.style.width = `${Math.min(100, (boss.shield / boss.maxHp) * 100)}%`;
      if (this.bossMarkId !== boss.id) {
        this.bossMarkId = boss.id;
        clear(this.bossMarks);
        for (const m of bossMarks(boss.kind as BossKind)) {
          this.bossMarks.append(h('i', { style: `left:${m.at * 100}%`, title: `${Math.round(m.at * 100)}%: ${m.name}`, 'data-at': String(m.at) }));
        }
      }
      for (const el of this.bossMarks.children) (el as HTMLElement).classList.toggle('passed', frac < Number((el as HTMLElement).dataset.at));
      const echoes = boss.sheltered ? w.enemies.filter((o) => o.alive && o.kind === 'bellecho').length : 0;
      const status =
        boss.windT > 0
          ? `Winding up: ${WIND_DEFS[boss.windAbil]?.name ?? 'ability'}`
          : boss.burrowT > 0
            ? 'Burrowed: untouchable until it surfaces'
            : boss.sheltered
              ? `Sheltered by ${echoes} Bell Echo${echoes === 1 ? '' : 'es'}: takes half damage`
              : boss.enraged
                ? 'Enraged'
                : '';
      setText(this.bossStatus, status);
      this.bossBar.classList.toggle('warn', boss.windT > 0);
      this.bossBar.classList.toggle('sheltered', boss.sheltered && boss.windT <= 0);
    } else this.bossMarkId = -1;

    // champion bar
    const ct = w.champion;
    const c = ct?.champion;
    this.champBar.classList.toggle('show', !!c);
    if (ct && c) {
      setText(this.champLv, `Lv ${c.level}`);
      this.champXp.style.width = c.level >= MAX_CHAMPION_LEVEL ? '100%' : `${Math.min(100, (c.xp / xpForLevel(c.level)) * 100)}%`;
      ct.def.abilities.forEach((a, i) => {
        const ab = this.abilBtns[i];
        if (!ab) return;
        const cd = i === 0 ? c.cdQ : c.cdW;
        const max = abilityCooldown(w, a);
        setText(ab.name, a.name);
        ab.btn.title = `${a.name}: ${a.desc}`;
        ab.mask.style.setProperty('--p', String(cd > 0 ? Math.min(1, cd / max) : 0));
        setText(ab.txt, cd > 0 ? String(Math.ceil(cd)) : '');
      });
    }

    // side panel: rebuild only when the inputs change
    const t = this.selected;
    const key = [
      this.placing, t?.id, t?.tier, t?.pathA, t?.pathB, t?.mode, t?.champion?.level, w.championUsed,
      this.sideDirty ? Math.random() : 0,
    ].join('|');
    if (force || key !== this.sideKey) {
      this.sideKey = key;
      this.sideDirty = false;
      this.renderSide();
    }
    for (const g of this.gated) {
      const dis = !g.ok();
      if (g.el.disabled !== dis) g.el.disabled = dis;
    }
  }

  private renderSide(): void {
    const side = this.side;
    clear(side);
    this.gated = [];
    const w = this.world;
    const t = this.selected;
    if (t && !t.sold) {
      this.renderInspector(t);
      return;
    }
    side.append(h('div', { class: 'side-head' }, h('h3', null, 'Build'),
      h('button', { class: 'small guide-btn', title: 'Tower Guide (G): what every tower and type does', onclick: () => this.openTowerGuide() }, icon('book'), 'Guide')));
    // Compact two-column grid so all eight towers fit without scrolling; full details live in
    // the tooltip and the Tower Guide.
    const grid = h('div', { class: 'build-grid' });
    for (const k of TOWER_KINDS) {
      const def = TOWERS[k];
      const unlocked = w.mods.unlocked.has(k);
      // The Ballista belongs to Campaign II; do not tease it as a Skill Tree unlock elsewhere.
      if (k === 'ballista' && !unlocked) continue;
      const cost = buildCost(def);
      const btn = h('button', {
        class: `build-btn${this.placing === k ? ' sel' : ''}${unlocked ? '' : ' locked'}`,
        title: unlocked ? `${def.name} (${cost}g)\n${def.role}\n${def.desc}` : `${def.name}: unlock in the Astral Skill Tree`,
        onclick: () => this.selectPlacing(k),
      }, img(sprites.towerIcon(k, 1)),
      h('span', { class: 'nm' }, def.name),
      h('span', { class: 'bb-foot' }, h('span', { class: 'cost' }, unlocked ? `${cost}g` : icon('lock')), towerTypeBadges(k)));
      if (unlocked) this.gated.push({ el: btn, ok: () => w.gold >= cost || this.placing === k });
      grid.append(btn);
    }
    side.append(grid);
    this.renderBoonList(side);
    side.append(h('div', { class: 'muted', style: 'font-size:11px;line-height:1.4' },
      this.placing ? 'Click a tile to build. Shift+click to keep building. Right-click or Esc to cancel. On touch: tap twice to confirm.' : 'Select a tower to inspect, upgrade, sell or crown it.'));
  }

  private renderInspector(t: Tower): void {
    const side = this.side;
    const w = this.world;
    const def = t.def;
    const isDual = def.family === 'dual';
    const tierName = def.family === 'linear' ? (def.tiers[t.tier - 1]?.name ?? def.name) : def.name;
    side.append(
      h('div', { class: 'insp-head' },
        img(sprites.towerIcon(t.kind, t.tier, t.pathA, t.pathB)),
        h('div', null,
          h('div', { class: 'insp-name' }, t.champion ? icon('crown') : null, tierName),
          h('div', { class: 'muted', style: 'font-size:11px' }, isDual ? `Path ${t.pathA}-${t.pathB}` : `Tier ${t.tier}`),
          towerTypeBadges(t.kind, true),
          t.champion ? h('div', { class: 'gold', style: 'font-size:11px' }, `Ascendant Champion Lv ${t.champion.level}`) : null,
        ),
      ),
      h('div', { class: 'insp-stats' },
        h('span', { class: 'k' }, 'DPS'), h('span', null, towerDps(w, t).toFixed(1)),
        h('span', { class: 'k' }, 'Damage'), h('span', null, `${Math.round(t.stats.damage)} ${t.stats.dmgType}`),
        h('span', { class: 'k' }, 'Range'), h('span', null, `${(towerRange(w, t) / TILE).toFixed(1)} tiles${t.highGround ? ' (high ground)' : ''}`),
        h('span', { class: 'k' }, 'Rate'), h('span', null, `${towerRate(w, t).toFixed(2)}/s`),
        h('span', { class: 'k' }, 'Air'), h('span', null, t.stats.hitsAir ? 'Yes' : 'No'),
        h('span', { class: 'k' }, 'Kills'), h('span', null, String(t.kills)),
        h('span', { class: 'k' }, 'Veteran'), h('span', { class: 'vet', title: `Towers earn a rank at ${VET_KILLS.join(', ')} kills. Each rank adds +${Math.round(VET_DMG * 100)}% damage.` }, vetLabel(t)),
      ),
    );
    const reso = resonanceHint(t.kind);
    if (reso) side.append(h('div', { class: 'muted', style: 'font-size:11px;line-height:1.4' }, `Resonates with: ${reso}`));
    if (t.stats.summonCount === 0 && t.stats.hasteAura === 0) {
      const modes = h('div', { class: 'tmodes' });
      for (const m of TARGET_MODES) {
        modes.append(h('button', { class: t.mode === m ? 'active' : '', onclick: () => { w.setTargetMode(t, m); this.sideDirty = true; audio.play('click'); } }, MODE_NAMES[m]));
      }
      side.append(h('div', { class: 'muted', style: 'font-size:11px' }, 'Targeting'), modes);
    }

    // upgrades
    const paths: (PathId | null)[] = isDual ? ['A', 'B'] : [null];
    for (const p of paths) {
      const opt = nextUpgrade(t, p);
      const pathDef = def.family === 'dual' ? (p === 'A' ? def.pathA : def.pathB) : null;
      const level = p === 'A' ? t.pathA : p === 'B' ? t.pathB : t.tier;
      const maxLevel = def.family === 'dual' ? 4 : 5;
      const pips = h('div', { class: 'pips' });
      for (let i = 0; i < maxLevel; i++) {
        const locked = def.family === 'dual' && i >= 2 && (p === 'A' ? t.pathB : t.pathA) >= 3;
        pips.append(h('span', { class: `pip${i < level ? ' on' : locked ? ' lock' : ''}` }));
      }
      if (pathDef) side.append(h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', { style: 'font-size:12px' }, `${p}: ${pathDef.name}`), pips));
      else side.append(h('div', { class: 'row', style: 'justify-content:space-between' }, h('span', { style: 'font-size:12px' }, 'Upgrades'), pips));
      if (!opt) {
        side.append(h('div', { class: 'muted', style: 'font-size:11px' }, 'Fully upgraded'));
        continue;
      }
      const cost = opt.info.cost;
      const ub = h('button', {
        class: 'upg',
        disabled: !opt.allowed,
        title: opt.allowed ? '' : opt.reason,
        onclick: () => this.upgradeSelected(p),
      },
      h('span', { class: 'nm' }, `${opt.info.name}${p === null ? ' (U)' : ''}`),
      h('span', null, opt.info.desc),
      this.upgradeDelta(t, p),
      h('span', { class: opt.allowed ? 'cost' : 'bad' }, opt.allowed ? `${cost}g` : opt.reason));
      if (opt.allowed) this.gated.push({ el: ub, ok: () => w.gold >= cost });
      side.append(ub);
    }

    // crown
    if (!t.champion) {
      if (!w.championUsed) {
        const tierOk = t.displayTier >= 3;
        const cb = h('button', {
          class: 'crownbtn',
          title: 'Crown this tower as your Ascendant Champion (once per battle, Tier 3+)',
          onclick: () => {
            if (w.crown(t)) this.sideDirty = true;
            else this.toast(w.canCrown(t).reason, true);
          },
        }, icon('crown'), `Crown Champion (${CHAMPION_COST}g)`, tierOk ? null : h('div', { style: 'font-size:10px;font-weight:normal' }, 'Requires a Tier 3+ tower'));
        this.gated.push({ el: cb, ok: () => w.canCrown(t).ok });
        side.append(cb);
      }
    } else {
      for (const a of def.abilities) side.append(h('div', { style: 'font-size:11px' }, h('b', { class: 'gold' }, a.name), `: ${a.desc}`));
    }

    side.append(h('div', { class: 'insp-foot' },
      this.opts.purist ? h('button', { class: 'danger', disabled: true, title: 'Purist runs cannot sell' }, 'No selling') : h('button', { class: 'danger', title: 'Sell (Backspace/Delete)', onclick: () => this.sellSelected() }, `Sell ${w.sellValue(t)}g`),
      h('button', { class: 'small', title: 'Close (Esc)', onclick: () => this.deselect() }, 'Close'),
    ));
  }

  /** "DPS 22 → 33 · Range 4.2 → 4.5": what the next upgrade on this path changes, with boons and buffs applied. */
  private upgradeDelta(t: Tower, p: PathId | null): HTMLElement | null {
    const w = this.world;
    const def = t.def;
    const tier = def.family === 'linear' ? t.tier + 1 : t.tier;
    const a = p === 'A' ? t.pathA + 1 : t.pathA;
    const b = p === 'B' ? t.pathB + 1 : t.pathB;
    const before = { dps: towerDps(w, t), range: towerRange(w, t) / TILE, air: t.stats.hitsAir };
    const saved = t.stats;
    t.stats = resolveStats(def, tier, a, b);
    const after = { dps: towerDps(w, t), range: towerRange(w, t) / TILE, air: t.stats.hitsAir };
    t.stats = saved;
    const parts: HTMLElement[] = [];
    const delta = (label: string, x: number, y: number, digits: number): void => {
      if (Math.abs(y - x) < (digits ? 0.05 : 0.5)) return;
      parts.push(h('span', { class: y > x ? 'up' : 'down' }, `${label} ${x.toFixed(digits)} \u2192 ${y.toFixed(digits)}`));
    };
    if (before.dps > 0 || after.dps > 0) delta('DPS', before.dps, after.dps, 0);
    delta('Range', before.range, after.range, 1);
    if (!before.air && after.air) parts.push(h('span', { class: 'up' }, 'Hits air'));
    return parts.length ? h('span', { class: 'upg-delta' }, ...parts) : null;
  }

  // ---------- Astral Boons ----------

  private boonCard(def: BoonDef, key: number, onPick: () => void): HTMLElement {
    return h('button', { class: `boon-card r-${def.rarity}${def.pact ? ' pact' : ''}`, onclick: onPick },
      h('div', { class: 'boon-key' }, String(key)),
      h('div', { class: 'boon-rarity' }, def.pact ? `Pact · ${RARITY_NAME[def.rarity]}` : RARITY_NAME[def.rarity]),
      h('div', { class: 'boon-name' }, def.name),
      h('div', { class: 'boon-tags' }, ...def.tags.map((t) => tagBadge(t))),
      h('div', { class: 'boon-desc' }, def.desc),
      this.boonAffects(def),
      def.drawback ? h('div', { class: 'boon-drawback' }, def.drawback) : null,
      h('div', { class: 'boon-flavor' }, def.flavor),
    );
  }

  /** One screen that explains every tower and every tower type. The battle holds while it is open. */
  private openTowerGuide(): void {
    if (this.ended || document.querySelector('.modal-back')) return;
    audio.play('click');
    const wasDrafting = this.drafting;
    this.drafting = true;
    this.loop.reset();
    let closeFn = (): void => {};
    const done = (): void => {
      closeFn();
      this.drafting = wasDrafting;
      this.loop.reset();
    };
    const w = this.world;
    const types = (['Wild', 'Iron', 'Flame', 'Frost', 'Arcane', 'Holy'] as const).map((t) =>
      h('div', { class: 'tg-type' }, tagBadge(t), h('span', { class: 'tg-blurb' }, TAG_BLURB[t]),
        h('span', { class: 'tg-list' }, towersWithTag(t).map((k) => TOWERS[k].name.split(' ').pop()).join(', '))));
    const cards = TOWER_KINDS.map((k) => {
      const def = TOWERS[k];
      const unlocked = w.mods.unlocked.has(k);
      return h('div', { class: `tg-card${unlocked ? '' : ' locked'}` },
        img(sprites.towerIcon(k, 1), 'tg-icon'),
        h('div', { class: 'tg-body' },
          h('div', { class: 'tg-name' }, def.name, towerTypeBadges(k, true)),
          h('div', { class: 'tg-role gold' }, def.role),
          h('div', { class: 'tg-desc' }, def.desc),
          h('div', { class: 'tg-meta muted' }, `${buildCost(def)}g · ${def.base.dmgType} damage · ${def.base.hitsAir ? 'hits air' : 'ground only'}${unlocked ? '' : k === 'ballista' ? ' · Campaign II maps' : ' · locked (Skill Tree)'}`),
        ));
    });
    closeFn = this.app.modal((close) => {
      closeFn = close;
      return h('div', { class: 'tower-guide' },
        h('div', { class: 'row' }, h('h2', null, icon('book'), ' Tower Guide'), h('div', { class: 'spacer' }), h('button', { class: 'small', onclick: done }, icon('close'), 'Close')),
        h('p', { class: 'muted' }, 'Every tower has a type symbol. Power-ups that say "Iron towers" or "Flame towers" boost every tower with that symbol. Some towers have two types and count for both.'),
        h('h3', null, 'Types'),
        h('div', { class: 'tg-types' }, ...types),
        h('h3', null, 'Towers'),
        h('div', { class: 'tg-grid' }, ...cards),
      );
    }, false, done);
  }

  /** "Affects: [icon] Dwarven Mortar (you have 2)" so tag-scoped power-ups name real towers. */
  private boonAffects(def: BoonDef): HTMLElement | null {
    const tags = boonTargetTags(def);
    if (!tags.length) return null;
    const kinds = [...new Set(tags.flatMap((t) => towersWithTag(t)))];
    const owned = (k: TowerKind): number => this.world.towers.filter((t) => !t.sold && t.kind === k).length;
    return h('div', { class: 'boon-affects' },
      h('span', { class: 'muted' }, 'Affects '),
      ...kinds.map((k) => {
        const n = owned(k);
        return h('span', { class: `ba-tower${n ? ' have' : ''}`, title: TOWERS[k].role }, img(sprites.towerIcon(k, 1)), TOWERS[k].name, h('span', { class: 'ba-n' }, n ? ` ×${n}` : ''));
      }),
    );
  }

  /** A Moon Shrine was clicked: show its charge, or offer its three boons (the battle holds meanwhile). */
  private openShrine(idx: number): void {
    const w = this.world;
    const s = w.shrines.list[idx];
    if (!s) return;
    if (!w.shrines.ready(idx)) {
      audio.play('click');
      this.toast(`Moon Shrine charging: ${Math.ceil(SHRINE_CHARGE_TIME - s.charge)}s`, false);
      return;
    }
    this.drafting = true;
    this.loop.reset();
    audio.play('shrine');
    const resume = (): void => {
      this.drafting = false;
      this.loop.reset();
    };
    let closeFn = (): void => {};
    closeFn = this.app.modal((close) => {
      const pick = (c: ShrineChoice): void => {
        if (!w.useShrine(idx, c)) {
          audio.play('error');
          return;
        }
        close();
        resume();
        this.toast(`${SHRINE_INFO[c].name}: ${SHRINE_INFO[c].desc}`, false);
      };
      const ICON: Record<ShrineChoice, Parameters<typeof icon>[0]> = { life: 'heart', slow: 'hourglass', gold: 'coins' };
      return h('div', { class: 'shrine-pick' },
        h('h2', null, 'Moon Shrine'),
        h('div', { class: 'muted' }, 'The moon offers one gift. The shrine recharges in 60 seconds.'),
        h('div', { class: 'shrine-opts' }, ...SHRINE_CHOICES.map((c) => {
          const full = c === 'life' && w.lives >= w.maxLives;
          return h('button', { class: `shrine-opt ${c}`, disabled: full, title: full ? 'Your lives are already full' : '', onclick: () => pick(c) },
            icon(ICON[c]), h('b', null, SHRINE_INFO[c].name), h('span', { class: 'muted' }, full ? 'Lives are full' : SHRINE_INFO[c].desc));
        })),
        h('div', { class: 'row' }, h('div', { class: 'spacer' }), h('button', { class: 'small', onclick: () => { close(); resume(); } }, 'Not yet')),
      );
    }, false, () => { closeFn(); resume(); });
  }

  private openDraft(): void {
    const w = this.world;
    const d = w.boons.draft;
    if (!d) return;
    this.drafting = true;
    this.loop.reset();
    audio.play('draft');
    let onKey = (_e: KeyboardEvent): void => {};
    this.app.modal((close) => {
      const box = h('div', { class: 'draft' });
      const render = (): void => {
        clear(box);
        const draft = w.boons.draft;
        if (!draft) return;
        const pick = (id: string): void => {
          if (!w.pickBoon(id)) return;
          audio.play('upgrade');
          window.removeEventListener('keydown', onKey);
          close();
          this.drafting = false;
          this.loop.reset();
          this.sideDirty = true;
          const def = BOON_BY_ID.get(id);
          if (def) this.toast(`${def.name} claimed`, false);
        };
        const defs = draft.offers.map((id) => BOON_BY_ID.get(id)).filter((b): b is BoonDef => !!b);
        onKey = (e: KeyboardEvent): void => {
          const i = Number(e.key) - 1;
          const def = defs[i];
          if (def) {
            e.preventDefault();
            pick(def.id);
          }
        };
        box.append(
          h('div', { class: 'draft-head' },
            h('h2', null, 'The Stars Offer a Boon'),
            h('div', { class: 'muted' }, `Wave ${draft.wave} held. Choose one blessing for the rest of this siege.`),
          ),
          h('div', { class: 'draft-cards' }, ...defs.map((def, i) => this.boonCard(def, i + 1, () => pick(def.id)))),
        );
        const reroll = h('button', {
          class: 'small',
          onclick: () => {
            if (w.rerollBoons()) {
              audio.play('draft');
              window.removeEventListener('keydown', onKey);
              render();
              window.addEventListener('keydown', onKey);
              this.updateHud(true);
            } else audio.play('error');
          },
        }, icon('refresh'), draft.rerolled ? 'Rerolled' : `Reroll (${REROLL_COST}g)`);
        reroll.disabled = !canRerollBoons(w);
        box.append(h('div', { class: 'draft-foot' }, reroll, h('span', { class: 'muted' }, 'Press 1, 2 or 3 to choose')));
      };
      render();
      return box;
    }, false, () => {});
    window.addEventListener('keydown', onKey);
  }

  private renderBoonList(side: HTMLElement): void {
    const s = this.world.boons;
    if (s.owned.length === 0) return;
    side.append(h('h3', null, 'Astral Boons'));
    const row = h('div', { class: 'boon-list' });
    for (const id of s.owned) {
      const def = BOON_BY_ID.get(id);
      if (!def) continue;
      row.append(h('span', { class: `boon-chip r-${def.rarity}${def.pact ? ' pact' : ''}`, title: `${def.name}: ${def.desc}${def.drawback ? ` ${def.drawback}` : ''}` }, def.name));
    }
    side.append(row);
    for (const tag of s.constellations) {
      const c = CONSTELLATIONS[tag];
      side.append(h('div', { class: 'constellation', title: c.desc }, icon('star'), h('b', null, c.name), h('span', null, c.desc)));
    }
  }

  // ---------- menus ----------

  private openPauseMenu(): void {
    if (this.ended) return;
    if (!this.paused) this.togglePause();
    let resume = (): void => {};
    this.app.modal((close) => {
      resume = (): void => {
        close();
        if (this.paused) this.togglePause();
      };
      return h('div', { class: 'pause-menu' },
        h('h2', null, 'Paused'),
        h('div', { class: 'muted' }, `${this.map.name} · ${DIFFICULTY[this.diff].name}${this.endless ? ' · Endless' : ''} · Wave ${this.world.waves.current}`),
        h('button', { class: 'primary', onclick: resume }, icon('play'), 'Resume'),
        h('button', { onclick: () => { close(); this.app.show('settings', { returnTo: 'game' }); } }, icon('gear'), 'Settings'),
        h('button', { onclick: () => { close(); this.app.show('codex', { returnTo: 'game' }); } }, icon('book'), 'Codex'),
        h('button', { onclick: () => { close(); this.app.startMatch(this.map.id, this.diff, this.endless, this.opts); } }, icon('refresh'), 'Restart'),
        h('button', { class: 'danger', onclick: () => { close(); this.quit(); } }, icon('close'), 'Quit to Map'),
      );
    }, false, () => resume());
  }

  private quit(): void {
    if (this.endless && !this.ended && !this.opts.daily) this.recordEndless();
    this.tracker.commitBestiary(this.app);
    this.app.quitToMap();
  }

  private recordEndless(): number {
    return this.app.recordEndless(this.map.id, this.world.highestCleared);
  }

  private finish(): void {
    this.hintJob = null;
    this.hint = null;
    this.hintCard.classList.remove('show');
    this.ended = true;
    this.selected = null;
    this.placing = null;
    const w = this.world;
    const won = w.state === 'victory';
    let shards = 0;
    let starCount = 0;
    if (this.opts.daily) shards = 0;
    else if (this.endless) shards = this.recordEndless();
    else if (won) {
      starCount = starsFor(w.lives, w.maxLives);
      shards = this.app.recordVictory(this.map.id, this.diff, starCount);
    }
    const extra = commitMatchEnd(this.app, { mapId: this.map.id, diff: this.diff, endless: this.endless, won, opts: this.opts, world: w, tracker: this.tracker });
    shards += extra.shards;
    this.resultNotes = extra.notes;
    const isFinale = won && !this.endless && !this.opts.daily && isCampaignFinale(this.map.id);
    window.setTimeout(() => this.showResults(won, starCount, shards, isFinale), 900);
  }

  /** The three towers that dealt the most damage this match. */
  private topTowers(): HTMLElement | null {
    const list = this.world.towers.filter((t) => t.damageDealt > 0).sort((a, b) => b.damageDealt - a.damageDealt).slice(0, 3);
    if (!list.length) return null;
    const total = this.world.towers.reduce((a, t) => a + t.damageDealt, 0) || 1;
    return h('div', { class: 'top-towers' },
      h('div', { class: 'tt-head muted' }, 'Top towers'),
      ...list.map((t, i) => h('div', { class: 'tt-row' },
        h('span', { class: 'tt-rank' }, `#${i + 1}`),
        img(sprites.towerIcon(t.kind, t.tier, t.pathA, t.pathB)),
        h('span', { class: 'tt-name' }, TOWERS[t.kind].name, t.sold ? h('span', { class: 'muted' }, ' (sold)') : null),
        towerTypeBadges(t.kind),
        h('span', { class: 'tt-stat' }, `${Math.round((t.damageDealt / total) * 100)}% dmg · ${t.kills} kills`),
      )),
    );
  }

  private showResults(won: boolean, starCount: number, shards: number, finale: boolean): void {
    if (this.app.session !== this) return;
    const w = this.world;
    const nextMap = MAPS[this.map.id + 1];
    this.app.modal((close) => {
      const box = h('div', { class: 'col' },
        h('h2', { class: won ? 'gold' : 'bad', style: 'text-align:center' }, this.endless ? 'The Keep Has Fallen' : won ? 'Victory!' : 'Defeat'),
        won && !this.endless ? h('div', { class: 'result-stars' }, starRow(starCount)) : null,
        h('div', { class: 'insp-stats', style: 'margin:auto' },
          h('span', { class: 'k' }, 'Waves cleared'), h('span', null, String(w.highestCleared)),
          h('span', { class: 'k' }, 'Enemies slain'), h('span', null, String(w.totalKills)),
          h('span', { class: 'k' }, 'Reactions'), h('span', null, String(totalReactions(w))),
          h('span', { class: 'k' }, 'Lives left'), h('span', null, `${w.lives}/${w.maxLives}`),
          h('span', { class: 'k' }, 'Shards gained'), h('span', { class: 'gold' }, icon('shard'), ` ${shards}`),
        ),
        this.endless ? h('div', { class: 'muted', style: 'text-align:center' }, `Personal best: wave ${this.app.save.maps[this.map.id]?.endlessBest ?? 0}`) : null,
        this.topTowers(),
        this.resultNotes,
        !won && this.intel.lastLeak ? h('p', { class: 'muted', style: 'text-align:center' }, h('b', null, `Why ${ENEMIES[this.intel.lastLeak].name} got through: `), diagnoseLeak(w, this.intel.lastLeak)) : null,
        !won && !this.endless ? h('p', { class: 'muted' }, 'Tip: open the Tower Guide (G) to see what each tower is good against, and spend Astral Shards in the Skill Tree.') : null,
      );
      const row = h('div', { class: 'row' });
      row.append(h('button', { onclick: () => { close(); this.app.startMatch(this.map.id, this.diff, this.endless, this.opts); } }, icon('refresh'), 'Retry'));
      if (won && !this.endless && !this.opts.daily) row.append(h('button', { onclick: () => { close(); this.app.startMatch(this.map.id, this.diff, true); } }, icon('infinity'), 'Continue in Endless'));
      row.append(h('div', { class: 'spacer' }));
      if (this.opts.daily) {
        row.append(h('button', { class: 'primary', onclick: () => { close(); this.app.endSession(); this.app.show('menu'); } }, icon('back'), 'Main Menu'));
      } else if (won && nextMap && !this.endless) {
        const newCampaign = nextMap.campaign !== this.map.campaign;
        row.append(h('button', { class: 'primary', onclick: () => { close(); this.app.selectedMap = nextMap.id; this.app.quitToMap(); } }, newCampaign ? `Begin ${CAMPAIGNS[nextMap.campaign]?.short ?? 'next campaign'}` : 'Next Map', icon('next')));
      } else {
        row.append(h('button', { class: 'primary', onclick: () => { close(); this.app.quitToMap(); } }, icon('map'), 'World Map'));
      }
      box.append(row);
      return box;
    }, false);
    if (finale) {
      this.app.modal((close) => h('div', null,
        h('h2', { class: 'gold' }, CAMPAIGNS[this.map.campaign]?.epilogueTitle ?? 'Epilogue'),
        h('p', { style: 'line-height:1.6' }, CAMPAIGNS[this.map.campaign]?.epilogue ?? ''),
        this.map.campaign === 0 ? h('p', { class: 'gold', style: 'line-height:1.5' }, 'But far to the north, a shard of the Crown is falling... Campaign II: The Starfall Reaches is now open on the World Map.') : null,
        h('button', { class: 'primary', onclick: close }, 'The End'),
      ), false);
    }
  }
}
