export interface InfoEntry {
  id: string;
  name: string;
  icon: string;
  desc: string;
  detail: string;
}

export const STATUS_INFO: readonly InfoEntry[] = [
  { id: 'poison', name: 'Poison', icon: 'poison', desc: 'Stacking true damage over time.', detail: 'Up to 10 stacks; each deals the strongest applied poison DPS. New stacks refresh the duration. Bosses take 50% poison damage. Sources: Sylvan Thornward, Plague Bloom.' },
  { id: 'burn', name: 'Burn', icon: 'burn', desc: 'Single-instance true damage over time.', detail: 'Only the strongest burn applies; reapplying refreshes duration. Sources: Sunfire Alchemist, Magma Crater ground fire, Cataclysm Meteor.' },
  { id: 'chill', name: 'Chill', icon: 'chill', desc: 'Slows movement; builds toward Freeze.', detail: 'Slow uses the strongest source, capped at 60%. Each chill hit adds 1 build-up; 5 build-up freezes for 1s. Sources: Frostweaver Spire.' },
  { id: 'freeze', name: 'Freeze', icon: 'freeze', desc: 'Completely stops a foe.', detail: 'After a freeze, the target is immune to new freezes for 2.5s (it is slowed 50% instead). Bosses are never frozen: they receive a 50% slow. Shatter Lance and Ice Shatter deal bonus damage to chilled or frozen foes.' },
  { id: 'shred', name: 'Armor Shred', icon: 'shred', desc: 'Each stack removes 10% armor.', detail: 'Up to 5 stacks for 4s. Five stacks fully shatter an Ironbound Orc\'s 50% plate. Sources: Dwarven Mortar, Sunfire Alchemist.' },
  { id: 'stun', name: 'Stun', icon: 'stun', desc: 'Stops movement and abilities.', detail: 'Duration is the longest active stun. After a stun the target has 50% stun resistance for 1.5s. Bosses take 25% stun duration. Sources: Thunderclap, Earthshaker Howitzer, Cataclysm Meteor, Tempest Wrath.' },
  { id: 'drench', name: 'Drenched', icon: 'chill', desc: 'A tower fires at half speed.', detail: 'Vespera\'s Toll of the Deep drenches every tower within 3.75 tiles for 6s. Drenched towers still fire, only slower. Towers that are stun-immune (Paladin Bastion aura, Sanctuary Shield) stay dry.' },
  { id: 'vuln', name: 'Vulnerability', icon: 'vuln', desc: 'Takes extra damage from all towers.', detail: 'The strongest source applies (Liquid Fire +35%, Philosopher\'s Nova +50%); it does not stack. Sources: Sunfire Alchemist (Liquid Fire), Philosopher\'s Nova.' },
  { id: 'shield', name: 'Shields', icon: 'shield', desc: 'Absorbs damage before HP.', detail: 'Lich King Malakor\'s Bone Shield (15% of max HP), Rimeclaw\'s Glacial Plating (18%) and the Hollow Star\'s Collapse (15%) all soak damage before health. Stormcaller Shieldbreaker bolts strip any shield instantly.' },
];

export const MECHANICS: readonly { name: string; text: string }[] = [
  { name: 'Tower Types', text: 'Every tower carries one or two type symbols: Wild, Iron, Flame, Frost, Arcane or Holy. Power-ups that boost "Iron towers" or "Flame towers" apply to every tower with that symbol, and collecting several power-ups of one type completes a constellation. Press G in battle for the Tower Guide.' },
  { name: 'Veteran Towers', text: 'Towers earn veteran ranks from their own kills: at 25, 75 and 180 kills. Each rank adds +5% damage and a gold chevron on the tower\'s base. Selling a tower loses its rank.' },
  { name: 'Gilded Courier', text: 'From wave 3 on, a goblin hauling a sack of gold sometimes joins a wave (never a boss wave). It is quick and tough but pays a big bounty, and it costs no lives if it escapes: the gold just goes with it. Look for the $ chip in the Next wave preview.' },
  { name: 'Moon Shrines', text: 'Every map has one Moon Shrine: a stone plinth that charges over 60 seconds. When it glows, click it and choose one gift: Moon Mend (+1 life), Lunar Hush (every monster slowed 40% for 5s, bosses 20%) or Silver Tide (+40% kill gold for 10s). Nothing can be built on the shrine tile.' },
  { name: 'Boss Wind-ups', text: 'Bosses never strike without warning. Before Web Spit, Raise Legion, Abyssal Roar, Frost Breath, Sandsink, Eclipse or Toll of the Deep, the boss plants itself for 1.5 seconds and a red ring marks exactly what will be hit. Each boss also unleashes its signature move the moment it drops below 60% and 30% health (two-thirds and one-third for the Hollow Star). Towers outside the ring are safe.' },
  { name: 'Damage & Armor', text: 'Physical damage is reduced by armor (minus 10% per Shred stack and any armor pierce), capped at 75%. Magic damage is reduced by magic resistance. Holy damage ignores both. Shadow Wraiths take +50% from magic and holy.' },
  { name: 'Open-Field Mazing', text: 'On Open-Field and Hybrid maps there are no fixed roads for swarmers. They follow a breadth-first flow field toward the Astral Keep and route around your towers. You may sculpt mazes freely, but you can never seal every path: the ghost turns red with "Cannot block all paths!".' },
  { name: 'Flyers', text: 'Gargoyles and Storm Harpies fly straight from their spawn to the Keep, ignoring roads and mazes. Mortars and Thornwards cannot hit them; every other tower can. The Skyhook Ballista deals +25% to flyers (+60% from Harpoon Bolts). Harpies also shrug off every slow, freeze and stun.' },
  { name: 'Ice & Ley Crystals', text: 'Campaign II lands have new ground. Pale blue ice on a road speeds up every walker on it by 30%: build your killzones before and after a slide, not on it. Violet ley crystals are rare buildable tiles that empower the tower built on them: +20% damage. Fight for them.' },
  { name: 'Frontier Foes', text: 'Frost Trolls regrow 6% of their health per second once nothing has hit them for 2 seconds. Sand Burrowers dive every 6 seconds and travel underground for 2, untargetable and faster. Bastion Beetles carry 3 plates; each plate blocks one whole hit, then regrows after 4 seconds without a strike. Poison and burn are true damage and slip past plates.' },
  { name: 'Skyhook Ballista', text: 'Each bolt flies past its target and pierces every foe in a straight line, so place Ballistas where a road runs straight toward or away from them. Bolts lodge in the first foe hit for 4 seconds: strike that foe with Stormcaller lightning for a Lightning Rod. Available on every Campaign II map; the Sky-Warden\'s Writ skill unlocks it everywhere.' },
  { name: 'Ascendant Champion', text: 'Once per battle, pay 350 gold to crown any Tier 3+ tower. It gains +35% damage, +20% attack speed, +15% range, earns XP up to Level 10 (+4% damage per level) and unlocks two active abilities on Q and W.' },
  { name: 'Dual-Path Towers', text: 'Advanced towers have two specializations of 4 tiers each. Either path may reach Tier 2 freely, but once one path reaches Tier 3 the other is locked at Tier 2 (4-2 and 2-4 builds).' },
  { name: 'Economy', text: 'Kills pay bounty that grows each wave. Clearing a wave pays 30 + 5 x wave gold. Calling the next wave early pays 3 gold per second skipped. With Gnomish Banking you earn 5% interest (max 40) after every wave. Selling refunds 75% (85% with Fair Salvage).' },
  { name: 'Difficulty', text: 'Apprentice: 20 lives, standard foes. Veteran: 15 lives, +25% HP, faster waves, variants arrive earlier, 2x shards. Archmage: 10 lives, +50% HP, empowered elites and bosses, 3x shards.' },
  { name: 'Endless', text: 'Endless Freeplay never ends. Every 5 waves a mutator (Swarm Surge, Armored Vanguard, Shadow Rush, Aerial Raid, Boss Rush) takes over; after wave 50 two stack. A boss arrives every 10 waves. Each 10 waves of your personal best earns an Astral Shard.' },
];
