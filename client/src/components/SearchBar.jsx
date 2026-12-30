import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import RequestNotice from './RequestNotice.jsx';
import HomeFooterAd from './HomeFooterAd.jsx';
import SiteLegalLinks from './SiteLegalLinks.jsx';
import AppNavHeader from './AppNavHeader.jsx';
import HeroSearchCard from './home/HeroSearchCard.jsx';
import TodaysExplorationCard from './home/TodaysExplorationCard.jsx';
import HomeContextCard from './home/HomeContextCard.jsx';
import HomeExplorationSheet from './home/HomeExplorationSheet.jsx';
import { pickWeightedPopularTopics } from '../lib/popularTopics.js';

export function getRandomN(arr, n) {
  const size = n > arr.length ? arr.length : n;
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > shuffled.length - 1 - size; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(-size);
}

const PLACEHOLDER_SUGGESTIONS = [
  'What do you want to fall down a rabbit hole on?',
  'Why is the sky blue?',
  'How does CRISPR actually work?',
  'What is consciousness?',
  'How do black holes form?',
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
  sessions = [],
  prefillTopic = '',
  onOpenFeaturedExploration,
  onCopyFeaturedShareLink,
  featuredExploration = null,
  featuredSnapshot = null,
  requestNotice = null,
  onCancelExplore,
  onClearRequestNotice,
  colorTheme = 'dark',
  onColorThemeToggle,
  explorationLocked = false,
  quotaExhausted = false,
  onOpenSession,
  onTakeTour,
}) {
  const [topic, setTopic] = useState(prefillTopic);
  const [submittedTopic, setSubmittedTopic] = useState('');
  const [loadingSlow, setLoadingSlow] = useState(false);
  const inputRef = useRef(null);
  const typingRef = useRef(null);
  const suggestionIndexRef = useRef(0);

  const starterTopics = useMemo(() => pickWeightedPopularTopics(4), []);
  const [featuredPreviewOpen, setFeaturedPreviewOpen] = useState(false);

  const handleFeaturedPrimaryOpen = useCallback(() => {
    if (explorationLocked) return;
    const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches;
    if (narrow) {
      setFeaturedPreviewOpen(true);
      return;
    }
    onOpenFeaturedExploration?.();
  }, [explorationLocked, onOpenFeaturedExploration]);

  useEffect(() => {
    if (!isLoading) {
      setLoadingSlow(false);
      return;
    }
    const t = setTimeout(() => setLoadingSlow(true), 28_000);
    return () => clearTimeout(t);
  }, [isLoading]);

  useEffect(() => {
    if (prefillTopic) {
      setTopic(prefillTopic);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [prefillTopic]);

  useEffect(() => {
    if (explorationLocked || isLoading) return undefined;

    let charIndex = 0;
    let isDeleting = false;
    let pauseCount = 0;

    const type = () => {
      const currentSuggestion = PLACEHOLDER_SUGGESTIONS[suggestionIndexRef.current];
      if (isDeleting) {
        const text = currentSuggestion.slice(0, charIndex);
        if (inputRef.current && !topic.trim()) inputRef.current.placeholder = text;
        charIndex -= 1;
        if (charIndex < 0) {
          isDeleting = false;
          suggestionIndexRef.current =
            (suggestionIndexRef.current + 1) % PLACEHOLDER_SUGGESTIONS.length;
          charIndex = 0;
          typingRef.current = setTimeout(type, 400);
          return;
        }
        typingRef.current = setTimeout(type, 50);
      } else {
        const text = currentSuggestion.slice(0, charIndex);
        if (inputRef.current && !topic.trim()) inputRef.current.placeholder = text;
        charIndex += 1;
        if (charIndex > currentSuggestion.length) {
          pauseCount += 1;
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
  }, [explorationLocked, isLoading, topic]);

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

  const handleTopicChange = (value) => {
    setTopic(value);
    onClearRequestNotice?.();
  };

  const lockedPlaceholder = 'Guided tour starts shortly — search unlocks after';
  const defaultPlaceholder = PLACEHOLDER_SUGGESTIONS[0];

  return (
    <div className="min-h-screen flex flex-col rh-page-bg text-slate-900 dark:text-slate-100">
      <div className="absolute inset-0 pointer-events-none rh-home-grid opacity-100" aria-hidden />
      <div className="absolute inset-0 pointer-events-none rh-hero-glow" aria-hidden />

      <AppNavHeader
        savedSessionCount={savedSessionCount}
        colorTheme={colorTheme}
        onColorThemeToggle={onColorThemeToggle}
        showHeaderThemeToggle={false}
        onHomeClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onTakeTour={onTakeTour}
        tourDisabled={isLoading}
      />

      <main className="relative z-10 flex-1 rh-hero-glow">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-10">
          {isLoading ? (
            <div className="flex flex-col items-center gap-6 py-16 max-w-md mx-auto text-center">
              <div className="relative flex items-center justify-center">
                <div className="w-16 h-16 rounded-full border-4 border-brand-200 dark:border-brand-600/30 border-t-brand-600 animate-spin" />
              </div>
              <div className="space-y-2">
                <p className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
                  Going down the rabbit hole…
                </p>
                {submittedTopic ? (
                  <p className="text-sm text-brand-600 dark:text-brand-400 font-medium">{submittedTopic}</p>
                ) : null}
                <p className="text-slate-500 dark:text-slate-400 text-sm animate-pulse">
                  Mapping the knowledge graph…
                </p>
                {loadingSlow ? (
                  <div className="mt-4 space-y-3">
                    <p className="text-amber-700 dark:text-amber-300 text-sm">
                      Still working… or verification may have failed silently.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onCancelExplore?.();
                        setLoadingSlow(false);
                      }}
                      className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors"
                    >
                      Cancel and try again
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              <HeroSearchCard
                topic={topic}
                onTopicChange={handleTopicChange}
                onSubmit={handleSubmit}
                explorationLocked={explorationLocked}
                isLoading={isLoading}
                mode={mode}
                onModeChange={onModeChange}
                preloadRingEnabled={preloadRingEnabled}
                onPreloadRingChange={onPreloadRingChange}
                preloadSubtitle={
                  preloadRingEnabled
                    ? 'On · load hub and branches after search'
                    : 'Off · load each topic when opened'
                }
                colorTheme={colorTheme}
                onColorThemeToggle={onColorThemeToggle}
                starterTopics={starterTopics}
                onStarterTopic={runSearch}
                inputRef={inputRef}
                placeholder={
                  explorationLocked
                    ? lockedPlaceholder
                    : quotaExhausted
                      ? 'Sign in to start a new search — free previews used'
                      : defaultPlaceholder
                }
              />

              {quotaExhausted && !explorationLocked ? (
                <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                  You&apos;ve used your free previews. Use <strong className="font-semibold">Sign in</strong> in the header to continue.
                </p>
              ) : null}

              {requestNotice?.message ? (
                <div className="mt-4 max-w-3xl mx-auto">
                  <RequestNotice
                    kind={requestNotice.kind}
                    title={requestNotice.title}
                    message={requestNotice.message}
                  />
                </div>
              ) : null}

              <section className="mt-8 sm:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <TodaysExplorationCard
                  featured={featuredExploration}
                  featuredSnapshot={featuredSnapshot}
                  mode={mode}
                  explorationLocked={explorationLocked}
                  onOpen={handleFeaturedPrimaryOpen}
                  onCopyShareLink={onCopyFeaturedShareLink}
                />
                <HomeContextCard
                  sessions={sessions}
                  explorationLocked={explorationLocked}
                  onOpenSession={onOpenSession}
                  onSearchTopic={runSearch}
                />
              </section>
            </>
          )}
        </div>
      </main>

      <HomeExplorationSheet
        open={featuredPreviewOpen}
        onClose={() => setFeaturedPreviewOpen(false)}
        featured={featuredExploration}
        featuredSnapshot={featuredSnapshot}
        mode={mode}
        onModeChange={onModeChange}
        onOpenFull={onOpenFeaturedExploration}
        explorationLocked={explorationLocked}
        onCopyShareLink={onCopyFeaturedShareLink}
      />

      {!isLoading ? (
        <footer className="relative z-10 border-t border-slate-200/70 dark:border-slate-800/80 bg-white/60 dark:bg-[#0E0D14]/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col items-center gap-3">
            <HomeFooterAd />
            <p className="text-xs text-center text-slate-500 dark:text-slate-400">
              AI-generated explorations · may be inaccurate · not professional advice
            </p>
            <SiteLegalLinks className="pt-0 opacity-90" />
          </div>
        </footer>
      ) : null}
    </div>
  );
}