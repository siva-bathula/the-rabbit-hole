import { linkIds } from './followUpGraph.js';
import { isPrimaryGraphRoot } from './graphRoot.js';

/**
 * Content nodes directly attached to the primary root (depth 1 / ring 1).
 */
export function getRingOneContentNodes(rootId, nodes, links) {
  if (!rootId || !nodes?.length || !links?.length) return [];

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const children = [];

  for (const link of links) {
    const { s, t } = linkIds(link);
    if (s !== rootId) continue;
    const child = nodeById.get(t);
    if (child && !child.followUp) children.push(child);
  }

  children.sort((a, b) =>
    (a.label || '').localeCompare(b.label || '', undefined, { sensitivity: 'base' }),
  );
  return children;
}

/** Hub node + ring-1 content nodes for preload explain. */
export function getRootAndRingOneNodes(nodes, links) {
  if (!nodes?.length) return [];

  const root = nodes.find((n) => isPrimaryGraphRoot(n.id));
  if (!root || root.followUp) return [];

  const ring = getRingOneContentNodes(root.id, nodes, links);
  return [root, ...ring];
}