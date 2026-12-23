import { audio } from '../audio/audio';
import { DIFFICULTY } from '../data/difficulty';
import { ENEMIES } from '../data/enemies';
import { MECHANICS, STATUS_INFO } from '../data/lore';
import { MAPS } from '../data/maps';
import { CAMPAIGNS, campaignMaps, campaignOf, mapNumber } from '../data/campaigns';
import { FEATS, FEAT_SHARDS_TOTAL, featShards } from '../data/feats';
import { REACTIONS, REACTION_IDS, shortTowerName } from '../data/reactions';
import { SKILL_NODES, type SkillBranch } from '../data/skillTree';
import { TOWERS, buildCost } from '../data/towers';
import { CHAMPION_COST } from '../engine/constants';
import { sprites } from '../render/sprites';
import { canBuySkill, mapCleared, mapUnlocked, sanitizeSkills, shardsAvailable, shardsEarned, skillRank } from '../save/schema';
import { DIFFICULTIES, TOWER_KINDS, type EnemyKind, type MapMode, type TowerKind } from '../types';
import type { App } from './app';
import { towerTypeBadges } from './tags';
import { clear, h, img } from './dom';
import { icon, starRow } from './icons';
import { paintMenuScene, paintWorldMap } from './scenes';
import { openDailyTrial } from './daily';
import { KEEPER_NOTES } from '../data/bestiaryNotes';
import { KEEPER_NOTE_KILLS, bestiaryCompletion, formatTime } from '../save/records';

const MODE_LABEL: Record<MapMode, string> = { road: 'Road Defense', open: 'Open Swarm', hybrid: 'Hybrid Siege' };

function topbar(app: App, title: string, extra: (Node | string)[] = []): HTMLElement {
  return h('div', { class: 'topbar' },
    h('button', { class: 'ghost', onclick: () => { audio.play('click'); app.back(); } }, icon('back'), 'Back'),
    h('h2', null, title),
    h('div', { class: 'spacer' }),
    ...extra,
  );
}

function shardBadge(app: App): HTMLElement {
  return h('span', { class: 'badge shard', title: 'Astral Shards available / earned' }, icon('shard'), `${shardsAvailable(app.save)} / ${shardsEarned(app.save)} Shards`);
}

// ---------------- main menu ----------------

export function renderMenu(app: App, el: HTMLElement): void {
  clear(el);
  el.classList.add('menu');
  const scene = h('canvas', { class: 'scene' });
  const go = (fn: () => void) => () => {
    audio.ensure();
    audio.play('click');
    fn();
  };
  el.append(
    scene,
    h('div', { class: 'menu-box' },
      h('img', { class: 'crownlogo', src: sprites.crownIcon(), alt: '' }),
      h('h1', { class: 'title' }, 'Crown of the Astral Keep'),
      h('div', { class: 'subtitle' }, 'Hold the last light of Eldoria'),
      h('div', { class: 'menu-buttons' },
        h('button', { class: 'primary big', onclick: go(() => { app.overworldEndless = false; app.show('overworld', { returnTo: 'menu' }); }) }, icon('swords'), 'Campaign'),
        h('button', { class: 'big', onclick: go(() => { app.overworldEndless = true; app.show('overworld', { returnTo: 'menu' }); }) }, icon('infinity'), 'Endless Skirmish'),
        h('button', { class: 'big', onclick: go(() => openDailyTrial(app)) }, icon('star'), 'Daily Astral Trial'),
        h('button', { class: 'big', onclick: go(() => app.show('skills', { returnTo: 'menu' })) }, icon('shard'), 'Astral Skill Tree'),
        h('div', { class: 'menu-row' },
          h('button', { class: 'big', onclick: go(() => { codexTab = 'towers'; app.show('codex', { returnTo: 'menu' }); }) }, icon('book'), 'Codex'),
          h('button', { class: 'big', onclick: go(() => { codexTab = 'feats'; app.show('codex', { returnTo: 'menu' }); }) }, icon('trophy'), `Feats ${app.save.records.feats.length}/${FEATS.length}`),
        ),
        h('button', { class: 'big', onclick: go(() => app.show('settings', { returnTo: 'menu' })) }, icon('gear'), 'Settings'),
      ),
    ),
  );
  // Paint once laid out, and again when the window changes size.
  const paint = (): void => {
    if (scene.isConnected && scene.clientWidth > 0) paintMenuScene(scene);
  };
  requestAnimationFrame(paint);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(paint).observe(scene);
}

// ---------------- overworld ----------------

export function renderOverworld(app: App, el: HTMLElement): void {
  clear(el);
  const endless = app.overworldEndless;
  const campaign = campaignOf(app.selectedMap);
  const campMaps = campaignMaps(campaign);
  const canvas = h('canvas', { width: 1408, height: 832 });
  paintWorldMap(canvas, (id) => mapCleared(app.save, id), campaign);
  const mapBox = h('div', { class: 'ow-map' }, canvas);
  const side = h('div', { class: 'ow-side panel' });
  const nodes: HTMLButtonElement[] = [];
  const select = (id: number): void => {
    app.selectedMap = id;
    nodes.forEach((n) => n.classList.toggle('sel', Number(n.dataset.map) === id));
    renderSide();
  };
  campMaps.forEach((m) => {
    const unlocked = endless || mapUnlocked(app.save, m.id);
    const cleared = mapCleared(app.save, m.id);
    const best = Math.max(...DIFFICULTIES.map((d) => app.save.maps[m.id]?.stars[d] ?? 0));
    const b = h('button', {
      class: `ow-node${unlocked ? '' : ' locked'}${cleared ? ' cleared' : ''}`,
      style: `left:${m.overworld[0] * 100}%;top:${m.overworld[1] * 100}%`,
      'data-map': String(m.id),
      onclick: () => { audio.play('click'); select(m.id); },
    }, h('span', { class: 'pin' }, String(mapNumber(m.id))), h('span', { class: 'nm' }, m.name), cleared ? starRow(best) : unlocked ? null : icon('lock'));
    nodes.push(b);
    mapBox.append(b);
  });

  const renderSide = (): void => {
    clear(side);
    const m = MAPS[app.selectedMap];
    if (!m) return;
    const prog = app.save.maps[m.id];
    const unlocked = endless || mapUnlocked(app.save, m.id);
    side.append(
      h('h3', null, `${mapNumber(m.id)}. ${m.name}`),
      h('div', { class: 'muted' }, m.region),
      h('div', { class: 'row' },
        h('span', { class: `badge ${m.mode}` }, MODE_LABEL[m.mode]),
        h('span', { class: 'badge' }, m.badge),
        h('span', { class: 'badge' }, endless ? 'Endless waves' : `${m.waves} waves`),
      ),
      h('div', { class: 'muted', style: 'font-size:12px' }, `Endless best: wave ${prog?.endlessBest ?? 0}`),
    );
    side.append(recordsBlock(app, m.id));
    if (!unlocked) {
      const prev = MAPS[m.id - 1];
      side.append(h('p', { class: 'bad' }, prev && prev.campaign !== m.campaign ? `Finish ${CAMPAIGNS[prev.campaign]?.name ?? 'the previous campaign'} (clear ${prev.name}) to open this campaign.` : `Clear ${prev?.name ?? 'the previous map'} to unlock.`));
      return;
    }
    const diffRow = h('div', { class: 'diff-row' });
    for (const d of DIFFICULTIES) {
      const btn = h('button', {
        class: app.selectedDiff === d ? 'active' : '',
        title: DIFFICULTY[d].blurb,
        onclick: () => { app.selectedDiff = d; audio.play('click'); renderSide(); },
      }, DIFFICULTY[d].name, starRow(prog?.stars[d] ?? 0));
      diffRow.append(btn);
    }
    side.append(diffRow, h('div', { class: 'muted', style: 'font-size:12px' }, DIFFICULTY[app.selectedDiff].blurb));
    const canEndless = endless || mapCleared(app.save, m.id) || app.save.settings.sandbox;
    if (!endless) {
      const pur = h('input', { type: 'checkbox' });
      pur.checked = app.purist;
      pur.addEventListener('change', () => { app.purist = pur.checked; audio.play('click'); });
      side.append(
        h('label', { class: 'row muted purist-toggle', title: 'No skill-tree bonuses and no selling. Wins earn a purist crown on this map.' }, pur, icon('crown'), 'Purist (no skill tree, no selling)'),
        h('button', { class: 'primary', onclick: () => beginBattle(app, m.id, false) }, icon('swords'), 'Begin Battle'),
      );
    }
    side.append(h('button', {
      class: endless ? 'primary' : '',
      disabled: !canEndless,
      title: canEndless ? 'Endless Freeplay' : 'Clear this map to unlock Endless',
      onclick: () => beginBattle(app, m.id, true),
    }, icon('infinity'), endless ? 'Start Endless Skirmish' : canEndless ? 'Endless Freeplay' : 'Endless (clear to unlock)'));
    side.append(h('p', { class: 'muted', style: 'font-size:12px;line-height:1.4' }, m.briefing));
  };

  // Campaign tabs: jump to the furthest unlocked map of that campaign.
  const tabs = h('div', { class: 'camp-tabs' });
  for (const c of CAMPAIGNS) {
    const list = campaignMaps(c.id);
    const first = list[0];
    if (!first) continue;
    const open = endless || mapUnlocked(app.save, first.id);
    const done = list.filter((m) => mapCleared(app.save, m.id)).length;
    tabs.append(h('button', {
      class: `camp-tab${c.id === campaign ? ' active' : ''}${open ? '' : ' locked'}`,
      title: open ? c.blurb : `${c.blurb}\nFinish the previous campaign to unlock.`,
      onclick: () => {
        if (c.id === campaign) return;
        audio.play('click');
        const target = [...list].reverse().find((m) => endless || mapUnlocked(app.save, m.id)) ?? first;
        app.selectedMap = target.id;
        renderOverworld(app, el);
      },
    }, open ? null : icon('lock'), h('span', null, c.short), h('span', { class: 'camp-prog' }, `${done}/${list.length}`)));
  }

  const bar = topbar(app, endless ? 'Endless Skirmish' : 'Campaign', [
    shardBadge(app),
          h('button', { onclick: () => app.show('skills', { returnTo: 'overworld' }) }, icon('shard'), 'Skill Tree'),
      h('button', { onclick: () => app.show('codex', { returnTo: 'overworld' }) }, icon('book'), 'Codex'),
  ]);
  bar.insertBefore(tabs, bar.querySelector('.spacer'));
  el.append(
    bar,
    h('div', { class: 'ow-body' }, h('div', { class: 'ow-mapwrap' }, mapBox), side),
  );
  select(app.selectedMap);
}

function beginBattle(app: App, mapId: number, endless: boolean): void {
  audio.ensure();
  audio.play('click');
  const m = MAPS[mapId];
  if (!m) return;
  const start = (): void => app.startMatch(mapId, app.selectedDiff, endless, !endless && app.purist ? { purist: true } : {});
  if (!app.save.settings.showBriefings) {
    start();
    return;
  }
  app.modal((close) => {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = !app.save.settings.showBriefings;
    cb.addEventListener('change', () => {
      app.save.settings.showBriefings = !cb.checked;
      app.persist();
    });
    return h('div', null,
      h('h2', null, `War Council: ${m.name}`),
      h('div', { class: 'muted' }, `${MODE_LABEL[m.mode]} · ${DIFFICULTY[app.selectedDiff].name}${endless ? ' · Endless' : ''}`),
      h('p', null, m.briefing),
      h('label', { class: 'row muted', style: 'font-size:12px' }, cb, "Don't show briefings"),
      h('div', { class: 'row' },
        h('button', { onclick: () => { close(); start(); } }, 'Skip'),
        h('div', { class: 'spacer' }),
        h('button', { class: 'primary', onclick: () => { close(); start(); } }, 'To Battle!'),
      ),
    );
  });
}

// ---------------- skill tree ----------------

const BRANCHES: { id: SkillBranch; name: string }[] = [
  { id: 'guild', name: 'Guild Unlocks' },
  { id: 'treasury', name: 'Royal Treasury' },
  { id: 'arcane', name: 'Arcane Mastery' },
];

export function renderSkills(app: App, el: HTMLElement): void {
  clear(el);
  const body = h('div', { class: 'st-body' });
  for (const br of BRANCHES) {
    const col = h('div', { class: 'st-branch panel' }, h('h3', null, br.name));
    for (const n of SKILL_NODES.filter((s) => s.branch === br.id)) {
      const sandbox = app.save.settings.sandbox;
      const rank = sandbox ? n.ranks.length : skillRank(app.save, n.id);
      const maxed = rank >= n.ranks.length;
      const chk = canBuySkill(app.save, n.id);
      const multi = n.ranks.length > 1;
      const pips = h('div', { class: 'st-pips' });
      n.ranks.forEach((r, i) => pips.append(h('span', { class: `st-pip${i < rank ? ' on' : i === rank && chk.ok ? ' next' : ''}`, title: `Rank ${i + 1}: ${r.label} (${r.cost} shards)` })));
      const next = n.ranks[rank];
      const btn = h('button', {
        class: `st-node${maxed ? ' owned' : rank > 0 ? ' partial' : ''}${chk.ok ? ' avail' : ''}`,
        disabled: !chk.ok && !maxed,
        onclick: () => {
          if (sandbox || !canBuySkill(app.save, n.id).ok) return;
          app.save.skills.push(n.id);
          app.persist();
          audio.play('upgrade');
          renderSkills(app, el);
        },
      },
      h('span', { class: 'nm' }, maxed ? icon('check') : null, n.name, multi ? h('span', { class: 'st-rank' }, `${rank}/${n.ranks.length}`) : null),
      multi ? pips : null,
      h('span', null, n.desc),
      multi ? h('span', { class: 'st-ranks' }, ...n.ranks.map((r, i) => h('span', { class: i < rank ? 'got' : '' }, r.label))) : null,
      maxed
        ? h('span', { class: 'good cost' }, multi ? 'Maxed' : 'Owned')
        : h('span', { class: 'gold cost' }, rank > 0 ? `Next: ${next?.label ?? ''} \u00b7 ` : '', icon('shard'), String(next?.cost ?? 0)),
      !maxed && !chk.ok ? h('span', { class: 'req' }, chk.reason) : null);
      // Refund just the top rank of this skill (respec all stays in the top bar).
      if (rank > 0 && !sandbox) {
        const undo = h('button', {
          class: 'small ghost st-undo',
          title: 'Refund the last rank of this skill',
          onclick: (ev: Event) => {
            ev.stopPropagation();
            const i = app.save.skills.lastIndexOf(n.id);
            if (i >= 0) app.save.skills.splice(i, 1);
            app.save = sanitizeSkills(app.save);
            app.persist();
            audio.play('sell');
            renderSkills(app, el);
          },
        }, '\u2212 1 rank');
        col.append(h('div', { class: 'st-wrap' }, btn, undo));
      } else col.append(h('div', { class: 'st-wrap' }, btn));
    }
    body.append(col);
  }
  el.append(
    topbar(app, 'Astral Skill Tree', [
    shardBadge(app),
      app.save.settings.sandbox ? h('span', { class: 'badge' }, 'Sandbox: all unlocked') : null,
      h('button', {
        title: 'Refund every shard for free',
        onclick: () => {
          app.save.skills = [];
          app.persist();
          audio.play('sell');
          renderSkills(app, el);
        },
      }, icon('refresh'), 'Free Respec'),
    ].filter((x): x is HTMLElement => x !== null)),
    h('div', { class: 'muted', style: 'padding:6px 12px;font-size:12px' }, 'Earn Astral Shards from Campaign stars (1x / 2x / 3x by difficulty) every 10 waves of your Endless personal best, Daily Trial clears and Feats. Respec is always free.'),
    body,
  );
}

// ---------------- codex ----------------

type CodexTab = 'towers' | 'enemies' | 'bosses' | 'status' | 'resonance' | 'mechanics' | 'feats';
let codexTab: CodexTab = 'towers';
let codexSel = '';

export function renderCodex(app: App, el: HTMLElement): void {
  clear(el);
  const tabs = h('div', { class: 'cx-tabs' });
  const list = h('div', { class: 'cx-list panel' });
  const detail = h('div', { class: 'cx-detail panel' });
  const tabDefs: [CodexTab, string][] = [['towers', 'Towers'], ['enemies', 'Bestiary'], ['bosses', 'Bosses'], ['status', 'Status Effects'], ['resonance', 'Resonance'], ['mechanics', 'Mechanics'], ['feats', 'Feats']];
  for (const [id, name] of tabDefs) {
    tabs.append(h('button', { class: codexTab === id ? 'active small' : 'small', onclick: () => { codexTab = id; codexSel = ''; renderCodex(app, el); } }, name));
  }
  if (codexTab === 'feats') {
    el.append(topbar(app, 'Codex & Bestiary', [tabs]), featsPanel(app));
    return;
  }
  const entries: { id: string; name: string; icon: string; unseen?: boolean; show: () => void }[] = [];
  if (codexTab === 'towers') {
    for (const k of TOWER_KINDS) entries.push({ id: k, name: TOWERS[k].name, icon: sprites.towerIcon(k, 5, k === 'thornward' || k === 'stormcaller' || k === 'alchemist' || k === 'paladin' ? 4 : 0, 2), show: () => towerDetail(detail, k) });
  } else if (codexTab === 'enemies' || codexTab === 'bosses') {
    const kinds = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => ENEMIES[k].boss === (codexTab === 'bosses'));
    const best = app.save.records.bestiary;
    const sandbox = app.save.settings.sandbox;
    for (const k of kinds) {
      const seen = sandbox || !!best[k]?.seen;
      entries.push({ id: k, name: seen ? ENEMIES[k].name : '???', icon: sprites.enemyIcon(k), unseen: !seen, show: () => enemyDetail(detail, k, seen, best[k]?.kills ?? 0) });
    }
    list.append(h('div', { class: 'cx-complete' }, `Bestiary ${Math.round(bestiaryCompletion(app.save.records) * 100)}% complete`));
  } else if (codexTab === 'status') {
    for (const s of STATUS_INFO) entries.push({ id: s.id, name: s.name, icon: sprites.statusIcon(s.icon), show: () => {
      clear(detail);
      detail.append(img(sprites.statusIcon(s.icon), 'cx-portrait'), h('h2', null, s.name), h('p', null, s.desc), h('p', { class: 'muted' }, s.detail));
    } });
  } else if (codexTab === 'resonance') {
    for (const id of REACTION_IDS) {
      const r = REACTIONS[id];
      entries.push({ id, name: r.name, icon: sprites.towerIcon(r.trigger, 1), show: () => {
        clear(detail);
        detail.append(
          img(sprites.towerIcon(r.trigger, 1), 'cx-portrait'),
          h('h2', { style: `color:${r.color}` }, r.name),
          h('div', { class: 'gold' }, `${r.primers.map(shortTowerName).join(' or ')} + ${shortTowerName(r.trigger)}`),
          h('p', null, r.desc),
          h('p', { class: 'muted' }, `Resonance: mixing towers sets off reactions that one tower type alone never can. Each reaction has a ${r.cooldown}s cooldown per enemy.`),
        );
      } });
    }
  } else {
    for (const m of MECHANICS) entries.push({ id: m.name, name: m.name, icon: sprites.crownIcon(), show: () => {
      clear(detail);
      detail.append(h('h2', null, m.name), h('p', { style: 'line-height:1.6' }, m.text));
    } });
  }
  for (const e of entries) {
    list.append(h('button', { class: codexSel === e.id ? 'active' : '', onclick: () => { codexSel = e.id; audio.play('click'); renderCodex(app, el); } }, img(e.icon, e.unseen ? 'silhouette' : undefined), e.name));
  }
  const cur = entries.find((e) => e.id === codexSel) ?? entries[0];
  cur?.show();
  el.append(topbar(app, 'Codex & Bestiary', [tabs]), h('div', { class: 'cx-body' }, list, detail));
}

function featsPanel(app: App): HTMLElement {
  const have = new Set(app.save.records.feats);
  const earnedShards = featShards(app.save.records.feats);
  const box = h('div', { class: 'feats panel' },
    h('div', { class: 'feats-head' },
      h('h2', null, icon('trophy'), ' Feats'),
      h('div', { class: 'muted' }, `${have.size} of ${FEATS.length} earned · `, h('span', { class: 'gold' }, icon('shard'), ` ${earnedShards} / ${FEAT_SHARDS_TOTAL} shards`)),
      app.save.settings.sandbox ? h('div', { class: 'bad', style: 'font-size:12px' }, 'Feats cannot be earned while Sandbox mode is on.') : null,
    ),
  );
  for (const group of ['Campaign', 'Battle', 'Mastery'] as const) {
    const grid = h('div', { class: 'feat-grid' });
    for (const f of FEATS.filter((x) => x.group === group)) {
      const got = have.has(f.id);
      grid.append(h('div', { class: `feat${got ? ' earned' : ''}` },
        h('div', { class: 'feat-ico' }, icon(got ? 'trophy' : 'lock')),
        h('div', { class: 'feat-body' }, h('b', null, f.name), h('div', { class: 'muted' }, f.desc)),
        h('div', { class: 'feat-reward gold' }, icon('shard'), ` ${f.shards}`),
      ));
    }
    box.append(h('h3', { class: 'gold' }, group), grid);
  }
  return box;
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function towerDetail(d: HTMLElement, k: TowerKind): void {
  clear(d);
  const def = TOWERS[k];
  const st = def.base;
  d.append(
    img(sprites.towerIcon(k, def.family === 'linear' ? 5 : 1, def.family === 'dual' ? 4 : 0, def.family === 'dual' ? 2 : 0), 'cx-portrait'),
    h('h2', null, def.name),
    towerTypeBadges(k, true),
    h('div', { class: 'gold' }, def.role),
    h('p', null, def.desc),
    h('p', { class: 'muted' }, def.lore),
    h('table', null,
      h('tr', null, h('td', { class: 'muted' }, 'Cost'), h('td', null, `${buildCost(def)}g`)),
      h('tr', null, h('td', { class: 'muted' }, 'Damage'), h('td', null, `${st.damage} ${st.dmgType}`)),
      h('tr', null, h('td', { class: 'muted' }, 'Range'), h('td', null, `${(st.range / 32).toFixed(1)} tiles`)),
      h('tr', null, h('td', { class: 'muted' }, 'Attack rate'), h('td', null, `every ${st.cooldown}s`)),
      h('tr', null, h('td', { class: 'muted' }, 'Hits air'), h('td', null, st.hitsAir ? 'Yes' : 'No')),
    ),
  );
  if (def.family === 'linear') {
    d.append(h('h3', { class: 'gold' }, 'Upgrade Path (5 tiers)'));
    def.tiers.forEach((t, i) => d.append(h('div', { class: 'cx-tier' }, h('b', null, `T${i + 1} ${t.name}`), ` (${t.cost}g): ${t.desc}`)));
  } else {
    for (const [label, p] of [['Path A', def.pathA], ['Path B', def.pathB]] as const) {
      d.append(h('h3', { class: 'gold' }, `${label}: ${p.name}`), h('div', { class: 'muted' }, p.desc));
      p.tiers.forEach((t, i) => d.append(h('div', { class: 'cx-tier' }, h('b', null, `${label[5]}${i + 1} ${t.name}`), ` (${t.cost}g): ${t.desc}`)));
    }
    d.append(h('p', { class: 'muted' }, 'Advancing one path to Tier 3+ locks the other at Tier 2.'));
  }
  d.append(h('h3', { class: 'gold' }, `Ascendant Champion (${CHAMPION_COST}g, Tier 3+)`));
  def.abilities.forEach((a, i) => d.append(h('div', { class: 'cx-tier' }, h('b', null, `${i === 0 ? 'Q' : 'W'}: ${a.name}`), ` (${a.cooldown}s): ${a.desc}`)));
}

function enemyDetail(d: HTMLElement, k: EnemyKind, seen = true, kills = 0): void {
  clear(d);
  const e = ENEMIES[k];
  if (!seen) {
    d.append(
      img(sprites.enemyIcon(k), 'cx-portrait silhouette'),
      h('h2', null, '???'),
      h('p', { class: 'muted' }, 'Not yet encountered. Brother Quill keeps a blank page ready for this one.'),
    );
    return;
  }
  const note = KEEPER_NOTES[k];
  d.append(
    img(sprites.enemyIcon(k), 'cx-portrait'),
    h('h2', null, e.name),
    h('p', null, e.desc),
    h('table', null,
      h('tr', null, h('td', { class: 'muted' }, 'Base HP'), h('td', null, String(e.hp))),
      h('tr', null, h('td', { class: 'muted' }, 'Speed'), h('td', null, `${e.speed} tiles/s`)),
      h('tr', null, h('td', { class: 'muted' }, 'Armor'), h('td', null, pct(e.armor))),
      h('tr', null, h('td', { class: 'muted' }, 'Magic resist'), h('td', null, pct(e.magicResist))),
      h('tr', null, h('td', { class: 'muted' }, 'Bounty'), h('td', null, `${e.bounty}g`)),
      h('tr', null, h('td', { class: 'muted' }, 'Lives cost'), h('td', null, String(e.lives))),
      h('tr', null, h('td', { class: 'muted' }, 'Type'), h('td', null, `${e.flying ? 'Flying' : 'Ground'} · ${e.tags.join(', ')}`)),
    ),
    h('p', null, h('b', { class: 'gold' }, 'Ability: '), e.ability),
    h('p', null, h('b', { class: 'good' }, 'Counters: '), e.counters),
    h('div', { class: 'muted', style: 'font-size:12px' }, `Slain: ${kills}`),
    kills >= KEEPER_NOTE_KILLS && note
      ? h('blockquote', { class: 'keeper-note' }, h('div', { class: 'kn-head' }, icon('book'), "Keeper's note"), note)
      : h('div', { class: 'keeper-note locked' }, icon('lock'), ` Slay ${Math.max(0, KEEPER_NOTE_KILLS - kills)} more to unlock Brother Quill's note.`),
  );
}

function recordsBlock(app: App, mapId: number): HTMLElement {
  const r = app.save.records.maps[mapId];
  const crowns = DIFFICULTIES.filter((d) => r?.purist[d]).map((d) => DIFFICULTY[d].name);
  if (!r || (r.bestLives === null && crowns.length === 0)) return h('div', { class: 'muted', style: 'font-size:12px' }, 'No victories recorded yet.');
  return h('div', { class: 'records' },
    h('span', { class: 'k' }, 'Most lives'), h('span', null, String(r.bestLives ?? '-')),
    h('span', { class: 'k' }, 'Fastest'), h('span', null, r.fastest === null ? '-' : formatTime(r.fastest)),
    h('span', { class: 'k' }, 'Fewest towers'), h('span', null, String(r.fewestTowers ?? '-')),
    h('span', { class: 'k' }, 'Purist crowns'), h('span', { class: crowns.length ? 'gold' : '' }, crowns.length ? crowns.join(', ') : 'none'),
  );
}

// ---------------- settings ----------------

export function renderSettings(app: App, el: HTMLElement): void {
  clear(el);
  const s = app.save.settings;
  const slider = (label: string, key: 'master' | 'sfx' | 'music'): HTMLElement => {
    const input = h('input', { type: 'range', min: 0, max: 100, value: Math.round(s[key] * 100) });
    input.addEventListener('input', () => {
      s[key] = Number(input.value) / 100;
      app.applyAudioSettings();
      app.persist();
    });
    input.addEventListener('change', () => audio.play('coin'));
    return h('div', { class: 'set-row' }, h('label', null, label), input);
  };
  const toggle = (label: string, key: 'muted' | 'floatingText' | 'screenShake' | 'reduceMotion' | 'showBriefings' | 'sandbox', note = ''): HTMLElement => {
    const input = h('input', { type: 'checkbox' });
    input.checked = s[key];
    input.addEventListener('change', () => {
      s[key] = input.checked;
      app.applyAudioSettings();
      app.persist();
      if (key === 'sandbox') renderSettings(app, el);
    });
    return h('div', { class: 'set-row' }, h('label', null, label, note ? h('div', { class: 'muted', style: 'font-size:11px' }, note) : null), input);
  };
  el.append(
    topbar(app, 'Settings'),
    h('div', { class: 'set-body' },
      h('div', { class: 'panel', style: 'padding:12px' },
        h('div', { class: 'col' },
          slider('Master volume', 'master'),
          slider('Sound effects', 'sfx'),
          slider('Ambient music', 'music'),
          toggle('Mute all audio', 'muted'),
          toggle('Floating damage & gold numbers', 'floatingText'),
          toggle('Screen shake', 'screenShake'),
          toggle('Reduce flashes & motion', 'reduceMotion', 'Turns off screen flashes, boss slow-motion and shake. Also follows your system "reduce motion" setting.'),
          toggle('Show War Council briefings', 'showBriefings'),
          toggle('Sandbox / Unlock All', 'sandbox', 'Unlocks every map, tower and perk and grants +5000 starting gold. Progress still saves normally.'),
        ),
      ),
      h('div', { class: 'panel', style: 'padding:12px' },
        h('div', { class: 'col' },
          h('b', null, 'Keyboard'),
          h('div', { class: 'muted', style: 'font-size:12px;line-height:1.6' },
            'Space: pause/resume · 1/2/3: game speed · Q/W: Champion abilities · U: upgrade selected · Backspace/Delete: sell selected · N: call next wave early · Esc: deselect / pause menu · Shift+click: keep building',
          ),
        ),
      ),
      h('button', {
        class: 'danger',
        onclick: () => app.confirm('Reset Progress?', 'This erases all stars, Endless records and skill unlocks. This cannot be undone.', 'Reset Everything', () => {
          app.resetProgress();
          audio.play('defeat');
          renderSettings(app, el);
        }),
      }, icon('warning'), 'Reset Progress'),
    ),
  );
}
