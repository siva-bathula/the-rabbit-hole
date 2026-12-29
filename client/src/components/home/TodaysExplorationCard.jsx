import { isGraphViewMode } from '../../lib/explorationMode.js';
import { featuredHomePreviewBranches } from '../../lib/featuredHomePreview.js';
import MiniMapPreview from './MiniMapPreview.jsx';

export default function TodaysExplorationCard({
  featured,
  featuredSnapshot,
  mode,
  explorationLocked,
  onOpen,
  onCopyShareLink,
}) {
  if (!featured || !onOpen) return null;

  const branches = featuredHomePreviewBranches(featuredSnapshot, 4);
  const ctaLabel = isGraphViewMode(mode) ? 'Open in Graph view' : 'Open in Slow Burn';

  const nodeBadge =
    featured.ready && featured.nodeCount != null
      ? `${featured.nodeCount} nodes · Instant load`
      : 'Preparing map…';

  return (
    <div className="bg-white dark:bg-[#161522] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col lg:col-span-7">
      <div className="p-4 sm:p-6 pb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold tracking-wider uppercase bg-brand-100 dark:bg-brand-600/25 text-brand-700 dark:text-brand-300">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-600 dark:bg-brand-400" />
              Today&apos;s Exploration
            </span>
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200/70 dark:border-emerald-800/60">
              {nodeBadge}
            </span>
          </div>
          <h2 className="mt-2.5 text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {featured.title}
          </h2>
          {featured.blurb ? (
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {featured.blurb}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mx-4 sm:mx-6 flex-1 pb-1">
        <div className="hidden lg:block">
          <MiniMapPreview
            rootTitle={featured.title}
            rootBlurb={featured.blurb}
            branches={branches}
            explanationCache={featuredSnapshot?.explanationCache}
            variant="desktop"
          />
        </div>
        <div className="lg:hidden">
          <MiniMapPreview
            rootTitle={featured.title}
            rootBlurb={featured.blurb}
            branches={branches}
            explanationCache={featuredSnapshot?.explanationCache}
            variant="mobile"
          />
        </div>
      </div>

      <div className="p-4 sm:px-6 pt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpen}
          disabled={explorationLocked || featured.ready === false}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-55 text-white text-sm font-semibold shadow-sm transition active:scale-[0.99]"
        >
          <span>{featured.ready === false ? 'Map preparing…' : ctaLabel}</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </button>
        {featured.ready !== false && featured.dateKey && onCopyShareLink ? (
          <button
            type="button"
            disabled={explorationLocked}
            onClick={() => onCopyShareLink(featured.dateKey)}
            className="inline-flex items-center justify-center gap-1.5 w-11 h-11 sm:w-auto sm:h-auto sm:px-3 sm:py-2 rounded-xl text-xs font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-600/15 border border-brand-200/70 dark:border-brand-500/30 hover:bg-brand-100 dark:hover:bg-brand-600/25 transition disabled:opacity-45"
            aria-label="Copy share link"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            <span className="hidden sm:inline">Copy share link</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}