import { useEffect, useMemo, useState } from 'react';
import ThemeToggle from './ThemeToggle.jsx';
import AuthHeaderControl from './AuthHeaderControl.jsx';
import SiteLegalLinks from './SiteLegalLinks.jsx';
import { sessionListTitle } from './SearchBar.jsx';
import { parseShareIdFromText, shareUrlForId } from '../lib/shareLinkParse.js';

export default function HomeLibraryPage({
  sessions = [],
  activeSessionId,
  onSwitchSession,
  onOpenSessions,
  searchHistory = [],
  onRecentSearch,
  onOpenSharedGraph,
  onCopySessionShareLink,
  onSearch,
  staticPicks = [],
  explorationLocked = false,
  colorTheme = 'dark',
  onColorThemeToggle,
}) {
  const [shareLinkInput, setShareLinkInput] = useState('');
  const [shareLinkError, setShareLinkError] = useState('');
  const [trendingTopics, setTrendingTopics] = useState([]);

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => (b.lastUsedAt ?? b.createdAt ?? 0) - (a.lastUsedAt ?? a.createdAt ?? 0)),
    [sessions],
  );

  const sharedSessions = useMemo(
    () => sortedSessions.filter((s) => s.shareId),
    [sortedSessions],
  );

  const normTopicKey = (t) => String(t || '').trim().toLowerCase();

  const recentSearchChips = useMemo(() => searchHistory.slice(0, 12), [searchHistory]);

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
            attempts += 1;
            timerId = setTimeout(load, 5000 * attempts);
          }
        })
        .catch(() => {
          if (attempts < 3) {
            attempts += 1;
            timerId = setTimeout(load, 5000 * attempts);
          }
        });
    };
    load();
    return () => clearTimeout(timerId);
  }, []);

  const handleOpenShareLink = (e) => {
    e.preventDefault();
    if (explorationLocked) return;
    const id = parseShareIdFromText(shareLinkInput);
    if (!id) {
      setShareLinkError('Paste a link like yoursitename.org/?share=abcd1234');
      return;
    }
    setShareLinkError('');
    setShareLinkInput('');
    onOpenSharedGraph?.(id);
  };

  const copyShareUrl = async (id) => {
    const url = shareUrlForId(id);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  const runChipSearch = (payload) => {
    if (explorationLocked) return;
    onSearch?.(payload);
  };

  const hasPersonal =
    sortedSessions.length > 0 || recentSearchChips.length > 0 || sharedSessions.length > 0;

  return (
    <div className="min-h-screen flex flex-col items-center px-4 relative overflow-y-auto w-full rh-page-bg rh-hero-glow rh-home-grid">
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <AuthHeaderControl compact />
        {onColorThemeToggle ? (
          <ThemeToggle theme={colorTheme} onToggle={onColorThemeToggle} compact />
        ) : null}
      </div>

      <div className="relative z-10 w-full max-w-lg py-10 sm:py-14">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 mb-6"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to search
        </a>

        <h1 className="text-2xl sm:text-3xl font-bold rh-text-heading mb-2">Your library</h1>
        <p className="rh-text-muted text-sm leading-relaxed mb-8">
          Everything saved on this device — maps you explored, recent searches, and shared links.
        </p>

        {!hasPersonal && (
          <div className="rh-home-panel rounded-2xl px-4 py-6 text-center mb-8">
            <p className="rh-text-body text-sm font-medium mb-1">Nothing here yet</p>
            <p className="rh-text-muted text-xs">
              Start a search on the{' '}
              <a href="/" className="text-brand-600 dark:text-brand-400 hover:underline">
                home page
              </a>
              . Saved sessions and share links show up here automatically.
            </p>
          </div>
        )}

        {sortedSessions.length > 0 && (
          <section className="mb-8">
            <SectionHeader
              title="Saved explorations"
              action={
                <button
                  type="button"
                  onClick={() => onOpenSessions?.()}
                  disabled={explorationLocked}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 disabled:opacity-40"
                >
                  Manage all
                </button>
              }
            />
            <ul className="flex flex-col gap-2">
              {sortedSessions.map((s) => (
                <li
                  key={s.id}
                  className={`rh-home-panel flex items-stretch gap-1 rounded-xl overflow-hidden ${
                    s.id === activeSessionId ? 'rh-home-panel-active' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSwitchSession?.(s.id)}
                    disabled={explorationLocked}
                    className="flex-1 min-w-0 px-3 py-2.5 text-left transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <span className="text-sm font-semibold rh-text-body block truncate">
                      {sessionListTitle(s)}
                    </span>
                    <span className="rh-text-muted text-xs">
                      {s.nodeCount} nodes
                      {s.mode === 'slow' ? ' · Slow Burn' : ' · Graph'}
                      {s.featuredDateKey ? ' · Featured' : ''}
                    </span>
                  </button>
                  {onCopySessionShareLink && (
                    <button
                      type="button"
                      title="Copy share link"
                      disabled={explorationLocked}
                      onClick={() => onCopySessionShareLink(s)}
                      className="shrink-0 px-2.5 self-stretch rh-copy-link-btn text-[10px] font-medium border-l border-brand-500/20 disabled:opacity-45"
                    >
                      Link
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {recentSearchChips.length > 0 && (
          <section className="mb-8">
            <SectionHeader title="Recent searches" />
            <div className="flex flex-wrap gap-2">
              {recentSearchChips.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onRecentSearch?.(q)}
                  disabled={explorationLocked}
                  className="rh-home-chip disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mb-8">
          <SectionHeader title="Shared explorations" />
          <p className="rh-home-hint text-center text-xs mb-3 px-1">
            Open a friend&apos;s map or paste a{' '}
            <span className="whitespace-nowrap">?share=</span> link from your clipboard.
          </p>
          {sharedSessions.length > 0 && (
            <ul className="flex flex-col gap-2 mb-3">
              {sharedSessions.map((s) => (
                <li
                  key={s.id}
                  className="rh-home-panel flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2 rounded-xl"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSharedGraph?.(s.shareId)}
                    disabled={explorationLocked}
                    className="w-full sm:flex-1 min-w-0 text-left disabled:opacity-45"
                  >
                    <span className="text-xs font-semibold rh-text-body truncate block">
                      {sessionListTitle(s)}
                    </span>
                    <span className="text-[10px] rh-text-muted">Open shared map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyShareUrl(s.shareId)}
                    className="rh-copy-link-btn text-[10px] font-medium px-2 py-1.5 rounded-lg border border-brand-500/30"
                  >
                    Copy link
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={handleOpenShareLink} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={shareLinkInput}
              onChange={(e) => {
                setShareLinkInput(e.target.value);
                setShareLinkError('');
              }}
              placeholder="Paste a ?share= link"
              disabled={explorationLocked}
              className="rh-home-inline-input flex-1 min-w-0 px-3 py-2 rounded-xl text-xs outline-none disabled:opacity-45"
            />
            <button
              type="submit"
              disabled={explorationLocked}
              className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-45"
            >
              Open
            </button>
          </form>
          {shareLinkError && (
            <p className="text-orange-300/80 text-[10px] mt-1.5 text-center">{shareLinkError}</p>
          )}
        </section>

        <section className="mb-6 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <SectionHeader title="Ideas to explore" />
          <p className="rh-home-hint text-xs text-center mb-4">Not saved on this device — tap to start a new map.</p>
          {trendingTopics.length > 0 ? (
            <div className="space-y-4">
              <div>
                <p className="rh-home-label mb-2 text-center">Popular</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {staticPicks.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => runChipSearch({ query: s, displayLabel: s, source: 'popular_chip' })}
                      disabled={explorationLocked}
                      className="rh-home-chip disabled:opacity-45"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="rh-home-label mb-2 text-center">Today&apos;s news</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {trendingTopics.map((t) => {
                    const label = typeof t === 'string' ? t : t.label;
                    const headline = typeof t === 'string' ? t : (t.headline || t.label);
                    return (
                      <button
                        key={`${label}::${headline.slice(0, 48)}`}
                        type="button"
                        onClick={() =>
                          runChipSearch({
                            query: `${label} — ${headline}`,
                            displayLabel: label,
                            source: 'trending_chip',
                            groundingContext: typeof t === 'string' ? '' : (t.grounding || ''),
                            articleUrl: typeof t === 'string' ? '' : String(t.link || '').trim(),
                            fromTrending: true,
                          })
                        }
                        disabled={explorationLocked}
                        className="rh-home-chip-trending disabled:opacity-45"
                        title={headline}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              {staticPicks.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => runChipSearch({ query: s, displayLabel: s, source: 'popular_chip' })}
                  disabled={explorationLocked}
                  className="rh-home-chip disabled:opacity-45"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </section>

        <SiteLegalLinks className="pt-4 pb-8 justify-center" />
      </div>
    </div>
  );
}

function SectionHeader({ title, action }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-3">
      <h2 className="rh-home-label mb-0">{title}</h2>
      {action}
    </div>
  );
}