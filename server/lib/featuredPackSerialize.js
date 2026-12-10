function normalizeLinks(links) {
  return (links || []).map((l) => ({
    source: typeof l.source === 'object' ? l.source.id : l.source,
    target: typeof l.target === 'object' ? l.target.id : l.target,
  }));
}

/** Snap shape compatible with client deserializeStoredSnap(). */
export function serializeFeaturedSnap(snap) {
  return {
    graphData: {
      nodes: snap.graphData.nodes,
      links: normalizeLinks(snap.graphData.links),
    },
    expandedNodes: [...snap.expandedNodes],
    rootLabel: snap.rootLabel || '',
    sessionTopic: snap.sessionTopic || '',
    groundingContext: snap.groundingContext || '',
    parentLabelOf: [...snap.parentLabelOf.entries()],
    originalPosition: [...snap.originalPosition.entries()],
    explanationCache: [...snap.explanationCache.entries()],
    expandDataCache: [...snap.expandDataCache.entries()],
    comparisonSubjects: snap.comparisonSubjects ?? null,
    comparisonAlignment: snap.comparisonAlignment ?? null,
  };
}