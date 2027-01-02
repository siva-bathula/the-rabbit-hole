import { useState, useCallback, useRef } from 'react';
import { isPrimaryGraphRoot } from '../lib/graphRoot.js';
import ExplainDepthControls from './ExplainDepthControls.jsx';
import ExplainPanelAd from './ExplainPanelAd.jsx';
import AffiliateOfferLinks from './AffiliateOfferLinks.jsx';
import RelatedConceptChips from './RelatedConceptChips.jsx';
import RequestNotice from './RequestNotice.jsx';
import { exploreActionLabels as L } from '../lib/exploreActionLabels.js';
import WikipediaResourceRow from './WikipediaResourceRow.jsx';
import { useNodeWikipedia } from '../hooks/useNodeWikipedia.js';
import {
  explainParentContext,
  useNodeReaderExplanation,
} from '../hooks/useNodeReaderExplanation.js';
import GraphReaderFollowUp from './GraphReaderFollowUp.jsx';

export default function NodeReaderPanel({
  node,
  rootTopic,
  sessionTopic = '',
  groundingContext = '',
  explanationCache,
  explainMode = 'normal',
  onExplainModeChange,
  onExplanationCached,
  layout = 'drawer',
  titleId = 'node-reader-title',
  onClose,
  onExpand,
  onCollapse,
  isExpanding,
  isExpanded,
  showAddRootLevel = false,
  onAddRootLevel,
  isAddingRootLevel = false,
  onExplore,
  onForkHole,
  onAskFollowUp,
  onQuizMe,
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
    handleReload,
    handlePullThread,
    reloadNonce,
  } = useNodeReaderExplanation({
    node,
    rootTopic,
    sessionTopic,
    groundingContext,
    explanationCache,
    explainMode,
    onExplanationCached,
  });

  const [copied, setCopied] = useState(false);
  const [copiedDeeper, setCopiedDeeper] = useState(false);
  const wikiCacheRef = useRef(null);
  if (!wikiCacheRef.current) wikiCacheRef.current = new Map();

  const { wikipedia, wikiLoading } = useNodeWikipedia({
    node,
    parentContext: node ? explainParentContext(node, rootTopic) : '',
    rootTopic: rootTopic || '',
    sessionTopic,
    enabled: Boolean(node && !node.followUp),
    wikiCacheRef,
  });

  const handleCopy = useCallback((code) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, []);

  if (!node) return null;

  const handleExpand = () => onExpand?.(node);
  const isSheet = layout === 'sheet';
  const isDrawer = layout === 'drawer';
  const isGraphRootDrawer = isDrawer && isPrimaryGraphRoot(node.id);
  const showProminentRootSubtopics = isGraphRootDrawer || isSheet;
  const eyebrow = explainParentContext(node, rootTopic);

  return (
    <div
      className={`rh-explain-panel flex flex-col min-h-0 ${
        isSheet
          ? 'h-full flex-1 rounded-t-2xl border shadow-2xl'
          : 'h-full rounded-none border-0 shadow-none'
      }`}
      style={isSheet ? { backdropFilter: 'blur(20px)' } : undefined}
    >
            {isSheet ? (
              <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
                <div className="w-10 h-1 rounded-full bg-white/20" />
              </div>
            ) : null}

            {/* Add subtopics progress bar */}
            {isExpanding && (
              <div className="w-full h-1 bg-white/10 overflow-hidden flex-shrink-0">
                <div className="h-full bg-purple-400 animate-progress-indeterminate" />
              </div>
            )}

            {/* Header */}
            <div className="px-6 pt-3 pb-4 border-b border-[color:var(--rh-border-subtle)] flex-shrink-0">
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-1 block truncate">
                    {eyebrow}
                  </span>
                  <h2
                    id={titleId}
                    className="text-xl sm:text-2xl font-bold rh-text-heading leading-snug line-clamp-2 sm:line-clamp-3 pr-1"
                    title={node.label}
                  >
                    {node.label}
                  </h2>
                </div>
                <button
                  onClick={onClose}
                  className="mt-1 p-1.5 rounded-lg rh-text-muted hover:text-[var(--rh-heading)] hover:bg-white/10 transition-colors flex-shrink-0"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <ExplainDepthControls
                explainMode={explainMode}
                onExplainModeChange={onExplainModeChange}
                showRegenerate={Boolean(explanation || (isLoading && reloadNonce > 0))}
                onRegenerate={handleReload}
                isLoading={isLoading}
                headerSpinner={isLoading && explainMode !== 'normal'}
              />
            </div>

            {/* Add subtopics progress banner */}
            {isExpanding && (
              <div
                className="flex items-center gap-3 px-5 py-3 flex-shrink-0"
                style={{ background: 'rgba(168,85,247,0.12)', borderBottom: '1px solid rgba(168,85,247,0.2)' }}
              >
                <div className="w-4 h-4 rounded-full border-2 border-purple-400/30 border-t-purple-400 animate-spin flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-purple-300 text-sm font-medium">{L.addSubtopicsProgress}</p>
                  <p className="text-purple-300/50 text-xs mt-0.5">Fetching subtopics for <span className="text-purple-300/80">{node.label}</span></p>
                </div>
                {/* Animated progress bar */}
                <div className="w-20 h-1 rounded-full bg-purple-900/60 overflow-hidden flex-shrink-0">
                  <div
                    className="h-full rounded-full bg-purple-400"
                    style={{ animation: 'progressSlide 1.6s ease-in-out infinite' }}
                  />
                </div>
              </div>
            )}

            {/* Content — grows and scrolls */}
            <div className="px-6 py-5 overflow-y-auto flex-1 min-h-0">
              {isLoading && (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <div className="w-8 h-8 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
                  <p className="rh-text-muted text-sm">Thinking...</p>
                </div>
              )}

              {error && !isLoading && (
                <RequestNotice
                  kind={errorKind}
                  message={error}
                  onRetry={handleReload}
                />
              )}

              {explanation && !isLoading && (
                <div className="space-y-5">
                  <p className="rh-explain-disclaimer" role="note">
                    AI-generated from language models and optional sources (e.g. Wikipedia). May be incomplete,
                    imprecise, or out of date — verify important facts yourself.
                  </p>
                  {/* Summary */}
                  <p className="rh-text-body leading-relaxed text-base">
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
                            <>
                              <svg className="w-3.5 h-3.5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              <span className="text-green-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="rh-code-pre">
                        <code>{explanation.code}</code>
                      </pre>
                    </div>
                  )}

                  {/* Key Insights */}
                  {explanation.details?.length > 0 && (
                    <div className={isDrawer ? 'pt-3 border-t border-slate-200/80 dark:border-slate-800' : ''}>
                      <h3
                        className={
                          isDrawer
                            ? 'text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400'
                            : 'text-xs font-semibold uppercase tracking-widest text-cyan-400 mb-3'
                        }
                      >
                        Key Insights
                      </h3>
                      <ul
                        className={
                          isDrawer
                            ? 'mt-2.5 space-y-2.5 text-[13.5px] text-slate-700 dark:text-slate-300 leading-relaxed'
                            : 'space-y-2.5'
                        }
                      >
                        {explanation.details.map((insight, i) => (
                          <li key={i} className="flex gap-3">
                            <span className="mt-1.5 flex-shrink-0 w-1.5 h-1.5 rounded-full bg-sky-500" />
                            <span className={isDrawer ? '' : 'rh-text-body text-sm leading-relaxed'}>
                              {insight}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {isDrawer && onAskFollowUp ? (
                    <GraphReaderFollowUp
                      node={node}
                      onAskFollowUp={onAskFollowUp}
                      disabled={isLoading}
                    />
                  ) : null}

                  {/* External Resources */}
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
                            <span className="flex-1 truncate">
                              {explanation.learnMore.title}
                            </span>
                            <svg className="rh-explain-resource-chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </a>
                        )}
                        <AffiliateOfferLinks offers={explanation.affiliateOffers} />
                      </div>
                    </div>
                  )}

                  {/* Related Concepts — click to explore */}
                  {explanation.related?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-widest text-amber-400 mb-3">
                        Related Concepts
                      </h3>
                      <RelatedConceptChips related={explanation.related} onExplore={onExplore} />
                      <p className="rh-text-muted text-xs mt-2">Tap any concept to explore it</p>
                    </div>
                  )}

                  {/* Open in new exploration (fork) */}
                  {onForkHole && !isGraphRootDrawer && (
                    <div className="pt-1">
                      <button
                        onClick={() => onForkHole(node.label)}
                        className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl
                          text-xs font-medium transition-all border
                          bg-white/3 border-[color:var(--rh-border-faint)] rh-text-muted
                          hover:bg-cyan-500/10 hover:border-cyan-500/25 hover:text-cyan-300/80"
                      >
                        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        Open in new exploration
                      </button>
                    </div>
                  )}

                  <ExplainPanelAd
                    active
                    nodeId={node.id}
                    nodeLabel={node.label}
                    rootTopic={rootTopic}
                    sessionTopic={sessionTopic}
                  />

                  {/* Key Takeaway card */}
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

                  {/* Quiz Me */}
                  {onQuizMe && explanation && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onQuizMe(node, explanation)}
                        className="rh-quiz-cta active:scale-95"
                      >
                        <span>🧠</span>
                        Quiz Me on This
                      </button>
                    </div>
                  )}

                  {/* Longer write-up — same node, no map change */}
                  {!deeperContent && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handlePullThread}
                        disabled={isPulling}
                        title={L.readMoreHint}
                        aria-label={L.readMore}
                        className="rh-explain-ghost-btn disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isPulling ? (
                          <span className="flex items-center gap-2">
                            <div className="w-3.5 h-3.5 rounded-full border-2 border-white/20 border-t-purple-400 animate-spin" />
                            {L.readMoreProgress}
                          </span>
                        ) : (
                          <>
                            <span>{L.readMore}</span>
                            <span className="text-[10px] font-normal rh-text-muted">Same topic · no new map nodes</span>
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
                    <div className="space-y-5 pt-2 border-t border-[color:var(--rh-border-faint)]">
                      <div className="flex items-center gap-2 pt-1">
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
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors
                                rh-text-muted hover:text-[var(--rh-heading)] hover:bg-white/10"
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

            {/* AI disclaimer */}
            <p className="px-6 pb-3 text-center rh-text-muted text-xs leading-relaxed">
              AI-generated · may be inaccurate · not professional advice
            </p>

            {/* Footer actions */}
            <div className="px-6 pt-4 pb-4 border-t border-[color:var(--rh-border-subtle)] flex flex-col gap-2.5 flex-shrink-0">
              {showAddRootLevel && isPrimaryGraphRoot(node.id) && onAddRootLevel && (
                showProminentRootSubtopics ? (
                  <button
                    type="button"
                    onClick={onAddRootLevel}
                    disabled={isAddingRootLevel || isExpanding}
                    title={L.addSubtopicsHint}
                    aria-label={L.addSubtopics}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-sm transition-all
                      bg-purple-600 hover:bg-purple-500 active:scale-95 text-white
                      disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
                  >
                    {isAddingRootLevel ? (
                      <>
                        <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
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
                ) : (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={onAddRootLevel}
                      disabled={isAddingRootLevel || isExpanding}
                      className="flex items-center justify-center p-2 rounded-xl transition-all
                        bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100 border border-cyan-400/25 active:scale-[0.98]
                        disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Add more topics on the map"
                      aria-label="Add more topics to map"
                    >
                      {isAddingRootLevel ? (
                        <div className="w-4 h-4 rounded-full border-2 border-cyan-200/30 border-t-cyan-100 animate-spin" />
                      ) : (
                        <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                      )}
                    </button>
                  </div>
                )
              )}
              {onAskFollowUp && !isDrawer && (
                <button
                  type="button"
                  onClick={() => onAskFollowUp(node)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium transition-all rh-followup-cta active:scale-95"
                >
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Ask a follow-up
                </button>
              )}
            <div className="flex gap-3">
              {!isPrimaryGraphRoot(node.id) && !node.followUp && onExpand && (isExpanded ? (
                <button
                  onClick={() => onCollapse(node)}
                  className="rh-explain-outline-btn flex-1 active:scale-95 font-semibold"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M5 15l7-7 7 7" />
                  </svg>
                  Collapse
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleExpand}
                  disabled={isExpanding}
                  title={L.addSubtopicsHint}
                  aria-label={L.addSubtopics}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 max-sm:py-1.5 max-sm:px-2.5 rounded-xl font-semibold text-sm max-sm:text-xs transition-all
                    bg-purple-600 hover:bg-purple-500 active:scale-95 text-white
                    disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 max-sm:gap-1"
                >
                  {isExpanding ? (
                    <>
                      <div className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span className="max-sm:hidden">{L.addSubtopicsProgress}</span>
                      <span className="sm:hidden">Adding…</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M19 9l-7 7-7-7" />
                      </svg>
                      {L.addSubtopics}
                    </>
                  )}
                </button>
              ))}
              <button
                onClick={onClose}
                className="rh-ghost-btn px-4 py-2.5 rounded-xl text-sm font-medium"
              >
                Close
              </button>
            </div>
            </div>
    </div>
  );
}
