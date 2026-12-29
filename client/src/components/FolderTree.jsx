import { useMemo, useState } from 'react';
import { graphPrimaryRootId } from '../lib/graphRoot.js';
import { filterTopicTreeItems } from '../lib/filterTopicTree.js';

/** Circle bullet diameter (px); smaller at deeper levels — matches Slow Burn mockups. */
function treeBulletSizePx(depth) {
  return Math.max(4, Math.round(7 - depth * 1.25));
}

const TREE_INDENT_BASE_PX = 8;
const TREE_INDENT_STEP_PX = 10;

function TreeBullet({ depth, isCurrent, isVisited, isPulling }) {
  const size = treeBulletSizePx(depth);
  if (isPulling) {
    return (
      <span
        className="rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin flex-shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }
  if (isCurrent) {
    return (
      <span
        className="rounded-full bg-brand-600 dark:bg-brand-500 flex-shrink-0 ring-2 ring-brand-400/35 dark:ring-brand-400/25"
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }
  if (isVisited) {
    return (
      <span
        className="rounded-full bg-emerald-500 dark:bg-emerald-400 flex-shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }
  return (
    <span
      className="rounded-full border-[1.5px] border-slate-400/90 dark:border-slate-500 flex-shrink-0 box-border"
      style={{ width: size, height: size }}
      aria-hidden
    />
  );
}

function buildTree(nodes, links, parentId, depth = 0) {
  const result = [];
  for (const link of links) {
    const s = typeof link.source === 'object' ? link.source.id : link.source;
    const t = typeof link.target === 'object' ? link.target.id : link.target;
    if (s === parentId) {
      const node = nodes.find((n) => n.id === t);
      if (node) {
        result.push({
          node,
          depth,
          children: buildTree(nodes, links, t, depth + 1),
        });
      }
    }
  }
  return result;
}

function TreeNode({ item, currentNodeId, visitedIds, pullingNodeId, onNodeClick, filterQuery }) {
  const { node, depth, children } = item;
  const isCurrent = node.id === currentNodeId;
  const isVisited = visitedIds.has(node.id);
  const isPulling = pullingNodeId && node.id === pullingNodeId;

  const filteredChildren = filterQuery
    ? filterTopicTreeItems(children, filterQuery)
    : children;

  return (
    <div>
      <button
        type="button"
        onClick={() => onNodeClick(node.id)}
        className={`rh-tree-btn ${isCurrent ? 'is-current' : ''}`}
        style={{ paddingLeft: `${TREE_INDENT_BASE_PX + depth * TREE_INDENT_STEP_PX}px` }}
      >
        <TreeBullet
          depth={depth}
          isCurrent={isCurrent}
          isVisited={isVisited}
          isPulling={isPulling}
        />
        <span
          className={`truncate leading-relaxed ${node.followUp ? 'text-fuchsia-500' : ''}`}
          title={node.label}
        >
          {node.followUp ? '↳ ' : ''}
          {node.label}
        </span>
      </button>

      {filteredChildren.map((child) => (
        <TreeNode
          key={child.node.id}
          item={child}
          currentNodeId={currentNodeId}
          visitedIds={visitedIds}
          pullingNodeId={pullingNodeId}
          onNodeClick={onNodeClick}
          filterQuery={filterQuery}
        />
      ))}
    </div>
  );
}

export default function FolderTree({
  graphData,
  currentNodeId,
  visitedIds,
  pullingNodeId = null,
  rootLabel,
  graphRootId: graphRootIdProp,
  onNodeClick,
}) {
  const [filterQuery, setFilterQuery] = useState('');
  const { nodes, links } = graphData;
  const graphRootId = graphRootIdProp ?? graphPrimaryRootId(nodes);
  const rootNode = nodes.find((n) => n.id === graphRootId);

  const progressPct = useMemo(() => {
    const content = nodes.filter((n) => !n.followUp);
    if (!content.length) return 0;
    let read = 0;
    for (const n of content) {
      if (visitedIds.has(n.id)) read += 1;
    }
    return Math.min(100, Math.round((read / content.length) * 100));
  }, [nodes, visitedIds]);

  if (!rootNode || nodes.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="rh-text-muted text-xs">Loading...</p>
      </div>
    );
  }

  const rootChildren = buildTree(nodes, links, graphRootId);
  const rootFollowUpBranches = rootChildren.filter((item) => item.node.followUp);
  const topicBranchesRaw = rootChildren.filter((item) => !item.node.followUp);
  const topicBranches = filterTopicTreeItems(topicBranchesRaw, filterQuery);
  const rootTitle = rootLabel || rootNode.label;
  const isRootCurrent = currentNodeId === graphRootId;
  const isRootVisited = visitedIds.has(graphRootId);
  const isRootPulling = pullingNodeId === graphRootId;

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => onNodeClick(graphRootId)}
          className={`w-full text-left px-3 py-2.5 rounded-xl border transition ${
            isRootCurrent
              ? 'border-brand-400/80 dark:border-brand-500/50 bg-brand-50/80 dark:bg-brand-600/15'
              : 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#1B1A28] hover:border-brand-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Root topic
            </span>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">{progressPct}%</span>
          </div>
          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug mt-0.5 line-clamp-2">
            {rootTitle}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </button>

        <div className="mt-2.5 relative">
          <input
            type="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter topics…"
            aria-label="Filter topic tree"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#1B1A28] border border-slate-200/90 dark:border-slate-700/80 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
          <svg
            className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
          </svg>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto tree-scroll py-2 pl-3 pr-3 max-sm:pr-12">
        {rootFollowUpBranches.length > 0 && (
          <div className="px-1 mb-2">
            {rootFollowUpBranches.map((item) => (
              <TreeNode
                key={item.node.id}
                item={{ ...item, depth: 1 }}
                currentNodeId={currentNodeId}
                visitedIds={visitedIds}
                pullingNodeId={pullingNodeId}
                onNodeClick={onNodeClick}
                filterQuery={filterQuery}
              />
            ))}
          </div>
        )}

        <div className="px-1">
          {topicBranches.map((item) => (
            <TreeNode
              key={item.node.id}
              item={item}
              currentNodeId={currentNodeId}
              visitedIds={visitedIds}
              pullingNodeId={pullingNodeId}
              onNodeClick={onNodeClick}
              filterQuery={filterQuery}
            />
          ))}
        </div>
      </div>

      <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 flex-shrink-0" aria-hidden />
          Read
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full border-[1.5px] border-slate-400 dark:border-slate-500 flex-shrink-0 box-border" aria-hidden />
          Unread
        </span>
        <span className="hidden sm:inline">← / →</span>
      </div>
    </div>
  );
}