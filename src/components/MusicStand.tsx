import { Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import type { SongDef } from '../types/piano';
import { PIANO_KEY_MAP, detectChordName } from '../utils/pianoLayout';

interface MusicStandProps {
  activeMidis: number[];
  lastVelocity: number;
  learnMode: boolean;
  songs: SongDef[];
  selectedSong: SongDef;
  learnStepIndex: number;
  learnCompleted: boolean;
  isDemoPlaying: boolean;
  onSelectSong: (songId: string) => void;
  onRestartLearn: () => void;
  onSkipLearnStep: () => void;
  onToggleDemo: () => void;
}

/**
 * Convert a MIDI note to a diatonic vertical step relative to C4 (0).
 * C=0, D=1, E=2, F=3, G=4, A=5, B=6 per octave.
 */
const DIATONIC_INDEX: Record<number, number> = {
  0: 0,
  1: 0,
  2: 1,
  3: 1,
  4: 2,
  5: 3,
  6: 3,
  7: 4,
  8: 4,
  9: 5,
  10: 5,
  11: 6,
};

function midiToStaffY(midi: number): number {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const diatonicFromC4 = (octave - 4) * 7 + DIATONIC_INDEX[pc];
  // Middle C (C4 = 0) sits right between treble and bass staves at y = 52
  const y = 52 - diatonicFromC4 * 3.8;
  return Math.max(10, Math.min(94, y));
}

export function MusicStand({
  activeMidis,
  lastVelocity,
  learnMode,
  songs,
  selectedSong,
  learnStepIndex,
  learnCompleted,
  isDemoPlaying,
  onSelectSong,
  onRestartLearn,
  onSkipLearnStep,
  onToggleDemo,
}: MusicStandProps) {
  const sortedActive = [...activeMidis].sort((a, b) => a - b);
  const chordName = detectChordName(sortedActive);
  const activeLabels = sortedActive
    .slice(0, 8)
    .map((m) => PIANO_KEY_MAP.get(m)?.note)
    .filter(Boolean);

  const currentStep = selectedSong.steps[learnStepIndex];
  const upcomingSteps = selectedSong.steps.slice(learnStepIndex, learnStepIndex + 6);
  const progressPct =
    selectedSong.steps.length > 0
      ? Math.round((learnStepIndex / selectedSong.steps.length) * 100)
      : 0;

  return (
    <div className="relative mx-auto w-full max-w-[900px] px-1 sm:px-4 pt-1">
      {/* Tilted brass-trimmed wooden music stand backing */}
      <div
        className="piano-wood-dark relative mx-auto overflow-hidden rounded-t-xl border-x border-t border-[#c9a252]/30 shadow-[0_18px_34px_rgba(0,0,0,0.68)]"
        style={{
          transform: 'perspective(1100px) rotateX(6deg)',
          transformOrigin: 'bottom center',
        }}
      >
        <div className="piano-lacquer-sheen pointer-events-none absolute inset-0" />

        {/* Cream parchment sheet music card resting on the wooden desk */}
        <div className="relative m-2 sm:m-2.5 rounded-lg border border-[#3a2a1c] bg-gradient-to-b from-[#f6efe2] via-[#f0e6d5] to-[#e7dbc5] px-3.5 py-2.5 text-[#221911] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_6px_16px_rgba(0,0,0,0.45)]">
          {!learnMode ? (
            /* Free Play Mode — Live Grand Staff & Active Chord/Note Readout */
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="min-w-[120px]">
                  <p className="text-[11px] font-medium tracking-[0.14em] text-[#7a6349] uppercase">
                    Now Playing
                  </p>
                  <p
                    className="mt-0.5 text-2xl font-semibold leading-tight text-[#1e150d] truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                    data-testid="active-chord-readout"
                  >
                    {chordName ?? (activeLabels.length > 0 ? activeLabels.join(' · ') : 'Awaiting notes')}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#6e5a44] tabular-nums font-mono">
                    <span data-testid="active-notes-readout">
                      {activeLabels.length > 0 ? activeLabels.join(' ') : 'A0 — C8'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Vel {Math.round(lastVelocity * 127)}</span>
                  </div>
                </div>
              </div>

              {/* Compact SVG Grand Staff plotting real active MIDI notes */}
              <div className="relative h-[78px] w-full sm:w-[340px] rounded border border-[#d6c8b2] bg-[#faf5ec]/80 px-2 py-1">
                <svg
                  viewBox="0 0 320 104"
                  className="h-full w-full"
                  aria-label="Live musical staff showing pressed notes"
                >
                  {/* Treble staff lines */}
                  {[16, 24, 32, 40, 48].map((y) => (
                    <line key={`t-${y}`} x1="12" y1={y} x2="308" y2={y} stroke="#b6a68d" strokeWidth="1" />
                  ))}
                  {/* Bass staff lines */}
                  {[60, 68, 76, 84, 92].map((y) => (
                    <line key={`b-${y}`} x1="12" y1={y} x2="308" y2={y} stroke="#b6a68d" strokeWidth="1" />
                  ))}
                  {/* Left grand brace bar */}
                  <line x1="12" y1="16" x2="12" y2="92" stroke="#5b4936" strokeWidth="2.2" />
                  {/* Subtle clef glyphs */}
                  <text x="19" y="44" fontSize="34" fill="#4f3e2b" fontFamily="Georgia, serif">
                    𝄞
                  </text>
                  <text x="20" y="84" fontSize="26" fill="#4f3e2b" fontFamily="Georgia, serif">
                    𝄢
                  </text>
                  {/* Active notes plotted horizontally */}
                  {sortedActive.slice(0, 10).map((midi, idx) => {
                    const y = midiToStaffY(midi);
                    const x = 68 + idx * 24;
                    const info = PIANO_KEY_MAP.get(midi);
                    const isSharp = info?.name.includes('#');
                    const isMiddleC = midi === 60;
                    return (
                      <g key={midi}>
                        {isMiddleC && (
                          <line x1={x - 10} y1={52} x2={x + 10} y2={52} stroke="#5b4936" strokeWidth="1.2" />
                        )}
                        {isSharp && (
                          <text x={x - 13} y={y + 4} fontSize="13" fill="#8b1824" fontWeight="600">
                            ♯
                          </text>
                        )}
                        <ellipse
                          cx={x}
                          cy={y}
                          rx="6.2"
                          ry="4.5"
                          transform={`rotate(-16 ${x} ${y})`}
                          fill="#1d140c"
                        />
                        <text
                          x={x}
                          y="101"
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="#6e5a44"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {info?.note}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          ) : (
            /* Learn Mode Sheet Music Guide */
            <div className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <label htmlFor="learn-song-select" className="sr-only">
                    Choose a song to learn
                  </label>
                  <select
                    id="learn-song-select"
                    value={selectedSong.id}
                    onChange={(e) => onSelectSong(e.target.value)}
                    className="w-full max-w-full sm:w-auto min-w-0 truncate rounded-md border border-[#bcae96] bg-[#fffaf1] px-2.5 py-1 text-sm font-semibold text-[#1e150d] focus:outline-none focus:ring-2 focus:ring-[#b88c38] cursor-pointer"
                  >
                    {songs.map((song) => (
                      <option key={song.id} value={song.id}>
                        {song.title} — {song.composer}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-[#6e5a44] tabular-nums font-mono whitespace-nowrap shrink-0" data-testid="learn-progress-text">
                    {learnCompleted
                      ? 'Completed'
                      : `Step ${learnStepIndex + 1} / ${selectedSong.steps.length}`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleDemo}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#bcae96] bg-[#fffaf1] px-2.5 py-1 text-xs font-medium text-[#221911] hover:bg-[#efe4d0] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isDemoPlaying ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                    {isDemoPlaying ? 'Stop Demo' : 'Hear Demo'}
                  </button>
                  <button
                    type="button"
                    onClick={onSkipLearnStep}
                    disabled={learnCompleted}
                    className="inline-flex items-center gap-1 rounded-md border border-[#bcae96] bg-[#fffaf1] px-2.5 py-1 text-xs font-medium text-[#221911] hover:bg-[#efe4d0] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                    aria-label="Skip to next note"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={onRestartLearn}
                    className="inline-flex items-center gap-1 rounded-md border border-[#bcae96] bg-[#fffaf1] px-2.5 py-1 text-xs font-medium text-[#221911] hover:bg-[#efe4d0] transition-colors whitespace-nowrap cursor-pointer"
                    aria-label="Restart song"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restart
                  </button>
                </div>
              </div>

              {/* Upcoming notes strip */}
              {learnCompleted ? (
                <div className="flex items-center justify-between rounded-md bg-[#e8d9bc] px-3.5 py-2 text-sm text-[#2c1f10]">
                  <span className="font-medium">
                    Bravo — you finished <strong>{selectedSong.title}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={onRestartLearn}
                    className="rounded bg-[#2c1f10] px-3 py-1 text-xs font-medium text-[#f6efe2] hover:bg-[#412f1a] cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {upcomingSteps.map((step, idx) => {
                    const isCurrent = idx === 0;
                    return (
                      <div
                        key={`${learnStepIndex}-${idx}`}
                        className={`flex min-w-[74px] flex-col items-center rounded-md border px-2.5 py-1.5 text-center transition-colors ${
                          isCurrent
                            ? 'border-[#b9821f] bg-[#f8df9c] text-[#231708] shadow-sm'
                            : 'border-[#d6c8b2] bg-[#fbf6ed] text-[#6d5943]'
                        }`}
                      >
                        <span className="font-mono text-sm font-semibold tabular-nums">{step.label}</span>
                        <span className="text-[11px] opacity-80">
                          {step.finger ? `Finger ${step.finger}` : `${step.durationBeats} beat`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Thin brass progress track */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#dcd0ba]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#a87b22] to-[#d9a83c] transition-[width] duration-200"
                  style={{ width: `${learnCompleted ? 100 : progressPct}%` }}
                />
              </div>

              {!learnCompleted && currentStep && (
                <p className="text-[11px] text-[#6e5a44]">
                  Play the highlighted gold {currentStep.midis.length > 1 ? 'keys together' : 'key'}{' '}
                  <span className="font-semibold text-[#2a1d0f]">{currentStep.label}</span> on the keyboard below.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Wooden music ledge lip with subtle brass support pins */}
        <div className="flex h-3 items-center justify-center bg-[#0d0704] border-t border-[#c9a252]/40">
          <div className="brass-trim h-[2px] w-full opacity-55" />
        </div>
      </div>
    </div>
  );
}
