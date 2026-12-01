import { useState, useEffect, useCallback, useMemo } from 'react';
import FolderTree from './FolderTree.jsx';
import { useSlowBurn } from '../hooks/useSlowBurn.js';
import { graphPrimaryRootId } from '../lib/graphRoot.js';
import { withTurnstilePayload, fetchWithTurnstile, readApiJson } from '../lib/turnstile.js';
import { errorKindFromPayload } from '../lib/apiErrors.js';
import ExplainDepthControls from './ExplainDepthControls.jsx';
import RequestNotice from './RequestNotice.jsx';
import { exploreActionLabels as L } from '../lib/exploreActionLabels.js';
import AffiliateOfferLinks from './AffiliateOfferLinks.jsx';
import { enrichExplanationWithAffiliate } from '../lib/enrichExplanationAffiliate.js';

function modeCacheKey(nodeId, mode) {
  return mode === 'normal' ? nodeId : `${nodeId}::${mode}`;
}

function useNodeExplanation(node, parentContext, rootLabel, sessionTopic, groundingContext, cache, mode = 'normal') {
  const [explanation, setExplanation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [errorKind, setErrorKind] = useState('error');
  const [deeperContent, setDeeperContent] = useState(null);
  const [isPulling, setIsPulling] = useState(false);
  const [deeperError, setDeeperError] = useState(null);
  const [deeperErrorKind, setDeeperErrorKind] = useState('error');
  const [reloadNonce, setReloadNonce] = useState(0);

  const handleReload = useCallback(() => {
    if (!node) return;
    const cacheKey = modeCacheKey(node.id, mode);
    cache?.current?.delete(cacheKey);
    setReloadNonce((n) => n + 1);
  }, [node, mode, cache]);

  useEffect(() => {
    if (!node) return;

    const cacheKey = modeCacheKey(node.id, mode);

    setDeeperContent(null);
    setDeeperError(null);
    setDeeperErrorKind('error');
    setIsPulling(false);

    // Serve from per-mode cache if available
    const cached = cache?.current?.get(cacheKey);
    if (cached) {
      const base = cached.explanation ?? cached;
      setExplanation(base);
      setDeeperContent(cached.deeper ?? null);
      setError(null);
      setErrorKind('error');
      setIsLoading(false);
      let cancelledCache = false;
      enrichExplanationWithAffiliate(base, {
        nodeLabel: node.label,
        parentContext: parentContext || node.label,
        rootTopic: rootLabel || '',
        sessionTopic: sessionTopic || '',
      }).then((merged) => {
        if (cancelledCache) return;
        setExplanation(merged);
        if (merged !== base) {
          cache?.current?.set(cacheKey, { explanation: merged, deeper: cached.deeper ?? null });
        }
      });
      return () => {
        cancelledCache = true;
      };
    }

    let cancelled = false;
    setExplanation(null);
    setError(null);
    setErrorKind('error');
    setIsLoading(true);

    (async () => {
      try {
        const body = await withTurnstilePayload({
          nodeLabel: node.label,
          parentContext: parentContext || node.label,
          rootTopic: rootLabel || '',
          sessionTopic: sessionTopic || '',
          groundingContext: groundingContext || '',
          mode,
        });
        const r = await fetchWithTurnstile('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }, { retries: mode === 'verbose' ? 0 : 1 });
        const data = await readApiJson(r);
        if (!cancelled) {
          if (!r.ok && !data.error) {
            setError('Failed to load explanation.');
            setErrorKind('error');
          } else if (data.error) {
            setError(data.error);
            setErrorKind(errorKindFromPayload(data));
          } else {
            setExplanation(data);
            cache?.current?.set(cacheKey, { explanation: data, deeper: null });
          }
        }
      } catch {
        if (!cancelled) {
          setError('Failed to load explanation.');
          setErrorKind('error');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [node?.id, parentContext, rootLabel, sessionTopic, groundingContext, mode, reloadNonce]);

  const handlePullThread = useCallback(async () => {
    if (!explanation || isPulling) return;
    setIsPulling(true);
    setDeeperError(null);
    setDeeperErrorKind('error');
    const cacheKey = modeCacheKey(node.id, mode);
    try {
      const body = await withTurnstilePayload({
        nodeLabel: node.label,
        parentContext: parentContext || node.label,
        rootTopic: rootLabel || '',
        sessionTopic: sessionTopic || '',
        groundingContext: groundingContext || '',
        existingSummary: explanation.summary || '',
        mode,
      });
      const res = await fetchWithTurnstile('/api/deepen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }, { retries: mode === 'verbose' ? 0 : 1 });
      const data = await readApiJson(res);
      if (data.error) {
        setDeeperError(data.error);
        setDeeperErrorKind(errorKindFromPayload(data));
      } else {
        setDeeperContent(data);
        const entry = cache?.current?.get(cacheKey);
        if (entry) {
          cache.current.set(cacheKey, { ...entry, deeper: data });
        }
      }
    } catch {
      setDeeperError('Failed to pull deeper content.');
      setDeeperErrorKind('error');
    } finally {
      setIsPulling(false);
    }
  }, [explanation, isPulling, node, parentContext, rootLabel, sessionTopic, groundingContext, mode, cache]);

  return {
    explanation,
    isLoading,
    error,
    errorKind,
    deeperContent,
    isPulling,
    deeperError,
    deeperErrorKind,
    handlePullThread,
    handleReload,
    reloadNonce,
  };
}

function ContentArea({ node, parentContext, rootLabel, sessionTopic, groundingContext, cache, onExplore, onQuizMe, explainMode = 'normal', onExplainModeChange }) {
  const {
    explanation,
    isLoading,
    error,
    errorKind,
    deeperContent,
    isPulling,
    deeperError,
    deeperErrorKind,
    handlePullThread,
    handleReload,
    reloadNonce,
  } = useNodeExplanation(node, parentContext, rootLabel, sessionTopic, groundingContext, cache, explainMode);
  const [copied, setCopied] = useState(false);
  const [copiedDeeper, setCopiedDeeper] = useState(false);

  const handleCopy = useCallback((code) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, []);

  if (!node) return null;

  return (
    <div className="max-w-2xl mx-auto px-5 sm:px-8 pt-4 pb-8 sm:py-8">
      {/* Header */}
      <div className="mb-8">
        <span className="text-xs font-semibold uppercase tracking-widest text-purple-400 mb-2 block leading-normal">
          {parentContext && parentContext !== node.label ? `${parentContext} →` : 'Exploring'}
        </span>
        <h1 className="text-3xl font-bold text-white leading-snug mb-4">{node.label}</h1>

        <ExplainDepthControls
          explainMode={explainMode}
          onExplainModeChange={onExplainModeChange}
          showRegenerate={Boolean(explanation || (isLoading && reloadNonce > 0))}
          onRegenerate={handleReload}
          isLoading={isLoading}
          headerSpinner={isLoading}
          className=""
        />
      </div>

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
          <p className="text-white/40 text-sm">Thinking...</p>
        </div>
      )}

      {error && !isLoading && (
        <RequestNotice kind={errorKind} message={error} onRetry={handleReload} />
      )}

      {explanation && !isLoading && (
        <div className="space-y-8">
          <p
            className="text-white/35 text-xs leading-relaxed border-l-2 border-white/10 pl-3"
            role="note"
          >
            AI-generated from language models and optional sources (e.g. Wikipedia). May be incomplete,
            imprecise, or out of date — verify important facts yourself.
          </p>
          {/* Summary */}
          <p className="text-white/80 leading-relaxed text-base">{explanation.summary}</p>

          {/* Code block */}
          {explanation.code && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-green-400">
                  Code Example
                </h3>
                <button
                  onClick={() => handleCopy(explanation.code)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {copied ? (
                    <span className="text-green-400">Copied</span>
                  ) : (
                    'Copy'
                  )}
                </button>
              </div>
              <pre
                className="rounded-xl p-4 overflow-x-auto text-sm leading-relaxed text-green-300 font-mono"
                style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(74,222,128,0.15)' }}
              >
                <code>{explanation.code}</code>
              </pre>
            </div>
          )}

          {/* Key Insights */}
          {explanation.details?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-cyan-400 mb-4">
                Key Insights
              </h3>
              <ul className="space-y-3">
                {explanation.details.map((insight, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-1.5 flex-shrink-0 w-1.5 h-1.5 rounded-full bg-cyan-400" />
                    <span className="text-white/70 leading-relaxed text-sm">{insight}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Resources */}
          {(explanation.wikipedia ||
            explanation.learnMore?.url ||
            explanation.affiliateOffers?.length > 0) && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-sky-400 mb-3">
                Resources
              </h3>
              <div className="flex flex-col gap-2">
                {explanation.wikipedia?.url && (
                  <a
                    href={explanation.wikipedia.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors
                      bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white/80 hover:text-white group"
                  >
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white group-hover:bg-white/20">
                      W
                    </span>
                    <span className="flex-1 truncate">Wikipedia — {explanation.wikipedia.title}</span>
                    <svg className="w-3.5 h-3.5 flex-shrink-0 text-white/30 group-hover:text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                )}
                {explanation.learnMore?.url && (
                  <a
                    href={explanation.learnMore.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors
                      bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white/80 hover:text-white group"
                  >
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-sky-500/20 flex items-center justify-center group-hover:bg-sky-500/30">
                      <svg className="w-3.5 h-3.5 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                      </svg>
                    </span>
                    <span className="flex-1 truncate">{explanation.learnMore.title}</span>
                    <svg className="w-3.5 h-3.5 flex-shrink-0 text-white/30 group-hover:text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                )}
                <AffiliateOfferLinks offers={explanation.affiliateOffers} />
              </div>
            </div>
          )}

          {/* Related Concepts */}
          {explanation.related?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-amber-400 mb-3">
                Related Concepts
              </h3>
              <div className="flex flex-wrap gap-2">
                {explanation.related.map((rel, i) => (
                  <button
                    key={i}
                    onClick={() => onExplore(rel)}
                    className="px-3 py-1 rounded-full text-xs font-medium transition-colors
                      bg-amber-500/10 border border-amber-500/20 text-amber-300
                      hover:bg-amber-500/25 hover:border-amber-500/40 hover:text-amber-200"
                  >
                    {rel}
                  </button>
                ))}
              </div>
              <p className="text-white/25 text-xs mt-2">Tap any concept to explore it</p>
            </div>
          )}

          {/* Key Takeaway */}
          {explanation.keyTakeaway && (
            <div
              className="rounded-xl px-4 py-3.5"
              style={{
                background: 'rgba(168,85,247,0.07)',
                border: '1px solid rgba(168,85,247,0.18)',
              }}
            >
              <p className="text-xs font-semibold uppercase tracking-widest text-purple-400/70 mb-2 flex items-center gap-1.5">
                <span>💡</span> Key Takeaway
              </p>
              <p className="text-white/70 text-sm leading-relaxed italic">
                {explanation.keyTakeaway}
              </p>
            </div>
          )}

          {/* Quiz Me */}
          {onQuizMe && explanation && (
            <div className="pt-1">
              <button
                onClick={() => onQuizMe(node, explanation)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                  text-sm font-medium transition-all border active:scale-95
                  hover:bg-amber-500/10 hover:border-amber-500/30 hover:text-amber-200"
                style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', color: 'rgba(253,230,138,0.8)' }}
              >
                <span>🧠</span>
                Quiz Me on This
              </button>
            </div>
          )}

          {!deeperContent && (
            <div className="pt-2">
              <button
                type="button"
                onClick={handlePullThread}
                disabled={isPulling}
                title={L.readMoreHint}
                aria-label={L.readMore}
                className="w-full flex flex-col items-center justify-center gap-0.5 py-2.5 px-4 rounded-xl
                  text-sm font-medium transition-all border
                  bg-white/3 border-white/8 text-white/40
                  hover:bg-purple-500/10 hover:border-purple-500/25 hover:text-white/70
                  disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isPulling ? (
                  <span className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-white/20 border-t-purple-400 animate-spin" />
                    {L.readMoreProgress}
                  </span>
                ) : (
                  <>
                    <span>{L.readMore}</span>
                    <span className="text-[10px] font-normal text-white/30">Same topic · no new map nodes</span>
                  </>
                )}
              </button>
              {deeperError && (
                <RequestNotice
                  kind={deeperErrorKind}
                  message={deeperError}
                  className="text-xs mt-2"
                />
              )}
            </div>
          )}

          {/* Deeper content sections */}
          {deeperContent && (
            <div className="space-y-5 pt-4 border-t border-white/8">
              <div className="flex items-center gap-2">
                <span className="text-sm">🧵</span>
                <h3 className="text-xs font-semibold uppercase tracking-widest text-purple-400">
                  {L.extraDetailHeading}
                </h3>
              </div>

              {deeperContent.advancedInsights?.length > 0 && (
                <ul className="space-y-3">
                  {deeperContent.advancedInsights.map((insight, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="mt-1.5 flex-shrink-0 w-1.5 h-1.5 rounded-full bg-purple-400" />
                      <span className="text-white/70 text-sm leading-relaxed">{insight}</span>
                    </li>
                  ))}
                </ul>
              )}

              {deeperContent.code && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-green-400">
                      Advanced Example
                    </h3>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(deeperContent.code).then(() => {
                          setCopiedDeeper(true);
                          setTimeout(() => setCopiedDeeper(false), 2000);
                        });
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors
                        text-white/40 hover:text-white hover:bg-white/10"
                    >
                      {copiedDeeper ? <span className="text-green-400">Copied</span> : 'Copy'}
                    </button>
                  </div>
                  <pre
                    className="rounded-xl p-4 overflow-x-auto text-sm leading-relaxed text-green-300 font-mono"
                    style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(74,222,128,0.15)' }}
                  >
                    <code>{deeperContent.code}</code>
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FollowUpSlowBurnContent({ node, onContinueThread }) {
  return (
    <div className="max-w-2xl mx-auto px-8 py-8">
      <span className="text-xs font-semibold uppercase tracking-widest text-fuchsia-400/90 mb-2 block">
        Follow-up
      </span>
      <h1
        className="text-2xl font-bold text-white leading-tight mb-6 line-clamp-2 sm:line-clamp-3 min-w-0"
        title={node.followUpQuestion || node.label}
      >
        {node.followUpQuestion || node.label}
      </h1>
      <p className="text-white/35 text-xs leading-relaxed border-l-2 border-white/10 pl-3 mb-4" role="note">
        AI-generated follow-up answer. May be incomplete or imprecise.
      </p>
      <p className="text-white/80 leading-relaxed text-base whitespace-pre-wrap">{node.followUpAnswer}</p>
      {onContinueThread && (
        <button
          type="button"
          onClick={() => onContinueThread(node)}
          className="mt-8 w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl text-sm font-medium transition-all text-purple-200/80 hover:text-white"
          style={{
            background: 'rgba(168,85,247,0.10)',
            border: '1px solid rgba(168,85,247,0.28)',
          }}
        >
          Continue thread
        </button>
      )}
    </div>
  );
}

export default function SlowBurnView({
  graphData,
  expandedNodes,
  expand,
  expandingNodeId,
  graphSessionKey,
  seedVisitedIds = [],
  /** When true (news-anchored topic), first card is root before siblings. */
  startWithRoot = false,
  rootLabel,
  sessionTopic = '',
  groundingContext = '',
  isExploring,
  onExplore,
  explanationCache,
  onAskFollowUp,
  onQuizMe,
  explainMode,
  onExplainModeChange,
  onExplorationStep,
  onCurrentNodeChange,
  pullingNodeId = null,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 640);

  const graphRootId = useMemo(
    () => graphPrimaryRootId(graphData.nodes),
    [graphData.nodes],
  );

  const {
    currentNode,
    parentNode,
    visitedIds,
    slowQueue,
    slowIndex,
    next,
    goDeeper,
    enterChildren,
    back,
    jumpToNode,
    isAtEnd,
    canGoNext,
    isLevelComplete,
    canGoBack,
    canGoDeeper,
    canEnterChildren,
    isExpanding,
  } = useSlowBurn({
    graphData,
    expandedNodes,
    expand,
    expandingNodeId,
    graphRootId,
    startWithRoot,
    graphSessionKey,
    seedVisitedIds,
  });

  useEffect(() => {
    if (currentNode?.id && onExplorationStep) onExplorationStep(currentNode.id);
  }, [currentNode?.id, onExplorationStep]);

  useEffect(() => {
    onCurrentNodeChange?.(currentNode ?? null);
  }, [currentNode, onCurrentNodeChange]);

  // Use the immediate parent's label as context — better than always using root
  const parentContext = parentNode?.label || rootLabel;

  const progress =
    slowQueue.length > 0 ? `${slowIndex + 1} / ${slowQueue.length}` : '';

  if (isExploring || graphData.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center w-full h-full">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
          <p className="text-white/40 text-sm">Building your learning path...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full h-full overflow-hidden">
      {/* Left sidebar — folder tree */}
      <div
        className="flex-shrink-0 overflow-hidden transition-all duration-300"
        style={{
          width: sidebarOpen ? '260px' : '0px',
          borderRight: sidebarOpen ? '1px solid rgba(255,255,255,0.07)' : 'none',
        }}
      >
        <FolderTree
          graphData={graphData}
          currentNodeId={currentNode?.id ?? null}
          visitedIds={visitedIds}
          pullingNodeId={pullingNodeId}
          rootLabel={rootLabel}
          graphRootId={graphRootId}
          onNodeClick={jumpToNode}
        />
      </div>

      {/* Right — content + footer nav */}
      <div className="relative flex-1 flex flex-col min-w-0 min-h-0">
        {/* Sidebar toggle button */}
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center
            w-9 h-20 rounded-r-2xl text-white transition-all active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #7c3aed 0%, #a855f7 100%)',
            border: '1px solid rgba(196,148,255,0.5)',
            boxShadow: '3px 0 20px rgba(168,85,247,0.55), inset 0 1px 0 rgba(255,255,255,0.15)',
          }}
          title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        >
          <svg
            className="w-5 h-5 transition-transform duration-300"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
            style={{ transform: sidebarOpen ? 'rotate(0deg)' : 'rotate(180deg)' }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto scroll-pt-4">
          {currentNode?.followUp ? (
            <FollowUpSlowBurnContent node={currentNode} onContinueThread={onAskFollowUp} />
          ) : currentNode ? (
            <ContentArea
              node={currentNode}
              parentContext={parentContext}
              rootLabel={rootLabel}
              sessionTopic={sessionTopic}
              groundingContext={groundingContext}
              cache={explanationCache}
              onExplore={onExplore}
              onQuizMe={onQuizMe}
              explainMode={explainMode}
              onExplainModeChange={onExplainModeChange}
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-white/25 text-sm">Nothing to explore yet.</p>
            </div>
          )}
        </div>

        {/* Navigation footer */}
        <div
          className="flex-shrink-0 px-5 pt-3 pb-4 flex flex-col gap-2.5"
          style={{
            borderTop: '1px solid rgba(255,255,255,0.07)',
            background: 'rgba(255,255,255,0.02)',
          }}
        >
          {/* Ask follow-up — shown for all non-root nodes */}
          {onAskFollowUp && currentNode && currentNode.id !== graphRootId && !currentNode.followUp && (
            <button
              onClick={() => onAskFollowUp(currentNode)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                text-sm font-medium transition-all active:scale-95
                text-purple-200/80 hover:text-white"
              style={{
                background: 'rgba(168,85,247,0.10)',
                border: '1px solid rgba(168,85,247,0.28)',
              }}
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Ask a follow-up
            </button>
          )}
          {onAskFollowUp && currentNode?.followUp && (
            <button
              onClick={() => onAskFollowUp(currentNode)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                text-sm font-medium transition-all active:scale-95
                text-purple-200/80 hover:text-white"
              style={{
                background: 'rgba(168,85,247,0.10)',
                border: '1px solid rgba(168,85,247,0.28)',
              }}
            >
              Continue thread
            </button>
          )}

          {/* Go Deeper progress bar */}
          {isExpanding && (
            <div className="w-full h-1 bg-white/10 overflow-hidden rounded-full mb-2">
              <div className="h-full bg-purple-400 animate-progress-indeterminate" />
            </div>
          )}

          {/* Bottom row: progress + back | depth actions + next */}
          <div className="flex items-center justify-between gap-4">
          {/* Left: progress + back */}
          <div className="flex items-center gap-4">
            {slowQueue.length > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-16 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
                  <div
                    className="h-full rounded-full bg-purple-500 transition-all duration-300"
                    style={{ width: `${((slowIndex + 1) / slowQueue.length) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-white/25 font-mono tabular-nums">
                  {slowIndex + 1}/{slowQueue.length}
                </span>
              </div>
            )}
            {canGoBack && (
              <button
                onClick={back}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-white/50 hover:text-white hover:bg-white/10 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
            )}
          </div>

          {/* Right: depth actions + next */}
          <div className="flex items-center gap-3">
            {/* Enter existing subtopics (node already expanded) */}
            {canEnterChildren && (
              <button
                onClick={enterChildren}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all
                  bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20
                  text-white/70 hover:text-white"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                Enter Subtopics
              </button>
            )}

            {/* Go deeper (node not yet expanded) */}
            {canGoDeeper && (
              <button
                type="button"
                onClick={() => goDeeper(currentNode)}
                disabled={isExpanding}
                title={L.addSubtopicsHint}
                aria-label={L.addSubtopics}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all
                  bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20
                  text-white/70 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isExpanding ? (
                  <>
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    {L.addSubtopicsProgress}
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    {L.addSubtopics}
                  </>
                )}
              </button>
            )}

            {/* Next / level-complete / all-done */}
            {isAtEnd ? (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm text-white/30 border border-white/5">
                <svg className="w-4 h-4 text-green-400/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                All explored
              </div>
            ) : isLevelComplete ? (
              <span className="text-xs text-white/25 italic">
                Level complete — click Back to continue
              </span>
            ) : (
              <button
                onClick={next}
                disabled={!canGoNext}
                className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all
                  bg-purple-600 hover:bg-purple-500 text-white
                  disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Next
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
