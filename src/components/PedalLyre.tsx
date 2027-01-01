import { Lock, Unlock } from 'lucide-react';
import type { PedalState, PedalType } from '../types/piano';

interface PedalLyreProps {
  pedals: PedalState;
  lockedPedals: PedalState;
  onPedalChange: (pedal: PedalType, pressed: boolean) => void;
  onToggleLock: (pedal: PedalType) => void;
}

const PEDAL_META: Array<{ id: PedalType; label: string; sub: string; shortcut: string }> = [
  { id: 'soft', label: 'Soft', sub: 'Una Corda', shortcut: 'Shift' },
  { id: 'sostenuto', label: 'Sostenuto', sub: 'Hold Chords', shortcut: '`' },
  { id: 'sustain', label: 'Sustain', sub: 'Damper', shortcut: 'Space' },
];

export function PedalLyre({ pedals, lockedPedals, onPedalChange, onToggleLock }: PedalLyreProps) {
  return (
    <div className="relative mx-auto flex flex-col items-center">
      {/* Three brass lyre rods rising into the underside of the keybed */}
      <div className="relative flex h-6 w-[240px] items-stretch justify-between px-10 pointer-events-none" aria-hidden="true">
        <div className="piano-wood-dark absolute inset-y-0 left-3 w-3 rounded-b border-x border-[#3f291b]/50 shadow-lg" />
        <div className="piano-wood-dark absolute inset-y-0 right-3 w-3 rounded-b border-x border-[#3f291b]/50 shadow-lg" />
        <div className="brass-rod h-full w-1.5 shadow" />
        <div className="brass-rod h-full w-1.5 shadow" />
        <div className="brass-rod h-full w-1.5 shadow" />
      </div>

      {/* Wooden Pedal Box Housing */}
      <div className="piano-wood-dark relative flex items-start justify-center gap-6 sm:gap-9 rounded-xl border border-[#4f3422]/60 px-6 sm:px-8 pb-3 pt-2.5 shadow-[0_16px_30px_rgba(0,0,0,0.72)]">
        <div className="piano-lacquer-sheen pointer-events-none absolute inset-0 rounded-xl" />

        {PEDAL_META.map((meta) => {
          const isActive = pedals[meta.id] || lockedPedals[meta.id];
          const isLocked = lockedPedals[meta.id];

          return (
            <div key={meta.id} className="relative flex flex-col items-center gap-1">
              {/* Click / hold working brass pedal */}
              <button
                type="button"
                data-pedal={meta.id}
                data-active={isActive ? 'true' : 'false'}
                aria-label={`${meta.label} pedal (${meta.sub}), shortcut ${meta.shortcut}`}
                aria-pressed={isActive}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onPedalChange(meta.id, true);
                }}
                onPointerUp={() => {
                  if (!isLocked) onPedalChange(meta.id, false);
                }}
                onPointerLeave={() => {
                  if (!isLocked && pedals[meta.id]) onPedalChange(meta.id, false);
                }}
                onPointerCancel={() => {
                  if (!isLocked) onPedalChange(meta.id, false);
                }}
                className={`brass-pedal relative h-11 w-9 sm:w-10 rounded-b-full rounded-t-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e5cb84] ${
                  isActive ? 'is-pressed' : ''
                }`}
              >
                <span className="sr-only">{meta.label}</span>
              </button>

              {/* Pedal Label & Hold-Lock Toggle */}
              <div className="flex flex-col items-center text-center">
                <span
                  className={`text-[11px] font-medium tracking-wide transition-colors ${
                    isActive ? 'text-[#f0d693]' : 'text-[#cbbca6]'
                  }`}
                >
                  {meta.label}
                </span>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#8d7d68]">
                  <span className="font-mono">{meta.shortcut}</span>
                  <button
                    type="button"
                    onClick={() => onToggleLock(meta.id)}
                    aria-label={`${isLocked ? 'Unlock' : 'Lock'} ${meta.label} pedal`}
                    aria-pressed={isLocked}
                    title={isLocked ? `Unlock ${meta.label} pedal` : `Lock ${meta.label} pedal down`}
                    className={`rounded p-0.5 transition-colors cursor-pointer ${
                      isLocked
                        ? 'text-[#f0d693] hover:text-[#ffe7a8]'
                        : 'text-[#8d7d68] hover:text-[#e5d8c5]'
                    }`}
                  >
                    {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
