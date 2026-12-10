/**
 * Defensive cleanup applied to every explore/expand graph before use.
 */
export function sanitizeGraph(data) {
  const nodes = data.nodes;
  const edges = data.edges;
  const nodeIds = new Set(nodes.map((n) => n.id));

  if (!nodeIds.has('root')) {
    const targetIds = new Set(edges.map((e) => e.target));
    const rootCandidate = nodes.find((n) => !targetIds.has(n.id));
    if (rootCandidate) {
      const oldId = rootCandidate.id;
      for (const edge of edges) {
        if (edge.source === oldId) edge.source = 'root';
        if (edge.target === oldId) edge.target = 'root';
      }
      rootCandidate.id = 'root';
      nodeIds.delete(oldId);
      nodeIds.add('root');
    }
  }

  if (nodeIds.has('root')) {
    const connectedToRoot = new Set(
      edges.filter((e) => e.source === 'root').map((e) => e.target),
    );
    for (const node of nodes) {
      if (node.id !== 'root' && !connectedToRoot.has(node.id)) {
        edges.push({ source: 'root', target: node.id });
      }
    }
  }

  data.edges = edges.filter(
    (e) => nodeIds.has(e.source) && nodeIds.has(e.target),
  );

  return data;
}