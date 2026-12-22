import type { EnemyDef, EnemyKind } from '../types';

const d = (def: EnemyDef): EnemyDef => def;

export const ENEMIES: Readonly<Record<EnemyKind, EnemyDef>> = {
  goblin: d({
    kind: 'goblin', name: 'Goblin Skitterer', hp: 30, speed: 1.6, armor: 0, magicResist: 0, bounty: 5, lives: 1,
    flying: false, boss: false, tags: ['humanoid'], threat: 1, spacing: 0.45, meleeDps: 6, scale: 2, radius: 7, summonOnly: false,
    ability: 'Swarm: arrives in large, fast packs.',
    desc: 'Cackling raiders of the Shadow Veil. Weak alone, dangerous by the dozen.',
    counters: 'Splash (Mortar, Alchemist), chain lightning, Frostweaver pulses.',
  }),
  dreadhound: d({
    kind: 'dreadhound', name: 'Dreadhound', hp: 55, speed: 1.45, armor: 0, magicResist: 0, bounty: 8, lives: 1,
    flying: false, boss: false, tags: ['beast', 'dark'], threat: 2, spacing: 0.6, meleeDps: 9, scale: 2, radius: 7, summonOnly: false,
    ability: 'Lunge: the first hit it takes triggers a 1.5s burst of +80% speed.',
    desc: 'Feral shadow-beasts that bolt forward the moment they are wounded.',
    counters: 'High single hits (Arcane, Mortar), slows applied before damage.',
  }),
  orc: d({
    kind: 'orc', name: 'Ironbound Orc', hp: 160, speed: 0.85, armor: 0.5, magicResist: 0, bounty: 14, lives: 2,
    flying: false, boss: false, tags: ['humanoid'], threat: 5, spacing: 1.1, meleeDps: 20, scale: 2, radius: 8, summonOnly: false,
    ability: 'Plate Armor: 50% physical reduction. Each Shred stack strips 10%.',
    desc: 'Brutes riveted into black iron. Arrows glance off their plate.',
    counters: 'Mortars, Alchemists and Stormcallers shred armor; magic ignores it.',
  }),
  wraith: d({
    kind: 'wraith', name: 'Shadow Wraith', hp: 90, speed: 1.2, armor: 0, magicResist: 0, bounty: 10, lives: 1,
    flying: false, boss: false, tags: ['undead', 'dark'], threat: 3, spacing: 0.8, meleeDps: 10, scale: 2, radius: 7, summonOnly: false,
    ability: 'Phase: every 6s becomes immune to slow, freeze and stun for 1.5s. Takes +50% from Arcane and Holy.',
    desc: 'Restless spirits stitched from the Veil itself.',
    counters: 'Arcane Conduit, Paladin Sanctum, Stormcaller magic.',
  }),
  necromancer: d({
    kind: 'necromancer', name: 'Bone Necromancer', hp: 140, speed: 0.8, armor: 0, magicResist: 0.2, bounty: 16, lives: 2,
    flying: false, boss: false, tags: ['undead', 'humanoid'], threat: 6, spacing: 1.4, meleeDps: 6, scale: 2, radius: 8, summonOnly: false,
    ability: 'Raise Dead: every 6s pauses to raise 2 Skeleton Walkers.',
    desc: 'Robed heretics who drag the fallen back to their feet.',
    counters: 'Focus fire with Arcane beams; Paladin bonus vs undead.',
  }),
  skeleton: d({
    kind: 'skeleton', name: 'Skeleton Walker', hp: 35, speed: 1.0, armor: 0.15, magicResist: 0, bounty: 2, lives: 1,
    flying: false, boss: false, tags: ['undead'], threat: 1, spacing: 0.5, meleeDps: 6, scale: 2, radius: 7, summonOnly: true,
    ability: 'Summoned by Necromancers and Malakor.',
    desc: 'Rattling bones bound by necromancy.',
    counters: 'Paladin holy waves; any splash.',
  }),
  cultist: d({
    kind: 'cultist', name: 'Blood Cultist', hp: 110, speed: 0.9, armor: 0, magicResist: 0.1, bounty: 14, lives: 1,
    flying: false, boss: false, tags: ['humanoid', 'dark'], threat: 5, spacing: 1.2, meleeDps: 6, scale: 2, radius: 7, summonOnly: false,
    ability: 'Crimson Pulse: every 3s heals nearby monsters for 6% of their max HP.',
    desc: 'Zealots who trade their own blood to mend their allies.',
    counters: 'Kill them first: set towers to Strongest or use Arcane beams.',
  }),
  shaman: d({
    kind: 'shaman', name: 'Hexbark Shaman', hp: 100, speed: 0.9, armor: 0, magicResist: 0.25, bounty: 15, lives: 1,
    flying: false, boss: false, tags: ['humanoid', 'beast'], threat: 5, spacing: 1.2, meleeDps: 5, scale: 2, radius: 7, summonOnly: false,
    ability: 'Bark Ward: every 5s wraps nearby monsters in a shield worth 15% of their max HP.',
    desc: 'Antlered hedge-witches of the Mire who carve wards from living bark.',
    counters: 'Stormcaller Thunderclap shatters wards. Burst it down before it casts, or use splash to chew through shields.',
  }),
  gargoyle: d({
    kind: 'gargoyle', name: 'Gargoyle Flyer', hp: 80, speed: 1.3, armor: 0.2, magicResist: 0, bounty: 10, lives: 1,
    flying: true, boss: false, tags: ['construct', 'dark'], threat: 3, spacing: 0.9, meleeDps: 0, scale: 2, radius: 8, summonOnly: false,
    ability: 'Flying: ignores roads and mazes. Mortars and Treant guardians cannot reach it.',
    desc: 'Stone-winged horrors that glide straight for the Keep.',
    counters: 'Watchtower, Frostweaver, Arcane, Stormcaller, Alchemist, Paladin.',
  }),
  ogre: d({
    kind: 'ogre', name: 'Blight Ogre', hp: 320, speed: 0.7, armor: 0.1, magicResist: 0, bounty: 20, lives: 3,
    flying: false, boss: false, tags: ['humanoid'], threat: 10, spacing: 1.8, meleeDps: 30, scale: 2.5, radius: 10, summonOnly: false,
    ability: 'Burst: splits into 3 Goblin Skitterers on death.',
    desc: 'Bloated giants carrying a belly full of goblins.',
    counters: 'Kill it early so the goblins burst inside your splash zone.',
  }),
  golem: d({
    kind: 'golem', name: 'Runic Golem', hp: 260, speed: 0.7, armor: 0.1, magicResist: 0.5, bounty: 18, lives: 2,
    flying: false, boss: false, tags: ['construct'], threat: 8, spacing: 1.6, meleeDps: 25, scale: 2.5, radius: 10, summonOnly: false,
    ability: 'Runic Ward: resists 50% magic damage.',
    desc: 'Obsidian constructs inscribed with null-runes.',
    counters: 'Watchtowers and Mortars (physical) shred it.',
  }),
  spiderling: d({
    kind: 'spiderling', name: 'Broodling', hp: 25, speed: 2.0, armor: 0, magicResist: 0, bounty: 1, lives: 1,
    flying: false, boss: false, tags: ['beast'], threat: 1, spacing: 0.3, meleeDps: 4, scale: 2, radius: 6, summonOnly: true,
    ability: 'Spawned by Broodqueen Arachna.',
    desc: 'Skittering hatchlings of the Broodqueen.',
    counters: 'Frostweaver pulses and splash.',
  }),
  arachna: d({
    kind: 'arachna', name: 'Broodqueen Arachna', hp: 900, speed: 0.55, armor: 0.25, magicResist: 0.15, bounty: 250, lives: 10,
    flying: false, boss: true, tags: ['beast', 'dark'], threat: 40, spacing: 2, meleeDps: 90, scale: 3, radius: 16, summonOnly: false,
    ability: 'Brood Spawn (4 Broodlings every 8s) and Web Spit (stuns towers within 3 tiles for 2s every 12s).',
    desc: 'Mother of a thousand legs, woven from the Veil\'s darkest silk.',
    counters: 'Paladin Bastion grants stun immunity. Spread towers to limit Web Spit.',
  }),
  malakor: d({
    kind: 'malakor', name: 'Lich King Malakor', hp: 1300, speed: 0.5, armor: 0.2, magicResist: 0.3, bounty: 400, lives: 15,
    flying: false, boss: true, tags: ['undead', 'dark'], threat: 60, spacing: 2, meleeDps: 120, scale: 3, radius: 16, summonOnly: false,
    ability: 'Bone Shield (absorbs 15% max HP every 10s) and Raise Legion (4 Skeletons every 9s).',
    desc: 'The crowned lich who first tore open the Shadow Veil.',
    counters: 'Stormcaller Thunderclap strips Bone Shield. Paladins deal bonus holy damage.',
  }),
  dreadlord: d({
    kind: 'dreadlord', name: 'Abyssal Dreadlord', hp: 1800, speed: 0.45, armor: 0.3, magicResist: 0.3, bounty: 800, lives: 99,
    flying: false, boss: true, tags: ['dark'], threat: 90, spacing: 2, meleeDps: 160, scale: 3.5, radius: 18, summonOnly: false,
    ability: 'Abyssal Roar (stuns towers within 4 tiles), Shadow Host (3 Wraiths every 11s), Enrage below 30% HP (+40% speed).',
    desc: 'The dragon-blooded tyrant of the Abyss, here to claim the Astral Crown.',
    counters: 'Everything you have. Bastion stun immunity and boss-damage perks shine here.',
  }),
  mirrorwisp: d({
    kind: 'mirrorwisp', name: 'Mirror Wisp', hp: 70, speed: 1.7, armor: 0, magicResist: 0, bounty: 9, lives: 1,
    flying: false, boss: false, tags: ['construct', 'dark'], threat: 3, spacing: 0.55, meleeDps: 6, scale: 2, radius: 7, summonOnly: false,
    ability: 'Mirror Skin: the first physical or magic hit it takes makes it immune to that damage type for 3s (tinted gold for physical, violet for magic).',
    desc: 'A drifting knot of shattered mirror glass that learns to reflect whatever struck it last.',
    counters: 'Mix damage types: pair Watchtowers or Mortars with Arcane or Frostweavers. Holy, poison and burn ignore the mirror.',
  }),
  lanternbearer: d({
    kind: 'lanternbearer', name: 'Lantern Bearer', hp: 150, speed: 0.85, armor: 0.2, magicResist: 0.2, bounty: 16, lives: 2,
    flying: false, boss: false, tags: ['humanoid', 'dark'], threat: 6, spacing: 1.3, meleeDps: 8, scale: 2, radius: 8, summonOnly: false,
    ability: 'Gravelight: monsters within 2 tiles move 20% faster, but Wraiths in its light cannot Phase.',
    desc: 'A hunched lamplighter of the Veil whose pole-lantern hurries the host along the dark roads.',
    counters: 'Focus it with Strongest targeting or Arcane beams, or slow and stun the Wraiths its light strips of Phase.',
  }),
};

export const SPAWNABLE_KINDS: readonly EnemyKind[] = (Object.keys(ENEMIES) as EnemyKind[]).filter(
  (k) => !ENEMIES[k].summonOnly && !ENEMIES[k].boss,
);
