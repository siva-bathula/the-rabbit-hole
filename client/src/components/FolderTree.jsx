import { graphPrimaryRootId } from '../lib/graphRoot.js';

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

function TreeNode({ item, currentNodeId, visitedIds, pullingNodeId, onNodeClick }) {
  const { node, depth, children } = item;
  const isCurrent = node.id === currentNodeId;
  const isVisited = visitedIds.has(node.id);
  const isPulling = pullingNodeId && node.id === pullingNodeId;

  return (
    <div>
      <button
        onClick={() => onNodeClick(node.id)}
        className={`rh-tree-btn ${isCurrent ? 'is-current' : ''}`}
        style={{ paddingLeft: `${10 + depth * 14}px` }}
      >
        <span className="flex-shrink-0 w-3 h-3 flex items-center justify-center">
          {isPulling ? (
            <span
              className="w-3 h-3 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin"
              aria-hidden
            />
          ) : (
            <span
              className={`text-center text-xs font-mono ${
                isCurrent
                  ? 'text-purple-400'
                  : isVisited
                  ? 'text-green-500'
                  : 'rh-tree-faint'
              }`}
            >
              {isCurrent ? '›' : isVisited ? '✓' : '·'}
            </span>
          )}
        </span>
        <span
          className={`truncate leading-relaxed ${node.followUp ? 'text-fuchsia-500' : ''}`}
          title={node.label}
        >
          {node.followUp ? '↳ ' : ''}
          {node.label}
        </span>
      </button>

      {children.length > 0 && (
        <div
          className="border-l ml-4"
          style={{ borderColor: 'var(--rh-border-subtle)', paddingLeft: '4px' }}
        >
          {children.map((child) => (
            <TreeNode
              key={child.node.id}
              item={child}
              currentNodeId={currentNodeId}
              visitedIds={visitedIds}
              pullingNodeId={pullingNodeId}
              onNodeClick={onNodeClick}
            />
          ))}
        </div>
      )}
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
  const { nodes, links } = graphData;
  const graphRootId = graphRootIdProp ?? graphPrimaryRootId(nodes);
  const rootNode = nodes.find((n) => n.id === graphRootId);

  if (!rootNode || nodes.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="rh-text-muted text-xs">Loading...</p>
      </div>
    );
  }

  const rootChildren = buildTree(nodes, links, graphRootId);
  const rootFollowUpBranches = rootChildren.filter((item) => item.node.followUp);
  const topicBranches = rootChildren.filter((item) => !item.node.followUp);
  const rootTitle = rootLabel || rootNode.label;
  const isRootCurrent = currentNodeId === graphRootId;
  const isRootVisited = visitedIds.has(graphRootId);
  const isRootPulling = pullingNodeId === graphRootId;

  return (
    <div className="h-full overflow-y-auto py-4 pl-4 pr-4 max-sm:pr-14">
      <div
        className="pb-3 mb-1 border-b min-w-0 px-2"
        style={{ borderColor: 'var(--rh-border-faint)', paddingTop: '0.75rem' }}
      >
        <button
          type="button"
          onClick={() => onNodeClick(graphRootId)}
          className={`rh-tree-btn ${isRootCurrent ? 'is-current' : ''}`}
          style={{ paddingLeft: '10px' }}
        >
          <span className="flex-shrink-0 w-3 h-3 flex items-center justify-center">
            {isRootPulling ? (
              <span
                className="w-3 h-3 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin"
                aria-hidden
              />
            ) : (
              <span
                className={`text-center text-xs font-mono ${
                  isRootCurrent
                    ? 'text-purple-400'
                    : isRootVisited
                    ? 'text-green-500'
                    : 'rh-tree-faint'
                }`}
              >
                {isRootCurrent ? '›' : isRootVisited ? '✓' : '·'}
              </span>
            )}
          </span>
          <span
            className="rh-text-body font-semibold text-xs leading-tight min-w-0 line-clamp-3 break-words truncate"
            title={rootTitle}
          >
            {rootTitle}
          </span>
        </button>

        {rootFollowUpBranches.length > 0 && (
          <div
            className="border-l mt-1"
            style={{ borderColor: 'var(--rh-border-subtle)', marginLeft: '18px', paddingLeft: '4px' }}
          >
            {rootFollowUpBranches.map((item) => (
              <TreeNode
                key={item.node.id}
                item={{ ...item, depth: 1 }}
                currentNodeId={currentNodeId}
                visitedIds={visitedIds}
                pullingNodeId={pullingNodeId}
                onNodeClick={onNodeClick}
              />
            ))}
          </div>
        )}
      </div>

      <div className="px-2">
        {topicBranches.map((item) => (
          <TreeNode
            key={item.node.id}
            item={item}
            currentNodeId={currentNodeId}
            visitedIds={visitedIds}
            pullingNodeId={pullingNodeId}
            onNodeClick={onNodeClick}
          />
        ))}
      </div>
    </div>
  );
}