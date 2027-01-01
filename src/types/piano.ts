export type InstrumentMode =
  | 'grand'
  | 'upright'
  | 'electric'
  | 'organ'
  | 'harpsichord';

export type PedalType = 'soft' | 'sostenuto' | 'sustain';

export type KeyLabelMode = 'none' | 'notes' | 'keys';

export interface PianoKeyDef {
  midi: number;
  note: string; // e.g., "C4", "F#3"
  name: string; // e.g., "C", "F#"
  octave: number;
  isBlack: boolean;
  frequency: number;
  /** Index among white keys (0..51) for white keys, or the preceding white key index for black keys */
  whiteIndex: number;
  /** Position left offset measured in white-key width units */
  leftUnit: number;
  /** Width measured in white-key width units */
  widthUnit: number;
  /** Whether this is Middle C (C4) */
  isMiddleC: boolean;
}

export interface PedalState {
  soft: boolean;
  sostenuto: boolean;
  sustain: boolean;
}

export interface LearnStep {
  midis: number[]; // single note or chord
  label: string; // e.g., "E4" or "C maj"
  durationBeats: number;
  lyric?: string;
  finger?: string;
}

export interface SongDef {
  id: string;
  title: string;
  composer: string;
  bpm: number;
  timeSignature: string;
  description: string;
  steps: LearnStep[];
}

export type RecordedEvent =
  | {
      type: 'noteOn';
      timeMs: number;
      midi: number;
      velocity: number;
    }
  | {
      type: 'noteOff';
      timeMs: number;
      midi: number;
    }
  | {
      type: 'pedal';
      timeMs: number;
      pedal: PedalType;
      pressed: boolean;
    };

export interface SavedTake {
  id: string;
  name: string;
  createdAt: string;
  durationMs: number;
  noteCount: number;
  mode: InstrumentMode;
  events: RecordedEvent[];
}

export interface SampleLoadState {
  status: 'idle' | 'loading' | 'ready' | 'partial' | 'error';
  loaded: number;
  total: number;
  failedNotes: string[];
  usingFallbackSynth: boolean;
  message?: string;
}

export interface InstrumentPreset {
  id: InstrumentMode;
  label: string;
  shortLabel: string;
  description: string;
  usesSamples: boolean;
  defaultReverb: number;
}
