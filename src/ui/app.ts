import { audio } from '../audio/audio';
import { MAPS } from '../data/maps';
import { modifiersFromNodes, type Modifiers } from '../engine/modifiers';
import { mapCleared, shardsEarned, type SaveV1 } from '../save/schema';
import { browserStore, loadSave, resetSave, writeSave, type KeyValueStore } from '../save/storage';
import type { Difficulty } from '../types';
import { clear, h } from './dom';
import { GameSession } from './game';
import type { MatchOptions } from './matchTracker';
import { renderCodex, renderMenu, renderOverworld, renderSettings, renderSkills } from './menus';

export type ScreenId = 'menu' | 'overworld' | 'skills' | 'codex' | 'settings' | 'game';

export class App {
  readonly store: KeyValueStore;
  save: SaveV1;
  readonly root: HTMLElement;
  readonly screens: Record<ScreenId, HTMLElement>;
  current: ScreenId = 'menu';
  session: GameSession | null = null;
  overworldEndless = false;
  /** Purist toggle on the world-map side panel. */
  purist = false;
  selectedMap = 0;
  selectedDiff: Difficulty = 'apprentice';
  private returnTo: ScreenId = 'menu';

  constructor(root: HTMLElement) {
    this.root = root;
    this.store = browserStore();
    const loaded = loadSave(this.store);
    this.save = loaded.save;
    const mk = (id: ScreenId): HTMLElement => {
      const el = h('div', { class: `screen ${id}`, id: `screen-${id}` });
      root.append(el);
      return el;
    };
    this.screens = { menu: mk('menu'), overworld: mk('overworld'), skills: mk('skills'), codex: mk('codex'), settings: mk('settings'), game: mk('game') };
    root.append(h('div', { class: 'rotate-hint' }, 'Please rotate your device to landscape to defend the Astral Keep.'));
    this.applyAudioSettings();
    this.show('menu');
    if (loaded.recovered) this.alert('Save Recovered', 'Your save data was unreadable, so a fresh save was started. The damaged copy was backed up.');
    const unlockAudio = (): void => audio.ensure();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    // Registered before any game session, so it runs first and can swallow the key.
    window.addEventListener('keydown', (e) => this.onEscape(e));
  }

  private modalStack: { close: () => void; onEscape: (() => void) | null }[] = [];

  /** Esc closes the top popup, otherwise backs out of the current screen. Battles handle their own Esc. */
  private onEscape(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    const top = this.modalStack[this.modalStack.length - 1];
    if (top) {
      if (top.onEscape) top.onEscape();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (this.current === 'game' || this.current === 'menu') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    audio.play('click');
    if (this.current === 'overworld') this.show('menu');
    else this.back();
  }

  modifiers(): Modifiers {
    return modifiersFromNodes(this.save.skills, this.save.settings.sandbox);
  }

  persist(): void {
    writeSave(this.store, this.save);
  }

  applyAudioSettings(): void {
    const s = this.save.settings;
    audio.configure({ master: s.master, sfx: s.sfx, music: s.music, voice: s.voice, muted: s.muted });
  }

  show(id: ScreenId, opts: { returnTo?: ScreenId } = {}): void {
    if (opts.returnTo) this.returnTo = opts.returnTo;
    for (const [k, el] of Object.entries(this.screens)) el.classList.toggle('active', k === id);
    this.current = id;
    const el = this.screens[id];
    switch (id) {
      case 'menu':
        renderMenu(this, el);
        audio.setAmbient('meadow');
        break;
      case 'overworld':
        renderOverworld(this, el);
        audio.setAmbient('meadow');
        break;
      case 'skills':
        renderSkills(this, el);
        break;
      case 'codex':
        renderCodex(this, el);
        break;
      case 'settings':
        renderSettings(this, el);
        break;
      case 'game':
        if (this.session) audio.setAmbient(this.session.world.map.biome);
        break;
    }
  }

  back(): void {
    const to = this.returnTo;
    this.returnTo = 'menu';
    this.show(to === 'game' && !this.session ? 'menu' : to);
    if (to === 'game' && this.session) this.session.onReturnFromMenu();
  }

  startMatch(mapId: number, diff: Difficulty, endless: boolean, opts: MatchOptions = {}): void {
    this.endSession();
    const map = MAPS[mapId];
    if (!map) return;
    this.selectedMap = mapId;
    this.selectedDiff = diff;
    const el = this.screens.game;
    clear(el);
    this.session = new GameSession(this, el, map, diff, endless, opts);
    this.show('game');
  }

  endSession(): void {
    if (this.session) {
      this.session.dispose();
      this.session = null;
    }
  }

  quitToMap(): void {
    this.endSession();
    this.show('overworld');
  }

  /** Records a campaign result. Returns shards gained. */
  recordVictory(mapId: number, diff: Difficulty, stars: number): number {
    const before = shardsEarned(this.save);
    const m = this.save.maps[mapId];
    if (m) m.stars[diff] = Math.max(m.stars[diff], stars);
    this.persist();
    return shardsEarned(this.save) - before;
  }

  recordEndless(mapId: number, wave: number): number {
    const before = shardsEarned(this.save);
    const m = this.save.maps[mapId];
    if (m) m.endlessBest = Math.max(m.endlessBest, wave);
    this.persist();
    return shardsEarned(this.save) - before;
  }

  isCleared(mapId: number): boolean {
    return mapCleared(this.save, mapId);
  }

  resetProgress(): void {
    const sandbox = this.save.settings.sandbox;
    this.save = resetSave(this.store);
    this.save.settings.sandbox = sandbox;
    this.persist();
  }

  frame(dt: number): void {
    audio.update();
    if (this.session && this.current === 'game') this.session.frame(dt);
  }

  // ---------- modals ----------

  /**
   * Opens a popup. Esc runs `onEscape` when given, else closes a dismissable popup;
   * a popup that is neither ignores Esc.
   */
  modal(build: (close: () => void) => HTMLElement, dismissable = true, onEscape?: () => void): () => void {
    const back = h('div', { class: 'modal-back' });
    const entry = { close: (): void => {}, onEscape: null as (() => void) | null };
    const close = (): void => {
      back.remove();
      this.modalStack = this.modalStack.filter((m) => m !== entry);
    };
    entry.close = close;
    entry.onEscape = onEscape ?? (dismissable ? close : null);
    this.modalStack.push(entry);
    const box = build(close);
    box.classList.add('modal', 'panel');
    back.append(box);
    if (dismissable) back.addEventListener('pointerdown', (e) => {
      if (e.target === back) close();
    });
    document.body.append(back);
    return close;
  }

  alert(title: string, text: string): void {
    this.modal((close) => h('div', null, h('h2', null, title), h('p', null, text), h('button', { class: 'primary', onclick: close }, 'OK')));
  }

  confirm(title: string, text: string, yesLabel: string, onYes: () => void): void {
    this.modal((close) =>
      h('div', null,
        h('h2', null, title),
        h('p', null, text),
        h('div', { class: 'row' },
          h('button', { onclick: close }, 'Cancel'),
          h('div', { class: 'spacer' }),
          h('button', { class: 'danger', onclick: () => { close(); onYes(); } }, yesLabel),
        ),
      ),
    );
  }
}
