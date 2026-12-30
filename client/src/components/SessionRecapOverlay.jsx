import { useCallback, useEffect, useState } from 'react';
import { withTurnstilePayload, fetchWithTurnstile } from '../lib/turnstile.js';
import { SIGN_IN_REQUIRED_CODE } from '../lib/apiAuth.js';
import { errorKindFromError, parseApiResponse } from '../lib/apiErrors.js';
import {
  buildSessionRecapRequest,
  formatSessionRecapForClipboard,
} from '../lib/sessionRecapPayload.js';
import {
  loadCachedSessionRecap,
  recapCacheKey,
  saveCachedSessionRecap,
} from '../lib/sessionRecapCache.js';
import RequestNotice from './RequestNotice.jsx';
import { trackInteraction } from '../lib/appAnalytics.js';

export default function SessionRecapOverlay({
  open,
  onClose,
  topic,
  rootLabel,
  graphData,
  pathIds,
  explanationCache,
  explainMode,
  onExploreNext,
}) {
  const [phase, setPhase] = useState('loading');
  const [recap, setRecap] = useState(null);
  const [error, setError] = useState(null);
  const [errorKind, setErrorKind] = useState('error');
  const [copyDone, setCopyDone] = useState(false);
  const [fromCache, setFromCache] = useState(false);

  const sessionTopic = String(topic || rootLabel || '').trim();

  const fetchRecap = useCallback(
    async ({ force = false } = {}) => {
      const request = buildSessionRecapRequest({
        topic: sessionTopic,
        rootLabel,
        graphData,
        pathIds,
        explanationCache,
        explainMode,
      });
      if (!request) {
        setError('Visit at least one topic with a loaded explanation to build a recap.');
        setErrorKind('info');
        setPhase('error');
        return;
      }
      const cacheKey = recapCacheKey(request);
      if (!force && cacheKey) {
        const cached = loadCachedSessionRecap(cacheKey);
        if (cached) {
          setRecap(cached);
          setFromCache(true);
          setPhase('ready');
          setError(null);
          return;
        }
      }

      setFromCache(false);
      setPhase('loading');
      setError(null);
      try {
        const body = await withTurnstilePayload(request);
        const r = await fetchWithTurnstile('/api/recap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await parseApiResponse(r, 'Failed to generate recap');
        setRecap(data.recap);
        if (cacheKey) saveCachedSessionRecap(cacheKey, data.recap);
        trackInteraction('session_recap_generated', { step_count: request.steps.length });
        setPhase('ready');
      } catch (err) {
        if (err?.code === SIGN_IN_REQUIRED_CODE) {
          onClose?.();
          return;
        }
        setError(err.message || 'Failed to generate recap');
        setErrorKind(errorKindFromError(err));
        setPhase('error');
      }
    },
    [sessionTopic, rootLabel, graphData, pathIds, explanationCache, explainMode],
  );

  useEffect(() => {
    if (!open) return;
    setCopyDone(false);
    fetchRecap();
  }, [open, fetchRecap]); // refetch only if path/topic changes while sheet stays open

  const handleCopy = useCallback(async () => {
    if (!recap) return;
    const text = formatSessionRecapForClipboard(recap, sessionTopic);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Copy this recap:', text);
    }
    trackInteraction('session_recap_copy');
    setCopyDone(true);
    setTimeout(() => setCopyDone(false), 2500);
  }, [recap, sessionTopic]);

  if (!open) return null;

  return (
    <>
      <div className="rh-overlay-backdrop fixed inset-0 z-50" onClick={onClose} />

      <div className="fixed bottom-0 left-0 right-0 z-50 animate-slide-up">
        <div className="mx-auto max-w-2xl">
          <div
            className="rh-overlay-panel rounded-t-2xl shadow-2xl flex flex-col"
            style={{ maxHeight: '88vh' }}
          >
            <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
              <div className="rh-overlay-handle" />
            </div>

            <div className="flex items-center justify-between px-6 pt-3 pb-3 border-b rh-overlay-divider flex-shrink-0 gap-3">
              <div className="min-w-0">
                <span className="text-xs font-semibold uppercase tracking-widest text-sky-400 mb-0.5 block">
                  What I learned
                </span>
                <h2 className="rh-text-heading font-bold text-base leading-tight truncate">
                  {sessionTopic || 'This exploration'}
                </h2>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {phase === 'ready' && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 transition-colors"
                  >
                    {copyDone ? 'Copied!' : 'Copy'}
                  </button>
                )}
                <button type="button" onClick={onClose} className="rh-ghost-btn p-1.5 rounded-lg" aria-label="Close">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
              {phase === 'loading' && (
                <div className="flex flex-col items-center justify-center py-14 gap-4">
                  <div className="w-8 h-8 rounded-full border-2 border-sky-500/30 border-t-sky-400 animate-spin" />
                  <p className="rh-text-muted text-sm text-center max-w-xs">
                    Summarizing your path and what you read…
                  </p>
                </div>
              )}

              {phase === 'error' && (
                <div className="space-y-4 py-4">
                  <RequestNotice
                    kind={errorKind}
                    message={error}
                    onRetry={errorKind !== 'info' ? () => fetchRecap({ force: true }) : undefined}
                  />
                  <button
                    type="button"
                    onClick={onClose}
                    className="rh-text-muted hover:text-[var(--rh-heading)] block mx-auto text-sm underline"
                  >
                    Close
                  </button>
                </div>
              )}

              {phase === 'ready' && recap && (
                <div className="space-y-4 pb-4">
                  {fromCache ? (
                    <p className="rh-home-hint text-[11px] text-center">
                      Saved for this path.{' '}
                      <button
                        type="button"
                        className="text-sky-400/90 hover:text-sky-300 underline underline-offset-2"
                        onClick={() => fetchRecap({ force: true })}
                      >
                        Regenerate
                      </button>
                    </p>
                  ) : null}
                  {recap.headline ? (
                    <p className="rh-text-heading font-semibold text-base leading-snug">{recap.headline}</p>
                  ) : null}
                  {recap.narrative ? (
                    <div className="rh-text-body text-sm leading-relaxed whitespace-pre-wrap">
                      {recap.narrative}
                    </div>
                  ) : null}
                  {recap.takeaways?.length > 0 && (
                    <RecapSection title="Key takeaways">
                      <ul className="list-disc pl-5 space-y-1.5 rh-text-body text-sm leading-snug">
                        {recap.takeaways.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </RecapSection>
                  )}
                  {recap.exploreNext?.length > 0 && (
                    <RecapSection title="Explore next">
                      <ul className="space-y-2">
                        {recap.exploreNext.map((t) => (
                          <li key={t}>
                            <button
                              type="button"
                              onClick={() => onExploreNext?.(t)}
                              disabled={!onExploreNext}
                              className="w-full flex items-center gap-2 text-left rh-home-panel px-3 py-2.5 rounded-xl
                                border border-purple-500/20 hover:border-sky-500/40 transition-colors
                                disabled:opacity-45 disabled:cursor-not-allowed group"
                            >
                              <span className="flex-1 min-w-0 rh-text-body text-xs sm:text-sm leading-snug">
                                {t}
                              </span>
                              <span
                                className="flex-shrink-0 text-sky-400/90 group-hover:text-sky-300 text-sm font-semibold"
                                aria-hidden
                              >
                                →
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </RecapSection>
                  )}
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full py-3 rounded-xl font-semibold text-sm text-white bg-sky-600 hover:bg-sky-500 transition-colors"
                  >
                    {copyDone ? 'Copied to clipboard' : 'Copy recap for WhatsApp or notes'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function RecapSection({ title, children }) {
  return (
    <div>
      <h3 className="rh-home-label mb-2">{title}</h3>
      {children}
    </div>
  );
}