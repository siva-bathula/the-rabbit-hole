import { graphPrimaryRootId } from './graphRoot.js';
import { getRingOneContentNodes } from './ringOneNodes.js';

const PREVIEW_DOT_COLORS = ['bg-brand-500', 'bg-sky-500', 'bg-emerald-500', 'bg-rose-500'];

/**
 * Ring-1 branch labels for the home mini-map preview.
 * @param {import('./persist.js').StoredSnap | null | undefined} snapshot
 * @param {number} maxBranches
 */
export function featuredHomePreviewBranches(snapshot, maxBranches = 4) {
  const graphData = snapshot?.graphData;
  if (!graphData?.nodes?.length) return [];

  const rootId = graphPrimaryRootId(graphData.nodes);
  if (!rootId) return [];

  const links = graphData.links || [];
  return getRingOneContentNodes(rootId, graphData.nodes, links)
    .slice(0, maxBranches)
    .map((node, index) => ({
      id: node.id,
      label: node.label,
      dotClass: PREVIEW_DOT_COLORS[index % PREVIEW_DOT_COLORS.length],
    }));
}

/**
 * @param {Record<string, unknown> | Map | null | undefined} explanationCache
 * @param {string} nodeId
 */
function summaryFromCache(explanationCache, nodeId) {
  if (!explanationCache || !nodeId) return null;
  const entry =
    explanationCache instanceof Map
      ? explanationCache.get(nodeId)
      : explanationCache[nodeId];
  if (!entry) return null;
  const explanation = entry.explanation ?? entry;
  const summary = explanation?.summary;
  return typeof summary === 'string' && summary.trim() ? summary.trim() : null;
}

export function featuredHomePreviewReadout({
  rootTitle,
  rootBlurb,
  activeBranch,
  explanationCache,
}) {
  if (activeBranch) {
    const summary = summaryFromCache(explanationCache, activeBranch.id);
    return {
      title: activeBranch.label,
      text:
        summary ||
        `Open the full map to read more about ${activeBranch.label}.`,
    };
  }
  return {
    title: rootTitle,
    text:
      rootBlurb ||
      'Click any surrounding branch to preview — then open the full map to explore.',
  };
}