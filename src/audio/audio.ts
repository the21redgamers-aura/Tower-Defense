import type { GameEvent } from '../engine/events';
import type { Biome, BossKind, EnemyKind, TowerKind } from '../types';
import { SAMPLES } from './samples';

export type SfxName =
  | 'bow' | 'thorn' | 'boom' | 'frost' | 'zap' | 'beam' | 'holy' | 'flask' | 'coin' | 'levelup' | 'horn'
  | 'victory' | 'defeat' | 'build' | 'sell' | 'upgrade' | 'leak' | 'click' | 'error' | 'roar' | 'freeze'
  | 'ability' | 'crown' | 'death' | 'bossDeath'
  // Newer cues: recorded samples where available, otherwise they fall back to a synth voice.
  | 'hit' | 'deathLarge' | 'deathUndead' | 'hover' | 'treant' | 'waveClear' | 'shrine' | 'reaction' | 'draft'
  | 'mortarImpact' | 'bossSpider' | 'bossLich' | 'bossDemon';

/** Synth stand-in for cues that have no synth recipe of their own. */
const SYNTH_ALIAS: Partial<Record<SfxName, SfxName>> = {
  hit: 'thorn', deathLarge: 'death', deathUndead: 'death', hover: 'click', treant: 'ability', waveClear: 'coin',
  shrine: 'holy', reaction: 'zap', draft: 'levelup', mortarImpact: 'boom', bossSpider: 'roar', bossLich: 'roar', bossDemon: 'roar',
};

export interface PlayOpts {
  /** Playback-rate multiplier (1 = as recorded). Combos use this to climb in pitch. */
  rate?: number;
  /** Stereo position, -1 (left) .. 1 (right). */
  pan?: number;
  /** Extra volume multiplier. */
  vol?: number;
}

interface Limit {
  gap: number;
  max: number;
}

const LIMITS: Partial<Record<SfxName, Limit>> = {
  bow: { gap: 0.045, max: 5 }, thorn: { gap: 0.05, max: 4 }, boom: { gap: 0.07, max: 4 }, frost: { gap: 0.09, max: 3 },
  zap: { gap: 0.06, max: 4 }, beam: { gap: 0.06, max: 4 }, holy: { gap: 0.12, max: 3 }, flask: { gap: 0.07, max: 3 },
  coin: { gap: 0.06, max: 4 }, death: { gap: 0.035, max: 6 }, freeze: { gap: 0.1, max: 3 }, leak: { gap: 0.1, max: 3 },
  reaction: { gap: 0.15, max: 2 }, hit: { gap: 0.05, max: 3 }, deathLarge: { gap: 0.08, max: 3 },
  deathUndead: { gap: 0.05, max: 4 }, mortarImpact: { gap: 0.08, max: 3 },
};

/** Which death cue each enemy family uses. Anything unlisted uses the default squeal. */
const DEATH_SOUND: Partial<Record<EnemyKind, SfxName>> = {
  skeleton: 'deathUndead', wraith: 'deathUndead', necromancer: 'deathUndead', gargoyle: 'deathUndead',
  ogre: 'deathLarge', golem: 'deathLarge', orc: 'deathLarge', lanternbearer: 'deathLarge', frosttroll: 'deathLarge', beetle: 'deathLarge',
};

const BOSS_SOUND: Record<BossKind, SfxName> = {
  arachna: 'bossSpider', malakor: 'bossLich', dreadlord: 'bossDemon', rimeclaw: 'bossLich', ozhar: 'bossSpider', hollowstar: 'bossDemon', vespera: 'bossLich',
};

const FIRE_SOUND: Record<TowerKind, SfxName> = {
  watchtower: 'bow', mortar: 'boom', frostweaver: 'frost', arcane: 'beam', thornward: 'thorn', stormcaller: 'zap', alchemist: 'flask', paladin: 'holy', ballista: 'boom',
};

/** The boss theme: a dark minor walk (A minor, F, G minor, E) under every boss fight. */
const BOSS_CHORDS: number[][] = [
  [110, 130.81, 164.81],
  [87.31, 110, 130.81],
  [98, 116.54, 146.83],
  [82.41, 103.83, 123.47],
];

const CHORDS: Record<Biome, number[][]> = {
  meadow: [[261.6, 329.6, 392], [349.2, 440, 523.3], [220, 261.6, 329.6], [196, 246.9, 392]],
  forest: [[293.7, 349.2, 440], [233.1, 293.7, 349.2], [174.6, 220, 261.6], [261.6, 329.6, 392]],
  volcanic: [[164.8, 196, 246.9], [130.8, 164.8, 196], [146.8, 185, 220], [123.5, 146.8, 185]],
  abbey: [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [164.8, 207.7, 246.9]],
  mire: [[220, 261.6, 329.6], [164.8, 196, 246.9], [174.6, 207.7, 261.6], [164.8, 196, 246.9]],
  citadel: [[146.8, 174.6, 220], [196, 233.1, 293.7], [138.6, 164.8, 207.7], [146.8, 174.6, 220]],
  // Campaign II: cold open fifths in the snow, a Phrygian lilt in the sand, glassy sus chords underground, wide and bright in the sky
  tundra: [[293.7, 440, 587.3], [261.6, 392, 523.3], [246.9, 370, 493.9], [220, 329.6, 440]],
  dunes: [[220, 233.1, 329.6], [196, 233.1, 293.7], [174.6, 220, 261.6], [164.8, 207.7, 246.9]],
  crystal: [[261.6, 349.2, 392], [246.9, 329.6, 370], [220, 293.7, 329.6], [233.1, 311.1, 349.2]],
  skyreach: [[349.2, 440, 523.3], [392, 493.9, 587.3], [329.6, 415.3, 493.9], [293.7, 370, 440]],
};

export interface AudioSettings {
  master: number;
  sfx: number;
  music: number;
  /** Narrator volume (0 turns the voice off). */
  voice: number;
  muted: boolean;
}

/** Procedural Web Audio synthesizer. Every sound is generated at runtime; no files are loaded. */
export class AudioEngine {
  /** Kill-combo pitch multiplier for the next regular death cue (set by the juice layer). */
  comboRate = 1;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private bossKind: BossKind | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private readonly lastPlay = new Map<SfxName, number>();
  private readonly voices = new Map<SfxName, number[]>();
  private settings: AudioSettings = { master: 0.8, sfx: 0.8, music: 0.5, voice: 0.9, muted: false };
  private biome: Biome | null = null;
  private nextChord = 0;
  private chordIdx = 0;
  /** Per-sound pitch wobble so rapid repeats (arrows, coins) don't sound machine-gunned. */
  private vary = 1;
  private reverb: ConvolverNode | null = null;
  /** Decoded recordings per cue (several takes rotate). */
  private readonly buffers = new Map<SfxName, AudioBuffer[]>();
  private readonly lastTake = new Map<SfxName, number>();
  private duck: GainNode | null = null;
  private samplesRequested = false;

  /** Must be called from a user gesture (browsers block autoplay). Safe to call repeatedly. */
  ensure(): void {
    try {
      if (!this.ctx) {
        const Ctor = globalThis.AudioContext;
        if (!Ctor) return;
        const ctx = new Ctor();
        this.ctx = ctx;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        comp.connect(ctx.destination);
        this.master = ctx.createGain();
        this.master.connect(comp);
        // Everything but the narrator goes through the duck gain, so speech stays clear.
        this.duck = ctx.createGain();
        this.duck.connect(this.master);
        this.sfxBus = ctx.createGain();
        this.sfxBus.connect(this.duck);
        this.musicBus = ctx.createGain();
        this.musicBus.connect(this.duck);
        // A short synthetic hall: everything gets a little room, the music gets more.
        this.reverb = ctx.createConvolver();
        this.reverb.buffer = this.impulse(ctx, 2.4, 2.8);
        const wet = ctx.createGain();
        wet.gain.value = 0.55;
        this.reverb.connect(wet);
        wet.connect(this.duck);
        const sfxSend = ctx.createGain();
        sfxSend.gain.value = 0.16;
        this.sfxBus.connect(sfxSend);
        sfxSend.connect(this.reverb);
        const musicSend = ctx.createGain();
        musicSend.gain.value = 0.6;
        this.musicBus.connect(musicSend);
        musicSend.connect(this.reverb);
        const len = ctx.sampleRate;
        this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        let seed = 7;
        for (let i = 0; i < len; i++) {
          seed = (seed * 16807) % 2147483647;
          data[i] = (seed / 2147483647) * 2 - 1;
        }
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.loadSamples();
    } catch {
      this.ctx = null;
    }
  }

  configure(s: AudioSettings): void {
    this.settings = { ...s };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.master || !this.sfxBus || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.35, t, 0.05);
  }

  /** Stereo decaying-noise impulse response for the reverb. */
  private impulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 99;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        seed = (seed * 16807) % 2147483647;
        d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  // ---------- recorded samples ----------

  private loadSamples(): void {
    const ctx = this.ctx;
    if (!ctx || this.samplesRequested || typeof fetch !== 'function') return;
    this.samplesRequested = true;
    for (const [name, def] of Object.entries(SAMPLES) as [SfxName, (typeof SAMPLES)[SfxName]][]) {
      if (!def) continue;
      for (const file of def.files) {
        fetch(file)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => ctx.decodeAudioData(b))
          .then((buf) => {
            const list = this.buffers.get(name) ?? [];
            list.push(buf);
            this.buffers.set(name, list);
          })
          .catch(() => undefined);
      }
    }
  }

  /** Plays a recorded take if one is loaded. Returns false so the caller can synthesize instead. */
  private playSample(name: SfxName, o: PlayOpts): boolean {
    const ctx = this.ctx;
    const takes = this.buffers.get(name);
    const def = SAMPLES[name];
    if (!ctx || !this.sfxBus || !takes || takes.length === 0 || !def) return false;
    // rotate takes without repeating the last one
    let i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === this.lastTake.get(name)) i = (i + 1) % takes.length;
    this.lastTake.set(name, i);
    const buf = takes[i] as AudioBuffer;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const spread = def.pitch ?? 0.06;
    src.playbackRate.value = (o.rate ?? 1) * (1 - spread / 2 + Math.random() * spread);
    const g = ctx.createGain();
    g.gain.value = (def.vol ?? 0.6) * (o.vol ?? 1);
    let node: AudioNode = g;
    if (o.pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      g.connect(p);
      node = p;
    }
    src.connect(g);
    node.connect(this.sfxBus);
    src.start();
    return true;
  }

  // ---------- synthesis primitives ----------

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0, attack = 0.005): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0 * this.vary), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * this.vary), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** A struck bronze bell: inharmonic partials (hum, prime, tierce, nominal) with long, staggered decays. */
  private bell(f: number, vol: number, delay = 0): void {
    const partials: [number, number, number][] = [[0.5, 0.5, 3.2], [1, 1, 2.6], [1.19, 0.45, 1.8], [2, 0.6, 1.4], [2.74, 0.3, 0.9], [4.1, 0.18, 0.5]];
    for (const [m, v, d] of partials) this.tone('sine', f * m, f * m * 0.997, d, vol * v, delay, 0.003);
    this.noise(0.06, vol * 0.5, 'bandpass', f * 6, f * 4, 3, delay);
  }

  private noise(dur: number, vol: number, filter: BiquadFilterType, f0: number, f1 = f0, q = 1, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bq = ctx.createBiquadFilter();
    bq.type = filter;
    bq.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    bq.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bq);
    bq.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  private allow(name: SfxName, dur: number): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    const now = ctx.currentTime;
    const lim = LIMITS[name];
    if (lim) {
      const last = this.lastPlay.get(name) ?? -1;
      if (now - last < lim.gap) return false;
      const v = (this.voices.get(name) ?? []).filter((end) => end > now);
      if (v.length >= lim.max) return false;
      v.push(now + dur);
      this.voices.set(name, v);
    }
    this.lastPlay.set(name, now);
    return true;
  }

  play(name: SfxName, opts: PlayOpts = {}): void {
    if (!this.ctx || this.settings.muted) return;
    if (this.buffers.has(name)) {
      if (this.allow(name, 0.3)) this.playSample(name, opts);
      return;
    }
    const alias = SYNTH_ALIAS[name];
    if (alias) {
      this.play(alias, opts);
      return;
    }
    // Jingles keep their tuning; everything else gets a small random detune.
    this.vary = name === 'victory' || name === 'defeat' || name === 'levelup' || name === 'crown' ? 1 : 0.95 + Math.random() * 0.1;
    this.vary *= opts.rate ?? 1;
    if (!this.allow(name, 0.3)) return;
    switch (name) {
      case 'bow':
        this.noise(0.06, 0.18, 'bandpass', 3200, 1800, 2);
        this.tone('triangle', 900, 260, 0.09, 0.1);
        break;
      case 'thorn':
        this.tone('square', 620, 220, 0.05, 0.05);
        this.noise(0.04, 0.08, 'highpass', 3000);
        break;
      case 'boom':
        this.tone('sine', 130, 38, 0.45, 0.45);
        this.noise(0.4, 0.3, 'lowpass', 900, 120);
        break;
      case 'frost':
        this.noise(0.25, 0.1, 'highpass', 5000);
        this.tone('sine', 1800, 2600, 0.16, 0.05);
        this.tone('sine', 2600, 3200, 0.12, 0.03, 0.04);
        break;
      case 'zap':
        this.tone('sawtooth', 1400, 180, 0.14, 0.08);
        this.noise(0.09, 0.1, 'highpass', 2500);
        break;
      case 'beam':
        this.tone('square', 420, 880, 0.1, 0.05);
        this.tone('sine', 880, 1320, 0.12, 0.04);
        break;
      case 'holy':
        for (const [f, v] of [[880, 0.07], [1320, 0.05], [2200, 0.03]] as const) this.tone('sine', f, f, 0.7, v);
        break;
      case 'flask':
        this.tone('sine', 2400, 2200, 0.05, 0.06);
        this.noise(0.12, 0.12, 'bandpass', 1200, 400, 1.5, 0.03);
        break;
      case 'coin':
        this.tone('square', 988, 988, 0.06, 0.05);
        this.tone('square', 1319, 1319, 0.14, 0.05, 0.06);
        break;
      case 'levelup':
        [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.12, 0.06, i * 0.08));
        break;
      case 'horn':
        this.tone('sawtooth', 196, 196, 1.1, 0.1, 0, 0.15);
        this.tone('sawtooth', 294, 294, 0.9, 0.07, 0.25, 0.15);
        this.noise(0.8, 0.04, 'lowpass', 400, 1200);
        break;
      case 'victory':
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, i === 5 ? 1.2 : 0.22, 0.12, i * 0.16));
        this.tone('sine', 261.6, 261.6, 1.6, 0.08, 0.8, 0.1);
        break;
      case 'defeat':
        [392, 349, 311, 262].forEach((f, i) => this.tone('sawtooth', f, f * 0.98, 0.45, 0.07, i * 0.35));
        break;
      case 'build':
        this.noise(0.15, 0.2, 'lowpass', 500, 150);
        this.tone('sine', 220, 120, 0.15, 0.15);
        break;
      case 'sell':
        this.tone('square', 1319, 1319, 0.06, 0.05);
        this.tone('square', 988, 988, 0.12, 0.05, 0.06);
        break;
      case 'upgrade':
        this.tone('triangle', 523, 784, 0.18, 0.1);
        this.tone('sine', 1568, 2093, 0.2, 0.04, 0.1);
        break;
      case 'leak':
        this.tone('sawtooth', 220, 70, 0.35, 0.12);
        break;
      case 'click':
        this.tone('square', 1200, 1200, 0.025, 0.035);
        break;
      case 'error':
        this.tone('square', 180, 170, 0.09, 0.06);
        this.tone('square', 150, 140, 0.12, 0.06, 0.1);
        break;
      case 'roar':
        this.noise(1.0, 0.35, 'lowpass', 500, 120);
        this.tone('sawtooth', 90, 45, 1.0, 0.15);
        break;
      case 'freeze':
        this.tone('sine', 3200, 1600, 0.2, 0.05);
        this.noise(0.15, 0.06, 'highpass', 6000);
        break;
      case 'ability':
        this.tone('sine', 300, 1200, 0.4, 0.15);
        this.tone('triangle', 600, 2400, 0.5, 0.06, 0.05);
        this.noise(0.5, 0.1, 'bandpass', 800, 4000, 1);
        break;
      case 'crown':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.5, 0.08, i * 0.09));
        for (const f of [1047, 1568, 2093]) this.tone('sine', f, f, 1.2, 0.04, 0.45);
        break;
      case 'death':
        this.tone('square', 380, 110, 0.08, 0.03);
        break;
      case 'bossDeath':
        this.tone('sine', 110, 30, 1.6, 0.4);
        this.noise(1.5, 0.35, 'lowpass', 1200, 80);
        [392, 523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.08, 0.6 + i * 0.12));
        break;
    }
  }

  /** Maps simulation events to sounds. */
  onEvent(ev: GameEvent): void {
    switch (ev.t) {
      case 'fire': this.play(FIRE_SOUND[ev.tower]); break;
      case 'death':
        if (ev.gilded) { this.play('sell'); this.play('coin', { rate: 1.2 }); }
        if (ev.boss) this.play('bossDeath');
        else this.play(DEATH_SOUND[ev.kind] ?? 'death', { rate: this.comboRate });
        break;
      case 'hit': this.play('hit'); break;
      case 'explode': this.play('mortarImpact', { vol: Math.min(1, 0.5 + ev.r / 240) }); break;
      case 'leak': this.play('leak'); break;
      case 'waveStart': this.play('horn'); break;
      case 'waveClear': this.play('waveClear'); break;
      case 'bossSpawn':
        this.play(BOSS_SOUND[ev.kind]);
        if (ev.kind === 'vespera') for (let i = 0; i < 3; i++) this.bell(165, 0.24, 0.4 + i * 1.1);
        break;
      case 'bossAbility':
        if (ev.name === 'Abyssal Roar' || ev.name === 'Eclipse') this.play('roar');
        else if (ev.name === 'Frost Breath') this.play('freeze', { rate: 0.7 });
        else if (ev.name === 'Collapse') this.play('bossDeath', { vol: 0.7, rate: 1.4 });
        else if (ev.name === 'Toll of the Deep') {
          this.bell(196, 0.32);
          this.bell(147, 0.22, 0.55);
        } else if (ev.name === 'Bell Echoes' || ev.name === 'Requiem') this.bell(ev.name === 'Requiem' ? 330 : 392, 0.16);
        break;
      case 'discord':
        // a cracked, out-of-tune strike
        this.bell(523, 0.12);
        this.bell(554, 0.08, 0.02);
        break;
      case 'burrow': this.play('thorn', { rate: ev.big ? 0.5 : 0.75, vol: ev.big ? 0.9 : 0.35 }); break;
      case 'plateBreak': this.play('hit', { rate: 1.6, vol: 0.5 }); break;
      case 'freeze': this.play('freeze'); break;
      case 'ward': this.play('holy'); break;
      case 'build': this.play('build'); break;
      case 'upgrade': this.play('upgrade'); break;
      case 'sell': this.play('sell'); break;
      case 'crown': this.play('crown'); break;
      case 'levelUp': this.play('levelup'); break;
      case 'veteran': this.play('upgrade', { vol: 0.6, rate: 1.15 }); break;
      case 'ability': this.play(ev.id === 'ancientTreant' ? 'treant' : 'ability'); break;
      case 'gold': this.play('coin'); break;
      case 'victory': this.play('victory'); break;
      case 'defeat': this.play('defeat'); break;
      case 'error': this.play('error'); break;
      case 'reaction': this.play('reaction'); break;
      case 'shrine': this.play('shrine'); break;
      case 'shrineReady': this.play('shrine', { vol: 0.5, rate: 1.25 }); break;
      case 'bossTelegraph': this.play('error', { rate: 0.7 }); break;
      case 'mirror': this.play('zap', { vol: 0.4, rate: 1.6 }); break;
      default: break;
    }
  }

  // ---------- ambient pads ----------

  /** Switches the score to the boss theme while a boss walks the field (null to return to the biome pad). */
  setBoss(kind: BossKind | null): void {
    if (kind === this.bossKind) return;
    this.bossKind = kind;
    this.chordIdx = 0;
    if (this.ctx) this.nextChord = Math.min(this.nextChord, this.ctx.currentTime + 0.4);
  }

  setAmbient(biome: Biome | null): void {
    this.biome = biome;
    this.bossKind = null;
    this.chordIdx = 0;
    this.nextChord = this.ctx ? this.ctx.currentTime + 0.3 : 0;
  }

  /** Call every frame; schedules the next pad chord slightly ahead of time. */
  update(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || !this.biome || this.settings.muted || this.settings.music <= 0) return;
    if (ctx.currentTime < this.nextChord - 0.5) return;
    const t = Math.max(this.nextChord, ctx.currentTime + 0.05);
    if (this.bossKind) {
      this.bossBar(t);
      return;
    }
    const chords = CHORDS[this.biome];
    const chord = chords[this.chordIdx % chords.length] as number[];
    this.chordIdx++;
    const dur = 8;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.linearRampToValueAtTime(1100, t + dur / 2);
    lp.frequency.linearRampToValueAtTime(600, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 2.2);
    g.gain.setValueAtTime(0.12, t + dur - 2.2);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    lp.connect(g);
    g.connect(this.musicBus);
    for (const f of [...chord, (chord[0] as number) / 2]) {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.8);
      }
    }
    // A sparse plucked melody drawn from the chord tones, an octave or two up.
    const notes = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const f = (chord[Math.floor(Math.random() * chord.length)] as number) * (Math.random() < 0.7 ? 2 : 4);
      this.pluck(f, t + 0.6 + (i / notes) * (dur - 1.6) + Math.random() * 0.5, 0.05);
    }
    this.nextChord = t + dur - 0.5;
  }

  /**
   * One 4-second bar of the boss theme: a low, dark chord, a war-drum heartbeat that
   * quickens on every fourth bar, and for Vespera a distant bell on the downbeat.
   */
  private bossBar(t: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const chord = BOSS_CHORDS[this.chordIdx % BOSS_CHORDS.length] as number[];
    const bar = this.chordIdx++;
    const dur = 4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.linearRampToValueAtTime(900, t + dur * 0.6);
    lp.frequency.linearRampToValueAtTime(500, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.4);
    g.gain.setValueAtTime(0.11, t + dur - 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
    lp.connect(g);
    g.connect(this.musicBus);
    for (const f of [...chord, (chord[0] as number) / 2]) {
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.5);
      }
    }
    // heartbeat drum: two beats a second, doubled on the last bar of four
    const beats = bar % 4 === 3 ? 16 : 8;
    for (let i = 0; i < beats; i++) {
      const bt = t + (i * dur) / beats;
      const accent = i % (beats / 4) === 0;
      this.musicTone('sine', accent ? 110 : 90, 38, 0.28, accent ? 0.34 : 0.2, bt);
    }
    if (this.bossKind === 'vespera' && bar % 2 === 0) {
      for (const [m, v, d] of [[1, 0.06, 3], [2.0, 0.035, 2], [2.74, 0.02, 1.2]] as const) this.musicTone('sine', 98 * m, 98 * m, d, v, t);
    } else {
      // a low brass-like call over the chord
      this.musicTone('triangle', (chord[0] as number) * 2, (chord[0] as number) * 2, 1.6, 0.05, t + 2);
    }
    this.nextChord = t + dur;
  }

  private musicTone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, t: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.musicBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pluck(f: number, t: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    g.connect(this.musicBus);
    for (const [type, mul, v] of [['triangle', 1, 1], ['sine', 2, 0.35]] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = type;
      o.frequency.value = f * mul;
      og.gain.value = v;
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + 1.9);
    }
  }
}

export const audio = new AudioEngine();
