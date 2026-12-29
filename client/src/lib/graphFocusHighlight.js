import { linkIds } from './followUpGraph.js';
import { graphPrimaryRootId } from './graphRoot.js';

function buildParentMap(links) {
  const parentOf = new Map();
  for (const link of links || []) {
    const { s, t } = linkIds(link);
    if (!parentOf.has(t)) parentOf.set(t, s);
  }
  return parentOf;
}

function buildChildrenMap(links) {
  const childrenOf = new Map();
  for (const link of links || []) {
    const { s, t } = linkIds(link);
    if (!childrenOf.has(s)) childrenOf.set(s, []);
    childrenOf.get(s).push(t);
  }
  return childrenOf;
}

/**
 * Nodes to keep fully visible when focus mode is on: root → selected path + expanded subtree.
 */
export function computeFocusHighlightIds(graphData, selectedNodeId, expandedNodes) {
  const nodes = graphData?.nodes || [];
  const links = graphData?.links || [];
  if (!nodes.length) return new Set();

  const rootId = graphPrimaryRootId(nodes);
  const focusId = selectedNodeId || rootId;
  if (!focusId) return new Set(nodes.map((n) => n.id));

  const parentOf = buildParentMap(links);
  const childrenOf = buildChildrenMap(links);
  const highlight = new Set();

  let cur = focusId;
  while (cur) {
    highlight.add(cur);
    cur = parentOf.get(cur);
  }

  const walkDesc = (id) => {
    highlight.add(id);
    if (!expandedNodes?.has(id)) return;
    for (const child of childrenOf.get(id) || []) walkDesc(child);
  };
  walkDesc(focusId);

  return highlight;
}