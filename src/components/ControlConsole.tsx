import {
  ChevronLeft,
  ChevronRight,
  Circle,
  Play,
  Save,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  InstrumentMode,
  KeyLabelMode,
  SavedTake,
} from '../types/piano';
import { INSTRUMENT_PRESETS, formatDuration } from '../utils/pianoLayout';

interface ControlConsoleProps {
  mode: InstrumentMode;
  onModeChange: (mode: InstrumentMode) => void;
  volume: number;
  muted: boolean;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  reverb: number;
  onReverbChange: (val: number) => void;
  metronomeActive: boolean;
  bpm: number;
  currentBeat: number;
  onToggleMetronome: () => void;
  onBpmChange: (bpm: number) => void;
  octave: number;
  onOctaveChange: (delta: number) => void;
  keyLabelMode: KeyLabelMode;
  onKeyLabelModeChange: (mode: KeyLabelMode) => void;
  zoomed: boolean;
  onToggleZoom: () => void;
  // Recording
  isRecording: boolean;
  isPlayingBack: boolean;
  recordDurationMs: number;
  recordedNoteCount: number;
  hasRecording: boolean;
  onToggleRecord: () => void;
  onTogglePlayback: () => void;
  onClearRecording: () => void;
  onSaveTake: () => void;
  savedTakes: SavedTake[];
  onPlayTake: (take: SavedTake) => void;
  onDeleteTake: (id: string) => void;
  // MIDI
  midiStatusText: string;
}

export function ControlConsole({
  mode,
  onModeChange,
  volume,
  muted,
  onVolumeChange,
  onToggleMute,
  reverb,
  onReverbChange,
  metronomeActive,
  bpm,
  currentBeat,
  onToggleMetronome,
  onBpmChange,
  octave,
  onOctaveChange,
  keyLabelMode,
  onKeyLabelModeChange,
  zoomed,
  onToggleZoom,
  isRecording,
  isPlayingBack,
  recordDurationMs,
  recordedNoteCount,
  hasRecording,
  onToggleRecord,
  onTogglePlayback,
  onClearRecording,
  onSaveTake,
  savedTakes,
  onPlayTake,
  onDeleteTake,
  midiStatusText,
}: ControlConsoleProps) {
  return (
    <section
      aria-label="Piano controls and studio rack"
      className="mx-auto mt-3 w-full max-w-[1440px] rounded-xl border border-[#3a2a1e] bg-[#18120e]/92 px-4 py-3.5 sm:px-5 shadow-[0_18px_36px_rgba(0,0,0,0.45)] backdrop-blur-sm"
    >
      {/* Row 1: Instrument Modes + Keyboard Helpers */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pb-3 border-b border-[#2c2017]">
        {/* 5 Distinct Instrument Voices */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-[#9f8f7a]">Voice</span>
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#100c09] p-1 border border-[#2a1f16]"
            role="tablist"
            aria-label="Instrument voice modes"
          >
            {INSTRUMENT_PRESETS.map((preset) => {
              const active = preset.id === mode;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onModeChange(preset.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#c9a252] text-[#17110a] shadow-sm'
                      : 'text-[#cbbca6] hover:text-[#f5efe5] hover:bg-[#221912]'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Octave, Labels & Keyboard Zoom */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Octave Shift */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#9f8f7a]">Octave</span>
            <div className="inline-flex items-center rounded-lg border border-[#2f2319] bg-[#110d09]">
              <button
                type="button"
                onClick={() => onOctaveChange(-1)}
                disabled={octave <= 1}
                aria-label="Shift keyboard octave down (Z)"
                className="px-2 py-1.5 text-[#cbbca6] hover:text-[#f5efe5] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span
                className="min-w-[44px] text-center font-mono text-xs font-medium text-[#f3ece2] tabular-nums"
                data-testid="octave-readout"
              >
                C{octave}
              </span>
              <button
                type="button"
                onClick={() => onOctaveChange(1)}
                disabled={octave >= 6}
                aria-label="Shift keyboard octave up (X)"
                className="px-2 py-1.5 text-[#cbbca6] hover:text-[#f5efe5] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Key Labels */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#9f8f7a]">Labels</span>
            <div className="inline-flex items-center gap-0.5 rounded-lg bg-[#100c09] p-0.5 border border-[#2a1f16]">
              {(
                [
                  { id: 'none', label: 'Off' },
                  { id: 'notes', label: 'Notes' },
                  { id: 'keys', label: 'Keys' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onKeyLabelModeChange(item.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    keyLabelMode === item.id
                      ? 'bg-[#2c2117] text-[#f3d997]'
                      : 'text-[#9f8f7a] hover:text-[#e5d8c5]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fit 88 vs Zoomed Key Width */}
          <button
            type="button"
            onClick={onToggleZoom}
            aria-label={zoomed ? 'Fit all 88 keys on screen' : 'Zoom in on keys'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2f2319] bg-[#110d09] px-3 py-1.5 text-xs font-medium text-[#cbbca6] hover:text-[#f5efe5] transition-colors whitespace-nowrap cursor-pointer"
          >
            {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            {zoomed ? 'Fit 88' : 'Wide Keys'}
          </button>
        </div>
      </div>

      {/* Row 2: Sound (Volume, Reverb), Metronome, Record & Playback */}
      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* Acoustics: Volume & Reverb */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="text-[#c9a252] hover:text-[#e5cb84] cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <label htmlFor="volume-slider" className="text-xs font-medium text-[#d8cbb8]">
                Volume
              </label>
            </div>
            <span className="font-mono text-xs text-[#b5a48e] tabular-nums w-9 text-right">
              {muted ? '0%' : `${Math.round(volume * 100)}%`}
            </span>
          </div>
          <input
            id="volume-slider"
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : Math.round(volume * 100)}
            onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2e2219] accent-[#c9a252]"
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <label htmlFor="reverb-slider" className="text-xs font-medium text-[#d8cbb8]">
              Reverb
            </label>
            <span className="font-mono text-xs text-[#b5a48e] tabular-nums w-9 text-right">
              {Math.round(reverb * 100)}%
            </span>
          </div>
          <input
            id="reverb-slider"
            type="range"
            min={0}
            max={100}
            value={Math.round(reverb * 100)}
            onChange={(e) => onReverbChange(Number(e.target.value) / 100)}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2e2219] accent-[#c9a252]"
          />
        </div>

        {/* Metronome */}
        <div className="space-y-3 md:border-l md:border-[#2c2017] md:pl-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleMetronome}
                aria-pressed={metronomeActive}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  metronomeActive
                    ? 'bg-[#c9a252] text-[#17110a]'
                    : 'border border-[#38291d] bg-[#110d09] text-[#e5d8c5] hover:bg-[#221912]'
                }`}
              >
                {metronomeActive ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current" />
                )}
                Metronome
              </button>

              {/* Real 4/4 beat indicators (only light on real active metronome ticks) */}
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[0, 1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-2 rounded-full transition-colors ${
                      metronomeActive && currentBeat === idx
                        ? idx === 0
                          ? 'bg-[#f3d997]'
                          : 'bg-[#c9a252]'
                        : 'bg-[#35291f]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <span className="font-mono text-xs text-[#e5d8c5] tabular-nums">{bpm} BPM</span>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-[#8d7d68] mb-1">
              <label htmlFor="bpm-slider">Tempo</label>
              <span className="font-mono tabular-nums">40 – 220 BPM</span>
            </div>
            <input
              id="bpm-slider"
              type="range"
              min={40}
              max={220}
              value={bpm}
              onChange={(e) => onBpmChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2e2219] accent-[#c9a252]"
            />
          </div>

          <p className="text-[11px] text-[#9b8c78]">
            MIDI Input: <span className="text-[#d9cbb7]">{midiStatusText}</span>
          </p>
        </div>

        {/* Record & Playback */}
        <div className="space-y-3 lg:border-l lg:border-[#2c2017] lg:pl-5 md:col-span-2 lg:col-span-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleRecord}
                disabled={isPlayingBack}
                aria-pressed={isRecording}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-45 cursor-pointer ${
                  isRecording
                    ? 'bg-[#a62633] text-white hover:bg-[#be2e3d]'
                    : 'border border-[#38291d] bg-[#110d09] text-[#f3ece2] hover:bg-[#221912]'
                }`}
              >
                {isRecording ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Circle className="h-3 w-3 fill-[#c43a47] text-[#c43a47]" />
                )}
                {isRecording ? 'Stop Rec' : 'Record'}
              </button>

              <button
                type="button"
                onClick={onTogglePlayback}
                disabled={!hasRecording || isRecording}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38291d] bg-[#110d09] px-3 py-1.5 text-xs font-medium text-[#e5d8c5] hover:bg-[#221912] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                {isPlayingBack ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current" />
                )}
                {isPlayingBack ? 'Stop' : 'Play'}
              </button>

              {hasRecording && !isRecording && (
                <>
                  <button
                    type="button"
                    onClick={onSaveTake}
                    aria-label="Save recorded take"
                    className="rounded-lg border border-[#38291d] bg-[#110d09] p-1.5 text-[#c9a252] hover:bg-[#221912] cursor-pointer"
                    title="Save take"
                  >
                    <Save className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClearRecording}
                    aria-label="Clear current recording"
                    className="rounded-lg border border-[#38291d] bg-[#110d09] p-1.5 text-[#9f8f7a] hover:text-[#e5989b] hover:bg-[#221912] cursor-pointer"
                    title="Clear recording"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>

            <div
              className="flex items-center gap-2 font-mono text-xs text-[#b5a48e] tabular-nums"
              data-testid="recorder-stats"
            >
              <span>{formatDuration(recordDurationMs)}</span>
              <span aria-hidden="true">·</span>
              <span>{recordedNoteCount} notes</span>
            </div>
          </div>

          {/* Saved Takes */}
          {savedTakes.length > 0 ? (
            <div className="max-h-[82px] overflow-y-auto space-y-1 pr-1">
              {savedTakes.map((take) => (
                <div
                  key={take.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-[#2c2017] bg-[#120e0a] px-2.5 py-1.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onPlayTake(take)}
                    className="flex items-center gap-2 truncate text-left text-[#e5d8c5] hover:text-[#f3d997] cursor-pointer"
                  >
                    <Play className="h-3 w-3 shrink-0 fill-current text-[#c9a252]" />
                    <span className="truncate font-medium">{take.name}</span>
                    <span className="font-mono text-[11px] text-[#8d7d68] tabular-nums shrink-0">
                      {formatDuration(take.durationMs)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTake(take.id)}
                    aria-label={`Delete ${take.name}`}
                    className="text-[#7c6c58] hover:text-[#e5989b] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-[#8d7d68]">
              Record a performance to play it back with full timing and pedal motion.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
