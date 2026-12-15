import { audio } from '../audio/audio';
import { DIFFICULTY } from '../data/difficulty';
import { ENEMIES } from '../data/enemies';
import { MECHANICS, STATUS_INFO } from '../data/lore';
import { MAPS } from '../data/maps';
import { SKILL_NODES, type SkillBranch } from '../data/skillTree';
import { TOWERS, buildCost } from '../data/towers';
import { CHAMPION_COST } from '../engine/constants';
import { BIOMES } from '../render/tileset';
import { sprites } from '../render/sprites';
import { canBuySkill, mapCleared, mapUnlocked, shardsAvailable, shardsEarned } from '../save/schema';
import { DIFFICULTIES, TOWER_KINDS, type EnemyKind, type MapMode, type TowerKind } from '../types';
import type { App } from './app';
import { clear, h, img, stars } from './dom';

const MODE_LABEL: Record<MapMode, string> = { road: 'Road Defense', open: 'Open Swarm', hybrid: 'Hybrid Siege' };

function topbar(app: App, title: string, extra: (Node | string)[] = []): HTMLElement {
  return h('div', { class: 'topbar' },
    h('button', { onclick: () => { audio.play('click'); app.back(); } }, '◀ Back'),
    h('h2', null, title),
    h('div', { class: 'spacer' }),
    ...extra,
  );
}

function shardBadge(app: App): HTMLElement {
  return h('span', { class: 'badge gold', title: 'Astral Shards available / earned' }, `✦ ${shardsAvailable(app.save)} / ${shardsEarned(app.save)} Shards`);
}

// ---------------- main menu ----------------

export function renderMenu(app: App, el: HTMLElement): void {
  clear(el);
  el.classList.add('menu');
  const starsCanvas = h('canvas', { class: 'stars', width: 400, height: 240 });
  const ctx = starsCanvas.getContext('2d');
  if (ctx) {
    for (let i = 0; i < 160; i++) {
      const x = (i * 97) % 400;
      const y = (i * 61 + (i % 7) * 13) % 240;
      ctx.fillStyle = i % 9 === 0 ? '#ffd23a' : i % 4 === 0 ? '#9fc4ff' : '#ffffff';
      ctx.globalAlpha = 0.25 + ((i * 37) % 60) / 100;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const crown = sprites.crown();
  const logo = h('img', { class: 'crownlogo px', src: crown.toDataURL(), alt: '' });
  const go = (fn: () => void) => () => {
    audio.ensure();
    audio.play('click');
    fn();
  };
  el.append(
    starsCanvas,
    h('div', { class: 'menu-box' },
      logo,
      h('h1', { class: 'title' }, 'Crown of the Astral Keep'),
      h('div', { class: 'subtitle' }, 'A FANTASY TOWER DEFENSE'),
      h('button', { class: 'primary', onclick: go(() => { app.overworldEndless = false; app.show('overworld', { returnTo: 'menu' }); }) }, '⚔ Campaign'),
      h('button', { onclick: go(() => { app.overworldEndless = true; app.show('overworld', { returnTo: 'menu' }); }) }, '∞ Endless Skirmish'),
      h('button', { onclick: go(() => app.show('skills', { returnTo: 'menu' })) }, '✦ Astral Skill Tree'),
      h('button', { onclick: go(() => app.show('codex', { returnTo: 'menu' })) }, '📖 Codex & Bestiary'),
      h('button', { onclick: go(() => app.show('settings', { returnTo: 'menu' })) }, '⚙ Settings'),
    ),
    h('div', { class: 'footer-note' }, 'Every sprite and sound is generated procedurally at runtime.'),
  );
}

// ---------------- overworld ----------------

function drawOverworld(canvas: HTMLCanvasElement, app: App): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0d1430';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 5 ? '#2a3a70' : '#5a6aa0';
    ctx.fillRect((i * 131) % W, (i * 71) % H, 1, 1);
  }
  // continent: overlapping blobs
  const pts = MAPS.map((m) => ({ x: m.overworld[0] * W, y: m.overworld[1] * H, m }));
  ctx.fillStyle = '#3a3226';
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 70, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5a4c38';
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 62, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of pts) {
    const pal = BIOMES[p.m.biome];
    ctx.fillStyle = pal.grass;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 46, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4;
      const r = (i * 7) % 44;
      ctx.fillStyle = pal.grassDots[i % pal.grassDots.length] as string;
      ctx.fillRect(Math.round(p.x + Math.cos(a) * r), Math.round(p.y + Math.sin(a) * r), 3, 3);
    }
  }
  // marching routes
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 3;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (!a || !b) continue;
    ctx.strokeStyle = mapCleared(app.save, i) ? '#ffd23a' : '#8a7a5a';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 30, b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Shadow Veil in the far northeast
  const g = ctx.createRadialGradient(W, 0, 10, W, 0, 260);
  g.addColorStop(0, '#5a1a6acc');
  g.addColorStop(1, '#5a1a6a00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const keep = sprites.keep();
  ctx.drawImage(keep, 20, H - 90, keep.width * 2, keep.height * 2);
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillStyle = '#ffd23a';
  ctx.fillText('ELDORIA', 18, 24);
  ctx.fillStyle = '#d0a0ff';
  ctx.fillText('THE SHADOW VEIL', W - 160, 22);
}

export function renderOverworld(app: App, el: HTMLElement): void {
  clear(el);
  const endless = app.overworldEndless;
  const canvas = h('canvas', { width: 704, height: 416 });
  drawOverworld(canvas, app);
  const mapBox = h('div', { class: 'ow-map' }, canvas);
  const side = h('div', { class: 'ow-side panel' });
  const nodes: HTMLButtonElement[] = [];
  const select = (id: number): void => {
    app.selectedMap = id;
    nodes.forEach((n, i) => n.classList.toggle('sel', i === id));
    renderSide();
  };
  MAPS.forEach((m) => {
    const unlocked = endless || mapUnlocked(app.save, m.id);
    const cleared = mapCleared(app.save, m.id);
    const best = Math.max(...DIFFICULTIES.map((d) => app.save.maps[m.id]?.stars[d] ?? 0));
    const b = h('button', {
      class: `ow-node${unlocked ? '' : ' locked'}${cleared ? ' cleared' : ''}`,
      style: `left:${m.overworld[0] * 100}%;top:${m.overworld[1] * 100}%`,
      onclick: () => { audio.play('click'); select(m.id); },
    }, `${m.id + 1}. ${m.name} ${cleared ? stars(best) : unlocked ? '' : '🔒'}`);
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
      h('h3', null, `${m.id + 1}. ${m.name}`),
      h('div', { class: 'muted' }, m.region),
      h('div', { class: 'row' },
        h('span', { class: `badge ${m.mode}` }, MODE_LABEL[m.mode]),
        h('span', { class: 'badge' }, m.badge),
        h('span', { class: 'badge' }, endless ? '∞ waves' : `${m.waves} waves`),
      ),
      h('div', { class: 'muted', style: 'font-size:12px' }, `Endless best: wave ${prog?.endlessBest ?? 0}`),
    );
    if (!unlocked) {
      side.append(h('p', { class: 'bad' }, `Clear ${MAPS[m.id - 1]?.name ?? 'the previous map'} to unlock.`));
      return;
    }
    const diffRow = h('div', { class: 'diff-row' });
    for (const d of DIFFICULTIES) {
      const btn = h('button', {
        class: app.selectedDiff === d ? 'active' : '',
        title: DIFFICULTY[d].blurb,
        onclick: () => { app.selectedDiff = d; audio.play('click'); renderSide(); },
      }, DIFFICULTY[d].name, h('span', { class: 'st' }, stars(prog?.stars[d] ?? 0)));
      diffRow.append(btn);
    }
    side.append(diffRow, h('div', { class: 'muted', style: 'font-size:12px' }, DIFFICULTY[app.selectedDiff].blurb));
    const canEndless = endless || mapCleared(app.save, m.id) || app.save.settings.sandbox;
    if (!endless) {
      side.append(h('button', { class: 'primary', onclick: () => beginBattle(app, m.id, false) }, '⚔ Begin Battle'));
    }
    side.append(h('button', {
      class: endless ? 'primary' : '',
      disabled: !canEndless,
      title: canEndless ? 'Endless Freeplay' : 'Clear this map to unlock Endless',
      onclick: () => beginBattle(app, m.id, true),
    }, endless ? '∞ Start Endless Skirmish' : canEndless ? '∞ Endless Freeplay' : '∞ Endless (clear to unlock)'));
    side.append(h('p', { class: 'muted', style: 'font-size:12px;line-height:1.4' }, m.briefing));
  };

  el.append(
    topbar(app, endless ? 'Endless Skirmish' : 'Campaign: Eldoria', [
      shardBadge(app),
      h('button', { onclick: () => app.show('skills', { returnTo: 'overworld' }) }, '✦ Skill Tree'),
      h('button', { onclick: () => app.show('codex', { returnTo: 'overworld' }) }, '📖 Codex'),
    ]),
    h('div', { class: 'ow-body' }, h('div', { class: 'ow-mapwrap' }, mapBox), side),
  );
  select(app.selectedMap);
}

function beginBattle(app: App, mapId: number, endless: boolean): void {
  audio.ensure();
  audio.play('click');
  const m = MAPS[mapId];
  if (!m) return;
  const start = (): void => app.startMatch(mapId, app.selectedDiff, endless);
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
      const owned = app.save.skills.includes(n.id) || app.save.settings.sandbox;
      const chk = canBuySkill(app.save, n.id);
      const btn = h('button', {
        class: `st-node${owned ? ' owned' : chk.ok ? ' avail' : ''}`,
        disabled: !owned && !chk.ok,
        onclick: () => {
          if (owned || !canBuySkill(app.save, n.id).ok) return;
          app.save.skills.push(n.id);
          app.persist();
          audio.play('upgrade');
          renderSkills(app, el);
        },
      },
      h('span', { class: 'nm' }, `${owned ? '✔ ' : ''}${n.name}`),
      h('span', null, n.desc),
      h('span', { class: owned ? 'good' : 'gold' }, owned ? 'Owned' : `✦ ${n.cost}`),
      !owned && !chk.ok ? h('span', { class: 'req' }, chk.reason) : null);
      col.append(btn);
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
      }, '↺ Free Respec'),
    ].filter((x): x is HTMLElement => x !== null)),
    h('div', { class: 'muted', style: 'padding:6px 12px;font-size:12px' }, 'Earn Astral Shards from Campaign stars (1x / 2x / 3x by difficulty) and every 10 waves of your Endless personal best. Respec is always free.'),
    body,
  );
}

// ---------------- codex ----------------

type CodexTab = 'towers' | 'enemies' | 'bosses' | 'status' | 'mechanics';
let codexTab: CodexTab = 'towers';
let codexSel = '';

export function renderCodex(app: App, el: HTMLElement): void {
  clear(el);
  const tabs = h('div', { class: 'cx-tabs' });
  const list = h('div', { class: 'cx-list panel' });
  const detail = h('div', { class: 'cx-detail panel' });
  const tabDefs: [CodexTab, string][] = [['towers', 'Towers'], ['enemies', 'Bestiary'], ['bosses', 'Bosses'], ['status', 'Status Effects'], ['mechanics', 'Mechanics']];
  for (const [id, name] of tabDefs) {
    tabs.append(h('button', { class: codexTab === id ? 'active small' : 'small', onclick: () => { codexTab = id; codexSel = ''; renderCodex(app, el); } }, name));
  }
  const entries: { id: string; name: string; icon: string; show: () => void }[] = [];
  if (codexTab === 'towers') {
    for (const k of TOWER_KINDS) entries.push({ id: k, name: TOWERS[k].name, icon: sprites.towerIcon(k, 5, k === 'thornward' || k === 'stormcaller' || k === 'alchemist' || k === 'paladin' ? 4 : 0, 2), show: () => towerDetail(detail, k) });
  } else if (codexTab === 'enemies' || codexTab === 'bosses') {
    const kinds = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => ENEMIES[k].boss === (codexTab === 'bosses'));
    for (const k of kinds) entries.push({ id: k, name: ENEMIES[k].name, icon: sprites.enemyIcon(k), show: () => enemyDetail(detail, k) });
  } else if (codexTab === 'status') {
    for (const s of STATUS_INFO) entries.push({ id: s.id, name: s.name, icon: sprites.statusIcon(s.icon), show: () => {
      clear(detail);
      detail.append(img(sprites.statusIcon(s.icon), 'cx-portrait px'), h('h2', null, s.name), h('p', null, s.desc), h('p', { class: 'muted' }, s.detail));
    } });
  } else {
    for (const m of MECHANICS) entries.push({ id: m.name, name: m.name, icon: sprites.crown().toDataURL(), show: () => {
      clear(detail);
      detail.append(h('h2', null, m.name), h('p', { style: 'line-height:1.6' }, m.text));
    } });
  }
  for (const e of entries) {
    list.append(h('button', { class: codexSel === e.id ? 'active' : '', onclick: () => { codexSel = e.id; audio.play('click'); renderCodex(app, el); } }, img(e.icon), e.name));
  }
  const cur = entries.find((e) => e.id === codexSel) ?? entries[0];
  cur?.show();
  el.append(topbar(app, 'Codex & Bestiary', [tabs]), h('div', { class: 'cx-body' }, list, detail));
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function towerDetail(d: HTMLElement, k: TowerKind): void {
  clear(d);
  const def = TOWERS[k];
  const st = def.base;
  d.append(
    img(sprites.towerIcon(k, def.family === 'linear' ? 5 : 1, def.family === 'dual' ? 4 : 0, def.family === 'dual' ? 2 : 0), 'cx-portrait px'),
    h('h2', null, def.name),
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

function enemyDetail(d: HTMLElement, k: EnemyKind): void {
  clear(d);
  const e = ENEMIES[k];
  d.append(
    img(sprites.enemyIcon(k), 'cx-portrait px'),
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
  const toggle = (label: string, key: 'muted' | 'floatingText' | 'screenShake' | 'showBriefings' | 'sandbox', note = ''): HTMLElement => {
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
      }, '⚠ Reset Progress'),
    ),
  );
}
