import type { DualTowerDef, LinearTowerDef, TowerDef, TowerKind, TowerStats } from '../types';

const T = 32;

export const DEFAULT_STATS: TowerStats = {
  damage: 0, dmgType: 'physical', range: 96, cooldown: 1, attack: 'arrow', hitsAir: true,
  splash: 0, multishot: 1, critChance: 0, critMult: 2, armorPen: 0,
  chillSlow: 0, chillDur: 0, chillBuild: 0, freezeEvery: 0, vsChilledMult: 1,
  burnDps: 0, burnDur: 0, groundFire: 0,
  poisonDps: 0, poisonDur: 0, poisonStacks: 0, sporeEvery: 0, sporeRadius: 0,
  shred: 0, stunChance: 0, stunDur: 0, chains: 1, chainFalloff: 0.8, shieldBreak: false,
  rampPerShot: 0, rampMax: 0, pierceLine: 0, goldOnKill: 0,
  vulnAmt: 0, vulnDur: 0, hasteAura: 0, rangeAura: 0,
  execute: 0, undeadMult: 1, livesPerWave: 0, stunImmuneAura: false,
  summonCount: 0, summonHp: 0, summonDmg: 0, summonRespawn: 6,
  starfall: 0, quakeStun: 0, clusterBomblets: 0, airMult: 1,
};

const s = (p: Partial<TowerStats>): TowerStats => ({ ...DEFAULT_STATS, ...p });

const watchtower: LinearTowerDef = {
  kind: 'watchtower', family: 'linear', name: 'Elven Watchtower', role: 'Rapid physical DPS (hits air)',
  desc: 'Elven rangers loose high-velocity arrows at a blistering pace.',
  lore: 'The Silverleaf rangers have guarded Eldoria\'s borders for a thousand years. Their arrows never miss twice.',
  base: s({ damage: 12, range: 3.0 * T, cooldown: 0.65, attack: 'arrow', critChance: 0.05, critMult: 2 }),
  tiers: [
    { name: 'Elven Watchtower', desc: 'Swift longbow archers.', cost: 100, patch: {} },
    { name: 'Silverleaf Longbows', desc: '+Damage, +range.', cost: 85, patch: { damage: 18, range: 3.3 * T } },
    { name: 'Twin-Shot Volley', desc: 'Fires at 2 targets at once.', cost: 160, patch: { damage: 22, multishot: 2 } },
    { name: 'Gale Piercing Arrows', desc: 'Arrows ignore 35% armor. +Range, faster.', cost: 280, patch: { damage: 34, armorPen: 0.35, range: 3.8 * T, cooldown: 0.5 } },
    { name: 'Starfall Tempest', desc: 'Every 3s rains 8 astral arrows across a wide area. +Crit.', cost: 480, patch: { damage: 46, starfall: 8, critChance: 0.15 } },
  ],
  abilities: [
    { id: 'arrowStorm', name: 'Arrow Storm', desc: 'A global volley strikes every enemy on the field for 6x damage.', cooldown: 50 },
    { id: 'hawksEye', name: "Hawk's Eye", desc: 'For 8s: every shot crits (x2.5) and range +50%.', cooldown: 40 },
  ],
};

const mortar: LinearTowerDef = {
  kind: 'mortar', family: 'linear', name: 'Dwarven Mortar', role: 'Heavy splash siege (ground only)',
  desc: 'High-arcing explosive shells that crack armor. Cannot hit flyers.',
  lore: 'Forged in the Ironforge deeps, these mortars were built to crack mountains. Orc plate is easier.',
  base: s({ damage: 26, range: 3.5 * T, cooldown: 2.0, attack: 'shell', hitsAir: false, splash: 36, shred: 1 }),
  tiers: [
    { name: 'Dwarven Mortar', desc: 'Explosive shells shred armor.', cost: 150, patch: {} },
    { name: 'Heavy Shells', desc: '+Damage, +splash.', cost: 110, patch: { damage: 40, splash: 42 } },
    { name: 'Cluster Shrapnel', desc: 'Each blast scatters 3 bomblets.', cost: 200, patch: { damage: 52, clusterBomblets: 3 } },
    { name: 'Magma Crater', desc: 'Leaves burning ground (18 dps, 3s).', cost: 340, patch: { damage: 70, groundFire: 18, splash: 48 } },
    { name: 'Earthshaker Howitzer', desc: 'Massive blasts that stun for 0.6s.', cost: 560, patch: { damage: 120, splash: 60, range: 4.2 * T, quakeStun: 0.6, cooldown: 1.8 } },
  ],
  abilities: [
    { id: 'cataclysm', name: 'Cataclysm Meteor', desc: 'A meteor crashes into the densest pack: 12x damage, 2s stun, burn.', cooldown: 60 },
    { id: 'overdrive', name: 'Siege Overdrive', desc: 'Triple attack speed for 8s.', cooldown: 45 },
  ],
};

const frostweaver: LinearTowerDef = {
  kind: 'frostweaver', family: 'linear', name: 'Frostweaver Spire', role: 'Area slow & freeze',
  desc: 'Emits chilling pulses that slow everything nearby. Chill builds up into Freeze.',
  lore: 'Weavers of the northern glaciers spin frost into silk-thin threads of stopping cold.',
  base: s({ damage: 6, dmgType: 'magic', range: 2.2 * T, cooldown: 1.2, attack: 'pulse', chillSlow: 0.3, chillDur: 2, chillBuild: 1 }),
  tiers: [
    { name: 'Frostweaver Spire', desc: 'Chilling pulses slow by 30%.', cost: 120, patch: {} },
    { name: 'Rime Pulse', desc: '+Damage, 38% slow, +range.', cost: 90, patch: { damage: 10, chillSlow: 0.38, range: 2.4 * T } },
    { name: 'Permafrost Nova', desc: 'Every 4th pulse freezes all targets.', cost: 170, patch: { damage: 15, freezeEvery: 4 } },
    { name: 'Shatter Lance', desc: 'Deals x2 damage to chilled or frozen foes.', cost: 290, patch: { damage: 22, vsChilledMult: 2 } },
    { name: 'Glacial Monolith', desc: '50% slow, freeze every 3rd pulse, +range.', cost: 480, patch: { damage: 36, chillSlow: 0.5, freezeEvery: 3, range: 2.8 * T, cooldown: 1.0, chillBuild: 2 } },
  ],
  abilities: [
    { id: 'absoluteZero', name: 'Absolute Zero', desc: 'Freezes every enemy on the field for 3s (bosses are slowed 60%).', cooldown: 70 },
    { id: 'iceShatter', name: 'Ice Shatter', desc: 'Every chilled or frozen enemy takes 8x damage instantly.', cooldown: 35 },
  ],
};

const arcane: LinearTowerDef = {
  kind: 'arcane', family: 'linear', name: 'Arcane Conduit', role: 'Single-target magic boss melter',
  desc: 'Mana beams that bypass physical armor.',
  lore: 'The Conduits draw directly on the Astral Keep\'s ley lines. Handle with reverence.',
  base: s({ damage: 30, dmgType: 'magic', range: 3.2 * T, cooldown: 1.1, attack: 'beam' }),
  tiers: [
    { name: 'Arcane Conduit', desc: 'Armor-piercing mana beam.', cost: 170, patch: {} },
    { name: 'Focused Lens', desc: '+Damage.', cost: 120, patch: { damage: 44 } },
    { name: 'Overcharged Beam', desc: 'Each consecutive hit on the same target ramps damage +15% (max +90%).', cost: 220, patch: { damage: 52, rampPerShot: 0.15, rampMax: 6, cooldown: 0.9 } },
    { name: 'Mana Siphon', desc: '+2 gold per kill (max 60 per wave).', cost: 360, patch: { damage: 70, goldOnKill: 2 } },
    { name: 'Astral Disintegrator', desc: 'Beam pierces every foe in its path (50%). Ramp max +150%.', cost: 600, patch: { damage: 110, rampMax: 10, pierceLine: 0.5, range: 3.8 * T, cooldown: 0.8 } },
  ],
  abilities: [
    { id: 'astralBeam', name: 'Astral Beam', desc: 'A piercing death ray across the whole map: 15x damage.', cooldown: 50 },
    { id: 'manaSurge', name: 'Mana Surge', desc: 'Instantly gain gold (50 + 10/level) and double attack speed for 8s.', cooldown: 60 },
  ],
};

const thornward: DualTowerDef = {
  kind: 'thornward', family: 'dual', name: 'Sylvan Thornward', role: 'Poison & path-blocking summoner (ground only)',
  desc: 'Druids hurl venomous thorns. Specialize into spore clouds or Root Guardians.',
  lore: 'The Sylvan Circle speaks for the old forest, and the forest is very, very angry.',
  buildCost: 160,
  base: s({ damage: 9, range: 2.6 * T, cooldown: 0.9, attack: 'thorn', hitsAir: false, poisonDps: 3, poisonDur: 3, poisonStacks: 1 }),
  pathA: {
    name: 'Venombloom', desc: 'Spreading spore clouds with stacking virulent poison.',
    tiers: [
      { name: 'Spore Pods', desc: 'Every 2nd thorn bursts into a poison cloud.', cost: 100, patch: { sporeEvery: 2, sporeRadius: 34, poisonDps: 4 } },
      { name: 'Virulent Strain', desc: 'Poison stacks twice per hit.', cost: 180, patch: { poisonDps: 6, poisonStacks: 2 } },
      { name: 'Blight Bloom', desc: 'Bigger clouds, faster thorns.', cost: 320, patch: { sporeRadius: 46, poisonDps: 9, cooldown: 0.75 } },
      { name: 'Venombloom Queen', desc: 'Lethal 3-stack poison, huge clouds.', cost: 520, patch: { poisonDps: 14, poisonStacks: 3, sporeRadius: 56, sporeEvery: 1 } },
    ],
  },
  pathB: {
    name: 'Treant Warden', desc: 'Summons Root Guardians that hold ground enemies in place.',
    tiers: [
      { name: 'Root Guardian', desc: 'Summons 1 guardian that blocks 2 enemies.', cost: 100, patch: { summonCount: 1, summonHp: 120, summonDmg: 10 } },
      { name: 'Thicket Wardens', desc: '2 sturdier guardians.', cost: 180, patch: { summonCount: 2, summonHp: 180, summonDmg: 14 } },
      { name: 'Elder Bark', desc: '3 guardians with thick bark.', cost: 320, patch: { summonCount: 3, summonHp: 320, summonDmg: 22 } },
      { name: 'Treant Warden', desc: 'Mighty treants that respawn quickly.', cost: 520, patch: { summonCount: 3, summonHp: 520, summonDmg: 34, summonRespawn: 4 } },
    ],
  },
  abilities: [
    { id: 'ancientTreant', name: 'Summon Ancient Treant', desc: 'A giant treant blocks up to 6 foes (even bosses) for 15s.', cooldown: 60 },
    { id: 'plagueBloom', name: 'Plague Bloom', desc: 'Every enemy on the field gains 5 poison stacks.', cooldown: 50 },
  ],
};

const stormcaller: DualTowerDef = {
  kind: 'stormcaller', family: 'dual', name: 'Stormcaller Totem', role: 'Chain lightning & crowd stun',
  desc: 'Lightning that arcs between foes. Specialize into wide chains or heavy stunning bolts.',
  lore: 'The storm-shamans of the Skyreach carve totems from trees struck by lightning seven times.',
  buildCost: 180,
  base: s({ damage: 18, dmgType: 'magic', range: 3.0 * T, cooldown: 1.3, attack: 'chain', chains: 3, chainFalloff: 0.8, shred: 0 }),
  pathA: {
    name: 'Tempest Arc', desc: 'Lightning arcs across up to 8 enemies.',
    tiers: [
      { name: 'Forked Bolts', desc: 'Chains to 4 targets.', cost: 110, patch: { chains: 4 } },
      { name: 'Storm Lattice', desc: '+Damage, 5 targets.', cost: 200, patch: { damage: 26, chains: 5 } },
      { name: 'Sky Weave', desc: '6 targets, faster.', cost: 340, patch: { damage: 34, chains: 6, cooldown: 1.1 } },
      { name: 'Tempest Arc', desc: '8 targets, minimal falloff.', cost: 560, patch: { damage: 48, chains: 8, cooldown: 0.9, chainFalloff: 0.9 } },
    ],
  },
  pathB: {
    name: 'Thunderclap', desc: 'High-voltage bolts that stun and strip magical shields.',
    tiers: [
      { name: 'Charged Strike', desc: '20% chance to stun 0.5s.', cost: 110, patch: { damage: 30, stunChance: 0.2, stunDur: 0.5 } },
      { name: 'Shieldbreaker', desc: 'Strips boss shields instantly.', cost: 200, patch: { damage: 44, shieldBreak: true } },
      { name: 'Thunderhead', desc: '30% stun for 0.8s.', cost: 340, patch: { damage: 70, stunChance: 0.3, stunDur: 0.8, cooldown: 1.4 } },
      { name: 'Thunderclap', desc: '35% stun for 1s, colossal bolts.', cost: 560, patch: { damage: 110, stunChance: 0.35, stunDur: 1.0 } },
    ],
  },
  abilities: [
    { id: 'tempestWrath', name: 'Tempest Wrath', desc: 'For 6s, sky lightning strikes a random foe every 0.25s for 3x damage.', cooldown: 60 },
    { id: 'staticOvercharge', name: 'Static Overcharge', desc: 'For 10s, chains hit double the targets with +50% damage.', cooldown: 40 },
  ],
};

const alchemist: DualTowerDef = {
  kind: 'alchemist', family: 'dual', name: 'Sunfire Alchemist', role: 'Enemy debuffer & tower buffer',
  desc: 'Volatile flasks that burn and shred. Specialize into Liquid Fire or Aether Brew.',
  lore: 'The Sunfire Guild distills dawnlight itself. Their apprentices rarely keep their eyebrows.',
  buildCost: 150,
  base: s({ damage: 14, dmgType: 'magic', range: 2.8 * T, cooldown: 1.2, attack: 'flask', splash: 28, shred: 1, burnDps: 6, burnDur: 3 }),
  pathA: {
    name: 'Liquid Fire', desc: 'Coats monsters in volatile fire: they take extra damage from all towers.',
    tiers: [
      { name: 'Volatile Mix', desc: 'Targets take +20% damage for 4s.', cost: 100, patch: { vulnAmt: 0.2, vulnDur: 4 } },
      { name: 'Searing Tar', desc: 'Hotter burn, +25% vulnerability.', cost: 180, patch: { burnDps: 12, vulnAmt: 0.25 } },
      { name: 'Liquid Fire', desc: '+35% vulnerability, bigger splash.', cost: 300, patch: { vulnAmt: 0.35, splash: 40, burnDps: 18 } },
      { name: 'Sunfire Napalm', desc: 'Searing burn, double shred.', cost: 500, patch: { burnDps: 30, shred: 2, damage: 30 } },
    ],
  },
  pathB: {
    name: 'Aether Brew', desc: 'Splashes nearby towers with Haste elixirs.',
    tiers: [
      { name: 'Quickening Draught', desc: 'Nearby towers +12% attack speed, +6% range.', cost: 100, patch: { hasteAura: 0.12, rangeAura: 0.06 } },
      { name: 'Swiftfoot Tonic', desc: '+18% attack speed, +9% range.', cost: 180, patch: { hasteAura: 0.18, rangeAura: 0.09 } },
      { name: 'Aether Brew', desc: '+25% attack speed, +12% range.', cost: 300, patch: { hasteAura: 0.25, rangeAura: 0.12, damage: 20 } },
      { name: 'Elixir of Ages', desc: '+30% attack speed, +15% range.', cost: 500, patch: { hasteAura: 0.3, rangeAura: 0.15, damage: 26, range: 3.2 * T } },
    ],
  },
  abilities: [
    { id: 'philosophersNova', name: "Philosopher's Nova", desc: 'Foes within double range take +50% damage for 6s and burn.', cooldown: 50 },
    { id: 'elixirRush', name: 'Elixir Rush', desc: 'All towers gain +50% attack speed for 8s.', cooldown: 60 },
  ],
};

const paladin: DualTowerDef = {
  kind: 'paladin', family: 'dual', name: 'Paladin Sanctum', role: 'Holy executioner & bastion support',
  desc: 'Radiant shockwaves of holy light. Specialize into Dawnblade or Bastion of Light.',
  lore: 'The Order of the Dawn swore to hold the Astral Keep until the last star fades.',
  buildCost: 200,
  base: s({ damage: 16, dmgType: 'holy', range: 2.0 * T, cooldown: 1.6, attack: 'holy', undeadMult: 1.5 }),
  pathA: {
    name: 'Dawnblade', desc: 'Massive holy damage vs Undead/Dark and executions.',
    tiers: [
      { name: 'Radiant Edge', desc: '+Damage.', cost: 120, patch: { damage: 26 } },
      { name: 'Sunforged Blade', desc: 'x2 damage vs Undead/Dark.', cost: 220, patch: { damage: 38, undeadMult: 2 } },
      { name: 'Judgement', desc: 'Executes non-boss foes below 15% HP.', cost: 380, patch: { damage: 52, execute: 0.15, range: 2.3 * T } },
      { name: 'Dawnblade', desc: 'x2.5 vs Undead/Dark, faster waves.', cost: 620, patch: { damage: 80, undeadMult: 2.5, cooldown: 1.3 } },
    ],
  },
  pathB: {
    name: 'Bastion of Light', desc: 'Restores Keep lives and protects nearby towers.',
    tiers: [
      { name: 'Hearthward', desc: 'Restores 1 life after each wave.', cost: 120, patch: { livesPerWave: 1 } },
      { name: 'Aegis Aura', desc: 'Nearby towers are immune to boss stuns.', cost: 220, patch: { stunImmuneAura: true } },
      { name: 'Sanctified Walls', desc: 'Restores 2 lives per wave.', cost: 380, patch: { livesPerWave: 2, damage: 24 } },
      { name: 'Bastion of Light', desc: 'Wider aura, stronger waves.', cost: 620, patch: { damage: 34, range: 2.8 * T } },
    ],
  },
  abilities: [
    { id: 'divineJudgment', name: 'Divine Judgment', desc: '10x holy smite within double range; execute threshold doubled for 10s.', cooldown: 60 },
    { id: 'sanctuaryShield', name: 'Sanctuary Shield', desc: 'Restore 3 lives and make all towers stun-immune for 12s.', cooldown: 90 },
  ],
};

const ballista: LinearTowerDef = {
  kind: 'ballista', family: 'linear', name: 'Skyhook Ballista', role: 'Piercing bolts through a whole line (hits air)',
  desc: 'Fires a heavy bolt that skewers every enemy in a straight line. Slow to reload, brutal on lines and flyers.',
  lore: 'Built by the sky-wardens of the Starfall Reaches to bring down storm-harpies, a Skyhook bolt has been known to pin three of them to a cliff at once.',
  base: s({ damage: 38, range: 4.2 * T, cooldown: 1.7, attack: 'bolt', airMult: 1.25 }),
  tiers: [
    { name: 'Skyhook Ballista', desc: 'Bolts pierce every enemy in a line. +25% vs flyers.', cost: 150, patch: {} },
    { name: 'Tempered Limbs', desc: '+Damage, +range.', cost: 110, patch: { damage: 56, range: 4.5 * T } },
    { name: 'Harpoon Bolts', desc: 'The first enemy hit is pinned (slowed 40%). +60% vs flyers.', cost: 200, patch: { damage: 70, airMult: 1.6, chillSlow: 0.4, chillDur: 1.2 } },
    { name: 'Twin Rails', desc: 'Looses two bolts at two targets.', cost: 340, patch: { damage: 88, multishot: 2 } },
    { name: 'Starpiercer', desc: 'Bolts ignore 40% armor and crit 15% of the time. +Range.', cost: 560, patch: { damage: 150, range: 5.2 * T, armorPen: 0.4, critChance: 0.15, critMult: 2, cooldown: 1.45 } },
  ],
  abilities: [
    { id: 'skewerVolley', name: 'Skewer Volley', desc: 'Looses 10 bolts in a full circle. Each pierces everything in its path for 5x damage.', cooldown: 45 },
    { id: 'windlass', name: 'Windlass Frenzy', desc: 'Triple reload speed for 7s.', cooldown: 40 },
  ],
};

export const TOWERS: Readonly<Record<TowerKind, TowerDef>> = {
  watchtower, mortar, frostweaver, arcane, thornward, stormcaller, alchemist, paladin, ballista,
};

export function buildCost(def: TowerDef): number {
  return def.family === 'linear' ? (def.tiers[0]?.cost ?? 0) : def.buildCost;
}

/** Resolves stats for a tower at a given upgrade state. Linear: tier 1..5. Dual: path tiers 0..4. */
export function resolveStats(def: TowerDef, tier: number, pathA: number, pathB: number): TowerStats {
  let st: TowerStats = { ...def.base };
  if (def.family === 'linear') {
    for (let i = 0; i < tier && i < def.tiers.length; i++) st = { ...st, ...(def.tiers[i]?.patch ?? {}) };
  } else {
    // Apply the dominant path last so its overrides win on shared fields.
    const order: ['A' | 'B', number][] = pathA >= pathB ? [['B', pathB], ['A', pathA]] : [['A', pathA], ['B', pathB]];
    for (const [p, n] of order) {
      const path = p === 'A' ? def.pathA : def.pathB;
      for (let i = 0; i < n; i++) st = mergeDual(st, path.tiers[i]?.patch ?? {});
    }
  }
  return st;
}

/** For dual paths, numeric fields take the max so a minor path never downgrades the major path. */
function mergeDual(st: TowerStats, patch: Partial<TowerStats>): TowerStats {
  const out: TowerStats = { ...st };
  for (const key of Object.keys(patch) as (keyof TowerStats)[]) {
    const v = patch[key];
    if (v === undefined) continue;
    if (key === 'cooldown') out.cooldown = Math.min(out.cooldown, v as number);
    else if (key === 'summonRespawn') out.summonRespawn = Math.min(out.summonRespawn, v as number);
    else if (key === 'sporeEvery') out.sporeEvery = out.sporeEvery === 0 ? (v as number) : Math.min(out.sporeEvery, v as number);
    else if (typeof v === 'number' && typeof out[key] === 'number') (out as unknown as Record<string, number>)[key] = Math.max(out[key] as number, v);
    else if (typeof v === 'boolean') (out as unknown as Record<string, boolean>)[key] = (out[key] as boolean) || v;
    else (out as unknown as Record<string, unknown>)[key] = v;
  }
  return out;
}
