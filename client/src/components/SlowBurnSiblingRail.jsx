export default function SlowBurnSiblingRail({
  graphData,
  slowQueue,
  slowIndex,
  currentNodeId,
  onJumpToNode,
}) {
  if (!slowQueue?.length || slowQueue.length < 2) return null;

  const nodeById = new Map(graphData.nodes.map((n) => [n.id, n]));

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto rh-no-scrollbar pb-0.5 shrink-0 -mx-1 px-1">
      {slowQueue.map((id, idx) => {
        const n = nodeById.get(id);
        if (!n) return null;
        const active = id === currentNodeId;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onJumpToNode?.(id)}
            className={`shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition active:scale-95 max-w-[10rem] truncate ${
              active
                ? 'bg-brand-50 dark:bg-brand-600/25 border-brand-500 text-brand-700 dark:text-brand-200'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {n.label}
          </button>
        );
      })}
      <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 ml-auto">
        {slowIndex + 1}/{slowQueue.length}
      </span>
    </div>
  );
}