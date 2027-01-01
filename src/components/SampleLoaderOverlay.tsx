import { AlertTriangle, RotateCcw, Volume2 } from 'lucide-react';
import type { SampleLoadState } from '../types/piano';

interface SampleLoaderOverlayProps {
  loadState: SampleLoadState;
  dismissed: boolean;
  onRetry: () => void;
  onUseFallback: () => void;
  onStartPlaying: () => void;
}

export function SampleLoaderOverlay({
  loadState,
  dismissed,
  onRetry,
  onUseFallback,
  onStartPlaying,
}: SampleLoaderOverlayProps) {
  if (dismissed) return null;

  const percent = loadState.total > 0 ? Math.round((loadState.loaded / loadState.total) * 100) : 0;
  const isError = loadState.status === 'error';
  const isReady = loadState.status === 'ready' || loadState.status === 'partial';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0907]/82 backdrop-blur-md px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Piano Sample Loader"
    >
      <div className="w-full max-w-md rounded-xl border border-[#c9a252]/30 bg-[#1a130e] p-8 shadow-2xl">
        <div className="text-center">
          <p className="text-xs tracking-[0.24em] text-[#c9a252] uppercase">Atelier Grand</p>
          <h2
            className="mt-2 text-3xl font-semibold tracking-tight text-[#f7f1e7]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isError
              ? 'Samples Unavailable'
              : isReady
                ? 'Ready to Perform'
                : 'Tuning the Concert Grand'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#b9ab98]">
            {isError
              ? loadState.message
              : isReady
                ? loadState.status === 'partial'
                  ? loadState.message
                  : 'Real Salamander Grand Piano recordings across A0 to C8 are loaded and voiced.'
                : 'Loading recorded Salamander Grand Piano samples across all 88 keys.'}
          </p>
        </div>

        {/* Loading Progress Bar */}
        {!isError && (
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-[#cbbda8] tabular-nums font-mono">
              <span>
                {isReady
                  ? `${loadState.loaded - loadState.failedNotes.length} / ${loadState.total} samples ready`
                  : `${loadState.loaded} / ${loadState.total} samples`}
              </span>
              <span>{percent}%</span>
            </div>
            <div
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#2e231a]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label="Piano sample loading progress"
            >
              <div
                className="h-full rounded-full transition-[width] duration-200 ease-out"
                style={{
                  width: `${percent}%`,
                  background: 'linear-gradient(90deg, #9d7830 0%, #e5cb84 55%, #c9a252 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* Partial or Full Error Notice */}
        {(isError || loadState.status === 'partial') && (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-950/35 p-3.5 text-left text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="leading-relaxed">
              {isError
                ? 'Could not reach the sample library. You can retry loading or play immediately with the built-in synthesized piano.'
                : `${loadState.failedNotes.length} sample(s) could not be loaded; nearby pitches will be interpolated smoothly.`}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          {isError && (
            <>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c9a252]/40 bg-[#2a1f16] px-5 py-2.5 text-sm font-medium text-[#f3ece2] transition-colors hover:bg-[#382a1e] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Retry Samples
              </button>
              <button
                type="button"
                onClick={onUseFallback}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#c9a252] px-5 py-2.5 text-sm font-semibold text-[#181109] transition-colors hover:bg-[#dab769] whitespace-nowrap cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                Use Synth Piano
              </button>
            </>
          )}

          {isReady && (
            <button
              type="button"
              onClick={onStartPlaying}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#c9a252] px-6 py-3 text-sm font-semibold text-[#181109] transition-colors hover:bg-[#dab769] whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
              Play Piano
            </button>
          )}

          {!isReady && !isError && (
            <button
              type="button"
              onClick={onUseFallback}
              className="text-xs text-[#9e8f7b] underline underline-offset-4 transition-colors hover:text-[#e5d8c5] cursor-pointer"
            >
              Skip wait and play synthesized piano
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
