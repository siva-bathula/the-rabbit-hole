import { linkIds } from './followUpGraph.js';
import { graphPrimaryRootId } from './graphRoot.js';

/** Direct children of parentId (edge parent → child). */
export function getChildIds(parentId, links) {
  const out = [];
  for (const link of links || []) {
    const { s, t } = linkIds(link);
    if (s === parentId) out.push(t);
  }
  return out;
}

export function getParentId(nodeId, links) {
  for (const link of links || []) {
    const { s, t } = linkIds(link);
    if (t === nodeId) return s;
  }
  return null;
}

export function getNodeMap(nodes) {
  return new Map((nodes || []).map((n) => [n.id, n]));
}

export function getRootChildIds(nodes, links) {
  const rootId = graphPrimaryRootId(nodes);
  return getChildIds(rootId, links);
}

export function countDirectChildren(nodeId, links) {
  return getChildIds(nodeId, links).length;
}

export function nodeKind(node, rootId) {
  if (!node) return 'subtopic';
  if (node.followUp) return 'followup';
  if (node.id === rootId) return 'root';
  const depth = node.depth ?? 1;
  if (depth <= 1) return 'branch';
  return 'subtopic';
}