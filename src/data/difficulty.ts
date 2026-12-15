import type { Difficulty } from '../types';

export interface DifficultyDef {
  name: string;
  blurb: string;
  hp: number;
  speed: number;
  goldMult: number;
  lives: number;
  waveGap: number;
  introShift: number;
  eliteHp: number;
  bossCd: number;
  shardMult: number;
  budget: number;
}

export const DIFFICULTY: Readonly<Record<Difficulty, DifficultyDef>> = {
  apprentice: {
    name: 'Apprentice', blurb: 'Forgiving gold, standard foes.', hp: 1, speed: 1, goldMult: 1, lives: 20,
    waveGap: 1, introShift: 1, eliteHp: 1, bossCd: 1, shardMult: 1, budget: 1,
  },
  veteran: {
    name: 'Veteran', blurb: 'Faster waves, variants arrive early. 2x Astral Shards.', hp: 1.25, speed: 1.06, goldMult: 0.9, lives: 15,
    waveGap: 0.8, introShift: 0.75, eliteHp: 1, bossCd: 1, shardMult: 2, budget: 1.1,
  },
  archmage: {
    name: 'Archmage', blurb: 'Few lives, empowered elites and bosses. 3x Astral Shards.', hp: 1.5, speed: 1.1, goldMult: 0.85, lives: 10,
    waveGap: 0.7, introShift: 0.6, eliteHp: 1.3, bossCd: 0.75, shardMult: 3, budget: 1.2,
  },
};
