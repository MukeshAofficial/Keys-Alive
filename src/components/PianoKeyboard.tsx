import { useEffect, useRef } from 'react';
import type { KeyLabelMode } from '../types/piano';
import {
  BLACK_KEYS,
  WHITE_KEY_COUNT,
  WHITE_KEYS,
} from '../utils/pianoLayout';
import { calculateKeyVelocity } from '../utils/pianoState';

interface PianoKeyboardProps {
  pressedMidis: Set<number>;
  sustainedMidis: Set<number>;
  learnTargetMidis: Set<number>;
  keyLabelMode: KeyLabelMode;
  midiToKeyLabel: Map<number, string>;
  softPedalActive: boolean;
  zoomed: boolean;
  onKeyDown: (midi: number, velocity: number) => void;
  onKeyUp: (midi: number) => void;
}

/**
 * Computes normalized vertical strike ratio (0 near felt strip = soft, 1 near front lip = loud).
 */
function getVerticalRatio(el: HTMLElement, clientY: number): number {
  const rect = el.getBoundingClientRect();
  if (rect.height <= 0) return 0.72;
  return Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
}

export function PianoKeyboard({
  pressedMidis,
  sustainedMidis,
  learnTargetMidis,
  keyLabelMode,
  midiToKeyLabel,
  softPedalActive,
  zoomed,
  onKeyDown,
  onKeyUp,
}: PianoKeyboardProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Active pointers tracked per pointerId for true multi-touch + mouse glissando
  const activePointersRef = useRef<Map<number, number>>(new Map());
  const callbacksRef = useRef({ onKeyDown, onKeyUp, softPedalActive });
  callbacksRef.current = { onKeyDown, onKeyUp, softPedalActive };

  // Center keyboard smoothly around Middle C (C4) whenever scrolling becomes active or resized
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    let lastOverflow = false;
    const centerOnMiddleC = () => {
      const hasOverflow = el.scrollWidth > el.clientWidth + 4;
      if (hasOverflow && !lastOverflow) {
        const targetCenter = el.scrollWidth * 0.45;
        el.scrollLeft = Math.max(0, targetCenter - el.clientWidth / 2);
      }
      lastOverflow = hasOverflow;
    };
    centerOnMiddleC();
    const ro = new ResizeObserver(centerOnMiddleC);
    ro.observe(el);
    return () => ro.disconnect();
  }, [zoomed]);

  // Ensure pointer release always ends active keys even if lifted outside the keybed
  useEffect(() => {
    const handleGlobalPointerUp = (e: PointerEvent) => {
      const midi = activePointersRef.current.get(e.pointerId);
      if (midi !== undefined) {
        activePointersRef.current.delete(e.pointerId);
        callbacksRef.current.onKeyUp(midi);
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerUp);
    };
  }, []);

  const handlePointerDownOnBed = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const keyEl = (e.target as HTMLElement).closest<HTMLElement>('[data-midi]');
    if (!keyEl) return;

    const midi = Number(keyEl.dataset.midi);
    if (Number.isNaN(midi)) return;

    e.preventDefault();
    const ratio = getVerticalRatio(keyEl, e.clientY);
    const velocity = calculateKeyVelocity(ratio, callbacksRef.current.softPedalActive);
    activePointersRef.current.set(e.pointerId, midi);
    callbacksRef.current.onKeyDown(midi, velocity);
  };

  const handlePointerMoveOnBed = (e: React.PointerEvent<HTMLDivElement>) => {
    const prevMidi = activePointersRef.current.get(e.pointerId);
    if (prevMidi === undefined) return;

    const elUnderPointer = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const keyEl = elUnderPointer?.closest<HTMLElement>('[data-midi]') ?? null;

    if (!keyEl) {
      activePointersRef.current.delete(e.pointerId);
      callbacksRef.current.onKeyUp(prevMidi);
      return;
    }

    const nextMidi = Number(keyEl.dataset.midi);
    if (Number.isNaN(nextMidi) || nextMidi === prevMidi) return;

    // Smooth glissando transition between keys
    callbacksRef.current.onKeyUp(prevMidi);
    const ratio = getVerticalRatio(keyEl, e.clientY);
    const velocity = calculateKeyVelocity(ratio, callbacksRef.current.softPedalActive);
    activePointersRef.current.set(e.pointerId, nextMidi);
    callbacksRef.current.onKeyDown(nextMidi, velocity);
  };

  const whiteKeyWidthPct = 100 / WHITE_KEY_COUNT;
  // Minimum pixel width per white key ensures crisp touchable keys on small screens
  const minKeybedWidth = zoomed ? '1950px' : '1248px';

  return (
    <div className="relative mx-auto w-full max-w-[1440px]">
      {/* Main Glossy Grand Piano Keybed Case */}
      <div className="piano-wood-gloss relative overflow-hidden rounded-xl border border-[#4f3422]/60 shadow-[0_24px_50px_rgba(0,0,0,0.78)]">
        {/* Fallboard / Nameboard with gold brass decal */}
        <div className="relative flex h-10 sm:h-11 items-center justify-between px-6 sm:px-10 border-b border-black/80">
          <div className="piano-lacquer-sheen pointer-events-none absolute inset-0" />
          <div className="hidden sm:block text-[11px] tracking-[0.2em] text-[#b99d6a]/70 uppercase">
            Concert Model D
          </div>
          <div
            className="relative mx-auto text-center text-base sm:text-xl font-semibold tracking-[0.2em] text-[#d9b86c] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] select-none"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ATELIER GRAND
          </div>
          <div className="hidden sm:block text-[11px] tracking-[0.2em] text-[#b99d6a]/70 uppercase tabular-nums font-mono">
            A0 — C8
          </div>
        </div>

        {/* Left & Right Sculpted Cheek Blocks + Scrollable 88-Key Bed */}
        <div className="relative flex items-stretch bg-[#0c0704]">
          {/* Left cheek block */}
          <div className="piano-wood-dark hidden md:flex w-6 lg:w-8 shrink-0 flex-col justify-between border-r border-black/80 shadow-[inset_-4px_0_12px_rgba(0,0,0,0.65)]">
            <div className="brass-trim h-[2px] w-full opacity-40" />
            <div className="h-4 bg-gradient-to-b from-transparent to-black/50" />
          </div>

          {/* Scrollable keyboard wrapper */}
          <div
            ref={scrollContainerRef}
            className="piano-scroll relative flex-1 overflow-x-auto overflow-y-hidden pb-1.5 pt-0"
            data-testid="keyboard-scroll-container"
          >
            <div
              className="relative mx-auto select-none"
              style={{
                width: '100%',
                minWidth: minKeybedWidth,
              }}
              onPointerDown={handlePointerDownOnBed}
              onPointerMove={handlePointerMoveOnBed}
              role="group"
              aria-label="88-key grand piano keyboard from A0 to C8"
              data-testid="piano-keyboard"
            >
              {/* Plush Crimson Wool Felt Strip running behind all 88 keys */}
              <div className="piano-felt-strip relative z-20 h-2.5 w-full" aria-hidden="true" />

              {/* Key surface area */}
              <div className="relative h-[168px] sm:h-[180px] lg:h-[186px] w-full bg-[#120b07] px-0 pb-1.5 touch-none">
                {/* 52 White Keys */}
                {WHITE_KEYS.map((key) => {
                  const isPressed = pressedMidis.has(key.midi);
                  const isSustained = sustainedMidis.has(key.midi);
                  const isTarget = learnTargetMidis.has(key.midi);
                  const shortcut = midiToKeyLabel.get(key.midi);

                  const showNoteLabel =
                    keyLabelMode === 'notes' || (keyLabelMode === 'none' && key.name === 'C');
                  const showShortcut = keyLabelMode === 'keys' && shortcut !== undefined;

                  return (
                    <button
                      key={key.midi}
                      type="button"
                      data-midi={key.midi}
                      data-note={key.note}
                      data-pressed={isPressed ? 'true' : 'false'}
                      data-learn-target={isTarget ? 'true' : 'false'}
                      aria-label={`Piano key ${key.note}${shortcut ? ` (keyboard ${shortcut})` : ''}`}
                      aria-pressed={isPressed}
                      className={`piano-key-white absolute top-0 bottom-1.5 rounded-b-[4px] border-r border-[#bab0a0]/75 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a252] cursor-pointer ${
                        isPressed ? 'is-pressed' : ''
                      } ${isSustained ? 'is-sustained' : ''} ${isTarget ? 'is-learn-target' : ''}`}
                      style={{
                        left: `${key.leftUnit * whiteKeyWidthPct}%`,
                        width: `${whiteKeyWidthPct}%`,
                      }}
                    >
                      {/* Middle C subtle brass marker dot */}
                      {key.isMiddleC && !isTarget && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-6 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#c9a252]/75"
                        />
                      )}

                      {/* Learn mode glowing gold guide indicator */}
                      {isTarget && (
                        <span
                          aria-hidden="true"
                          className="key-guide-dot pointer-events-none absolute bottom-6 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#a86d0a] ring-2 ring-[#ffe38e]"
                        />
                      )}

                      {/* Optional key / note label */}
                      {(showNoteLabel || showShortcut) && (
                        <span
                          className={`pointer-events-none absolute bottom-1.5 left-0 right-0 text-center font-mono leading-none ${
                            showShortcut
                              ? 'text-[10px] font-semibold text-[#6b4d16]'
                              : key.isMiddleC
                                ? 'text-[9px] font-semibold text-[#8c6821]'
                                : 'text-[8.5px] text-[#6d6253]'
                          }`}
                        >
                          {showShortcut ? shortcut : key.note}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* 36 Black Keys with accurate asymmetric acoustic horizontal offsets */}
                {BLACK_KEYS.map((key) => {
                  const isPressed = pressedMidis.has(key.midi);
                  const isSustained = sustainedMidis.has(key.midi);
                  const isTarget = learnTargetMidis.has(key.midi);
                  const shortcut = midiToKeyLabel.get(key.midi);
                  const showShortcut = keyLabelMode === 'keys' && shortcut !== undefined;
                  const showNoteLabel = keyLabelMode === 'notes';

                  return (
                    <button
                      key={key.midi}
                      type="button"
                      data-midi={key.midi}
                      data-note={key.note}
                      data-pressed={isPressed ? 'true' : 'false'}
                      data-learn-target={isTarget ? 'true' : 'false'}
                      aria-label={`Piano key ${key.note}${shortcut ? ` (keyboard ${shortcut})` : ''}`}
                      aria-pressed={isPressed}
                      className={`piano-key-black absolute top-0 z-10 h-[61%] rounded-b-[3px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a252] cursor-pointer ${
                        isPressed ? 'is-pressed' : ''
                      } ${isSustained ? 'ring-1 ring-[#c9a252]/40' : ''} ${
                        isTarget ? 'is-learn-target' : ''
                      }`}
                      style={{
                        left: `${key.leftUnit * whiteKeyWidthPct}%`,
                        width: `${key.widthUnit * whiteKeyWidthPct}%`,
                      }}
                    >
                      {isTarget && (
                        <span
                          aria-hidden="true"
                          className="key-guide-dot pointer-events-none absolute bottom-5 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#ffe38e]"
                        />
                      )}
                      {(showShortcut || showNoteLabel) && (
                        <span className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center font-mono text-[6.5px] tracking-tighter font-medium text-[#e5d9c4]/90 leading-none">
                          {showShortcut ? shortcut : key.name}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right cheek block */}
          <div className="piano-wood-dark hidden md:flex w-6 lg:w-8 shrink-0 flex-col justify-between border-l border-black/80 shadow-[inset_4px_0_12px_rgba(0,0,0,0.65)]">
            <div className="brass-trim h-[2px] w-full opacity-40" />
            <div className="h-4 bg-gradient-to-b from-transparent to-black/50" />
          </div>
        </div>

        {/* Lower keyslip front trim rail */}
        <div className="piano-wood-dark h-3 w-full border-t border-[#4b311e]/60 shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]" />
      </div>
    </div>
  );
}
