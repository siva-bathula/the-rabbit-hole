import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import FolderTree from './FolderTree.jsx';
import { useSlowBurn } from '../hooks/useSlowBurn.js';
import { graphPrimaryRootId, isPrimaryGraphRoot } from '../lib/graphRoot.js';
import { withTurnstilePayload, fetchWithTurnstile, readApiJson } from '../lib/turnstile.js';
import { errorKindFromPayload, errorKindFromError } from '../lib/apiErrors.js';
import { SIGN_IN_REQUIRED_CODE } from '../lib/apiAuth.js';
import ExplainDepthControls from './ExplainDepthControls.jsx';
import RequestNotice from './RequestNotice.jsx';
import { exploreActionLabels as L } from '../lib/exploreActionLabels.js';
import AffiliateOfferLinks from './AffiliateOfferLinks.jsx';
import RelatedConceptChips from './RelatedConceptChips.jsx';
import WikipediaResourceRow from './WikipediaResourceRow.jsx';
import { enrichExplanationWithAffiliate } from '../lib/enrichExplanationAffiliate.js';
import { useNodeWikipedia } from '../hooks/useNodeWikipedia.js';
import TopicOutlineDrawer from './TopicOutlineDrawer.jsx';
import SlowBurnSiblingRail from './SlowBurnSiblingRail.jsx';
import SlowBurnChildGrid from './SlowBurnChildGrid.jsx';
import SlowBurnInlineFollowUp from './SlowBurnInlineFollowUp.jsx';
import { modeCacheKey } from '../lib/replayRecall.js';

function getCacheSlot(cacheRef, nodeId, mode) {
  const map = cacheRef?.current;
  if (!map || !nodeId) return null;
  const primaryKey = modeCacheKey(nodeId, mode);
  if (map.has(primaryKey)) return { key: primaryKey, entry: map.get(primaryKey) };
  if (mode !== 'normal' && map.has(nodeId)) return { key: nodeId, entry: map.get(nodeId) };
  for (const key of map.keys()) {
    if (key === nodeId || String(key).startsWith(`${nodeId}::`)) {
      return { key, entry: map.get(key) };
    }
  }
  return null;
}

function useNodeExplanation(
  node,
  parentContext,
  rootLabel,
  sessionTopic,
  groundingContext,
  cache,
  mode = 'normal',
  onExplanationCached,
) {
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
    const cachedSlot = getCacheSlot(cache, node.id, mode);

    setDeeperContent(null);
    setDeeperError(null);
    setDeeperErrorKind('error');
    setIsPulling(false);

    const cached = cachedSlot?.entry;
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
          onExplanationCached?.();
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
            onExplanationCached?.();
          }
        }
      } catch (err) {
        if (!cancelled) {
          if (err?.code === SIGN_IN_REQUIRED_CODE) {
            setError(err.message);
            setErrorKind(errorKindFromError(err));
          } else {
            setError('Failed to load explanation.');
            setErrorKind('error');
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [node?.id, parentContext, rootLabel, sessionTopic, groundingContext, mode, reloadNonce, onExplanationCached]);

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
        onExplanationCached?.();
      }
    } catch {
      setDeeperError('Failed to pull deeper content.');
      setDeeperErrorKind('error');
    } finally {
      setIsPulling(false);
    }
  }, [explanation, isPulling, node, parentContext, rootLabel, sessionTopic, groundingContext, mode, cache, onExplanationCached]);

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

function ContentArea({
  node,
  parentNode,
  parentContext,
  rootLabel,
  sessionTopic,
  groundingContext,
  cache,
  graphData,
  visitedIds,
  onJumpToNode,
  onExplore,
  onQuizMe,
  explainMode = 'normal',
  onExplainModeChange,
  onAskFollowUp,
  isExploringTopic,
  onExplanationCached,
}) {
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
  } = useNodeExplanation(
    node,
    parentContext,
    rootLabel,
    sessionTopic,
    groundingContext,
    cache,
    explainMode,
    onExplanationCached,
  );
  const wikiCacheRef = useRef(null);
  if (!wikiCacheRef.current) wikiCacheRef.current = new Map();
  const { wikipedia, wikiLoading } = useNodeWikipedia({
    node,
    parentContext,
    rootTopic: rootLabel,
    sessionTopic,
    wikiCacheRef,
  });
  const [copied, setCopied] = useState(false);
  const [copiedDeeper, setCopiedDeeper] = useState(false);

  const handleCopy = useCallback((code) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, []);

  if (!node) return null;

  const showParentEyebrow =
    parentNode && parentNode.id !== node.id && parentContext && parentContext !== node.label;

  return (
    <article className="max-w-2xl mx-auto px-6 sm:px-10 py-8 sm:py-10">
      {showParentEyebrow ? (
        <button
          type="button"
          onClick={() => onJumpToNode?.(parentNode.id)}
          className="text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 hover:underline text-left"
        >
          {parentContext}
        </button>
      ) : (
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 block">
          Root topic
        </span>
      )}
      <h1 className="mt-1.5 text-3xl sm:text-[34px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
        {node.label}
      </h1>

      <ExplainDepthControls
        explainMode={explainMode}
        onExplainModeChange={onExplainModeChange}
        showRegenerate={Boolean(explanation || (isLoading && reloadNonce > 0))}
        onRegenerate={handleReload}
        isLoading={isLoading}
        headerSpinner={isLoading}
        variant="editorial"
        className="mt-5 mb-0"
      />

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
          <p className="rh-text-muted text-sm">Thinking...</p>
        </div>
      )}

      {error && !isLoading && (
        <RequestNotice kind={errorKind} message={error} onRetry={handleReload} />
      )}

      {explanation && !isLoading && (
        <div className="mt-6 space-y-7">
          <p className="text-[16px] leading-[1.75] text-slate-700 dark:text-slate-200">
            {explanation.summary}
          </p>

          {/* Code block */}
          {explanation.code && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-green-400">
                  Code Example
                </h3>
                <button
                  onClick={() => handleCopy(explanation.code)}
                  className="rh-ghost-btn flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium"
                >
                  {copied ? (
                    <span className="text-green-400">Copied</span>
                  ) : (
                    'Copy'
                  )}
                </button>
              </div>
              <pre className="rh-code-pre">
                <code>{explanation.code}</code>
              </pre>
            </div>
          )}

          {explanation.details?.length > 0 && (
            <section className="p-5 rounded-2xl bg-white dark:bg-[#161522] border border-slate-200/90 dark:border-slate-800 shadow-sm">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Key Insights
              </h2>
              <ul className="mt-3.5 space-y-3 text-[14.5px] leading-relaxed text-slate-700 dark:text-slate-200">
                {explanation.details.map((insight, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <SlowBurnChildGrid
            graphData={graphData}
            parentNode={node}
            visitedIds={visitedIds}
            onSelectChild={onJumpToNode}
          />

          <SlowBurnInlineFollowUp
            currentNode={node}
            topicLabel={node.label}
            onAskFollowUp={onAskFollowUp}
            disabled={isExploringTopic}
          />

          <div className="flex flex-col gap-3">
            {onQuizMe ? (
              <button
                type="button"
                data-toolbar-tour="slow-quiz-me"
                disabled={!explanation || isLoading}
                onClick={() => onQuizMe(node, explanation)}
                className="rh-quiz-cta active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span aria-hidden>🧠</span>
                Quiz Me on This
              </button>
            ) : null}
            {!deeperContent ? (
              <>
                <button
                  type="button"
                  data-toolbar-tour="slow-read-more"
                  onClick={handlePullThread}
                  disabled={isPulling || !explanation}
                  title={L.readMoreHint}
                  aria-label={L.readMore}
                  className="rh-explain-ghost-btn disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isPulling ? (
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-white/20 border-t-purple-400 animate-spin" />
                      {L.readMoreProgress}
                    </span>
                  ) : (
                    <>
                      <span>{L.readMore}</span>
                      <span className="text-[10px] font-normal rh-text-muted">Same topic · no new map nodes</span>
                    </>
                  )}
                </button>
                {deeperError && !isPulling ? (
                  <RequestNotice kind={deeperErrorKind} message={deeperError} className="text-xs" />
                ) : null}
              </>
            ) : null}
          </div>

          {/* Resources — secondary blocks below editorial flow */}
          <div className="space-y-8 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
          {((wikiLoading || wikipedia?.url) ||
            explanation.learnMore?.url ||
            explanation.affiliateOffers?.length > 0) && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-sky-400 mb-3">
                Resources
              </h3>
              <div className="flex flex-col gap-2">
                {(wikiLoading || wikipedia?.url) && (
                  <WikipediaResourceRow wikipedia={wikipedia} loading={wikiLoading} />
                )}
                {explanation.learnMore?.url && (
                  <a
                    href={explanation.learnMore.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rh-explain-resource-link group"
                  >
                    <span className="rh-explain-resource-icon bg-sky-500/15">
                      <svg className="w-3.5 h-3.5 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                      </svg>
                    </span>
                    <span className="flex-1 truncate">{explanation.learnMore.title}</span>
                    <svg className="rh-explain-resource-chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
              <RelatedConceptChips related={explanation.related} onExplore={onExplore} />
              <p className="rh-text-muted text-xs mt-2 opacity-80">Tap any concept to explore it</p>
            </div>
          )}

          {/* Key Takeaway */}
          {explanation.keyTakeaway && (
            <div className="rh-explain-takeaway">
              <p className="text-xs font-semibold uppercase tracking-widest text-purple-400/70 mb-2 flex items-center gap-1.5">
                <span>💡</span> Key Takeaway
              </p>
              <p className="rh-text-body text-sm leading-relaxed italic">
                {explanation.keyTakeaway}
              </p>
            </div>
          )}

          {/* Deeper content sections */}
          {deeperContent && (
            <div className="space-y-5 pt-4 border-t" style={{ borderColor: 'var(--rh-border-faint)' }}>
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
                      <span className="rh-text-body text-sm leading-relaxed">{insight}</span>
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
                      className="rh-ghost-btn flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium"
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

          <p className="mt-8 pb-4 text-[11px] text-slate-400 dark:text-slate-500" role="note">
            AI-generated from language models and optional sources (e.g., Wikipedia). Verify important
            facts independently.
          </p>
        </div>
      )}
    </article>
  );
}

function FollowUpSlowBurnContent({ node, onContinueThread }) {
  return (
    <div className="max-w-2xl mx-auto px-8 py-8">
      <span className="text-xs font-semibold uppercase tracking-widest text-fuchsia-400/90 mb-2 block">
        Follow-up
      </span>
      <h1
        className="text-2xl font-bold rh-text-heading leading-tight mb-6 line-clamp-2 sm:line-clamp-3 min-w-0"
        title={node.followUpQuestion || node.label}
      >
        {node.followUpQuestion || node.label}
      </h1>
      <p className="rh-explain-disclaimer mb-4" role="note">
        AI-generated follow-up answer. May be incomplete or imprecise.
      </p>
      <p className="rh-text-body leading-relaxed text-base whitespace-pre-wrap">{node.followUpAnswer}</p>
      {onContinueThread && (
        <button
          type="button"
          onClick={() => onContinueThread(node)}
          className="mt-8 w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl text-sm font-medium transition-all rh-followup-cta"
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
  /** When true, slow burn opens on the hub node before ring-1 siblings. */
  startWithRoot = true,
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
  resumeNodeId = null,
  onResumeFocusConsumed,
  pullingNodeId = null,
  onRegisterTourApi,
  onExplanationCached,
  sidebarOpen: sidebarOpenProp,
  onSidebarOpenChange,
}) {
  const [sidebarOpenInternal, setSidebarOpenInternal] = useState(() => window.innerWidth >= 640);
  const sidebarControlled = typeof sidebarOpenProp === 'boolean';
  const sidebarOpen = sidebarControlled ? sidebarOpenProp : sidebarOpenInternal;
  const setSidebarOpen = onSidebarOpenChange || setSidebarOpenInternal;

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
    nextNode,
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
    resumeNodeId,
    onResumeFocusConsumed,
  });

  useEffect(() => {
    if (currentNode?.id && onExplorationStep) onExplorationStep(currentNode.id);
  }, [currentNode?.id, onExplorationStep]);

  useEffect(() => {
    onCurrentNodeChange?.(currentNode ?? null);
  }, [currentNode, onCurrentNodeChange]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight' && canGoNext) {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft' && canGoBack) {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next, back, canGoNext, canGoBack]);

  useEffect(() => {
    if (!onRegisterTourApi) return;
    onRegisterTourApi({
      prepareForTourStep(targetId) {
        if (targetId === 'slow-sidebar-toggle') {
          setSidebarOpen(false);
          jumpToNode(graphRootId);
          return;
        }
        if (targetId === 'slow-read-more' || targetId === 'slow-quiz-me' || targetId === 'slow-next') {
          jumpToNode(graphRootId);
          return;
        }
        if (targetId === 'slow-follow-up') {
          jumpToNode('immune_memory');
          return;
        }
        if (targetId === 'slow-add-subtopics') {
          jumpToNode('safety');
        }
      },
    });
    return () => onRegisterTourApi(null);
  }, [onRegisterTourApi, jumpToNode, graphRootId]);

  const parentContext = currentNode && isPrimaryGraphRoot(currentNode.id)
    ? currentNode.label
  : parentNode?.label || rootLabel;

  const progress =
    slowQueue.length > 0 ? `${slowIndex + 1} / ${slowQueue.length}` : '';

  if (isExploring || graphData.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center w-full h-full">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
          <p className="rh-text-muted text-sm">Building your learning path...</p>
        </div>
      </div>
    );
  }

  const sidebarPanel = (
    <FolderTree
          graphData={graphData}
          currentNodeId={currentNode?.id ?? null}
          visitedIds={visitedIds}
          pullingNodeId={pullingNodeId}
          rootLabel={rootLabel}
          graphRootId={graphRootId}
          onNodeClick={jumpToNode}
        />
  );

  return (
    <div className="flex w-full h-full overflow-hidden bg-[#F6F5F1] dark:bg-[#0D0C13]">
      {/* Desktop sidebar */}
      <aside
        className="hidden sm:flex flex-shrink-0 flex-col overflow-hidden transition-all duration-300 bg-[#FAF9F6] dark:bg-[#13121C] border-r border-slate-200/90 dark:border-slate-800"
        style={{ width: sidebarOpen ? '290px' : '0px' }}
      >
        {sidebarOpen ? sidebarPanel : null}
      </aside>

      <TopicOutlineDrawer open={sidebarOpen} onClose={() => setSidebarOpen(false)}>
        {sidebarPanel}
      </TopicOutlineDrawer>

      <div className="relative flex-1 flex flex-col min-w-0 min-h-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="sm:hidden w-full px-4 py-2 bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-left shrink-0 active:bg-slate-100 dark:active:bg-slate-800 transition"
        >
          <span className="text-xs font-semibold text-brand-700 dark:text-brand-300 truncate">
            {parentContext && parentContext !== currentNode?.label
              ? parentContext
              : rootLabel || 'Topic outline'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {progress ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                {progress}
              </span>
            ) : null}
            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </button>
        <div className="flex-1 overflow-y-auto scroll-pt-4 reading-scroll">
          <div className="sm:hidden px-4 pt-3">
            <SlowBurnSiblingRail
              graphData={graphData}
              slowQueue={slowQueue}
              slowIndex={slowIndex}
              currentNodeId={currentNode?.id}
              onJumpToNode={jumpToNode}
            />
          </div>
          {currentNode?.followUp ? (
            <FollowUpSlowBurnContent node={currentNode} onContinueThread={onAskFollowUp} />
          ) : currentNode ? (
            <ContentArea
              node={currentNode}
              parentNode={parentNode}
              parentContext={parentContext}
              rootLabel={rootLabel}
              sessionTopic={sessionTopic}
              groundingContext={groundingContext}
              cache={explanationCache}
              graphData={graphData}
              visitedIds={visitedIds}
              onJumpToNode={jumpToNode}
              onExplore={onExplore}
              onQuizMe={onQuizMe}
              explainMode={explainMode}
              onExplainModeChange={onExplainModeChange}
              onAskFollowUp={onAskFollowUp}
              isExploringTopic={isExploring}
              onExplanationCached={onExplanationCached}
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="rh-text-muted text-sm">Nothing to explore yet.</p>
            </div>
          )}
        </div>

        <div
          className="flex-shrink-0 px-4 sm:px-6 sm:h-16 py-3 sm:py-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-0 bg-white/95 dark:bg-[#15141F]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 z-20"
        >
          {slowQueue.length > 0 && (
            <div className="sm:hidden w-full h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-brand-600 rounded-full transition-all duration-200"
                style={{ width: `${((slowIndex + 1) / slowQueue.length) * 100}%` }}
              />
            </div>
          )}
          {/* Ask follow-up — including the main topic (root) */}
          {onAskFollowUp && currentNode && !currentNode.followUp && (
            <button
              type="button"
              onClick={() => onAskFollowUp(currentNode)}
              data-toolbar-tour="slow-follow-up"
              className="sm:hidden w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                text-sm font-medium transition-all active:scale-95 rh-followup-cta"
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
              className="sm:hidden w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                text-sm font-medium transition-all active:scale-95 rh-followup-cta"
            >
              Continue thread
            </button>
          )}

          {/* Add subtopics progress bar */}
          {isExpanding && (
            <div className="w-full h-1 overflow-hidden rounded-full mb-2" style={{ background: 'var(--rh-border-subtle)' }}>
              <div className="h-full bg-purple-400 animate-progress-indeterminate" />
            </div>
          )}

          {/* Bottom row: progress + back | depth actions + next */}
          <div className="flex items-center justify-between gap-4 w-full min-w-0">
          {/* Left: progress + back */}
          <div className="flex items-center gap-4 min-w-0">
            {slowQueue.length > 0 && (
              <div className="hidden sm:flex items-center gap-2.5">
                <div className="w-20 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all duration-300"
                    style={{ width: `${((slowIndex + 1) / slowQueue.length) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                  {slowIndex + 1} / {slowQueue.length}
                </span>
              </div>
            )}
            {canGoBack && (
              <button
                type="button"
                onClick={back}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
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
                className="sm:hidden rh-explain-outline-btn"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                Enter Subtopics
              </button>
            )}

            {/* Add subtopics (node not yet expanded) */}
            {canGoDeeper && (
              <button
                type="button"
                onClick={() => goDeeper(currentNode)}
                disabled={isExpanding}
                data-toolbar-tour="slow-add-subtopics"
                title={L.addSubtopicsHint}
                aria-label={L.addSubtopics}
                className="disabled:opacity-40 disabled:cursor-not-allowed max-sm:py-1.5 max-sm:px-2 max-sm:text-xs max-sm:gap-1 max-sm:rounded-lg max-sm:font-medium rh-explain-outline-btn sm:inline-flex sm:items-center sm:gap-1.5 sm:px-3.5 sm:py-2 sm:rounded-xl sm:border sm:border-slate-200 sm:dark:border-slate-700 sm:bg-white sm:dark:bg-slate-900 sm:hover:bg-slate-50 sm:dark:hover:bg-slate-800 sm:text-xs sm:font-semibold sm:text-slate-700 sm:dark:text-slate-200 sm:transition"
              >
                {isExpanding ? (
                  <>
                    <div className="w-3.5 h-3.5 max-sm:w-3 max-sm:h-3 sm:w-3 sm:h-3 rounded-full border-2 border-slate-300/50 border-t-brand-600 dark:border-slate-600 dark:border-t-brand-400 animate-spin" />
                    <span className="max-sm:hidden sm:inline">{L.addSubtopicsProgress}</span>
                    <span className="sm:hidden">Adding…</span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline" aria-hidden>
                      +
                    </span>
                    <svg className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5 sm:hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    <span className="hidden sm:inline">Add subtopic</span>
                    <span className="sm:hidden">{L.addSubtopics}</span>
                  </>
                )}
              </button>
            )}

            {/* Next / level-complete / all-done */}
            {isAtEnd ? (
              <div
                className="rh-text-muted flex items-center gap-2 px-4 py-2 rounded-xl text-sm border"
                style={{ borderColor: 'var(--rh-border-faint)' }}
              >
                <svg className="w-4 h-4 text-green-400/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                All explored
              </div>
            ) : isLevelComplete ? (
              <span className="text-xs rh-text-muted italic">
                Level complete — click Back to continue
              </span>
            ) : (
              <button
                type="button"
                onClick={next}
                disabled={!canGoNext}
                data-toolbar-tour="slow-next"
                title={nextNode?.label ? `Next: ${nextNode.label}` : 'Next topic'}
                aria-label={nextNode?.label ? `Next: ${nextNode.label}` : 'Next topic'}
                className="flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl text-sm font-semibold transition-all sm:max-w-[min(100%,20rem)]
                  bg-brand-600 hover:bg-brand-700 text-white shadow-sm
                  disabled:opacity-30 disabled:cursor-not-allowed min-w-0"
              >
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <span className="flex-shrink-0">Next</span>
                  {nextNode?.label ? (
                    <>
                      <span
                        className="text-white/45 font-normal flex-shrink-0 hidden sm:inline"
                        aria-hidden
                      >
                        ·
                      </span>
                      <span className="font-medium text-white/95 truncate hidden sm:inline max-w-[12rem]">
                        {nextNode.label}
                      </span>
                    </>
                  ) : null}
                </span>
                <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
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
