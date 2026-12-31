import BottomSheet from './ui/BottomSheet.jsx';
import { isPrimaryGraphRoot } from '../lib/graphRoot.js';

function ActionPanel({ node, onExplain, onExpand, onClose, isExpanded, isExpanding }) {
  const isRoot = isPrimaryGraphRoot(node.id);
  const showExpand = !isRoot && !node.followUp && !isExpanded;

  return (
    <div className="px-5 pb-5 pt-2 sm:p-6 sm:max-w-sm bg-white dark:bg-[#171624]">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-1">
        Selected topic
      </p>
      <h2 className="text-lg font-bold rh-text-heading leading-snug line-clamp-3 mb-1">{node.label}</h2>
      <p className="text-xs rh-text-muted mb-4">
        Explain reads this topic here. Expand adds new branches on the map.
      </p>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onExplain?.(node)}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition active:scale-[0.99]"
        >
          Explain this topic
        </button>
        {showExpand ? (
          <button
            type="button"
            onClick={() => onExpand?.(node)}
            disabled={isExpanding}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold border border-purple-500/40 bg-purple-500/10 text-purple-800 dark:text-purple-200 hover:bg-purple-500/20 disabled:opacity-50 transition active:scale-[0.99]"
          >
            {isExpanding ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-purple-400/30 border-t-purple-200 animate-spin" />
                Fetching subtopics…
              </>
            ) : (
              <>Expand into subtopics</>
            )}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl text-sm font-medium rh-text-muted hover:rh-text-heading hover:bg-slate-100 dark:hover:bg-slate-800/80 transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * Chooser shown after tapping a graph node — explain (default path) or branch into subtopics.
 */
export default function GraphNodeQuickActions({
  node,
  open,
  onClose,
  onExplain,
  onExpand,
  isExpanded = false,
  isExpanding = false,
}) {
  if (!node || !open) return null;

  const titleId = 'graph-node-quick-actions-title';

  return (
    <>
      <div className="sm:hidden">
        <BottomSheet
          open
          onClose={onClose}
          labelledBy={titleId}
          belowExplorationChrome
          maxHeightClass="max-h-none"
          className="bg-white dark:bg-[#171624] rounded-t-2xl border-t border-slate-200/90 dark:border-slate-800 shadow-2xl"
          scrimClassName="bg-slate-950/75 backdrop-blur-sm"
        >
          <p id={titleId} className="sr-only">
            {node.label}
          </p>
          <ActionPanel
            node={node}
            onExplain={onExplain}
            onExpand={onExpand}
            onClose={onClose}
            isExpanded={isExpanded}
            isExpanding={isExpanding}
          />
        </BottomSheet>
      </div>

      <div className="hidden sm:contents">
        <button
          type="button"
          className="fixed inset-0 z-[38] bg-slate-950/75 backdrop-blur-sm"
          aria-label="Close"
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="fixed z-[39] left-1/2 top-1/2 w-[min(100%,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-[#171624] shadow-2xl"
        >
          <p id={titleId} className="sr-only">
            {node.label}
          </p>
          <ActionPanel
            node={node}
            onExplain={onExplain}
            onExpand={onExpand}
            onClose={onClose}
            isExpanded={isExpanded}
            isExpanding={isExpanding}
          />
        </div>
      </div>
    </>
  );
}