import type { SfxName } from './audio';

/** Where narrator lines live (public/voice/<line id>.mp3). */
export const VOICE_DIR = './voice/';

export interface SampleDef {
  /** One or more takes, served from public/. Takes rotate so repeats don't sound identical. */
  files: string[];
  /** Base volume, 0..1. */
  vol?: number;
  /** Random pitch spread as a fraction (0.06 = +-3%). */
  pitch?: number;
}

/**
 * Recorded sounds (generated with ElevenLabs Sound Effects). Any cue listed here plays the
 * recording; cues not listed keep their procedural synth voice.
 */
export const SAMPLES: Partial<Record<SfxName, SampleDef>> = {
  bow: { files: ['./sfx/bow.mp3'], vol: 0.42, pitch: 0.12 },
  thorn: { files: ['./sfx/thorn.mp3'], vol: 0.45, pitch: 0.1 },
  boom: { files: ['./sfx/boom.mp3'], vol: 0.55, pitch: 0.08 },
  frost: { files: ['./sfx/frost.mp3'], vol: 0.45, pitch: 0.1 },
  zap: { files: ['./sfx/zap.mp3'], vol: 0.4, pitch: 0.1 },
  beam: { files: ['./sfx/beam.mp3'], vol: 0.4, pitch: 0.1 },
  holy: { files: ['./sfx/holy.mp3'], vol: 0.45, pitch: 0.06 },
  flask: { files: ['./sfx/flask.mp3'], vol: 0.45, pitch: 0.1 },
  hit: { files: ['./sfx/hit.mp3'], vol: 0.22, pitch: 0.16 },
  mortarImpact: { files: ['./sfx/mortarImpact.mp3'], vol: 0.5, pitch: 0.1 },
  death: { files: ['./sfx/death.mp3'], vol: 0.42, pitch: 0.14 },
  deathLarge: { files: ['./sfx/deathLarge.mp3'], vol: 0.6, pitch: 0.08 },
  deathUndead: { files: ['./sfx/deathUndead.mp3'], vol: 0.5, pitch: 0.1 },
  bossDeath: { files: ['./sfx/bossDeath.mp3'], vol: 0.9, pitch: 0.02 },
  coin: { files: ['./sfx/coin.mp3'], vol: 0.4, pitch: 0.1 },
  build: { files: ['./sfx/build.mp3'], vol: 0.6, pitch: 0.06 },
  upgrade: { files: ['./sfx/upgrade.mp3'], vol: 0.6, pitch: 0.04 },
  sell: { files: ['./sfx/sell.mp3'], vol: 0.55, pitch: 0.04 },
  error: { files: ['./sfx/error.mp3'], vol: 0.45, pitch: 0.04 },
  horn: { files: ['./sfx/horn.mp3'], vol: 0.7, pitch: 0.02 },
  waveClear: { files: ['./sfx/waveClear.mp3'], vol: 0.6, pitch: 0.0 },
  leak: { files: ['./sfx/leak.mp3'], vol: 0.65, pitch: 0.06 },
  freeze: { files: ['./sfx/freeze.mp3'], vol: 0.5, pitch: 0.08 },
  ability: { files: ['./sfx/ability.mp3'], vol: 0.6, pitch: 0.04 },
  treant: { files: ['./sfx/treant.mp3'], vol: 0.75, pitch: 0.04 },
  crown: { files: ['./sfx/crown.mp3'], vol: 0.75, pitch: 0.0 },
  levelup: { files: ['./sfx/levelup.mp3'], vol: 0.6, pitch: 0.0 },
  shrine: { files: ['./sfx/shrine.mp3'], vol: 0.6, pitch: 0.04 },
  reaction: { files: ['./sfx/reaction.mp3'], vol: 0.55, pitch: 0.08 },
  draft: { files: ['./sfx/draft.mp3'], vol: 0.6, pitch: 0.0 },
  victory: { files: ['./sfx/victory.mp3'], vol: 0.8, pitch: 0.0 },
  defeat: { files: ['./sfx/defeat.mp3'], vol: 0.8, pitch: 0.0 },
  bossSpider: { files: ['./sfx/bossSpider.mp3'], vol: 0.85, pitch: 0.02 },
  bossLich: { files: ['./sfx/bossLich.mp3'], vol: 0.85, pitch: 0.02 },
  bossDemon: { files: ['./sfx/bossDemon.mp3'], vol: 0.9, pitch: 0.02 },
};
