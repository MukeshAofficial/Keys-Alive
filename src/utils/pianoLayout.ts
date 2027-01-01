import type { InstrumentPreset, PianoKeyDef } from '../types/piano';

export const MIDI_MIN = 21; // A0
export const MIDI_MAX = 108; // C8
export const WHITE_KEY_COUNT = 52;
export const BLACK_KEY_COUNT = 36;

/**
 * Real-world acoustic grand piano black-key width relative to white key width.
 * A typical Steinway D white key is ~23.6 mm wide and black key is ~13.7 mm wide (ratio ≈ 0.58–0.62).
 */
export const BLACK_KEY_WIDTH_RATIO = 0.6;

/**
 * Asymmetric horizontal center offsets (as fraction of white key width) for black keys
 * relative to the boundary line between their adjacent white keys.
 * Real grand pianos offset C# left, D# right, F# left, G# near center, A# right
 * so that all five black keys have ergonomically balanced spacing between them.
 */
const BLACK_KEY_OFFSET_FROM_BOUNDARY: Record<number, number> = {
  1: -0.06, // C# shifted slightly left
  3: 0.06, // D# shifted slightly right
  6: -0.08, // F# shifted slightly left
  8: 0.0, // G# centered
  10: 0.08, // A# shifted slightly right
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export const INSTRUMENT_PRESETS: InstrumentPreset[] = [
  {
    id: 'grand',
    label: 'Concert Grand',
    shortLabel: 'Grand',
    description: 'Salamander Grand Piano stereo samples with wide hall resonance.',
    usesSamples: true,
    defaultReverb: 0.28,
  },
  {
    id: 'upright',
    label: 'Studio Upright',
    shortLabel: 'Upright',
    description: 'Intimate felt-warmed upright tone voiced from real piano recordings.',
    usesSamples: true,
    defaultReverb: 0.16,
  },
  {
    id: 'electric',
    label: 'Electric Piano',
    shortLabel: 'Electric',
    description: 'Warm FM tine bell electric piano with subtle stereo tremolo.',
    usesSamples: false,
    defaultReverb: 0.24,
  },
  {
    id: 'organ',
    label: 'Drawbar Organ',
    shortLabel: 'Organ',
    description: 'Sustained additive tonewheel organ with lush rotary chorus.',
    usesSamples: false,
    defaultReverb: 0.3,
  },
  {
    id: 'harpsichord',
    label: 'Harpsichord',
    shortLabel: 'Harpsichord',
    description: 'Bright plucked baroque keyboard with crisp articulation.',
    usesSamples: false,
    defaultReverb: 0.2,
  },
];

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteInfo(midi: number): { note: string; name: string; octave: number; isBlack: boolean } {
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = NOTE_NAMES[pitchClass];
  return {
    note: `${name}${octave}`,
    name,
    octave,
    isBlack: BLACK_PITCH_CLASSES.has(pitchClass),
  };
}

export function generatePianoKeys(): PianoKeyDef[] {
  const keys: PianoKeyDef[] = [];
  let whiteIndex = 0;

  for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
    const info = midiToNoteInfo(midi);
    if (!info.isBlack) {
      keys.push({
        midi,
        note: info.note,
        name: info.name,
        octave: info.octave,
        isBlack: false,
        frequency: midiToFrequency(midi),
        whiteIndex,
        leftUnit: whiteIndex,
        widthUnit: 1,
        isMiddleC: midi === 60,
      });
      whiteIndex += 1;
    } else {
      const pitchClass = midi % 12;
      const offset = BLACK_KEY_OFFSET_FROM_BOUNDARY[pitchClass] ?? 0;
      const precedingWhiteIndex = whiteIndex - 1;
      // Boundary between preceding white key and next white key is at `whiteIndex`
      const leftUnit = whiteIndex - BLACK_KEY_WIDTH_RATIO / 2 + offset;
      keys.push({
        midi,
        note: info.note,
        name: info.name,
        octave: info.octave,
        isBlack: true,
        frequency: midiToFrequency(midi),
        whiteIndex: precedingWhiteIndex,
        leftUnit,
        widthUnit: BLACK_KEY_WIDTH_RATIO,
        isMiddleC: false,
      });
    }
  }

  return keys;
}

export const PIANO_KEYS: PianoKeyDef[] = generatePianoKeys();
export const WHITE_KEYS: PianoKeyDef[] = PIANO_KEYS.filter((k) => !k.isBlack);
export const BLACK_KEYS: PianoKeyDef[] = PIANO_KEYS.filter((k) => k.isBlack);
export const PIANO_KEY_MAP: Map<number, PianoKeyDef> = new Map(PIANO_KEYS.map((k) => [k.midi, k]));

const CHORD_PATTERNS: Array<{ name: string; intervals: number[] }> = [
  { name: 'maj', intervals: [0, 4, 7] },
  { name: 'min', intervals: [0, 3, 7] },
  { name: 'dim', intervals: [0, 3, 6] },
  { name: 'aug', intervals: [0, 4, 8] },
  { name: 'sus2', intervals: [0, 2, 7] },
  { name: 'sus4', intervals: [0, 5, 7] },
  { name: 'maj7', intervals: [0, 4, 7, 11] },
  { name: '7', intervals: [0, 4, 7, 10] },
  { name: 'min7', intervals: [0, 3, 7, 10] },
  { name: 'dim7', intervals: [0, 3, 6, 9] },
  { name: 'add9', intervals: [0, 2, 4, 7] },
  { name: '6', intervals: [0, 4, 7, 9] },
  { name: 'min6', intervals: [0, 3, 7, 9] },
  { name: '5', intervals: [0, 7] },
];

export function detectChordName(midis: number[]): string | null {
  if (midis.length < 2) return null;
  const uniquePCs = Array.from(new Set(midis.map((m) => ((m % 12) + 12) % 12))).sort((a, b) => a - b);
  if (uniquePCs.length < 2) return null;

  // Test each pitch class as potential root, prioritizing lowest pressed note first
  const lowestPC = ((Math.min(...midis) % 12) + 12) % 12;
  const candidates = [lowestPC, ...uniquePCs.filter((pc) => pc !== lowestPC)];

  for (const root of candidates) {
    const intervals = uniquePCs
      .map((pc) => (pc - root + 12) % 12)
      .sort((a, b) => a - b);
    const match = CHORD_PATTERNS.find(
      (p) => p.intervals.length === intervals.length && p.intervals.every((val, idx) => val === intervals[idx]),
    );
    if (match) {
      const rootName = NOTE_NAMES[root];
      return match.name === 'maj' ? `${rootName} Major` : match.name === 'min' ? `${rootName} minor` : `${rootName}${match.name}`;
    }
  }
  return null;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
