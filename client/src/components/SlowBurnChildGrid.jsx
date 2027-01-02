import { getChildIds, getNodeMap } from '../lib/graphTree.js';

export default function SlowBurnChildGrid({
  graphData,
  parentNode,
  visitedIds,
  onSelectChild,
}) {
  if (!parentNode || !graphData?.links) return null;

  const nodeById = getNodeMap(graphData.nodes);
  const childIds = getChildIds(parentNode.id, graphData.links).filter((id) => {
    const n = nodeById.get(id);
    return n && !n.followUp;
  });

  if (childIds.length === 0) return null;

  return (
    <section className="mt-6">
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
        Explore deeper from here
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {childIds.map((id) => {
          const child = nodeById.get(id);
          if (!child) return null;
          const read = visitedIds?.has?.(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectChild?.(id)}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#161522] border border-slate-200/90 dark:border-slate-800 shadow-sm hover:border-brand-400 dark:hover:border-brand-500/60 active:scale-[0.99] transition text-left min-w-0"
            >
              <span className="flex items-center gap-2 min-w-0">
                {read ? (
                  <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[9px] font-bold flex items-center justify-center shrink-0">
                    ✓
                  </span>
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full border-[1.5px] border-slate-400 dark:border-slate-500 shrink-0" />
                )}
                <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {child.label}
                </span>
              </span>
              <span className="text-slate-400 text-xs shrink-0" aria-hidden>
                →
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}