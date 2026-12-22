import { audio } from '../audio/audio';
import { ENEMIES } from '../data/enemies';
import { shareCode, type DailyTrial } from '../data/daily';
import { modifiersFromNodes, type Modifiers } from '../engine/modifiers';
import type { GameEvent } from '../engine/events';
import type { MatchConfig, World } from '../engine/world';
import { recordBestiary, recordDaily, recordMapResult } from '../save/records';
import { shardsEarned } from '../save/schema';
import { TOWER_KINDS, type Difficulty, type EnemyKind } from '../types';
import type { App } from './app';
import { h } from './dom';
import { icon } from './icons';

/** Optional rule sets layered over a normal match. */
export interface MatchOptions {
  /** No skill-tree bonuses and no selling. */
  purist?: boolean;
  /** A Daily Astral Trial: fixed seed, run-wide mutators and a gold tweak. */
  daily?: DailyTrial;
}

/** Skill-tree-free modifiers. Daily Trials also unlock every tower so all players face the same trial. */
export function fairModifiers(allTowers: boolean): Modifiers {
  const m = modifiersFromNodes([], false);
  return allTowers ? { ...m, unlocked: new Set(TOWER_KINDS) } : m;
}

/** MatchConfig fields that the options override. */
export function matchConfigFor(app: App, opts: MatchOptions, seed: number): Pick<MatchConfig, 'mods' | 'seed' | 'extraMutators' | 'startGoldMult' | 'noSell'> {
  if (opts.daily) {
    return { mods: fairModifiers(true), seed: opts.daily.seed, extraMutators: opts.daily.mutators, startGoldMult: opts.daily.goldMult };
  }
  if (opts.purist) return { mods: fairModifiers(false), seed, noSell: true };
  return { mods: app.modifiers(), seed };
}

/** Watches one match for bestiary sightings, kills and towers built. */
export class MatchTracker {
  readonly seen = new Set<EnemyKind>();
  readonly kills = new Map<EnemyKind, number>();
  towersBuilt = 0;
  private committed = false;

  onEvent(ev: GameEvent): void {
    if (ev.t === 'death') {
      this.kills.set(ev.kind, (this.kills.get(ev.kind) ?? 0) + 1);
      this.seen.add(ev.kind);
    } else if (ev.t === 'build') this.towersBuilt++;
    else if (ev.t === 'leak') this.seen.add(ev.kind);
  }

  observe(world: World): void {
    for (const e of world.enemies) if (e.alive) this.seen.add(e.kind);
  }

  /** Saves bestiary progress once per match. Returns kinds whose Keeper's note unlocked. */
  commitBestiary(app: App): EnemyKind[] {
    if (this.committed) return [];
    this.committed = true;
    const unlocked = recordBestiary(app.save.records, this.seen, this.kills);
    app.persist();
    return unlocked;
  }
}

export interface MatchEnd {
  mapId: number;
  diff: Difficulty;
  endless: boolean;
  won: boolean;
  opts: MatchOptions;
  world: World;
  tracker: MatchTracker;
}

/** Records bestiary, per-map bests and Daily results. Returns extra shards and a results-panel note. */
export function commitMatchEnd(app: App, m: MatchEnd): { shards: number; notes: HTMLElement | null } {
  const before = shardsEarned(app.save);
  const recs = app.save.records;
  const unlocked = m.tracker.commitBestiary(app);
  const lines: (HTMLElement | null)[] = [];
  if (m.opts.daily) {
    const d = m.opts.daily;
    const waves = m.world.highestCleared;
    const lives = m.won ? m.world.lives : 0;
    const first = recordDaily(recs, d.date, { won: m.won, waves, lives });
    const code = shareCode(d.date, waves, lives);
    const best = recs.daily[d.date];
    lines.push(
      h('div', { class: 'gold' }, `Daily Astral Trial · ${d.date}`),
      first ? h('div', { class: 'good' }, icon('shard'), ' First clear of this trial: +1 Astral Shard') : null,
      best ? h('div', { class: 'muted' }, `Best for this date: ${best.won ? 'cleared' : 'fell'} · wave ${best.waves} · ${best.lives} lives`) : null,
      shareRow(code),
    );
  } else {
    const news = recordMapResult(recs, {
      mapId: m.mapId, difficulty: m.diff, won: m.won, endless: m.endless, purist: !!m.opts.purist,
      lives: m.world.lives, time: m.world.time, towersBuilt: m.tracker.towersBuilt, wavesCleared: m.world.highestCleared,
      seen: m.tracker.seen, kills: m.tracker.kills,
    });
    if (news.length > 0) lines.push(h('div', { class: 'good' }, icon('star'), ` New personal best: ${news.join(', ')}`));
    if (m.opts.purist) lines.push(h('div', { class: 'muted' }, m.won ? 'Purist victory: no skill tree, no selling.' : 'Purist run: no skill tree, no selling.'));
  }
  for (const k of unlocked) lines.push(h('div', { class: 'gold' }, icon('book'), ` Keeper's note unlocked: ${ENEMIES[k].name}`));
  app.persist();
  const shown = lines.filter((x): x is HTMLElement => x !== null);
  return { shards: shardsEarned(app.save) - before, notes: shown.length > 0 ? h('div', { class: 'result-notes col' }, ...shown) : null };
}

/** A share code with a copy button. */
export function shareRow(code: string): HTMLElement {
  const btn = h('button', { class: 'small' }, 'Copy');
  btn.addEventListener('click', () => {
    audio.play('click');
    const done = (): void => { btn.textContent = 'Copied!'; };
    try {
      void navigator.clipboard?.writeText(code).then(done, () => { btn.textContent = 'Select & copy'; });
    } catch {
      btn.textContent = 'Select & copy';
    }
  });
  return h('div', { class: 'share-row row' }, h('code', { class: 'share-code' }, code), btn);
}
