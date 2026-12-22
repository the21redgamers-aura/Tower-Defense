import { audio } from '../audio/audio';
import { dailyTrial, dateKey, lastDays, shareCode } from '../data/daily';
import { DIFFICULTY } from '../data/difficulty';
import { MAPS } from '../data/maps';
import { MUTATORS } from '../data/mutators';
import type { App } from './app';
import { clear, h } from './dom';
import { icon } from './icons';
import { shareRow } from './matchTracker';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * The Daily Astral Trial picker: today's trial plus the six days before it. No streaks and no
 * penalties for missing a day; the first clear of each date is worth one Astral Shard.
 */
export function openDailyTrial(app: App): void {
  const days = lastDays(new Date(), 7);
  let sel = days[days.length - 1] ?? dateKey(new Date());
  app.modal((close) => {
    const box = h('div', { class: 'daily' });
    const render = (): void => {
      clear(box);
      const t = dailyTrial(sel);
      const map = MAPS[t.mapId];
      const best = app.save.records.daily[sel];
      const strip = h('div', { class: 'daily-strip' });
      for (const d of days) {
        const r = app.save.records.daily[d];
        const [y, m, dd] = d.split('-').map(Number);
        const wd = WEEKDAY[new Date(y ?? 2000, (m ?? 1) - 1, dd ?? 1).getDay()];
        strip.append(h('button', {
          class: `daily-day${d === sel ? ' active' : ''}${r?.won ? ' won' : r ? ' tried' : ''}`,
          onclick: () => { sel = d; audio.play('click'); render(); },
        }, h('span', { class: 'dd-wd' }, d === days[days.length - 1] ? 'Today' : wd), h('span', { class: 'dd-n' }, String(dd)), r?.won ? icon('star', 'on') : h('span', { class: 'dd-dot' })));
      }
      const gold = Math.round((t.goldMult - 1) * 100);
      box.append(
        h('h2', null, 'Daily Astral Trial'),
        h('div', { class: 'muted' }, 'Same trial for everyone on this date. Unlimited retries; no skill tree, all towers unlocked.'),
        strip,
        h('div', { class: 'daily-card panel' },
          h('div', { class: 'dc-title' }, map ? `${map.id + 1}. ${map.name}` : 'Unknown field'),
          h('div', { class: 'row' },
            h('span', { class: 'badge' }, DIFFICULTY[t.difficulty].name),
            h('span', { class: 'badge' }, `${map?.waves ?? 0} waves`),
            h('span', { class: `badge ${gold < 0 ? 'bad' : gold > 0 ? 'good' : ''}` }, gold === 0 ? 'Normal gold' : `${gold > 0 ? '+' : ''}${gold}% starting gold`),
          ),
          h('div', { class: 'dc-muts' }, ...t.mutators.map((m) => h('div', null, h('b', { class: 'gold' }, MUTATORS[m].name), ` · every wave: ${MUTATORS[m].desc}`))),
          best
            ? h('div', { class: 'col' },
              h('div', { class: best.won ? 'good' : 'muted' }, best.won ? `Cleared · ${best.lives} lives left` : `Fell on wave ${best.waves + 1}`),
              shareRow(shareCode(sel, best.waves, best.lives)))
            : h('div', { class: 'muted' }, 'Not attempted yet. First clear grants +1 Astral Shard.'),
        ),
        h('div', { class: 'row' },
          h('button', { onclick: close }, 'Close'),
          h('div', { class: 'spacer' }),
          h('button', { class: 'primary', onclick: () => { close(); audio.ensure(); app.startMatch(t.mapId, t.difficulty, false, { daily: t }); } }, icon('swords'), 'Begin Trial'),
        ),
      );
    };
    render();
    return box;
  });
}
