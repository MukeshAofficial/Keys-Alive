import * as Tone from 'tone';
import type { InstrumentMode, SampleLoadState } from '../types/piano';
import { midiToNoteInfo } from '../utils/pianoLayout';

const SALAMANDER_BASE_URL = 'https://tonejs.github.io/audio/salamander/';

/**
 * Full-compass Salamander Grand Piano sample map (every minor third across A0..C8).
 * Tone.Sampler accurately interpolates the 1-semitone neighbors around each sample
 * for authentic acoustic tone while keeping total download size snappy (~2.8 MB).
 */
export const SALAMANDER_SAMPLE_MAP: Record<string, string> = {
  A0: 'A0.mp3',
  C1: 'C1.mp3',
  'D#1': 'Ds1.mp3',
  'F#1': 'Fs1.mp3',
  A1: 'A1.mp3',
  C2: 'C2.mp3',
  'D#2': 'Ds2.mp3',
  'F#2': 'Fs2.mp3',
  A2: 'A2.mp3',
  C3: 'C3.mp3',
  'D#3': 'Ds3.mp3',
  'F#3': 'Fs3.mp3',
  A3: 'A3.mp3',
  C4: 'C4.mp3',
  'D#4': 'Ds4.mp3',
  'F#4': 'Fs4.mp3',
  A4: 'A4.mp3',
  C5: 'C5.mp3',
  'D#5': 'Ds5.mp3',
  'F#5': 'Fs5.mp3',
  A5: 'A5.mp3',
  C6: 'C6.mp3',
  'D#6': 'Ds6.mp3',
  'F#6': 'Fs6.mp3',
  A6: 'A6.mp3',
  C7: 'C7.mp3',
  'D#7': 'Ds7.mp3',
  'F#7': 'Fs7.mp3',
  A7: 'A7.mp3',
  C8: 'C8.mp3',
};

const FETCH_TIMEOUT_MS = 12000;
const CONCURRENCY = 6;

async function fetchBufferWithTimeout(url: string): Promise<ArrayBuffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.arrayBuffer();
  } finally {
    clearTimeout(timeout);
  }
}

class PianoAudioEngine {
  private initialized = false;
  private isLoadingSamples = false;

  // Shared master signal chain
  private softFilter: Tone.Filter | null = null;
  private uprightEq: Tone.EQ3 | null = null;
  private reverb: Tone.Reverb | null = null;
  private limiter: Tone.Limiter | null = null;
  private masterGain: Tone.Gain | null = null;
  private organChorus: Tone.Chorus | null = null;
  private epTremolo: Tone.Tremolo | null = null;

  // Instruments
  private grandSampler: Tone.Sampler | null = null;
  private uprightSampler: Tone.Sampler | null = null;
  private electricSynth: Tone.PolySynth<Tone.FMSynth> | null = null;
  private organSynth: Tone.PolySynth<Tone.Synth> | null = null;
  private harpsichordSynth: Tone.PolySynth<Tone.Synth> | null = null;
  private fallbackPiano: Tone.PolySynth<Tone.Synth> | null = null;
  private metronomeHigh: Tone.MembraneSynth | null = null;
  private metronomeLow: Tone.MembraneSynth | null = null;

  private mode: InstrumentMode = 'grand';
  private volume = 0.82;
  private reverbMix = 0.28;
  private softPedal = false;
  private usingFallback = false;
  private sampleReady = false;

  private loadState: SampleLoadState = {
    status: 'idle',
    loaded: 0,
    total: Object.keys(SALAMANDER_SAMPLE_MAP).length,
    failedNotes: [],
    usingFallbackSynth: false,
  };

  private listeners = new Set<(state: SampleLoadState) => void>();

  public subscribeLoadState(listener: (state: SampleLoadState) => void): () => void {
    this.listeners.add(listener);
    listener(this.loadState);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateLoadState(next: Partial<SampleLoadState>): void {
    this.loadState = { ...this.loadState, ...next };
    this.listeners.forEach((fn) => fn(this.loadState));
  }

  private ensureGraph(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.limiter = new Tone.Limiter(-1).toDestination();
    this.masterGain = new Tone.Gain(this.volume).connect(this.limiter);
    this.reverb = new Tone.Reverb({ decay: 2.8, preDelay: 0.015, wet: this.reverbMix }).connect(
      this.masterGain,
    );
    this.softFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 18000,
      Q: 0.7,
    }).connect(this.reverb);

    this.uprightEq = new Tone.EQ3({
      low: -2,
      mid: 3.5,
      high: -4,
      lowFrequency: 260,
      highFrequency: 2800,
    }).connect(this.softFilter);

    // Electric Piano (warm FM tine bells + stereo tremolo)
    this.epTremolo = new Tone.Tremolo({ frequency: 3.8, depth: 0.22 }).start().connect(this.softFilter);
    this.electricSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2,
      modulationIndex: 4.5,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.008, decay: 1.4, sustain: 0.25, release: 0.9 },
      modulation: { type: 'triangle' },
      modulationEnvelope: { attack: 0.004, decay: 0.55, sustain: 0.08, release: 0.45 },
      volume: -6,
    }).connect(this.epTremolo);
    this.electricSynth.maxPolyphony = 24;

    // Drawbar Organ (additive tonewheel harmonics + chorus)
    this.organChorus = new Tone.Chorus({ frequency: 1.8, delayTime: 3.5, depth: 0.45, wet: 0.45 })
      .start()
      .connect(this.softFilter);
    this.organSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'custom',
        partials: [1, 0.82, 0.62, 0.36, 0.24, 0.14, 0.08, 0.05],
      },
      envelope: { attack: 0.012, decay: 0.05, sustain: 0.95, release: 0.14 },
      volume: -11,
    }).connect(this.organChorus);
    this.organSynth.maxPolyphony = 24;

    // Harpsichord (bright plucked baroque partials)
    this.harpsichordSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'custom',
        partials: [1, 0.72, 0.58, 0.44, 0.32, 0.24, 0.18, 0.12, 0.08],
      },
      envelope: { attack: 0.002, decay: 0.85, sustain: 0.02, release: 0.12 },
      volume: -10,
    }).connect(this.softFilter);
    this.harpsichordSynth.maxPolyphony = 24;

    // Synthesized backup piano (only used if user selects fallback after sample error)
    this.fallbackPiano = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'custom',
        partials: [1, 0.52, 0.26, 0.14, 0.07, 0.04],
      },
      envelope: { attack: 0.006, decay: 1.65, sustain: 0.14, release: 1.1 },
      volume: -8,
    }).connect(this.softFilter);
    this.fallbackPiano.maxPolyphony = 24;

    // Crisp wooden metronome clicks
    this.metronomeHigh = new Tone.MembraneSynth({
      pitchDecay: 0.01,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.02 },
      volume: -8,
    }).connect(this.masterGain);
    this.metronomeLow = new Tone.MembraneSynth({
      pitchDecay: 0.012,
      octaves: 1.5,
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
      volume: -11,
    }).connect(this.masterGain);
  }

  private rawDecodedBuffers: Record<string, AudioBuffer> = {};

  private async decodeAudioSafe(arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
    if (Tone.getContext().state === 'running') {
      return await Tone.getContext().rawContext.decodeAudioData(arrayBuffer.slice(0));
    }
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (OfflineCtx) {
      const tempCtx = new OfflineCtx(1, 1, 44100);
      return await tempCtx.decodeAudioData(arrayBuffer.slice(0));
    }
    return await Tone.getContext().rawContext.decodeAudioData(arrayBuffer.slice(0));
  }

  private buildSamplersFromCache(): void {
    if (!this.initialized || Object.keys(this.rawDecodedBuffers).length === 0) return;
    this.grandSampler?.dispose();
    this.uprightSampler?.dispose();

    const grandUrls: Record<string, AudioBuffer> = {};
    const uprightUrls: Record<string, AudioBuffer> = {};
    for (const [note, buf] of Object.entries(this.rawDecodedBuffers)) {
      grandUrls[note] = buf;
      uprightUrls[note] = buf;
    }

    this.grandSampler = new Tone.Sampler({
      urls: grandUrls,
      release: 1.5,
      attack: 0.004,
      volume: -2,
    }).connect(this.softFilter!);

    this.uprightSampler = new Tone.Sampler({
      urls: uprightUrls,
      release: 0.78,
      attack: 0.006,
      volume: -3,
    }).connect(this.uprightEq!);
    this.sampleReady = true;
  }

  public async unlockAudio(): Promise<void> {
    this.ensureGraph();
    if (Tone.getContext().state !== 'running') {
      try {
        await Tone.start();
      } catch {
        // Ignore gesture requirement error until next user interaction
      }
    }
    if (!this.sampleReady && Object.keys(this.rawDecodedBuffers).length > 0) {
      this.buildSamplersFromCache();
    }
  }

  public async loadSamples(): Promise<void> {
    if (this.isLoadingSamples) return;

    const entries = Object.entries(SALAMANDER_SAMPLE_MAP);
    this.isLoadingSamples = true;
    this.sampleReady = false;
    this.rawDecodedBuffers = {};
    this.updateLoadState({
      status: 'loading',
      loaded: 0,
      total: entries.length,
      failedNotes: [],
      usingFallbackSynth: false,
      message: undefined,
    });

    const decodedMap: Record<string, AudioBuffer> = {};
    const failedNotes: string[] = [];
    let completed = 0;

    const loadOne = async ([note, filename]: [string, string]) => {
      try {
        const arrayBuffer = await fetchBufferWithTimeout(`${SALAMANDER_BASE_URL}${filename}`);
        const audioBuffer = await this.decodeAudioSafe(arrayBuffer);
        decodedMap[note] = audioBuffer;
      } catch {
        failedNotes.push(note);
      } finally {
        completed += 1;
        this.updateLoadState({
          loaded: completed,
          failedNotes: [...failedNotes],
        });
      }
    };

    // Bounded concurrency so browsers don't choke downloading 30 files at once
    const queue = [...entries];
    const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (item) await loadOne(item);
      }
    });

    await Promise.all(workers);

    const loadedCount = Object.keys(decodedMap).length;

    if (loadedCount === 0) {
      this.isLoadingSamples = false;
      this.updateLoadState({
        status: 'error',
        loaded: entries.length,
        failedNotes,
        message:
          'Unable to download the Salamander Grand Piano samples. Check your internet connection and retry, or play using the built-in synthesized piano.',
      });
      return;
    }

    this.rawDecodedBuffers = decodedMap;
    if (this.initialized) {
      this.buildSamplersFromCache();
    } else {
      this.sampleReady = false;
    }
    this.usingFallback = false;
    this.isLoadingSamples = false;

    if (failedNotes.length > 0) {
      this.updateLoadState({
        status: 'partial',
        failedNotes,
        usingFallbackSynth: false,
        message: `${failedNotes.length} of ${entries.length} piano samples failed to load (${failedNotes.slice(0, 5).join(', ')}${failedNotes.length > 5 ? ', …' : ''}). Nearest samples will fill in missing pitches.`,
      });
    } else {
      this.updateLoadState({
        status: 'ready',
        failedNotes: [],
        usingFallbackSynth: false,
        message: undefined,
      });
    }
  }

  public enableFallbackSynth(): void {
    this.ensureGraph();
    this.usingFallback = true;
    this.updateLoadState({
      usingFallbackSynth: true,
    });
  }

  public setMode(mode: InstrumentMode): void {
    this.mode = mode;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain) {
      this.masterGain.gain.rampTo(this.volume, 0.04);
    }
  }

  public setReverbMix(mix: number): void {
    this.reverbMix = Math.max(0, Math.min(1, mix));
    if (this.reverb) {
      this.reverb.wet.rampTo(this.reverbMix, 0.06);
    }
  }

  public setSoftPedal(active: boolean): void {
    this.softPedal = active;
    if (this.softFilter) {
      const targetFreq = active ? 2400 : 18000;
      this.softFilter.frequency.rampTo(targetFreq, 0.05);
    }
  }

  private getActiveInstrument():
    | Tone.Sampler
    | Tone.PolySynth<Tone.FMSynth>
    | Tone.PolySynth<Tone.Synth>
    | null {
    this.ensureGraph();
    switch (this.mode) {
      case 'grand':
        if (this.sampleReady && !this.usingFallback && this.grandSampler) {
          return this.grandSampler;
        }
        return this.fallbackPiano;
      case 'upright':
        if (this.sampleReady && !this.usingFallback && this.uprightSampler) {
          return this.uprightSampler;
        }
        return this.fallbackPiano;
      case 'electric':
        return this.electricSynth;
      case 'organ':
        return this.organSynth;
      case 'harpsichord':
        return this.harpsichordSynth;
      default:
        return this.grandSampler ?? this.fallbackPiano;
    }
  }

  public noteOn(midi: number, velocity: number, retrigger = false): void {
    this.ensureGraph();
    if (!this.sampleReady && Object.keys(this.rawDecodedBuffers).length > 0) {
      this.buildSamplersFromCache();
    }
    if (Tone.getContext().state !== 'running') {
      void Tone.start().catch(() => undefined);
    }
    const instrument = this.getActiveInstrument();
    if (!instrument) return;

    const { note } = midiToNoteInfo(midi);
    const now = Tone.now();
    const vel = Math.max(0.08, Math.min(1, this.softPedal ? velocity * 0.72 : velocity));

    try {
      if (retrigger) {
        instrument.triggerRelease(note, now);
      }
      instrument.triggerAttack(note, now, vel);
    } catch {
      // Safely guard against transient audio scheduling races
    }
  }

  public noteOff(midi: number): void {
    const instrument = this.getActiveInstrument();
    if (!instrument) return;
    const { note } = midiToNoteInfo(midi);
    try {
      instrument.triggerRelease(note, Tone.now());
    } catch {
      // Ignore release of non-active voice
    }
  }

  public releaseAll(): void {
    const instruments = [
      this.grandSampler,
      this.uprightSampler,
      this.electricSynth,
      this.organSynth,
      this.harpsichordSynth,
      this.fallbackPiano,
    ];
    for (const inst of instruments) {
      try {
        inst?.releaseAll();
      } catch {
        // Ignore
      }
    }
  }

  public playMetronomeClick(accent: boolean): void {
    this.ensureGraph();
    if (Tone.getContext().state !== 'running') return;
    try {
      if (accent) {
        this.metronomeHigh?.triggerAttackRelease('C6', '32n', Tone.now(), 0.9);
      } else {
        this.metronomeLow?.triggerAttackRelease('G5', '32n', Tone.now(), 0.65);
      }
    } catch {
      // Ignore
    }
  }
}

export const pianoEngine = new PianoAudioEngine();
