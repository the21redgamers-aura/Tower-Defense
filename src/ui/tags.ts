import { TOWER_TAGS, type BoonDef, type BoonTag } from '../data/boons';
import { TOWERS } from '../data/towers';
import type { Tower } from '../engine/entities';
import { killsToNextRank, VET_DMG, vetRank } from '../engine/veteran';
import type { TowerKind } from '../types';
import { h } from './dom';
import { icon, type IconName } from './icons';

/**
 * Tower types ("tags") as one shared visual language: the same symbol and color appear on the
 * build buttons, the tower panel, the power-up cards and the Tower Guide, so "Iron towers"
 * always points at something the player can see.
 */
export const TAG_ICON: Record<BoonTag, IconName> = {
  Flame: 'flame', Frost: 'frost', Arcane: 'arcane', Iron: 'iron', Wild: 'wild', Holy: 'holy', Gold: 'coin',
};

export const TAG_BLURB: Record<BoonTag, string> = {
  Flame: 'Fire and explosions: burns, blasts and splash.',
  Frost: 'Cold magic that slows and freezes.',
  Arcane: 'Raw magic: beams and lightning that ignore armor.',
  Iron: 'Heavy hitters built of steel and stone.',
  Wild: 'Bows, vines and the forest: fast, cheap and steady.',
  Holy: 'Sacred light that smites undead and protects.',
  Gold: 'Not a tower type: these power-ups are about money.',
};

/** Towers that carry a tag, in build-menu order. */
export function towersWithTag(tag: BoonTag): TowerKind[] {
  return (Object.keys(TOWER_TAGS) as TowerKind[]).filter((k) => TOWER_TAGS[k].includes(tag));
}

function tagTitle(tag: BoonTag): string {
  const list = towersWithTag(tag).map((k) => TOWERS[k].name);
  return `${tag}: ${TAG_BLURB[tag]}${list.length ? `\nTowers: ${list.join(', ')}` : ''}`;
}

/** A colored type symbol, optionally with its name. */
export function tagBadge(tag: BoonTag, withLabel = true): HTMLElement {
  return h('span', { class: `tag-badge t-${tag}${withLabel ? '' : ' icon-only'}`, title: tagTitle(tag) }, icon(TAG_ICON[tag]), withLabel ? tag : null);
}

/** The type symbols for one tower. */
export function towerTypeBadges(kind: TowerKind, withLabel = false): HTMLElement {
  return h('span', { class: 'tag-badges' }, ...TOWER_TAGS[kind].map((t) => tagBadge(t, withLabel)));
}

/** Tower types a boon's effects actually apply to (not its set-bonus tags). */
export function boonTargetTags(def: BoonDef): BoonTag[] {
  const fx = def.fx;
  const out = new Set<BoonTag>();
  for (const v of [fx.tagDmg, fx.tagRate, fx.tagRange]) if (v) out.add(v[0]);
  if (fx.shredTag) out.add(fx.shredTag);
  if (fx.ignite) out.add('Flame');
  return [...out].filter((t) => t !== 'Gold');
}

/** Inspector text for a tower's veteran rank. */
export function vetLabel(t: Tower): string {
  const r = vetRank(t);
  const next = killsToNextRank(t);
  const now = r > 0 ? `Rank ${r} (+${Math.round(VET_DMG * 100 * r)}% dmg)` : 'Recruit';
  return next === null ? `${now} · max` : `${now} · ${next} kills to next`;
}
