import type { DamageType } from '../types';
import { boonArmorPen, boonDamageTaken, boonsOnHit, boonsOnKill } from './boons';
import { addChampionXp } from './champion';
import { SIPHON_CAP_PER_WAVE } from './constants';
import type { Enemy, Tower } from './entities';
import { spawnEnemy } from './enemies';
import { mirrorBlocks, mirrorOnHit } from './newEnemies';
import { plateBlocks } from './frontier';
import { shrineBountyMult } from './shrines';
import { VET_KILLS, vetRank } from './veteran';
import type { World } from './world';

export interface MitigationTarget {
  armor: number;
  mr: number;
  shred: number;
  vuln: number;
  boss: boolean;
  kind: string;
}

/**
 * Pure damage formula:
 *   physical: x (1 - clamp(armor - 0.10*shred - armorPen, 0, 0.75))
 *   magic:    x (1 - clamp(magicResist, 0, 0.75))
 *   holy/true: no mitigation
 *   Wraith takes x1.5 from magic and holy. Vulnerability: x (1 + vuln). Bosses: x (1 + bossDmg).
 */
export function mitigate(e: MitigationTarget, amount: number, type: DamageType, armorPen: number, bossDmg: number): number {
  let mult = 1;
  if (type === 'physical') {
    const armor = Math.min(0.75, Math.max(0, e.armor - 0.1 * e.shred - armorPen));
    mult = 1 - armor;
  } else if (type === 'magic') {
    mult = 1 - Math.min(0.75, Math.max(0, e.mr));
  }
  if (e.kind === 'wraith' && (type === 'magic' || type === 'holy')) mult *= 1.5;
  mult *= 1 + e.vuln;
  if (e.boss) mult *= 1 + bossDmg;
  return Math.max(0, amount * mult);
}

/** Damage Vespera takes while her Bell Echoes live. */
export const SHELTER_MULT = 0.5;

export function dealDamage(
  w: World,
  e: Enemy,
  amount: number,
  type: DamageType,
  src: Tower | null,
  armorPen = 0,
  crit = false,
  showNumber = true,
): number {
  if (!e.alive || amount <= 0 || e.burrowT > 0) return 0;
  if (plateBlocks(w, e, type)) return 0;
  if (e.kind === 'mirrorwisp') {
    if (mirrorBlocks(e, type)) return 0;
    mirrorOnHit(w, e, type);
  }
  let final = mitigate(e, amount, type, armorPen + boonArmorPen(w, type), w.mods.bossDmg) * boonDamageTaken(w, e);
  if (e.sheltered) final *= SHELTER_MULT;
  if (e.shield > 0) {
    const absorbed = Math.min(e.shield, final);
    e.shield -= absorbed;
    final -= absorbed;
  }
  if (final <= 0) return 0;
  e.sinceHit = 0;
  const dealt = Math.min(final, e.hp);
  e.hp -= final;
  if (showNumber) e.hitFlash = 0.08;
  if (src) {
    src.damageDealt += dealt;
    if (src.champion) addChampionXp(w, src, dealt / 10);
  }
  if (e.kind === 'dreadhound' && !e.lunged) {
    e.lunged = true;
    e.lungeT = 1.5;
  }
  if (showNumber && final >= 1 && w.floatingNumbers) w.emit({ t: 'damage', x: e.x, y: e.y - e.radius, amount: dealt, crit });
  if (src && showNumber && type !== 'true') boonsOnHit(w, e, src, final);
  if (e.hp <= 0) killEnemy(w, e, src);
  return dealt;
}

/** Share of Vespera's max HP a dying Bell Echo cracks off her. It pierces her shelter. */
export const DISCORD_FRAC = 0.02;

/** A shattered Bell Echo rings false and cracks the bell that called it. */
function discord(w: World, echo: Enemy): void {
  for (const v of w.enemies) {
    if (!v.alive || v.kind !== 'vespera') continue;
    const sheltered = v.sheltered;
    v.sheltered = false;
    const dealt = dealDamage(w, v, v.maxHp * DISCORD_FRAC, 'true', null, 0, false, false);
    v.sheltered = sheltered && v.alive;
    w.emit({ t: 'discord', x1: echo.x, y1: echo.y, x2: v.x, y2: v.y, amount: dealt });
    return;
  }
}

export function killEnemy(w: World, e: Enemy, src: Tower | null): void {
  if (!e.alive) return;
  e.alive = false;
  e.hp = 0;
  w.onEnemyGone(e);
  const bounty = Math.max(1, Math.floor(e.bounty * shrineBountyMult(w)));
  w.gold += bounty;
  w.totalKills++;
  w.emit({ t: 'death', kind: e.kind, x: e.x, y: e.y, bounty, boss: e.boss, gilded: e.gilded });
  boonsOnKill(w, e, bounty);
  if (src) {
    src.kills++;
    if ((VET_KILLS as readonly number[]).includes(src.kills)) w.emit({ t: 'veteran', x: src.x, y: src.y, rank: vetRank(src) });
    if (src.champion) addChampionXp(w, src, 25);
    if (src.stats.goldOnKill > 0 && w.siphonThisWave < SIPHON_CAP_PER_WAVE) {
      const g = Math.min(src.stats.goldOnKill, SIPHON_CAP_PER_WAVE - w.siphonThisWave);
      w.siphonThisWave += g;
      w.gold += g;
      w.emit({ t: 'gold', x: e.x, y: e.y - 10, amount: g });
    }
  }
  if (e.kind === 'ogre') {
    for (let i = 0; i < 3; i++) spawnEnemy(w, 'goblin', e.wave, { from: e, offset: i * 6 });
  }
  if (e.kind === 'bellecho') discord(w, e);
  if (e.boss) w.emit({ t: 'shake', amount: 10 });
}
