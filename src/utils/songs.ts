import type { SongDef } from '../types/piano';

/**
 * Curated public-domain piano repertoire for Learn mode.
 * Every MIDI value is within A0 (21) .. C8 (108).
 */
export const LEARN_SONGS: SongDef[] = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'Ludwig van Beethoven',
    bpm: 112,
    timeSignature: '4/4',
    description: 'The iconic theme from Symphony No. 9 in bright C major.',
    steps: [
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '4' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '5' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '5' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '4' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '2' },
      { midis: [60], label: 'C4', durationBeats: 1, finger: '1' },
      { midis: [60], label: 'C4', durationBeats: 1, finger: '1' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '2' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [64], label: 'E4', durationBeats: 1.5, finger: '3' },
      { midis: [62], label: 'D4', durationBeats: 0.5, finger: '2' },
      { midis: [62], label: 'D4', durationBeats: 2, finger: '2' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '4' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '5' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '5' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '4' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '2' },
      { midis: [60], label: 'C4', durationBeats: 1, finger: '1' },
      { midis: [60], label: 'C4', durationBeats: 1, finger: '1' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '2' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [62], label: 'D4', durationBeats: 1.5, finger: '2' },
      { midis: [60], label: 'C4', durationBeats: 0.5, finger: '1' },
      { midis: [60], label: 'C4', durationBeats: 2, finger: '1' },
    ],
  },
  {
    id: 'fur-elise',
    title: 'Für Elise',
    composer: 'Ludwig van Beethoven',
    bpm: 120,
    timeSignature: '3/8',
    description: 'The unmistakable opening motif alternating E5 and D#5.',
    steps: [
      { midis: [76], label: 'E5', durationBeats: 0.5, finger: '5' },
      { midis: [75], label: 'D#5', durationBeats: 0.5, finger: '4' },
      { midis: [76], label: 'E5', durationBeats: 0.5, finger: '5' },
      { midis: [75], label: 'D#5', durationBeats: 0.5, finger: '4' },
      { midis: [76], label: 'E5', durationBeats: 0.5, finger: '5' },
      { midis: [71], label: 'B4', durationBeats: 0.5, finger: '2' },
      { midis: [74], label: 'D5', durationBeats: 0.5, finger: '4' },
      { midis: [72], label: 'C5', durationBeats: 0.5, finger: '3' },
      { midis: [69], label: 'A4', durationBeats: 1, finger: '1' },
      { midis: [60], label: 'C4', durationBeats: 0.5, finger: '1' },
      { midis: [64], label: 'E4', durationBeats: 0.5, finger: '2' },
      { midis: [69], label: 'A4', durationBeats: 0.5, finger: '4' },
      { midis: [71], label: 'B4', durationBeats: 1, finger: '5' },
      { midis: [64], label: 'E4', durationBeats: 0.5, finger: '1' },
      { midis: [68], label: 'G#4', durationBeats: 0.5, finger: '2' },
      { midis: [71], label: 'B4', durationBeats: 0.5, finger: '4' },
      { midis: [72], label: 'C5', durationBeats: 1, finger: '5' },
      { midis: [64], label: 'E4', durationBeats: 0.5, finger: '1' },
      { midis: [76], label: 'E5', durationBeats: 0.5, finger: '5' },
      { midis: [75], label: 'D#5', durationBeats: 0.5, finger: '4' },
      { midis: [76], label: 'E5', durationBeats: 0.5, finger: '5' },
      { midis: [75], label: 'D#5', durationBeats: 0.5, finger: '4' },
      { midis: [76], label: 'E5', durationBeats: 0.5, finger: '5' },
      { midis: [71], label: 'B4', durationBeats: 0.5, finger: '2' },
      { midis: [74], label: 'D5', durationBeats: 0.5, finger: '4' },
      { midis: [72], label: 'C5', durationBeats: 0.5, finger: '3' },
      { midis: [69], label: 'A4', durationBeats: 1.5, finger: '1' },
    ],
  },
  {
    id: 'twinkle',
    title: 'Twinkle, Twinkle',
    composer: 'Traditional',
    bpm: 104,
    timeSignature: '4/4',
    description: 'Gentle C-major melody ideal for warming up and reading intervals.',
    steps: [
      { midis: [60], label: 'C4', durationBeats: 1, finger: '1' },
      { midis: [60], label: 'C4', durationBeats: 1, finger: '1' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '5' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '5' },
      { midis: [69], label: 'A4', durationBeats: 1, finger: '5' },
      { midis: [69], label: 'A4', durationBeats: 1, finger: '5' },
      { midis: [67], label: 'G4', durationBeats: 2, finger: '4' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '3' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '3' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '2' },
      { midis: [64], label: 'E4', durationBeats: 1, finger: '2' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '2' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '2' },
      { midis: [60], label: 'C4', durationBeats: 2, finger: '1' },
    ],
  },
  {
    id: 'clair-de-lune',
    title: 'Clair de Lune (Opening)',
    composer: 'Claude Debussy',
    bpm: 68,
    timeSignature: '9/8',
    description: 'Luminous descending impressionist phrase transposed gently to C major.',
    steps: [
      { midis: [64], label: 'E4', durationBeats: 1, finger: '3' },
      { midis: [72], label: 'C5', durationBeats: 2, finger: '5' },
      { midis: [69], label: 'A4', durationBeats: 2, finger: '3' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '2' },
      { midis: [69], label: 'A4', durationBeats: 1, finger: '3' },
      { midis: [67], label: 'G4', durationBeats: 2, finger: '2' },
      { midis: [65], label: 'F4', durationBeats: 1, finger: '1' },
      { midis: [67], label: 'G4', durationBeats: 1, finger: '2' },
      { midis: [65], label: 'F4', durationBeats: 2, finger: '1' },
      { midis: [64], label: 'E4', durationBeats: 1.5, finger: '2' },
      { midis: [62], label: 'D4', durationBeats: 1, finger: '1' },
      { midis: [60], label: 'C4', durationBeats: 2.5, finger: '1' },
    ],
  },
  {
    id: 'canon-in-c',
    title: 'Canon Chords',
    composer: 'Johann Pachelbel',
    bpm: 78,
    timeSignature: '4/4',
    description: 'Practice the beloved harmonic progression with full three-note triads.',
    steps: [
      { midis: [60, 64, 67], label: 'C Major', durationBeats: 2, finger: '1-3-5' },
      { midis: [55, 59, 62], label: 'G Major', durationBeats: 2, finger: '1-3-5' },
      { midis: [57, 60, 64], label: 'A minor', durationBeats: 2, finger: '1-3-5' },
      { midis: [52, 55, 59], label: 'E minor', durationBeats: 2, finger: '1-3-5' },
      { midis: [53, 57, 60], label: 'F Major', durationBeats: 2, finger: '1-3-5' },
      { midis: [48, 52, 55], label: 'C Major', durationBeats: 2, finger: '1-3-5' },
      { midis: [53, 57, 60], label: 'F Major', durationBeats: 2, finger: '1-3-5' },
      { midis: [55, 59, 62], label: 'G Major', durationBeats: 2, finger: '1-3-5' },
    ],
  },
];

export function evaluateLearnStep(
  targetMidis: number[],
  heldMidis: Set<number>,
  lastPressedMidi: number,
): boolean {
  if (targetMidis.length === 0) return false;
  if (targetMidis.length === 1) {
    return lastPressedMidi === targetMidis[0];
  }
  // For chords, require all target notes to be simultaneously held (and the latest press is part of the chord)
  return targetMidis.includes(lastPressedMidi) && targetMidis.every((m) => heldMidis.has(m));
}

export function getSongDurationMs(song: SongDef): number {
  const msPerBeat = 60000 / song.bpm;
  return song.steps.reduce((acc, s) => acc + s.durationBeats * msPerBeat, 0);
}
