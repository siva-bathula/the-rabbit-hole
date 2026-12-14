import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { findToolbarTourTarget } from '../lib/toolbarTourSteps.js';

const TRAY_ANIM_MS = 320;

export default function ToolbarFeatureTour({
  open,
  steps,
  onClose,
  onMobileTrayOpen,
  onPrepareStep,
  isMobile,
  allowExit = true,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [tooltipPlacement, setTooltipPlacement] = useState('below');

  const step = steps[stepIndex];
  const isLast = stepIndex >= steps.length - 1;

  const measureTarget = useCallback(() => {
    if (!open || !step?.targetId) {
      setTargetRect(null);
      return;
    }
    const el = findToolbarTourTarget(step.targetId);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const pad = 6;
    const r = el.getBoundingClientRect();
    setTargetRect({
      top: r.top - pad,
      left: r.left - pad,
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    });
    const preferBelow = r.bottom + 160 < window.innerHeight;
    setTooltipPlacement(preferBelow ? 'below' : 'above');
    el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [open, step?.targetId]);

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      setTargetRect(null);
      if (isMobile) onMobileTrayOpen?.(false);
    }
  }, [open, isMobile, onMobileTrayOpen]);

  useLayoutEffect(() => {
    if (!open || !step) return;

    onPrepareStep?.(step);

    const run = () => measureTarget();

    let wait = step.prepareDelay ?? 0;

    if (step.requiresMobileTray && isMobile) {
      onMobileTrayOpen?.(true);
      wait = Math.max(wait, TRAY_ANIM_MS);
    }

    if (step.targetId === 'mobile-tools-toggle' && isMobile) {
      onMobileTrayOpen?.(false);
      wait = Math.max(wait, 80);
    }

    if (step.targetId === 'slow-sidebar-toggle' && isMobile) {
      wait = Math.max(wait, 120);
    }

    if (wait > 0) {
      const t = window.setTimeout(run, wait);
      return () => window.clearTimeout(t);
    }

    run();
    const onResize = () => measureTarget();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, step, stepIndex, isMobile, measureTarget, onMobileTrayOpen, onPrepareStep]);

  const goNext = () => {
    if (isLast) {
      onClose?.('complete');
      return;
    }
    const nextStep = steps[stepIndex + 1];
    const wait = Math.max(
      nextStep?.prepareDelay ?? 0,
      nextStep?.requiresMobileTray && isMobile ? TRAY_ANIM_MS : 0,
    );
    if (wait > 0) {
      onPrepareStep?.(nextStep);
      if (nextStep?.requiresMobileTray && isMobile) onMobileTrayOpen?.(true);
      window.setTimeout(() => setStepIndex((i) => i + 1), wait);
      return;
    }
    setStepIndex((i) => i + 1);
  };

  const handleSkip = () => {
    if (!allowExit) return;
    onClose?.('exit');
  };

  if (!open || !steps.length || !step) return null;

  const tooltipStyle =
    targetRect && tooltipPlacement === 'below'
      ? {
          top: Math.min(targetRect.top + targetRect.height + 12, window.innerHeight - 120),
          left: Math.max(12, Math.min(targetRect.left, window.innerWidth - 320)),
        }
      : targetRect
        ? {
            top: Math.max(12, targetRect.top - 12),
            left: Math.max(12, Math.min(targetRect.left, window.innerWidth - 320)),
            transform: 'translateY(-100%)',
          }
        : {
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
          };

  return (
    <div
      className="rh-toolbar-tour fixed inset-0 z-[200] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rh-toolbar-tour-title"
      aria-describedby="rh-toolbar-tour-body"
    >
      {targetRect ? (
        <div
          className="rh-toolbar-tour-spotlight pointer-events-none fixed rounded-xl border-2 border-purple-400/90"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.62)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/60" aria-hidden />
      )}

      <div
        className="rh-toolbar-tour-card fixed w-[min(100%,18rem)] rounded-2xl border p-4 shadow-2xl"
        style={tooltipStyle}
      >
        <div className="flex items-start justify-between gap-2 mb-1">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-purple-400/80">
            Guided tour · {stepIndex + 1} / {steps.length}
          </p>
          {allowExit && (
            <button
              type="button"
              onClick={handleSkip}
              className="hidden sm:inline-flex text-[10px] font-semibold uppercase tracking-wide
                rh-text-muted hover:text-[var(--rh-heading)] px-1.5 py-0.5 -mt-0.5 -mr-1"
              aria-label="Exit tour"
            >
              Exit tour
            </button>
          )}
          {allowExit && (
            <button
              type="button"
              onClick={handleSkip}
              className="sm:hidden p-1 -mt-1 -mr-1 rh-text-muted hover:opacity-100"
              aria-label="Exit tour"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        <h2 id="rh-toolbar-tour-title" className="rh-text-heading text-sm font-bold mb-1.5">
          {step.title}
        </h2>
        <p id="rh-toolbar-tour-body" className="rh-text-body text-xs leading-relaxed opacity-90">
          {step.body}
        </p>
        <div
          className={`mt-4 flex items-center gap-2 ${allowExit ? 'justify-between' : 'justify-end'}`}
        >
          {allowExit && (
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs font-medium rh-text-muted hover:opacity-100 px-1 py-1 underline-offset-2 hover:underline"
            >
              Exit tour
            </button>
          )}
          <button
            type="button"
            onClick={goNext}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-purple-600 text-white hover:bg-purple-500"
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}