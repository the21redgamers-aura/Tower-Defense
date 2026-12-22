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
export const SAMPLES: Partial<Record<SfxName, SampleDef>> = {};
