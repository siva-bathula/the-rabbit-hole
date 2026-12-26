/** Keep stored exploration order; drop ids not present on the graph (stale after edits). */
export function filterPathToGraph(pathIds, nodes) {
  if (!Array.isArray(pathIds) || !pathIds.length || !nodes?.length) return [];
  const set = new Set(nodes.map((n) => n.id));
  return pathIds.filter((id) => id && set.has(id));
}

/** Last node the user read / focused — used to reopen maps where they left off. */
export function lastResumeNodeId(pathIds, nodes) {
  const filtered = filterPathToGraph(pathIds, nodes);
  if (!filtered.length) return null;
  return filtered[filtered.length - 1];
}