import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLACK_KEY_COUNT,
  BLACK_KEYS,
  MIDI_MAX,
  MIDI_MIN,
  PIANO_KEYS,
  WHITE_KEY_COUNT,
  WHITE_KEYS,
  detectChordName,
  formatDuration,
  midiToFrequency,
  midiToNoteInfo,
} from './pianoLayout';
import {
  applyNoteOff,
  applyNoteOn,
  applyPedalChange,
  calculateKeyVelocity,
  clampOctave,
  createInitialVoiceState,
  getActiveSoundingNotes,
  keyCodeToMidi,
} from './pianoState';
import { LEARN_SONGS, evaluateLearnStep, getSongDurationMs } from './songs';

test('generates an exact 88-key piano from A0 (21) to C8 (108)', () => {
  assert.equal(PIANO_KEYS.length, 88);
  assert.equal(WHITE_KEYS.length, WHITE_KEY_COUNT);
  assert.equal(BLACK_KEYS.length, BLACK_KEY_COUNT);
  assert.equal(PIANO_KEYS[0].note, 'A0');
  assert.equal(PIANO_KEYS[0].midi, MIDI_MIN);
  assert.equal(PIANO_KEYS[87].note, 'C8');
  assert.equal(PIANO_KEYS[87].midi, MIDI_MAX);

  const middleC = PIANO_KEYS.find((k) => k.midi === 60);
  assert.ok(middleC);
  assert.equal(middleC.note, 'C4');
  assert.equal(middleC.isMiddleC, true);
});

test('uses asymmetric acoustic black-key offsets between white keys', () => {
  const cs4 = PIANO_KEYS.find((k) => k.note === 'C#4')!;
  const ds4 = PIANO_KEYS.find((k) => k.note === 'D#4')!;
  const c4 = PIANO_KEYS.find((k) => k.note === 'C4')!;
  const d4 = PIANO_KEYS.find((k) => k.note === 'D4')!;
  const e4 = PIANO_KEYS.find((k) => k.note === 'E4')!;

  const csCenter = cs4.leftUnit + cs4.widthUnit / 2;
  const dsCenter = ds4.leftUnit + ds4.widthUnit / 2;
  // C#4 shifted slightly left of the C4/D4 boundary; D#4 shifted slightly right of D4/E4 boundary
  assert.ok(csCenter < d4.leftUnit);
  assert.ok(dsCenter > e4.leftUnit);
  assert.ok(cs4.leftUnit > c4.leftUnit);
  assert.ok(ds4.leftUnit + ds4.widthUnit < e4.leftUnit + e4.widthUnit);
});

test('converts MIDI to concert pitch frequency accurately', () => {
  assert.ok(Math.abs(midiToFrequency(69) - 440) < 0.001);
  assert.ok(Math.abs(midiToFrequency(60) - 261.6256) < 0.01);
  assert.equal(midiToNoteInfo(21).note, 'A0');
  assert.equal(midiToNoteInfo(108).note, 'C8');
});

test('detects common chords accurately', () => {
  assert.equal(detectChordName([60, 64, 67]), 'C Major');
  assert.equal(detectChordName([57, 60, 64]), 'A minor');
  assert.equal(detectChordName([60, 64, 67, 71]), 'Cmaj7');
  assert.equal(detectChordName([60]), null);
});

test('formats recording duration as m:ss', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(9500), '0:09');
  assert.equal(formatDuration(75000), '1:15');
});

test('velocity scales smoothly with vertical key position and soft pedal', () => {
  const highClick = calculateKeyVelocity(0.0, false); // near fallboard = soft
  const lowClick = calculateKeyVelocity(1.0, false); // near front lip = loud
  assert.ok(highClick < lowClick);
  assert.ok(calculateKeyVelocity(0.8, true) < calculateKeyVelocity(0.8, false));
});

test('keyboard mapping respects octave shifting and bounds', () => {
  assert.equal(keyCodeToMidi('KeyA', 4), 60); // C4
  assert.equal(keyCodeToMidi('KeyA', 3), 48); // C3
  assert.equal(keyCodeToMidi('KeyK', 4), 72); // C5
  assert.equal(clampOctave(0), 1);
  assert.equal(clampOctave(9), 6);
});

test('sustain pedal holds released notes until pedal release', () => {
  let state = createInitialVoiceState();
  state = applyPedalChange(state, 'sustain', true).nextState;
  state = applyNoteOn(state, 60, 0.8).nextState;
  const off = applyNoteOff(state, 60);
  state = off.nextState;

  assert.deepEqual(off.releaseMidis, []);
  assert.equal(getActiveSoundingNotes(state).has(60), true);

  const pedOff = applyPedalChange(state, 'sustain', false);
  assert.deepEqual(pedOff.releaseMidis, [60]);
  assert.equal(getActiveSoundingNotes(pedOff.nextState).has(60), false);
});

test('sostenuto pedal captures only currently held notes', () => {
  let state = createInitialVoiceState();
  // Hold bass C3 (48) before pressing sostenuto
  state = applyNoteOn(state, 48, 0.8).nextState;
  state = applyPedalChange(state, 'sostenuto', true).nextState;
  // Release bass C3 -> should remain sustained!
  const offBass = applyNoteOff(state, 48);
  state = offBass.nextState;
  assert.deepEqual(offBass.releaseMidis, []);
  assert.equal(getActiveSoundingNotes(state).has(48), true);

  // Play melody E4 (64) AFTER sostenuto pressed -> releasing it must stop E4 immediately!
  state = applyNoteOn(state, 64, 0.7).nextState;
  const offMelody = applyNoteOff(state, 64);
  state = offMelody.nextState;
  assert.deepEqual(offMelody.releaseMidis, [64]);
  assert.equal(getActiveSoundingNotes(state).has(64), false);
  assert.equal(getActiveSoundingNotes(state).has(48), true);

  // Release sostenuto -> now bass C3 stops
  const sosOff = applyPedalChange(state, 'sostenuto', false);
  assert.deepEqual(sosOff.releaseMidis, [48]);
  assert.equal(getActiveSoundingNotes(sosOff.nextState).size, 0);
});

test('all Learn Mode songs contain valid MIDI notes and positive durations', () => {
  assert.ok(LEARN_SONGS.length >= 4);
  for (const song of LEARN_SONGS) {
    assert.ok(song.steps.length > 0);
    assert.ok(getSongDurationMs(song) > 1000);
    for (const step of song.steps) {
      for (const midi of step.midis) {
        assert.ok(midi >= MIDI_MIN && midi <= MIDI_MAX, `${song.title} has invalid MIDI ${midi}`);
      }
    }
  }
  assert.equal(evaluateLearnStep([64], new Set([64]), 64), true);
  assert.equal(evaluateLearnStep([64], new Set([60]), 60), false);
  assert.equal(evaluateLearnStep([60, 64, 67], new Set([60, 64]), 64), false);
  assert.equal(evaluateLearnStep([60, 64, 67], new Set([60, 64, 67]), 67), true);
});
