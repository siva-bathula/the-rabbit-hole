import { useMemo } from 'react';
import { pickWeightedPopularTopics } from '../../lib/popularTopics.js';
import { sessionListTitle } from '../SearchBar.jsx';

function SessionRow({ session, onOpen, disabled }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onOpen?.(session.id)}
      className="w-full text-left p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-500/70 bg-slate-50/70 dark:bg-slate-900/60 transition flex items-center justify-between gap-3 group active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-brand-600 dark:group-hover:text-brand-400">
          {sessionListTitle(session)}
        </p>
        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {session.nodeCount ?? '…'} nodes · saved on this device
        </p>
      </div>
      <span className="text-xs font-medium text-brand-600 dark:text-brand-400 shrink-0">Open →</span>
    </button>
  );
}

export default function HomeContextCard({
  sessions = [],
  explorationLocked,
  onOpenSession,
  onSearchTopic,
}) {
  const popular = useMemo(() => pickWeightedPopularTopics(3), []);
  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
        .slice(0, 3),
    [sessions],
  );

  const hasLibrary = recentSessions.length > 0;

  return (
    <div className="bg-white dark:bg-[#161522] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-6 flex flex-col lg:col-span-5">
      {hasLibrary ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Your Library</h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Pick up where you left off · saved on this device
              </p>
            </div>
            <a
              href="/library"
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
            >
              Manage →
            </a>
          </div>
          <div className="mt-3 sm:mt-4 space-y-2 sm:space-y-2.5 flex-1">
            {recentSessions.map((s) => (
              <SessionRow
                key={s.id}
                session={s}
                onOpen={onOpenSession}
                disabled={explorationLocked}
              />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Popular Rabbit Holes</h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Ready to explore — no account needed
              </p>
            </div>
            <a
              href="/featured"
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
            >
              Explore all →
            </a>
          </div>
          <div className="mt-3 sm:mt-4 space-y-2 sm:space-y-2.5 flex-1">
            {popular.map((topic) => (
              <button
                key={topic}
                type="button"
                disabled={explorationLocked}
                onClick={() => onSearchTopic?.(topic)}
                className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 active:scale-[0.99] transition disabled:opacity-45 hover:border-brand-400 dark:hover:border-brand-500/70"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{topic}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Instant exploration</p>
                </div>
                <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 shrink-0">Open →</span>
              </button>
            ))}
          </div>
          <div className="mt-4 p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">New here? See how branch-by-branch reading works.</p>
            <a
              href="/how-it-works.html"
              className="shrink-0 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-800 dark:text-white hover:border-brand-400 transition"
            >
              How it works
            </a>
          </div>
        </>
      )}
    </div>
  );
}