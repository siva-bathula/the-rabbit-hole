import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import RequestNotice from './RequestNotice.jsx';
import LandingGraphDemo from './LandingGraphDemo.jsx';
import { LEARN_FLAGSHIP_GUIDES } from '../data/learnFlagshipGuides.js';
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

function sessionListTitle(s) {
  return (s.displayName && String(s.displayName).trim()) || s.topic;
}

export default function SearchBar({
  onSearch,
  isLoading,
  mode,
  onModeChange,
  preloadRingEnabled = false,
  onPreloadRingChange,
  sessions = [],
  activeSessionId,
  onSwitchSession,
  onOpenSessions,
  prefillTopic = '',
  staticPicks = [],
  searchHistory = [],
  onRecentSearch,
  onOpenSharedGraph,
  onOpenFeaturedExploration,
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
  const [trendingTopics, setTrendingTopics] = useState([]);
  const [shareLinkInput, setShareLinkInput] = useState('');
  const [shareLinkError, setShareLinkError] = useState('');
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

  // Fetch server-warmed trending topics on mount; retry up to 3 times if cache is still warming
  useEffect(() => {
    let attempts = 0;
    let timerId;

    const load = () => {
      fetch('/api/trending', { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data.topics) && data.topics.length > 0) {
            setTrendingTopics(data.topics);
          } else if (attempts < 3) {
            // Cache still warming — retry with back-off (5s, 10s, 20s)
            attempts += 1;
            if (timerId) clearTimeout(timerId);
            timerId = setTimeout(load, 5000 * attempts);
          }
        })
        .catch(() => {
          if (attempts < 3) {
            attempts += 1;
            if (timerId) clearTimeout(timerId);
            timerId = setTimeout(load, 5000 * attempts);
          }
        });
    };

    load();
    return () => clearTimeout(timerId);
  }, []);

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

  // Memoised sort — only recomputes when `sessions` reference changes, not on every render
  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => (b.lastUsedAt ?? b.createdAt ?? 0) - (a.lastUsedAt ?? a.createdAt ?? 0)),
    [sessions],
  );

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

  const handleSuggestionClick = (s) => {
    const label = String(s || '').trim();
    if (!label || isLoading || explorationLocked) return;
    setTopic(label);
    setSubmittedTopic(label);
    onSearch({ query: label, displayLabel: label, source: 'popular_chip' });
  };

  const sharedSessions = useMemo(
    () => sortedSessions.filter((s) => s.shareId),
    [sortedSessions],
  );

  const normTopicKey = (t) => String(t || '').trim().toLowerCase();

  const sessionByRecentKey = useMemo(() => {
    const map = new Map();
    for (const s of sessions) {
      if (!s?.graphData?.nodes?.length) continue;
      for (const label of [s.topic, s.displayName, s.rootLabel]) {
        const key = normTopicKey(label);
        if (!key) continue;
        const prev = map.get(key);
        const score = (x) => x?.lastUsedAt ?? x?.createdAt ?? 0;
        if (!prev || score(s) >= score(prev)) map.set(key, s);
      }
    }
    return map;
  }, [sessions]);

  const recentSearchChips = useMemo(() => {
    const continueKeys = new Set(
      sortedSessions.slice(0, 2).map((s) => normTopicKey(sessionListTitle(s))),
    );
    return searchHistory
      .slice(0, 5)
      .filter((q) => !continueKeys.has(normTopicKey(q)));
  }, [searchHistory, sortedSessions]);

  const parseShareId = (text) => {
    const raw = String(text || '').trim();
    if (/^[a-z0-9]{8}$/.test(raw)) return raw;
    try {
      const url = new URL(raw.includes('://') ? raw : `https://x/?${raw}`);
      const fromQuery = url.searchParams.get('share');
      if (fromQuery && /^[a-z0-9]{8}$/.test(fromQuery)) return fromQuery;
    } catch {
      /* not a URL */
    }
    const m = raw.match(/share=([a-z0-9]{8})/i) || raw.match(/\/([a-z0-9]{8})(?:\?|$)/);
    return m?.[1] || null;
  };

  const handleOpenShareLink = (e) => {
    e.preventDefault();
    if (explorationLocked) return;
    const id = parseShareId(shareLinkInput);
    if (!id) {
      setShareLinkError('Paste a link like yoursitename.org/?share=abcd1234');
      return;
    }
    setShareLinkError('');
    setShareLinkInput('');
    onOpenSharedGraph?.(id);
  };

  const copyShareUrl = async (id) => {
    const url = `${window.location.origin}/?share=${id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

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

            <div className="mb-6 max-w-md mx-auto text-center">
              <p className="text-[11px] uppercase tracking-wide rh-text-muted opacity-80 mb-2">
                Read before you explore
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5">
                {LEARN_FLAGSHIP_GUIDES.map((g) => (
                  <a
                    key={g.href}
                    href={g.href}
                    className="text-xs font-medium text-purple-400/85 hover:text-purple-300 underline-offset-2 hover:underline transition-colors"
                  >
                    {g.label}
                  </a>
                ))}
              </div>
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
                        ? 'bg-purple-600/90 text-white shadow-md shadow-purple-900/30'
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

            {recentSearchChips.length > 0 && (
              <div className="mt-5">
                <p className="rh-home-label mb-2 text-center">Recent searches</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {recentSearchChips.map((q) => {
                    const saved = sessionByRecentKey.get(normTopicKey(q));
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() =>
                          onRecentSearch ? onRecentSearch(q) : runSearch(q)
                        }
                        disabled={explorationLocked}
                        title={
                          explorationLocked
                            ? 'Finish the guided tour to explore'
                            : saved
                              ? `Continue your map (${saved.nodeCount} nodes)`
                              : 'Search again'
                        }
                        className="rh-home-chip disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {q}
                        {saved ? (
                          <span className="ml-1.5 text-[10px] text-purple-300/80 tabular-nums">
                            · {saved.nodeCount}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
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
              </div>
            )}

            {/* Shared maps growth loop */}
            <div className="mt-6 w-full min-w-0 max-w-md mx-auto text-left overflow-hidden">
              <p className="rh-home-label text-center mb-2">
                Shared explorations
              </p>
              <p className="rh-home-hint text-center mb-3 px-1">
                Finish a map, tap Share in the graph — anyone with the link picks up your explored nodes.
              </p>
              {sharedSessions.length > 0 && (
                <div className="flex flex-col gap-2 mb-3 w-full min-w-0">
                  {sharedSessions.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className="rh-home-panel flex flex-col sm:flex-row sm:items-center gap-2 w-full min-w-0 max-w-full px-3 py-2 rounded-xl text-left"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenSharedGraph?.(s.shareId)}
                        disabled={explorationLocked}
                        className="w-full sm:flex-1 min-w-0 max-w-full text-left disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <span className="text-xs font-semibold rh-text-body truncate block max-w-full">
                          {sessionListTitle(s)}
                        </span>
                        <span className="text-[10px] rh-text-muted truncate block">Open shared map</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyShareUrl(s.shareId)}
                        className="rh-copy-link-btn w-full sm:w-auto shrink-0 text-[10px] font-medium px-2 py-1.5 rounded-lg text-purple-200
                          border border-purple-500/30 hover:bg-purple-500/10 text-center sm:text-left"
                      >
                        Copy link
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={handleOpenShareLink} className="flex flex-col sm:flex-row gap-2 w-full min-w-0">
                <input
                  type="text"
                  value={shareLinkInput}
                  onChange={(e) => {
                    setShareLinkInput(e.target.value);
                    setShareLinkError('');
                  }}
                  placeholder="Paste a friend’s ?share= link"
                  disabled={explorationLocked}
                  className="rh-home-inline-input flex-1 min-w-0 px-3 py-2 rounded-xl text-xs outline-none
                    disabled:opacity-45 disabled:cursor-not-allowed"
                />
                <button
                  type="submit"
                  disabled={explorationLocked}
                  className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold text-white
                    bg-purple-600 hover:bg-purple-500 transition-colors
                    disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Open
                </button>
              </form>
              {shareLinkError && (
                <p className="text-orange-300/80 text-[10px] mt-1.5 text-center">{shareLinkError}</p>
              )}
            </div>

            {/* Recent sessions (2) + Sessions drawer */}
            {sortedSessions.length > 0 && (
              <div className="mt-5">
                <p className="rh-home-label mb-2 flex items-center justify-center gap-1.5">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  Continue exploring
                </p>
                {sortedSessions.length > 2 && (
                  <p className="rh-home-hint text-center mb-2">
                    Showing 2 most recent — open Sessions for all {sortedSessions.length}.
                  </p>
                )}
                <div className="flex gap-2 pb-1 justify-center flex-wrap items-stretch w-full min-w-0 max-w-full">
                  {sortedSessions.slice(0, 2).map((s) => {
                    const isActive = s.id === activeSessionId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSwitchSession?.(s.id)}
                        disabled={explorationLocked}
                        className={`flex flex-col items-start gap-1 px-3 py-2 rounded-xl text-left transition-all min-w-0 w-[calc(50%-0.25rem)] max-w-[10rem] sm:max-w-[11rem]
                          disabled:opacity-45 disabled:cursor-not-allowed ${
                          isActive ? 'rh-home-panel rh-home-panel-active' : 'rh-home-panel'
                        }`}
                      >
                        <span className="text-xs font-semibold rh-text-body truncate w-full">
                          {sessionListTitle(s)}
                        </span>
                        <span className="rh-text-muted text-xs">
                          {s.nodeCount} nodes
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => onOpenSessions?.()}
                    disabled={explorationLocked}
                    className="rh-sessions-drawer-btn flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all border
                      border-purple-500/30 text-purple-300 hover:bg-purple-500/10 self-stretch w-full sm:w-auto min-w-0
                      disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    Sessions
                    <span
                      className="flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full text-xs font-bold text-white"
                      style={{ background: 'rgba(168,85,247,0.6)' }}
                    >
                      {sortedSessions.length}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Topic suggestions — trending + static */}
            <div className="mt-5 space-y-3">
              {trendingTopics.length > 0 ? (
                <>
                  <div>
                    <p className="rh-home-label mb-2 text-center">Popular</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {staticPicks.map((s) => (
                        <button
                          key={s}
                          onClick={() => handleSuggestionClick(s)}
                          disabled={explorationLocked}
                          className="rh-home-chip disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="rh-home-label mb-1 flex items-center justify-center gap-1.5">
                      <span>📰</span> Today&apos;s news — explained
                    </p>
                    <p className="rh-home-hint text-[10px] mb-2 text-center max-w-xs mx-auto">
                      Maps grounded in headlines. For evergreen topics, try Popular above.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {trendingTopics.map((t) => {
                        const label = typeof t === 'string' ? t : t.label;
                        const headline = typeof t === 'string' ? t : (t.headline || t.label);
                        const groundingContext = typeof t === 'string' ? '' : (t.grounding || '');
                        const articleUrl =
                          typeof t === 'string' ? '' : String(t.link || '').trim();
                        return (
                          <button
                            key={`${label}::${headline.slice(0, 48)}`}
                            onClick={() =>
                              onSearch({
                                query: `${label} — ${headline}`,
                                displayLabel: label,
                                source: 'trending_chip',
                                groundingContext,
                                articleUrl,
                                fromTrending: true,
                              })
                            }
                            disabled={explorationLocked}
                            title={
                              explorationLocked
                                ? 'Finish the guided tour to explore'
                                : headline
                            }
                            className="rh-home-chip-trending disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                /* Fallback: show static picks while trending cache is warming */
                <div>
                  <p className="rh-home-label mb-2 text-center">Explore</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {staticPicks.map((s) => (
                      <button
                        key={s}
                        onClick={() => handleSuggestionClick(s)}
                        disabled={explorationLocked}
                        className="rh-home-chip disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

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
