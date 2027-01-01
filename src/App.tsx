import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, RotateCcw } from 'lucide-react';
import { pianoEngine } from './audio/pianoEngine';
import { ControlConsole } from './components/ControlConsole';
import { MusicStand } from './components/MusicStand';
import { PedalLyre } from './components/PedalLyre';
import { PianoKeyboard } from './components/PianoKeyboard';
import { SampleLoaderOverlay } from './components/SampleLoaderOverlay';
import type {
  InstrumentMode,
  KeyLabelMode,
  PedalState,
  PedalType,
  RecordedEvent,
  SampleLoadState,
  SavedTake,
} from './types/piano';
import { INSTRUMENT_PRESETS } from './utils/pianoLayout';
import {
  DEFAULT_OCTAVE,
  applyNoteOff,
  applyNoteOn,
  applyPedalChange,
  clampOctave,
  createInitialVoiceState,
  getActiveSoundingNotes,
  getMidiToKeyLabelMap,
  keyCodeToMidi,
} from './utils/pianoState';
import { LEARN_SONGS, evaluateLearnStep } from './utils/songs';

const STORAGE_TAKES_KEY = 'atelier_grand_saved_takes_v1';
const CONCERT_BACKDROP_SRC = '/src/assets/images/concert_stage_backdrop_1798829888106.jpg';

function loadSavedTakes(): SavedTake[] {
  try {
    const raw = localStorage.getItem(STORAGE_TAKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  // Sample loading & error state
  const [loadState, setLoadState] = useState<SampleLoadState>({
    status: 'loading',
    loaded: 0,
    total: 30,
    failedNotes: [],
    usingFallbackSynth: false,
  });
  const [loaderDismissed, setLoaderDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [backdropFailed, setBackdropFailed] = useState(false);

  // Instrument settings
  const [mode, setMode] = useState<InstrumentMode>('grand');
  const [volume, setVolume] = useState(0.82);
  const [muted, setMuted] = useState(false);
  const [reverb, setReverb] = useState(0.28);
  const [octave, setOctave] = useState(DEFAULT_OCTAVE);
  const [keyLabelMode, setKeyLabelMode] = useState<KeyLabelMode>('none');
  const [zoomed, setZoomed] = useState(false);

  // Real-time piano voice & pedal UI snapshots
  const voiceStateRef = useRef(createInitialVoiceState());
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(new Set());
  const [sustainedMidis, setSustainedMidis] = useState<Set<number>>(new Set());
  const [pedals, setPedals] = useState<PedalState>({ soft: false, sostenuto: false, sustain: false });
  const [lockedPedals, setLockedPedals] = useState<PedalState>({
    soft: false,
    sostenuto: false,
    sustain: false,
  });
  const [lastVelocity, setLastVelocity] = useState(0.72);

  // Metronome
  const [metronomeActive, setMetronomeActive] = useState(false);
  const [bpm, setBpm] = useState(100);
  const [currentBeat, setCurrentBeat] = useState(0);
  const beatRef = useRef(0);

  // Learn Mode
  const [learnMode, setLearnMode] = useState(false);
  const [selectedSongId, setSelectedSongId] = useState(LEARN_SONGS[0].id);
  const [learnStepIndex, setLearnStepIndex] = useState(0);
  const [learnCompleted, setLearnCompleted] = useState(false);
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const demoTimersRef = useRef<number[]>([]);

  // Record & Playback
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingBack, setIsPlayingBack] = useState(false);
  const [recordDurationMs, setRecordDurationMs] = useState(0);
  const [recordedEvents, setRecordedEvents] = useState<RecordedEvent[]>([]);
  const [savedTakes, setSavedTakes] = useState<SavedTake[]>(() => loadSavedTakes());
  const recordStartRef = useRef<number>(0);
  const recordBufferRef = useRef<RecordedEvent[]>([]);
  const isRecordingRef = useRef(false);
  const playbackTimersRef = useRef<number[]>([]);

  // MIDI status
  const [midiStatusText, setMidiStatusText] = useState('Awaiting device');

  // Keep refs for event listeners
  const octaveRef = useRef(octave);
  octaveRef.current = octave;
  const learnRef = useRef({ learnMode, selectedSongId, learnStepIndex, learnCompleted });
  learnRef.current = { learnMode, selectedSongId, learnStepIndex, learnCompleted };
  const lockedPedalsRef = useRef(lockedPedals);
  lockedPedalsRef.current = lockedPedals;
  const activeKeyCodesRef = useRef<Map<string, number>>(new Map());

  const selectedSong = useMemo(
    () => LEARN_SONGS.find((s) => s.id === selectedSongId) ?? LEARN_SONGS[0],
    [selectedSongId],
  );

  const midiToKeyLabel = useMemo(() => getMidiToKeyLabelMap(octave), [octave]);

  const learnTargetMidis = useMemo(() => {
    if (!learnMode || learnCompleted) return new Set<number>();
    const step = selectedSong.steps[learnStepIndex];
    return new Set(step ? step.midis : []);
  }, [learnMode, learnCompleted, selectedSong, learnStepIndex]);

  const activeSoundingArray = useMemo(() => {
    const merged = new Set<number>();
    pressedMidis.forEach((m) => merged.add(m));
    sustainedMidis.forEach((m) => merged.add(m));
    return Array.from(merged);
  }, [pressedMidis, sustainedMidis]);

  const syncVoiceUi = useCallback(() => {
    const st = voiceStateRef.current;
    setPressedMidis(new Set(st.physicallyHeld));
    const heldByPedal = new Set<number>();
    st.damperSustained.forEach((m) => heldByPedal.add(m));
    st.sostenutoCaptured.forEach((m) => heldByPedal.add(m));
    setSustainedMidis(heldByPedal);
    setPedals({ ...st.pedals });
  }, []);

  // Core Note On / Off / Pedal handlers
  const triggerNoteOn = useCallback(
    (midi: number, velocity: number, record = true) => {
      const { nextState, effectiveVelocity, retrigger } = applyNoteOn(
        voiceStateRef.current,
        midi,
        velocity,
      );
      voiceStateRef.current = nextState;
      pianoEngine.noteOn(midi, effectiveVelocity, retrigger);
      setLastVelocity(effectiveVelocity);
      syncVoiceUi();

      if (record && isRecordingRef.current) {
        recordBufferRef.current.push({
          type: 'noteOn',
          timeMs: performance.now() - recordStartRef.current,
          midi,
          velocity: effectiveVelocity,
        });
      }

      // Check Learn Mode step advance
      const learn = learnRef.current;
      if (learn.learnMode && !learn.learnCompleted) {
        const song = LEARN_SONGS.find((s) => s.id === learn.selectedSongId) ?? LEARN_SONGS[0];
        const step = song.steps[learn.learnStepIndex];
        if (step && evaluateLearnStep(step.midis, nextState.physicallyHeld, midi)) {
          if (learn.learnStepIndex + 1 >= song.steps.length) {
            setLearnCompleted(true);
          } else {
            setLearnStepIndex((prev) => prev + 1);
          }
        }
      }
    },
    [syncVoiceUi],
  );

  const triggerNoteOff = useCallback(
    (midi: number, record = true) => {
      const { nextState, releaseMidis } = applyNoteOff(voiceStateRef.current, midi);
      voiceStateRef.current = nextState;
      for (const m of releaseMidis) {
        pianoEngine.noteOff(m);
      }
      syncVoiceUi();

      if (record && isRecordingRef.current) {
        recordBufferRef.current.push({
          type: 'noteOff',
          timeMs: performance.now() - recordStartRef.current,
          midi,
        });
      }
    },
    [syncVoiceUi],
  );

  const triggerPedalChange = useCallback(
    (pedal: PedalType, pressed: boolean, record = true) => {
      const { nextState, releaseMidis } = applyPedalChange(
        voiceStateRef.current,
        pedal,
        pressed,
      );
      voiceStateRef.current = nextState;
      if (pedal === 'soft') {
        pianoEngine.setSoftPedal(pressed);
      }
      for (const m of releaseMidis) {
        pianoEngine.noteOff(m);
      }
      syncVoiceUi();

      if (record && isRecordingRef.current) {
        recordBufferRef.current.push({
          type: 'pedal',
          timeMs: performance.now() - recordStartRef.current,
          pedal,
          pressed,
        });
      }
    },
    [syncVoiceUi],
  );

  const togglePedalLock = useCallback(
    (pedal: PedalType) => {
      setLockedPedals((prev) => {
        const nextLocked = !prev[pedal];
        triggerPedalChange(pedal, nextLocked);
        return { ...prev, [pedal]: nextLocked };
      });
    },
    [triggerPedalChange],
  );

  // Subscribe to sample loader and start fetching Salamander samples immediately
  useEffect(() => {
    const unsub = pianoEngine.subscribeLoadState(setLoadState);
    void pianoEngine.loadSamples();
    return () => {
      unsub();
    };
  }, []);

  // Keep engine parameters in sync
  useEffect(() => {
    pianoEngine.setMode(mode);
  }, [mode]);

  useEffect(() => {
    pianoEngine.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  useEffect(() => {
    pianoEngine.setReverbMix(reverb);
  }, [reverb]);

  // Metronome scheduler
  useEffect(() => {
    if (!metronomeActive) {
      setCurrentBeat(0);
      beatRef.current = 0;
      return;
    }
    const intervalMs = 60000 / Math.max(40, Math.min(220, bpm));
    const tick = () => {
      const b = beatRef.current;
      setCurrentBeat(b);
      pianoEngine.playMetronomeClick(b === 0);
      beatRef.current = (b + 1) % 4;
    };
    tick();
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [metronomeActive, bpm]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordDurationMs(performance.now() - recordStartRef.current);
      setRecordedEvents([...recordBufferRef.current]);
    }, 100);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Persist saved takes in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TAKES_KEY, JSON.stringify(savedTakes));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedTakes]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      demoTimersRef.current.forEach((t) => window.clearTimeout(t));
      playbackTimersRef.current.forEach((t) => window.clearTimeout(t));
      pianoEngine.releaseAll();
    };
  }, []);

  // Computer Keyboard Support (with e.code, Octave Z/X, Space sustain, Shift soft, Backquote sostenuto)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) triggerPedalChange('sustain', true);
        return;
      }

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!e.repeat) triggerPedalChange('soft', true);
        return;
      }

      if (e.code === 'Backquote') {
        if (!e.repeat) triggerPedalChange('sostenuto', true);
        return;
      }

      if (e.code === 'KeyZ' && !e.repeat) {
        setOctave((prev) => clampOctave(prev - 1));
        return;
      }
      if (e.code === 'KeyX' && !e.repeat) {
        setOctave((prev) => clampOctave(prev + 1));
        return;
      }

      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const midi = keyCodeToMidi(e.code, octaveRef.current);
      if (midi !== null) {
        e.preventDefault();
        activeKeyCodesRef.current.set(e.code, midi);
        triggerNoteOn(midi, 0.78);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (!lockedPedalsRef.current.sustain) triggerPedalChange('sustain', false);
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!lockedPedalsRef.current.soft) triggerPedalChange('soft', false);
        return;
      }
      if (e.code === 'Backquote') {
        if (!lockedPedalsRef.current.sostenuto) triggerPedalChange('sostenuto', false);
        return;
      }

      const activeMidi = activeKeyCodesRef.current.get(e.code);
      if (activeMidi !== undefined) {
        activeKeyCodesRef.current.delete(e.code);
        triggerNoteOff(activeMidi);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [triggerNoteOn, triggerNoteOff, triggerPedalChange]);

  // Real Web MIDI API integration
  useEffect(() => {
    const nav = navigator as Navigator & {
      requestMIDIAccess?: () => Promise<MIDIAccess>;
    };
    if (!nav.requestMIDIAccess) {
      setMidiStatusText('Not supported in this browser');
      return;
    }

    let midiAccess: MIDIAccess | null = null;

    const handleMidiMessage = (msg: MIDIMessageEvent) => {
      const data = msg.data;
      if (!data || data.length < 2) return;
      const status = data[0] & 0xf0;
      const d1 = data[1];
      const d2 = data[2] ?? 0;

      if (status === 0x90 && d2 > 0) {
        triggerNoteOn(d1, d2 / 127);
      } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
        triggerNoteOff(d1);
      } else if (status === 0xb0) {
        if (d1 === 64) triggerPedalChange('sustain', d2 >= 64);
        else if (d1 === 66) triggerPedalChange('sostenuto', d2 >= 64);
        else if (d1 === 67) triggerPedalChange('soft', d2 >= 64);
      }
    };

    const refreshDevices = () => {
      if (!midiAccess) return;
      const inputs = Array.from(midiAccess.inputs.values());
      inputs.forEach((input) => {
        input.onmidimessage = handleMidiMessage;
      });
      if (inputs.length === 0) {
        setMidiStatusText('No MIDI keyboard connected');
      } else {
        setMidiStatusText(inputs[0].name || 'MIDI keyboard connected');
      }
    };

    nav
      .requestMIDIAccess()
      .then((access) => {
        midiAccess = access;
        refreshDevices();
        access.onstatechange = refreshDevices;
      })
      .catch(() => {
        setMidiStatusText('MIDI access unavailable');
      });

    return () => {
      if (midiAccess) {
        midiAccess.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
        midiAccess.onstatechange = null;
      }
    };
  }, [triggerNoteOn, triggerNoteOff, triggerPedalChange]);

  // Mode switching with preset reverb calibration
  const handleModeChange = (nextMode: InstrumentMode) => {
    pianoEngine.releaseAll();
    voiceStateRef.current = createInitialVoiceState();
    syncVoiceUi();
    setMode(nextMode);
    const preset = INSTRUMENT_PRESETS.find((p) => p.id === nextMode);
    if (preset) setReverb(preset.defaultReverb);
  };

  // Stop Demo playback helper
  const stopDemo = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    setIsDemoPlaying(false);
    pianoEngine.releaseAll();
    voiceStateRef.current = createInitialVoiceState();
    syncVoiceUi();
  }, [syncVoiceUi]);

  // Play Learn Mode Demo song
  const handleToggleDemo = () => {
    if (isDemoPlaying) {
      stopDemo();
      return;
    }
    void pianoEngine.unlockAudio();
    setIsDemoPlaying(true);
    const msPerBeat = 60000 / selectedSong.bpm;
    let cursor = 0;

    selectedSong.steps.forEach((step) => {
      const durationMs = Math.max(180, step.durationBeats * msPerBeat);
      const onTimer = window.setTimeout(() => {
        step.midis.forEach((m) => triggerNoteOn(m, 0.72, false));
      }, cursor);
      const offTimer = window.setTimeout(() => {
        step.midis.forEach((m) => triggerNoteOff(m, false));
      }, cursor + durationMs * 0.86);
      demoTimersRef.current.push(onTimer, offTimer);
      cursor += durationMs;
    });

    const endTimer = window.setTimeout(() => {
      setIsDemoPlaying(false);
    }, cursor + 220);
    demoTimersRef.current.push(endTimer);
  };

  // Record / Stop
  const handleToggleRecord = () => {
    void pianoEngine.unlockAudio();
    if (isRecording) {
      isRecordingRef.current = false;
      setIsRecording(false);
      const elapsed = performance.now() - recordStartRef.current;
      setRecordDurationMs(elapsed);
      setRecordedEvents([...recordBufferRef.current]);
    } else {
      stopDemo();
      recordBufferRef.current = [];
      setRecordedEvents([]);
      setRecordDurationMs(0);
      recordStartRef.current = performance.now();
      isRecordingRef.current = true;
      setIsRecording(true);
    }
  };

  const stopPlayback = useCallback(() => {
    playbackTimersRef.current.forEach((id) => window.clearTimeout(id));
    playbackTimersRef.current = [];
    setIsPlayingBack(false);
    pianoEngine.releaseAll();
    voiceStateRef.current = createInitialVoiceState();
    syncVoiceUi();
  }, [syncVoiceUi]);

  const playEvents = useCallback(
    (events: RecordedEvent[]) => {
      if (events.length === 0) return;
      void pianoEngine.unlockAudio();
      stopPlayback();
      setIsPlayingBack(true);

      let maxTime = 0;
      for (const ev of events) {
        if (ev.timeMs > maxTime) maxTime = ev.timeMs;
        const t = window.setTimeout(() => {
          if (ev.type === 'noteOn') {
            triggerNoteOn(ev.midi, ev.velocity, false);
          } else if (ev.type === 'noteOff') {
            triggerNoteOff(ev.midi, false);
          } else if (ev.type === 'pedal') {
            triggerPedalChange(ev.pedal, ev.pressed, false);
          }
        }, ev.timeMs);
        playbackTimersRef.current.push(t);
      }

      const endTimer = window.setTimeout(() => {
        setIsPlayingBack(false);
      }, maxTime + 450);
      playbackTimersRef.current.push(endTimer);
    },
    [stopPlayback, triggerNoteOn, triggerNoteOff, triggerPedalChange],
  );

  const handleTogglePlayback = () => {
    if (isPlayingBack) {
      stopPlayback();
    } else {
      playEvents(recordedEvents);
    }
  };

  const handleSaveTake = () => {
    const noteCount = recordedEvents.filter((e) => e.type === 'noteOn').length;
    if (noteCount === 0) return;
    const take: SavedTake = {
      id: `take-${Date.now()}`,
      name: `Take ${savedTakes.length + 1} (${mode})`,
      createdAt: new Date().toISOString(),
      durationMs: recordDurationMs,
      noteCount,
      mode,
      events: recordedEvents,
    };
    setSavedTakes((prev) => [take, ...prev]);
  };

  const handleClearRecording = () => {
    stopPlayback();
    recordBufferRef.current = [];
    setRecordedEvents([]);
    setRecordDurationMs(0);
  };

  const recordedNoteCount = useMemo(
    () => recordedEvents.filter((e) => e.type === 'noteOn').length,
    [recordedEvents],
  );

  const activeNoteCount = getActiveSoundingNotes(voiceStateRef.current).size;
  const activePreset = INSTRUMENT_PRESETS.find((p) => p.id === mode) ?? INSTRUMENT_PRESETS[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#120e0b] text-[#f3ece2]">
      {/* Concert Recital Room Background */}
      <div className="pointer-events-none fixed inset-0 z-0">
        {!backdropFailed ? (
          <img
            src={CONCERT_BACKDROP_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="h-full w-full object-cover opacity-50"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top,#332215_0%,#150e09_60%,#0c0806_100%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#120e0b]/40 via-[#120e0b]/72 to-[#0b0806]/96" />
      </div>

      {/* Sample Loading Bar / Error Modal */}
      <SampleLoaderOverlay
        loadState={loadState}
        dismissed={loaderDismissed}
        onRetry={() => {
          void pianoEngine.loadSamples();
        }}
        onUseFallback={() => {
          pianoEngine.enableFallbackSynth();
          void pianoEngine.unlockAudio();
          setLoaderDismissed(true);
        }}
        onStartPlaying={() => {
          void pianoEngine.unlockAudio();
          setLoaderDismissed(true);
        }}
      />

      {/* Main Application Shell */}
      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Clean Minimal Top Bar (3-zone contract) */}
        <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 py-2.5 border-b border-[#3a2a1e]/65">
          <span
            className="text-2xl font-semibold tracking-tight text-[#f4ecdf] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Atelier Grand
          </span>

          <div className="hidden md:flex items-center gap-3 text-xs text-[#b8a995]">
            <span>{activePreset.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">88 Keys (A0–C8)</span>
            {activeNoteCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#e8cf8e]">
                  {activeNoteCount} sounding
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              stopDemo();
              setLearnMode((prev) => !prev);
            }}
            aria-pressed={learnMode}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              learnMode
                ? 'bg-[#c9a252] text-[#17110a] hover:bg-[#dbb768]'
                : 'border border-[#c9a252]/45 bg-[#1e1610]/85 text-[#f3ece2] hover:bg-[#2a1f16]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            {learnMode ? 'Exit Learn Mode' : 'Learn Mode'}
          </button>
        </header>

        {/* Honest Inline Sample Load Error / Fallback Banner */}
        {(loadState.status === 'error' ||
          loadState.status === 'partial' ||
          loadState.usingFallbackSynth) &&
          loaderDismissed && (
            <div className="mx-auto mt-3 w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-950/55 px-4 py-2.5 text-xs text-amber-100"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    {loadState.usingFallbackSynth
                      ? 'Playing with built-in synthesized piano while real Salamander samples are unavailable.'
                      : loadState.message}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void pianoEngine.loadSamples();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-900/40 px-3 py-1 text-xs font-medium text-amber-100 hover:bg-amber-800/50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry Samples
                </button>
              </div>
            </div>
          )}

        {/* Main Grand Piano Stage */}
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-3 sm:px-6 lg:px-8 pb-4 pt-1">
          {/* Music Stand positioned above the fallboard */}
          <MusicStand
            activeMidis={activeSoundingArray}
            lastVelocity={lastVelocity}
            learnMode={learnMode}
            songs={LEARN_SONGS}
            selectedSong={selectedSong}
            learnStepIndex={learnStepIndex}
            learnCompleted={learnCompleted}
            isDemoPlaying={isDemoPlaying}
            onSelectSong={(id) => {
              stopDemo();
              setSelectedSongId(id);
              setLearnStepIndex(0);
              setLearnCompleted(false);
            }}
            onRestartLearn={() => {
              stopDemo();
              setLearnStepIndex(0);
              setLearnCompleted(false);
            }}
            onSkipLearnStep={() => {
              if (learnStepIndex + 1 >= selectedSong.steps.length) {
                setLearnCompleted(true);
              } else {
                setLearnStepIndex((prev) => prev + 1);
              }
            }}
            onToggleDemo={handleToggleDemo}
          />

          {/* 3D Glossy Grand Piano Keybed & 88 Accurately Sized Keys */}
          <PianoKeyboard
            pressedMidis={pressedMidis}
            sustainedMidis={sustainedMidis}
            learnTargetMidis={learnTargetMidis}
            keyLabelMode={keyLabelMode}
            midiToKeyLabel={midiToKeyLabel}
            softPedalActive={pedals.soft}
            zoomed={zoomed}
            onKeyDown={(midi, vel) => triggerNoteOn(midi, vel)}
            onKeyUp={(midi) => triggerNoteOff(midi)}
          />

          {/* Brass Pedal Lyre beneath the Keybed */}
          <PedalLyre
            pedals={pedals}
            lockedPedals={lockedPedals}
            onPedalChange={(pedal, pressed) => triggerPedalChange(pedal, pressed)}
            onToggleLock={togglePedalLock}
          />

          {/* Instrument Mode & Studio Controls Console */}
          <ControlConsole
            mode={mode}
            onModeChange={handleModeChange}
            volume={volume}
            muted={muted}
            onVolumeChange={(val) => {
              setMuted(false);
              setVolume(val);
            }}
            onToggleMute={() => setMuted((prev) => !prev)}
            reverb={reverb}
            onReverbChange={setReverb}
            metronomeActive={metronomeActive}
            bpm={bpm}
            currentBeat={currentBeat}
            onToggleMetronome={() => {
              void pianoEngine.unlockAudio();
              setMetronomeActive((prev) => !prev);
            }}
            onBpmChange={setBpm}
            octave={octave}
            onOctaveChange={(delta) => setOctave((prev) => clampOctave(prev + delta))}
            keyLabelMode={keyLabelMode}
            onKeyLabelModeChange={setKeyLabelMode}
            zoomed={zoomed}
            onToggleZoom={() => setZoomed((prev) => !prev)}
            isRecording={isRecording}
            isPlayingBack={isPlayingBack}
            recordDurationMs={recordDurationMs}
            recordedNoteCount={recordedNoteCount}
            hasRecording={recordedEvents.length > 0}
            onToggleRecord={handleToggleRecord}
            onTogglePlayback={handleTogglePlayback}
            onClearRecording={handleClearRecording}
            onSaveTake={handleSaveTake}
            savedTakes={savedTakes}
            onPlayTake={(take) => playEvents(take.events)}
            onDeleteTake={(id) => setSavedTakes((prev) => prev.filter((t) => t.id !== id))}
            midiStatusText={midiStatusText}
          />

          {/* Quiet keyboard shortcut hint footer */}
          <footer className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-[#8f7f6a]">
            <span>Play: A–K white keys · W E T Y U O P sharps</span>
            <span aria-hidden="true">·</span>
            <span>Octave: Z / X</span>
            <span aria-hidden="true">·</span>
            <span>Sustain: Space</span>
            <span aria-hidden="true">·</span>
            <span>Soft: Shift</span>
            <span aria-hidden="true">·</span>
            <span>Sostenuto: `</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
