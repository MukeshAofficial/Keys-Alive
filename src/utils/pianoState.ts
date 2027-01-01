import type { PedalState, PedalType } from '../types/piano';
import { MIDI_MAX, MIDI_MIN } from './pianoLayout';

/**
 * Keyboard mapping using physical e.code strings so Shift (Soft pedal)
 * never breaks note-off matching or upper-case key lookups.
 * Spans 1.5 continuous octaves starting at baseOctave (default C4).
 */
export interface KeyBinding {
  code: string;
  label: string;
  semitoneOffset: number;
}

export const KEYBOARD_BINDINGS: KeyBinding[] = [
  { code: 'KeyA', label: 'A', semitoneOffset: 0 }, // C
  { code: 'KeyW', label: 'W', semitoneOffset: 1 }, // C#
  { code: 'KeyS', label: 'S', semitoneOffset: 2 }, // D
  { code: 'KeyE', label: 'E', semitoneOffset: 3 }, // D#
  { code: 'KeyD', label: 'D', semitoneOffset: 4 }, // E
  { code: 'KeyF', label: 'F', semitoneOffset: 5 }, // F
  { code: 'KeyT', label: 'T', semitoneOffset: 6 }, // F#
  { code: 'KeyG', label: 'G', semitoneOffset: 7 }, // G
  { code: 'KeyY', label: 'Y', semitoneOffset: 8 }, // G#
  { code: 'KeyH', label: 'H', semitoneOffset: 9 }, // A
  { code: 'KeyU', label: 'U', semitoneOffset: 10 }, // A#
  { code: 'KeyJ', label: 'J', semitoneOffset: 11 }, // B
  { code: 'KeyK', label: 'K', semitoneOffset: 12 }, // C+1
  { code: 'KeyO', label: 'O', semitoneOffset: 13 }, // C#+1
  { code: 'KeyL', label: 'L', semitoneOffset: 14 }, // D+1
  { code: 'KeyP', label: 'P', semitoneOffset: 15 }, // D#+1
  { code: 'Semicolon', label: ';', semitoneOffset: 16 }, // E+1
  { code: 'Quote', label: "'", semitoneOffset: 17 }, // F+1
];

export const CODE_TO_SEMITONE = new Map<string, number>(
  KEYBOARD_BINDINGS.map((b) => [b.code, b.semitoneOffset]),
);

export const MIN_OCTAVE = 1; // C1 (MIDI 24)
export const MAX_OCTAVE = 6; // C6 (MIDI 84)
export const DEFAULT_OCTAVE = 4; // Middle C (C4, MIDI 60)

export function clampOctave(octave: number): number {
  return Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE, Math.round(octave)));
}

export function keyCodeToMidi(code: string, baseOctave: number): number | null {
  const offset = CODE_TO_SEMITONE.get(code);
  if (offset === undefined) return null;
  const baseMidi = (clampOctave(baseOctave) + 1) * 12; // C4 = 60
  const midi = baseMidi + offset;
  if (midi < MIDI_MIN || midi > MIDI_MAX) return null;
  return midi;
}

export function getMidiToKeyLabelMap(baseOctave: number): Map<number, string> {
  const map = new Map<number, string>();
  const baseMidi = (clampOctave(baseOctave) + 1) * 12;
  for (const binding of KEYBOARD_BINDINGS) {
    const midi = baseMidi + binding.semitoneOffset;
    if (midi >= MIDI_MIN && midi <= MIDI_MAX) {
      map.set(midi, binding.label);
    }
  }
  return map;
}

/**
 * Velocity sensitivity based on vertical click/touch position on a key.
 * Clicking near the fallboard (ratio 0) produces a soft pianissimo (~0.32).
 * Clicking near the front lip (ratio 1) produces a strong fortissimo (~0.98).
 */
export function calculateKeyVelocity(verticalRatio: number, softPedalActive = false): number {
  const clamped = Math.max(0, Math.min(1, verticalRatio));
  // Smooth acoustic curve leaning slightly expressive
  const baseVelocity = 0.32 + Math.pow(clamped, 0.85) * 0.66;
  const effective = softPedalActive ? baseVelocity * 0.62 : baseVelocity;
  return Math.round(Math.max(0.15, Math.min(1, effective)) * 100) / 100;
}

/**
 * Pure acoustic piano voice and pedal state machine.
 * Correctly models:
 * - Damper (Sustain) pedal: holds all currently sounding & newly played notes until released.
 * - Sostenuto pedal: captures ONLY the keys physically held at the instant the pedal goes down,
 *   letting newly played notes release normally while captured notes remain ringing.
 * - Soft (Una Corda) pedal: tracked in state for dynamic velocity scaling and tone darkening.
 */
export interface VoiceEngineState {
  physicallyHeld: Set<number>;
  damperSustained: Set<number>;
  sostenutoCaptured: Set<number>;
  pedals: PedalState;
}

export function createInitialVoiceState(): VoiceEngineState {
  return {
    physicallyHeld: new Set(),
    damperSustained: new Set(),
    sostenutoCaptured: new Set(),
    pedals: {
      soft: false,
      sostenuto: false,
      sustain: false,
    },
  };
}

export function getActiveSoundingNotes(state: VoiceEngineState): Set<number> {
  const result = new Set<number>();
  state.physicallyHeld.forEach((m) => result.add(m));
  state.damperSustained.forEach((m) => result.add(m));
  state.sostenutoCaptured.forEach((m) => result.add(m));
  return result;
}

export function applyNoteOn(
  state: VoiceEngineState,
  midi: number,
  velocity: number,
): { nextState: VoiceEngineState; triggerMidi: number; effectiveVelocity: number; retrigger: boolean } {
  const wasSounding =
    state.physicallyHeld.has(midi) ||
    state.damperSustained.has(midi) ||
    state.sostenutoCaptured.has(midi);

  const nextState: VoiceEngineState = {
    physicallyHeld: new Set(state.physicallyHeld),
    damperSustained: new Set(state.damperSustained),
    sostenutoCaptured: new Set(state.sostenutoCaptured),
    pedals: { ...state.pedals },
  };

  nextState.physicallyHeld.add(midi);
  nextState.damperSustained.delete(midi);
  // Note: If a sostenuto-captured note is re-struck, it remains in sostenutoCaptured
  // so lifting the finger after re-striking keeps it sustained until sostenuto releases.

  const clampedVel = Math.max(0.05, Math.min(1, velocity));
  const effectiveVelocity = state.pedals.soft ? Math.max(0.1, clampedVel * 0.62) : clampedVel;

  return {
    nextState,
    triggerMidi: midi,
    effectiveVelocity: Math.round(effectiveVelocity * 1000) / 1000,
    retrigger: wasSounding,
  };
}

export function applyNoteOff(
  state: VoiceEngineState,
  midi: number,
): { nextState: VoiceEngineState; releaseMidis: number[] } {
  const nextState: VoiceEngineState = {
    physicallyHeld: new Set(state.physicallyHeld),
    damperSustained: new Set(state.damperSustained),
    sostenutoCaptured: new Set(state.sostenutoCaptured),
    pedals: { ...state.pedals },
  };

  nextState.physicallyHeld.delete(midi);

  const releaseMidis: number[] = [];
  if (state.pedals.sustain) {
    nextState.damperSustained.add(midi);
  } else if (nextState.sostenutoCaptured.has(midi)) {
    // Held open by sostenuto pedal
  } else {
    releaseMidis.push(midi);
  }

  return { nextState, releaseMidis };
}

export function applyPedalChange(
  state: VoiceEngineState,
  pedal: PedalType,
  pressed: boolean,
): { nextState: VoiceEngineState; releaseMidis: number[] } {
  const nextState: VoiceEngineState = {
    physicallyHeld: new Set(state.physicallyHeld),
    damperSustained: new Set(state.damperSustained),
    sostenutoCaptured: new Set(state.sostenutoCaptured),
    pedals: { ...state.pedals, [pedal]: pressed },
  };

  const releaseMidis: number[] = [];

  if (pedal === 'sustain') {
    if (pressed && !state.pedals.sustain) {
      // Pressing sustain captures any keys held doesn't hurt; releases happen on keyUp
    } else if (!pressed && state.pedals.sustain) {
      // Release every damper-sustained note not currently held physically or by sostenuto
      nextState.damperSustained.forEach((midi) => {
        if (!nextState.physicallyHeld.has(midi) && !nextState.sostenutoCaptured.has(midi)) {
          releaseMidis.push(midi);
        }
      });
      nextState.damperSustained.clear();
    }
  } else if (pedal === 'sostenuto') {
    if (pressed && !state.pedals.sostenuto) {
      // Capture ONLY the notes currently physically held at this instant
      nextState.sostenutoCaptured = new Set(state.physicallyHeld);
    } else if (!pressed && state.pedals.sostenuto) {
      // Release sostenuto-captured notes that aren't physically held or damper-sustained
      nextState.sostenutoCaptured.forEach((midi) => {
        if (nextState.physicallyHeld.has(midi)) return;
        if (nextState.pedals.sustain) {
          nextState.damperSustained.add(midi);
        } else if (!nextState.damperSustained.has(midi)) {
          releaseMidis.push(midi);
        }
      });
      nextState.sostenutoCaptured.clear();
    }
  }

  return { nextState, releaseMidis };
}
