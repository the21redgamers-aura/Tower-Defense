import { ENEMIES } from '../data/enemies';
import { TOWERS } from '../data/towers';
import type { GameEvent } from '../engine/events';
import { towerDps } from '../engine/towers';
import { previewCounts, type WavePlan } from '../engine/waves';
import type { World } from '../engine/world';
import { sprites } from '../render/sprites';
import type { EnemyKind, TowerKind } from '../types';
import { clear, h, img } from './dom';

/** Threat tags shown in the wave preview, derived from enemy data. */
export type ThreatTag = 'Armored' | 'Magic-resist' | 'Flying' | 'Splits' | 'Healer' | 'Summoner' | 'Shielder' | 'Fast' | 'Boss' | 'Mirror' | 'Hastes';

const ABILITY_TAGS: Partial<Record<EnemyKind, ThreatTag[]>> = {
  ogre: ['Splits'],
  cultist: ['Healer'],
  necromancer: ['Summoner'],
  arachna: ['Summoner'],
  malakor: ['Summoner', 'Shielder'],
  dreadlord: ['Summoner'],
  shaman: ['Shielder'],
  mirrorwisp: ['Mirror'],
  lanternbearer: ['Hastes'],
};

const TAG_TIPS: Record<ThreatTag, string> = {
  Armored: 'Plate shrugs off physical hits: bring Mortar shred or magic.',
  'Magic-resist': 'Resists magic: bring Watchtowers or Mortars.',
  Flying: 'Ignores the road: Mortars and Treants cannot hit it.',
  Splits: 'Bursts into smaller foes on death: kill it inside splash.',
  Healer: 'Heals its pack: kill it first.',
  Summoner: 'Raises extra monsters: focus it down early.',
  Shielder: 'Shields its allies: Stormcaller Thunderclap breaks wards.',
  Fast: 'Outruns slow towers: Frostweaver slows help.',
  Boss: 'A boss: save your champion abilities.',
  Mirror: 'Becomes immune to the damage type that last hit it: mix physical and magic.',
  Hastes: 'Speeds up nearby monsters: kill it first.',
};

export function threatTags(kind: EnemyKind): ThreatTag[] {
  const e = ENEMIES[kind];
  const tags: ThreatTag[] = [];
  if (e.boss) tags.push('Boss');
  if (e.armor >= 0.2) tags.push('Armored');
  if (e.magicResist >= 0.2) tags.push('Magic-resist');
  if (e.flying) tags.push('Flying');
  if (e.speed >= 1.4) tags.push('Fast');
  for (const t of ABILITY_TAGS[kind] ?? []) tags.push(t);
  return tags;
}

/** One short "what to do" line per enemy, for the New foe card. */
const ADVICE: Partial<Record<EnemyKind, string>> = {
  goblin: 'Splash shreds the pack.',
  dreadhound: 'Slow it before you hit it.',
  orc: 'Arrows glance off: use Mortar or magic.',
  wraith: 'Arcane and Paladin hit it hardest.',
  necromancer: 'Kill it before it raises the dead.',
  skeleton: 'Any splash clears them.',
  cultist: 'Kill it first.',
  shaman: 'Burst it down or break its wards.',
  gargoyle: 'Flies: Mortars can\'t touch it.',
  ogre: 'Kill it early, inside your splash.',
  golem: 'Resists magic: use arrows and shells.',
  spiderling: 'Frost and splash.',
  mirrorwisp: 'Mix arrows with magic; holy, poison and fire ignore the mirror.',
  lanternbearer: 'Snipe it first: its light hastens the pack.',
};

function shortAbility(kind: EnemyKind): string {
  const a = ENEMIES[kind].ability;
  const i = a.indexOf(':');
  const body = i >= 0 ? a.slice(i + 1).trim() : a;
  const first = body.split(/(?<=\.)\s/)[0] ?? body;
  return first.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase());
}

const PHYS_NOUN: Partial<Record<TowerKind, string>> = {
  watchtower: 'arrows', mortar: 'shells', thornward: 'thorns', alchemist: 'flasks',
};

/** Picks a readable cause + counter for a leaked enemy, given the player's current towers. */
export function diagnoseLeak(w: World, kind: EnemyKind): string {
  const e = ENEMIES[kind];
  const towers = w.towers.filter((t) => !t.sold);
  if (towers.length === 0) return 'No towers stood in its way. Build along the road.';
  let phys = 0;
  let magic = 0;
  let air = 0;
  const physBy = new Map<TowerKind, number>();
  const have = new Set<TowerKind>();
  for (const t of towers) {
    have.add(t.kind);
    const d = Math.max(0, towerDps(w, t));
    if (t.stats.hitsAir) air += d;
    if (t.stats.dmgType === 'physical') {
      phys += d;
      physBy.set(t.kind, (physBy.get(t.kind) ?? 0) + d);
    } else magic += d;
  }
  const total = Math.max(1e-6, phys + magic);
  const suggest = (...kinds: TowerKind[]): string => {
    const pick = kinds.filter((k) => !have.has(k));
    const list = (pick.length ? pick : kinds).slice(0, 2).map((k) => TOWERS[k].name.split(' ').pop() ?? k);
    return `Try ${list.join(' or ')}.`;
  };
  if (e.flying && air < total * 0.35) {
    return air <= 0
      ? `It flew over everything: none of your towers hit air. ${suggest('watchtower', 'arcane')}`
      : `It flew past: most of your damage is ground-only. ${suggest('watchtower', 'stormcaller')}`;
  }
  if (e.armor >= 0.3 && phys / total > 0.5) {
    let top: TowerKind = 'watchtower';
    let best = -1;
    for (const [k, v] of physBy) if (v > best) { best = v; top = k; }
    return `${Math.round(e.armor * 100)}% plate armor shrugged off your ${PHYS_NOUN[top] ?? 'physical hits'}. ${suggest('mortar', 'arcane')}`;
  }
  if (e.magicResist >= 0.3 && magic / total > 0.5) {
    return `Its runes resisted ${Math.round(e.magicResist * 100)}% of your magic. ${suggest('watchtower', 'mortar')}`;
  }
  const tags = threatTags(kind);
  if (tags.includes('Healer')) return 'It kept its pack alive. Kill it first: set Strongest targeting or add Arcane.';
  if (tags.includes('Shielder') && !e.boss) return `Its wards soaked your damage. ${suggest('stormcaller')} Thunderclap shatters wards.`;
  if (tags.includes('Splits')) return 'It burst into goblins too close to the Keep. Kill it earlier, inside splash range.';
  if (kind === 'necromancer') return 'Its raised dead swarmed through. Focus it with Arcane; Paladins smite undead.';
  if (tags.includes('Fast') && !have.has('frostweaver')) return `It outran your towers. ${suggest('frostweaver')} Slow it first.`;
  if (kind === 'goblin' || kind === 'spiderling' || kind === 'skeleton') {
    if (!have.has('mortar') && !have.has('alchemist') && !have.has('stormcaller')) return `The swarm overwhelmed single-target fire. ${suggest('mortar', 'stormcaller')}`;
  }
  return `Not enough damage on its path. Counter: ${e.counters.split('.')[0] ?? e.counters}.`;
}

interface LeakCard {
  kind: EnemyKind;
  count: number;
  lives: number;
  t: number;
  el: HTMLElement;
  body: HTMLElement;
}

interface FoeCard {
  el: HTMLElement;
  t: number;
}

const SEEN_KEY = 'astralKeep.seenFoes';
const LEAK_LIFE = 5;
const FOE_LIFE = 5;

function loadSeen(): Set<string> {
  try {
    const raw = globalThis.localStorage?.getItem(SEEN_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveSeen(s: Set<string>): void {
  try {
    globalThis.localStorage?.setItem(SEEN_KEY, JSON.stringify([...s]));
  } catch {
    /* storage unavailable: ignore */
  }
}

/**
 * Wave intel (threat preview with tooltips), New foe cards and leak reports.
 * Pure presentation: reads the World and its events, never mutates the sim.
 */
export class IntelUi {
  /** Top-left stack on the stage (leak reports + new foe cards). */
  readonly el = h('div', { class: 'intel-stack' });
  private readonly tip = h('div', { class: 'intel-tip' });
  private tipFor: HTMLElement | null = null;
  private leaks: LeakCard[] = [];
  private foes: FoeCard[] = [];
  private readonly matchSeen = new Set<EnemyKind>();
  private readonly everSeen = loadSeen();

  constructor(private readonly world: World) {
    document.body.append(this.tip);
  }

  dispose(): void {
    this.tip.remove();
    this.el.remove();
  }

  /** Fills the HUD's "Next:" chip with icons, counts and threat tags. */
  renderPreview(container: HTMLElement, plan: WavePlan): void {
    const tags = new Set<ThreatTag>();
    container.append(h('span', { class: 'muted' }, 'Next:'));
    for (const c of previewCounts(plan)) {
      const def = ENEMIES[c.kind];
      for (const t of threatTags(c.kind)) tags.add(t);
      const chip = h('span', { class: `pv intel-pv${c.elite ? ' elite' : ''}${def.boss ? ' boss' : ''}`, tabindex: 0 }, img(sprites.enemyIcon(c.kind)), `${c.count}`);
      chip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.showTip(chip, c.kind, c.elite); });
      chip.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.hideTip(); });
      chip.addEventListener('focus', () => this.showTip(chip, c.kind, c.elite));
      chip.addEventListener('blur', () => this.hideTip());
      chip.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        e.preventDefault();
        if (this.tipFor === chip) this.hideTip();
        else this.showTip(chip, c.kind, c.elite);
      });
      container.append(chip);
    }
    const order: ThreatTag[] = ['Boss', 'Flying', 'Armored', 'Magic-resist', 'Healer', 'Shielder', 'Summoner', 'Splits', 'Fast'];
    const shown = order.filter((t) => tags.has(t));
    if (shown.length) {
      const box = h('span', { class: 'intel-tags' });
      for (const t of shown) box.append(h('span', { class: `intel-tag tag-${t.toLowerCase().replace(/[^a-z]/g, '')}`, title: TAG_TIPS[t] }, t));
      container.append(box);
    }
  }

  private showTip(anchor: HTMLElement, kind: EnemyKind, elite: boolean): void {
    const e = ENEMIES[kind];
    clear(this.tip);
    const stats: string[] = [];
    if (e.armor > 0) stats.push(`${Math.round(e.armor * 100)}% armor`);
    if (e.magicResist > 0) stats.push(`${Math.round(e.magicResist * 100)}% magic resist`);
    stats.push(`${e.lives} ${e.lives === 1 ? 'life' : 'lives'} if it leaks`);
    this.tip.append(
      h('div', { class: 'it-head' }, img(sprites.enemyIcon(kind)), h('div', null, h('b', null, e.name, elite ? ' (elite)' : ''), h('div', { class: 'it-stats' }, stats.join(' · ')))),
      h('div', { class: 'it-tags' }, ...threatTags(kind).map((t) => h('span', { class: `intel-tag tag-${t.toLowerCase().replace(/[^a-z]/g, '')}` }, t))),
      h('div', { class: 'it-row' }, h('span', { class: 'it-k' }, 'Ability'), e.ability),
      h('div', { class: 'it-row' }, h('span', { class: 'it-k good' }, 'Counter'), e.counters),
    );
    const r = anchor.getBoundingClientRect();
    this.tip.classList.add('show');
    const tw = this.tip.offsetWidth || 280;
    const left = Math.max(6, Math.min(window.innerWidth - tw - 6, r.left + r.width / 2 - tw / 2));
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${r.bottom + 6}px`;
    this.tipFor = anchor;
  }

  private hideTip(): void {
    this.tip.classList.remove('show');
    this.tipFor = null;
  }

  onEvent(ev: GameEvent): void {
    if (ev.t === 'leak') this.onLeak(ev.kind, ev.lives);
  }

  private onLeak(kind: EnemyKind, lives: number): void {
    const now = this.leaks.find((c) => c.kind === kind && LEAK_LIFE - c.t < 2);
    if (now) {
      now.count++;
      now.lives += lives;
      now.t = LEAK_LIFE;
      this.fillLeak(now);
      now.el.classList.remove('bump');
      void now.el.offsetWidth;
      now.el.classList.add('bump');
      return;
    }
    const body = h('div', { class: 'ic-body' });
    const el = h('div', { class: 'intel-card leak' }, img(sprites.enemyIcon(kind), 'ic-portrait'), body);
    const card: LeakCard = { kind, count: 1, lives, t: LEAK_LIFE, el, body };
    this.fillLeak(card);
    this.leaks.push(card);
    this.el.prepend(el);
    while (this.leaks.length > 3) this.leaks.shift()?.el.remove();
    requestAnimationFrame(() => el.classList.add('show'));
  }

  private fillLeak(c: LeakCard): void {
    clear(c.body);
    const name = ENEMIES[c.kind].name;
    c.body.append(
      h('div', { class: 'ic-title' }, h('b', null, c.count > 1 ? `${c.count}× ${name}` : name), ' leaked ', h('span', { class: 'ic-lives' }, `−${c.lives} ${c.lives === 1 ? 'life' : 'lives'}`)),
      h('div', { class: 'ic-text' }, diagnoseLeak(this.world, c.kind)),
    );
  }

  private newFoe(kind: EnemyKind): void {
    const e = ENEMIES[kind];
    const first = !this.everSeen.has(kind);
    if (first) {
      this.everSeen.add(kind);
      saveSeen(this.everSeen);
    }
    const advice = ADVICE[kind] ?? (e.counters.split('.')[0] ?? '');
    const el = h('div', { class: `intel-card foe${e.boss ? ' boss' : ''}` },
      img(sprites.enemyIcon(kind), 'ic-portrait'),
      h('div', { class: 'ic-body' },
        h('div', { class: 'ic-kicker' }, first ? 'New foe' : 'Foe sighted'),
        h('div', { class: 'ic-text' }, h('b', null, e.name), `: ${shortAbility(kind)}. ${advice}`),
      ),
    );
    this.foes.push({ el, t: FOE_LIFE });
    this.el.append(el);
    while (this.foes.length > 2) this.foes.shift()?.el.remove();
    requestAnimationFrame(() => el.classList.add('show'));
  }

  /** Per-frame: detect first appearances, age out cards (dt in real seconds; frozen while paused). */
  update(dt: number, paused: boolean): void {
    for (const en of this.world.enemies) {
      if (!en.alive || this.matchSeen.has(en.kind)) continue;
      this.matchSeen.add(en.kind);
      if (!ENEMIES[en.kind].boss) this.newFoe(en.kind);
      else { this.everSeen.add(en.kind); saveSeen(this.everSeen); }
    }
    if (paused) return;
    for (const c of this.leaks) c.t -= dt;
    for (const c of this.foes) c.t -= dt;
    for (const list of [this.leaks, this.foes] as { el: HTMLElement; t: number }[][]) {
      for (const c of list) {
        if (c.t < 0.35) c.el.classList.remove('show');
        if (c.t <= 0) c.el.remove();
      }
    }
    this.leaks = this.leaks.filter((c) => c.t > 0);
    this.foes = this.foes.filter((c) => c.t > 0);
    if (this.tipFor && !this.tipFor.isConnected) this.hideTip();
  }
}
