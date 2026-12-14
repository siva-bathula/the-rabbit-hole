import { useEffect, useRef, useState } from 'react';
import {
  GUIDED_TOUR_AUTO_START_MS,
  GUIDED_TOUR_PREFLIGHT_MS,
} from '../lib/mandatoryTour.js';

const TICK_MS = 250;

function useCountdownMs(durationMs, active, onComplete) {
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(durationMs / 1000));

  useEffect(() => {
    if (!active) return undefined;
    completedRef.current = false;
    setSecondsLeft(Math.ceil(durationMs / 1000));
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, durationMs - (Date.now() - startedAt));
      setSecondsLeft(Math.ceil(remaining / 1000));
      if (remaining <= 0) {
        window.clearInterval(interval);
        if (completedRef.current) return;
        completedRef.current = true;
        onCompleteRef.current?.();
      }
    }, TICK_MS);
    return () => window.clearInterval(interval);
  }, [active, durationMs]);

  return secondsLeft;
}

/**
 * Home stays visible underneath; exploration is locked until the tour runs and completes.
 */
export default function MandatoryTourGate({ onStart }) {
  const tourLaunchedRef = useRef(false);
  const [phase, setPhase] = useState('homeCountdown');

  const homeSecondsLeft = useCountdownMs(
    GUIDED_TOUR_AUTO_START_MS,
    phase === 'homeCountdown',
    () => setPhase('preflight'),
  );

  const preflightSecondsLeft = useCountdownMs(
    GUIDED_TOUR_PREFLIGHT_MS,
    phase === 'preflight',
    () => {
      if (tourLaunchedRef.current) return;
      tourLaunchedRef.current = true;
      onStart?.();
    },
  );

  if (phase === 'preflight') {
    return (
      <div
        className="fixed inset-0 z-[140] flex flex-col items-center justify-center px-6 text-center pointer-events-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-preflight-title"
        aria-describedby="tour-preflight-desc"
      >
        <div className="absolute inset-0 bg-[var(--rh-canvas)]/96 backdrop-blur-md" aria-hidden />
        <div className="relative z-10 w-full max-w-md">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-purple-400/85 mb-3">
            Guided tour
          </p>
          <h2
            id="tour-preflight-title"
            className="rh-text-heading text-2xl sm:text-3xl font-bold mb-3 text-balance"
          >
            A quick tour is about to start
          </h2>
          <p id="tour-preflight-desc" className="rh-text-muted text-sm sm:text-base leading-relaxed mb-8">
            Slow Burn, the map, the toolbar — and new:{' '}
            <strong className="rh-text-body font-semibold">What I learned</strong>, a short recap you
            can copy after you read a few topics.
          </p>
          <p
            className="text-4xl sm:text-5xl font-bold tabular-nums text-purple-400"
            aria-live="polite"
          >
            {preflightSecondsLeft > 0 ? preflightSecondsLeft : '…'}
          </p>
          <p className="mt-3 text-xs rh-text-muted uppercase tracking-widest">
            {preflightSecondsLeft > 0 ? 'Seconds remaining' : 'Opening sample map…'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed left-0 right-0 z-[130] flex justify-center px-4 pointer-events-none"
      style={{ top: 'max(1rem, env(safe-area-inset-top, 0px))' }}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        className="pointer-events-auto w-full max-w-md rounded-2xl border border-purple-500/35
          bg-[var(--rh-canvas)]/95 backdrop-blur-md px-4 py-3.5 shadow-xl shadow-purple-950/25"
      >
        <p className="text-[10px] font-semibold uppercase tracking-widest text-purple-400/85 mb-1">
          Before you explore
        </p>
        <p className="rh-text-heading text-sm font-semibold leading-snug">
          {homeSecondsLeft > 0
            ? `Guided tour starts in ${homeSecondsLeft} second${homeSecondsLeft === 1 ? '' : 's'}…`
            : 'Get ready…'}
        </p>
        <p className="rh-text-muted text-xs mt-1 leading-relaxed">
          Search and maps stay locked until you finish the short walkthrough.
        </p>
      </div>
    </div>
  );
}