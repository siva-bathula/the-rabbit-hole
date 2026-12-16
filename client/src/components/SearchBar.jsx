import { useState, useRef, useEffect, useCallback } from 'react';
import RequestNotice from './RequestNotice.jsx';
import LandingGraphDemo from './LandingGraphDemo.jsx';
import HomeFooterAd from './HomeFooterAd.jsx';
import SiteLegalLinks from './SiteLegalLinks.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { UPFRONT_TOPICS_LABEL, UPFRONT_TOPICS_HOME_ARIA } from '../lib/upfrontTopicsCopy.js';

export function getRandomN(arr, n) {
  // Handle cases where n is greater than the array length
  const size = n > arr.length ? arr.length : n;
  
  // Create a copy to avoid mutating the original array
  const shuffled = [...arr];
  
  // Fisher-Yates Shuffle (partial)
  for (let i = shuffled.length - 1; i > shuffled.length - 1 - size; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled.slice(-size);
}

/** Typewriter placeholder — mix of questions and topics so both feel natural. */
const PLACEHOLDER_SUGGESTIONS = [
  'Why is the sky blue?',
  'How does CRISPR actually work?',
  'What caused the 2008 financial crisis?',
  'Quantum Mechanics',
  'Why do we forget dreams?',
  'Artificial Intelligence',
  'What is consciousness?',
  'Behavioral Economics',
  'How do black holes form?',
  'Stoicism',
  'Why does music give us chills?',
  'Game Theory',
];

export { STATIC_TOPICS, pickWeightedPopularTopics } from '../lib/popularTopics.js';

export function sessionListTitle(s) {
  return (s.displayName && String(s.displayName).trim()) || s.topic;
}

export default function SearchBar({
  onSearch,
  isLoading,
  mode,
  onModeChange,
  preloadRingEnabled = false,
  onPreloadRingChange,
  savedSessionCount = 0,
  prefillTopic = '',
  onOpenFeaturedExploration,
  onCopyFeaturedShareLink,
  onOpenSampleExploration,
  featuredExploration = null,
  requestNotice = null,
  onCancelExplore,
  onClearRequestNotice,
  colorTheme = 'dark',
  onColorThemeToggle,
  explorationLocked = false,
}) {
  const [topic, setTopic] = useState(prefillTopic);
  const [submittedTopic, setSubmittedTopic] = useState('');
  const [loadingSlow, setLoadingSlow] = useState(false);
  const inputRef = useRef(null);
  const typingRef = useRef(null);
  // Typewriter uses refs — no state updates during animation so zero extra renders
  const suggestionIndexRef = useRef(0);

  useEffect(() => {
    if (!isLoading) {
      setLoadingSlow(false);
      return;
    }
    const t = setTimeout(() => setLoadingSlow(true), 28_000);
    return () => clearTimeout(t);
  }, [isLoading]);

  // When a fork pre-fills the topic, sync it into state
  useEffect(() => {
    if (prefillTopic) {
      setTopic(prefillTopic);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [prefillTopic]);

  // Cycle through placeholder suggestions with typewriter effect.
  // Writes directly to the DOM via inputRef — no React state updates, zero re-renders.
  useEffect(() => {
    let charIndex = 0;
    let isDeleting = false;
    let pauseCount = 0;

    const type = () => {
      const currentSuggestion = PLACEHOLDER_SUGGESTIONS[suggestionIndexRef.current];
      if (isDeleting) {
        const text = currentSuggestion.slice(0, charIndex);
        if (inputRef.current) inputRef.current.placeholder = text;
        charIndex--;
        if (charIndex < 0) {
          isDeleting = false;
          suggestionIndexRef.current = (suggestionIndexRef.current + 1) % PLACEHOLDER_SUGGESTIONS.length;
          charIndex = 0;
          typingRef.current = setTimeout(type, 400);
          return;
        }
        typingRef.current = setTimeout(type, 50);
      } else {
        const text = currentSuggestion.slice(0, charIndex);
        if (inputRef.current) inputRef.current.placeholder = text;
        charIndex++;
        if (charIndex > currentSuggestion.length) {
          pauseCount++;
          if (pauseCount > 20) {
            isDeleting = true;
            pauseCount = 0;
          }
          typingRef.current = setTimeout(type, 80);
          return;
        }
        typingRef.current = setTimeout(type, 80);
      }
    };

    typingRef.current = setTimeout(type, 600);
    return () => clearTimeout(typingRef.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const runSearch = useCallback(
    (query) => {
      const trimmed = String(query || '').trim();
      if (!trimmed || isLoading || explorationLocked) return;
      setTopic(trimmed);
      setSubmittedTopic(trimmed);
      onSearch(trimmed);
    },
    [isLoading, explorationLocked, onSearch],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(topic);
  };

  const libraryHint =
    savedSessionCount > 0 ? `${savedSessionCount} saved on this device` : null;

  return (
    <div className="min-h-screen flex flex-col items-center px-4 relative overflow-y-auto overflow-x-hidden w-full max-w-[100vw] rh-page-bg">
      {onColorThemeToggle && (
        <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
          <ThemeToggle theme={colorTheme} onToggle={onColorThemeToggle} compact />
        </div>
      )}
      {/* Background radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 40%, var(--rh-glow) 0%, transparent 70%)',
        }}
      />
      {/* Subtle grid lines */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30 rh-home-grid"
      />

      <div className="relative z-10 w-full max-w-xl min-w-0 text-center flex-1 flex flex-col justify-center py-16 min-h-0">
        {isLoading ? (
          /* ── Loading state ── */
          <div className="flex flex-col items-center gap-6 py-8">
            {/* Spinning ring */}
            <div className="relative flex items-center justify-center">
              <div
                className="w-16 h-16 rounded-full border-4 border-purple-500/20 border-t-purple-400 animate-spin"
              />
              <span className="absolute text-2xl">🕳️</span>
            </div>

            <div className="space-y-2">
              <p className="rh-text-heading font-bold text-xl tracking-tight">
                Going down the rabbit hole…
              </p>
              {submittedTopic && (
                <p className="rh-loading-topic mx-auto mt-1">{submittedTopic}</p>
              )}
              <p className="rh-text-muted text-sm animate-pulse mt-2">
                Mapping the knowledge graph…
              </p>
              {loadingSlow && (
                <div className="mt-4 space-y-3">
                  <p className="rh-loading-warn">
                    Still working… or verification may have failed silently.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onCancelExplore?.();
                      setLoadingSlow(false);
                    }}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-purple-600 hover:bg-purple-500 transition-colors"
                  >
                    Cancel and try again
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ── Default search state ── */
          <>
            <LandingGraphDemo colorTheme={colorTheme} />

            <div className="mb-2 flex justify-center">
              <span className="inline-block w-10 h-10 rounded-full bg-purple-600/20 border border-purple-500/30 text-xl flex items-center justify-center">
                🕳️
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-black rh-text-heading mb-2 tracking-tight">
              The Rabbit Hole
            </h1>
            <p className="rh-text-muted text-[0.9375rem] sm:text-base mb-3 leading-snug max-w-md mx-auto text-balance">
              Not another answer box — a rabbit-hole exploration map you click through, branch by branch.
            </p>
            <div className="mb-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <a
                href="/how-it-works.html"
                className="text-sm font-medium text-purple-400/90 hover:text-purple-300 underline-offset-2 hover:underline transition-colors"
              >
                How it works
              </a>
              {onOpenSampleExploration && !explorationLocked && (
                <>
                  <span className="text-purple-500/35 text-sm select-none" aria-hidden>
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSampleExploration}
                    className="text-sm font-medium text-purple-400/90 hover:text-purple-300 underline-offset-2 hover:underline transition-colors"
                  >
                    Take A Tour
                  </button>
                </>
              )}
              <span className="text-purple-500/35 text-sm select-none" aria-hidden>
                ·
              </span>
              <a
                href="/library"
                className="text-sm font-medium text-purple-400/90 hover:text-purple-300 underline-offset-2 hover:underline transition-colors"
              >
                Your library
              </a>
              <span className="text-purple-500/35 text-sm select-none" aria-hidden>
                ·
              </span>
              <a
                href="/featured"
                className="text-sm font-medium text-purple-400/90 hover:text-purple-300 underline-offset-2 hover:underline transition-colors"
              >
                Featured Archive
              </a>
              <span className="text-purple-500/35 text-sm select-none" aria-hidden>
                ·
              </span>
              <a
                href="/learn/"
                className="text-sm font-medium text-purple-400/90 hover:text-purple-300 underline-offset-2 hover:underline transition-colors"
              >
                Topic guides
              </a>
            </div>

            {/* View mode + preload (independent toggles) */}
            <div className="mb-5 flex flex-col items-center gap-3 w-full max-w-md mx-auto px-1">
              <div
                className="grid grid-cols-2 w-full p-1 rounded-2xl border gap-1 rh-mode-switcher"
                role="group"
                aria-label="Exploration view"
              >
                <button
                  type="button"
                  onClick={() => onModeChange('fast')}
                  disabled={explorationLocked}
                  className={`min-w-0 px-2 py-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all leading-tight
                    disabled:opacity-45 disabled:cursor-not-allowed ${
                    mode === 'fast'
                      ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40'
                      : 'text-white/45 hover:text-white/70'
                  }`}
                >
                  <span className="sm:hidden">Graph</span>
                  <span className="hidden sm:inline">Graph view</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('slow')}
                  disabled={explorationLocked}
                  className={`min-w-0 px-2 py-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all leading-tight
                    disabled:opacity-45 disabled:cursor-not-allowed ${
                    mode === 'slow'
                      ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40'
                      : 'text-white/45 hover:text-white/70'
                  }`}
                >
                  <span className="sm:hidden">Slow</span>
                  <span className="hidden sm:inline">Slow Burn</span>
                </button>
              </div>
              <p className="rh-text-muted text-xs opacity-80 text-center px-1 -mt-1">
                {mode === 'slow'
                  ? 'One concept at a time, guided reading'
                  : 'Pan and zoom the full map — open nodes to read'}
              </p>

              <div className="w-full">
                <p className="rh-home-label text-center mb-2">{UPFRONT_TOPICS_LABEL}</p>
                <div
                  className="grid grid-cols-2 w-full p-1 rounded-2xl border gap-1 rh-mode-switcher"
                  role="group"
                  aria-label={UPFRONT_TOPICS_HOME_ARIA}
                >
                  <button
                    type="button"
                    onClick={() => onPreloadRingChange?.(false)}
                    disabled={explorationLocked}
                    className={`min-w-0 px-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all
                      disabled:opacity-45 disabled:cursor-not-allowed ${
                      !preloadRingEnabled
                        ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40'
                        : 'text-white/45 hover:text-white/70'
                    }`}
                    aria-pressed={!preloadRingEnabled}
                  >
                    Off
                  </button>
                  <button
                    type="button"
                    onClick={() => onPreloadRingChange?.(true)}
                    disabled={explorationLocked}
                    className={`min-w-0 px-2 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all
                      disabled:opacity-45 disabled:cursor-not-allowed ${
                      preloadRingEnabled
                        ? 'bg-amber-500 text-white shadow-lg shadow-amber-900/35'
                        : 'text-white/45 hover:text-white/70'
                    }`}
                    aria-pressed={preloadRingEnabled}
                  >
                    On
                  </button>
                </div>
                <p className="rh-text-muted text-[11px] sm:text-xs opacity-75 text-center mt-2 px-1 leading-snug">
                  {preloadRingEnabled
                    ? 'When you search, the main topic and every branch around it load together'
                    : 'Open each topic to load its explanation (less data up front)'}
                </p>
              </div>
            </div>

            {/* Search form */}
            <form onSubmit={handleSubmit} className="relative">
              <input
                ref={inputRef}
                type="text"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  onClearRequestNotice?.();
                }}
                placeholder={
                  explorationLocked
                    ? 'Guided tour starts shortly — search unlocks after'
                    : 'Ask a question or enter a topic…'
                }
                disabled={explorationLocked}
                readOnly={explorationLocked}
                autoFocus={!explorationLocked}
                aria-disabled={explorationLocked}
                className="rh-search-input w-full px-5 py-4 pr-14 rounded-2xl text-base font-medium outline-none transition-all
                  disabled:opacity-55 disabled:cursor-not-allowed"
                style={{
                  boxShadow: topic
                    ? '0 0 0 2px rgba(168,85,247,0.4), 0 20px 40px rgba(0,0,0,0.15)'
                    : '0 12px 32px rgba(0,0,0,0.08)',
                }}
                onFocus={(e) => {
                  e.target.style.border = '1px solid rgba(168,85,247,0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.border = '1px solid rgba(255,255,255,0.12)';
                }}
              />

              <button
                type="submit"
                disabled={explorationLocked || !topic.trim()}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl
                  flex items-center justify-center transition-all
                  bg-purple-600 hover:bg-purple-500 active:scale-95
                  disabled:opacity-30 disabled:cursor-not-allowed disabled:scale-100"
              >
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                    d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </form>

            {requestNotice?.message && (
              <div className="mt-4 text-left">
                <RequestNotice
                  kind={requestNotice.kind}
                  title={requestNotice.title}
                  message={requestNotice.message}
                />
              </div>
            )}

            {featuredExploration && onOpenFeaturedExploration && (
              <div className="mt-6 w-full min-w-0 max-w-md mx-auto text-left">
                <p className="rh-home-label text-center mb-2">Today&apos;s exploration</p>
                <button
                  type="button"
                  onClick={() => onOpenFeaturedExploration()}
                  disabled={explorationLocked}
                  aria-disabled={explorationLocked || featuredExploration.ready === false}
                  className="rh-home-panel w-full px-4 py-3.5 rounded-2xl text-left transition-all
                    hover:border-purple-500/40 border border-purple-500/25
                    bg-gradient-to-br from-purple-500/10 to-transparent active:scale-[0.99]
                    disabled:opacity-55 disabled:cursor-not-allowed disabled:hover:border-purple-500/25
                    aria-disabled:opacity-70 aria-disabled:cursor-wait"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="flex-shrink-0 w-9 h-9 rounded-xl bg-purple-600/25 border border-purple-500/30
                        flex items-center justify-center text-lg"
                      aria-hidden
                    >
                      ✦
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold rh-text-body leading-snug">
                        {featuredExploration.title}
                      </p>
                      <p className="rh-home-hint text-[11px] mt-1 leading-relaxed">
                        {featuredExploration.blurb}
                      </p>
                      <p className="text-[10px] font-medium text-purple-300/90 mt-2">
                        {featuredExploration.ready === false
                          ? 'Map is still preparing — check back soon'
                          : `${featuredExploration.nodeCount ?? '…'} nodes · explanations ready on root & subtopics · Open map →`}
                      </p>
                    </div>
                  </div>
                </button>
                {featuredExploration.ready !== false &&
                  featuredExploration.shareId &&
                  featuredExploration.dateKey &&
                  onCopyFeaturedShareLink && (
                  <button
                    type="button"
                    disabled={explorationLocked}
                    onClick={() => onCopyFeaturedShareLink(featuredExploration.dateKey)}
                    className="mt-2 w-full text-center text-[11px] font-semibold text-purple-400/90 hover:text-purple-300 disabled:opacity-45"
                  >
                    Copy share link for today&apos;s map
                  </button>
                )}
              </div>
            )}

            <a
              href="/library"
              className="mt-6 w-full min-w-0 max-w-md mx-auto block rh-home-panel rounded-2xl px-4 py-3.5 text-left
                border border-purple-500/20 hover:border-purple-500/35 transition-colors"
            >
              <p className="text-sm font-semibold rh-text-body">Your library</p>
              <p className="rh-home-hint text-[11px] mt-1 leading-relaxed">
                Saved maps, recent searches, shared links, and topic ideas — all on this device.
              </p>
              {libraryHint ? (
                <p className="text-[10px] font-medium text-purple-300/90 mt-2">{libraryHint}</p>
              ) : null}
            </a>

          </>
        )}
      </div>

      {!isLoading && (
        <footer className="relative z-10 w-full max-w-xl mx-auto flex flex-col items-center gap-3 pb-6 pt-4 mt-auto flex-shrink-0">
          <HomeFooterAd />
          <p className="rh-text-muted text-xs text-center px-2 opacity-80">
            {mode === 'slow'
              ? 'Guided reading · one concept at a time · go as deep as you want'
              : 'Click a node to read · "Add subtopics" grows the map · "Read more" lengthens the article'}
          </p>
          <p className="rh-text-muted text-xs text-center px-2 opacity-70">
            AI-generated content · may be inaccurate · not professional advice
          </p>
          <SiteLegalLinks className="pt-1" />
        </footer>
      )}
    </div>
  );
}
