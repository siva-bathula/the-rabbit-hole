import { isGraphViewMode } from '../../lib/explorationMode.js';
import { featuredHomePreviewBranches } from '../../lib/featuredHomePreview.js';
import MiniMapPreview from './MiniMapPreview.jsx';

/**
 * Mobile / tablet featured preview before entering full exploration (mockup mapSheet intent).
 */
export default function HomeExplorationSheet({
  open,
  onClose,
  featured,
  featuredSnapshot,
  mode,
  onModeChange,
  onOpenFull,
  explorationLocked,
  onCopyShareLink,
}) {
  if (!open || !featured) return null;

  const branches = featuredHomePreviewBranches(featuredSnapshot, 4);
  const graphActive = isGraphViewMode(mode);
  const ctaLabel = graphActive ? 'Open in Graph view' : 'Open in Slow Burn';

  return (
    <div className="lg:hidden fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#161522] sheet-in">
      <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between gap-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{featured.title}</h3>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              {graphActive ? 'Graph view' : 'Slow Burn'}
            </span>
            <span className="text-[10px] text-slate-300 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onModeChange?.(graphActive ? 'slow' : 'fast')}
              className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 underline underline-offset-2"
            >
              Switch to {graphActive ? 'Slow Burn' : 'Graph'}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {featured.blurb ? (
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{featured.blurb}</p>
        ) : null}
        <MiniMapPreview
          rootTitle={featured.title}
          rootBlurb={featured.blurb}
          branches={branches}
          explanationCache={featuredSnapshot?.explanationCache}
          variant="mobile"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          Preview uses today&apos;s cached map when available. Open the full session to read every branch and add subtopics.
        </p>
      </div>

      <div className="shrink-0 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white/95 dark:bg-[#15141F]/95 backdrop-blur-sm">
        <button
          type="button"
          disabled={explorationLocked || featured.ready === false}
          onClick={() => {
            onOpenFull?.();
            onClose?.();
          }}
          className="flex-1 py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-55 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.99]"
        >
          {featured.ready === false ? 'Map preparing…' : ctaLabel}
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </button>
        {featured.ready !== false && featured.dateKey && onCopyShareLink ? (
          <button
            type="button"
            disabled={explorationLocked}
            onClick={() => onCopyShareLink(featured.dateKey)}
            className="w-11 h-11 shrink-0 rounded-xl bg-brand-50 dark:bg-brand-600/15 border border-brand-200/70 dark:border-brand-500/30 text-brand-700 dark:text-brand-300 flex items-center justify-center"
            aria-label="Copy share link"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}