import type { BossKind } from '../types';

/** The title card shown when a boss steps onto the field: a herald line and one piece of advice. */
export const BOSS_INTROS: Readonly<Record<BossKind, { herald: string; line: string }>> = {
  arachna: { herald: 'The Brood Stirs', line: 'Her webs bind towers in place. Burn the hatchlings before they swarm.' },
  malakor: { herald: 'The Dead King Wakes', line: 'He raises a legion of the dead. Splash damage breaks it.' },
  dreadlord: { herald: 'The Abyss Opens', line: 'His roar stuns every tower near him, and he enrages when wounded.' },
  vespera: { herald: 'The Drowned Bell Rises', line: 'Her toll drenches towers. Shatter her echoes and the bell will crack.' },
  rimeclaw: { herald: 'The Glacier Walks', line: 'Its frost breath freezes towers solid. Spread your defenses.' },
  ozhar: { herald: 'The Dunes Shift', line: 'He sinks beneath the sand and calls his brood. Watch where he rises.' },
  hollowstar: { herald: 'The Sky Goes Dark', line: 'A dead star, still hungry. Stay out of the Eclipse. This is the last stand.' },
};
