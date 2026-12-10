import { generateNodes, expandNode, explainNode } from './deepseek.js';
import { sanitizeGraph } from '../lib/sanitizeGraph.js';
import {
  graphPrimaryRootId,
  layoutRootChildrenOnRing,
  pickTwoExpandBranches,
  mergeExpandOntoGraph,
  buildDepthsAndParents,
  getRootLevelChildIds,
} from '../lib/featuredGraphLayout.js';
import { findWikipediaArticleForContext } from '../lib/wikipediaMatch.js';

const EXPLAIN_MODE = 'normal';

async function explainForCache(nodeLabel, parentContext, rootTopic, sessionTopic) {
  const [data, wikipedia] = await Promise.all([
    explainNode(nodeLabel, parentContext, rootTopic, EXPLAIN_MODE, sessionTopic, ''),
    findWikipediaArticleForContext(nodeLabel, parentContext),
  ]);
  if (!data?.title || !data?.summary) {
    throw new Error(`Invalid explain for "${nodeLabel}"`);
  }
  const explanation = { ...data, wikipedia: wikipedia ?? null };
  return { explanation, deeper: null };
}

/**
 * Build a featured exploration pack (root + L1 explained; 2× L1 expanded with L2 nodes, no L2 explain).
 */
export async function generateFeaturedPackFromTopic(topic) {
  const sessionTopic = topic.trim();
  const raw = await generateNodes(sessionTopic, { groundingContext: '' });
  if (!raw?.nodes?.length || !raw?.edges?.length) {
    throw new Error('Explore returned empty graph');
  }

  const data = sanitizeGraph(raw);
  let links = data.edges.map((e) => ({ source: e.source, target: e.target }));
  let nodes = data.nodes.map((n) => ({ ...n }));

  const primaryRoot = graphPrimaryRootId(nodes);
  const rootNode = nodes.find((n) => n.id === primaryRoot);
  const rootLabel = rootNode?.label || sessionTopic;

  let parentLabelOf = buildDepthsAndParents(nodes, links, primaryRoot, rootLabel);
  layoutRootChildrenOnRing(nodes, links);

  const explanationCache = new Map();
  const expandDataCache = new Map();
  const originalPosition = new Map();

  const rootParent = rootLabel;
  explanationCache.set(
    primaryRoot,
    await explainForCache(rootLabel, rootParent, rootLabel, sessionTopic),
  );

  const childIds = getRootLevelChildIds(nodes, links, primaryRoot);
  const l1Nodes = nodes.filter((n) => childIds.has(n.id));

  for (const node of l1Nodes) {
    const parentContext = parentLabelOf.get(node.id) || rootLabel;
    explanationCache.set(
      node.id,
      await explainForCache(node.label, parentContext, rootLabel, sessionTopic),
    );
  }

  const [branchA, branchB] = pickTwoExpandBranches(l1Nodes);
  const expandedNodes = new Set();

  for (const parent of [branchA, branchB]) {
    if (!parent) continue;
    const parentContext = parentLabelOf.get(parent.id) || rootLabel;
    const existingLabels = nodes.map((n) => n.label).filter(Boolean);
    const expandData = await expandNode(
      parent.id,
      parent.label,
      parentContext,
      existingLabels,
      sessionTopic,
      '',
    );
    if (!expandData?.nodes?.length) continue;

    const merged = mergeExpandOntoGraph(
      nodes,
      links,
      parent,
      expandData,
      parentLabelOf,
    );
    nodes = merged.nodes;
    links = merged.links;
    originalPosition.set(merged.originalPosition[0], merged.originalPosition[1]);
    expandDataCache.set(merged.expandDataEntry[0], merged.expandDataEntry[1]);
    expandedNodes.add(parent.id);
  }

  parentLabelOf = buildDepthsAndParents(nodes, links, primaryRoot, rootLabel);

  const explorationPathIds = [primaryRoot];
  if (l1Nodes[0]) explorationPathIds.push(l1Nodes[0].id);
  if (branchA) explorationPathIds.push(branchA.id);
  if (branchA) {
    const l2 = links.find((l) => {
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      return s === branchA.id;
    });
    if (l2) {
      const t = typeof l2.target === 'object' ? l2.target.id : l2.target;
      explorationPathIds.push(t);
    }
  }

  const snap = {
    graphData: { nodes, links },
    expandedNodes,
    rootLabel,
    sessionTopic,
    groundingContext: '',
    parentLabelOf,
    originalPosition,
    explanationCache,
    expandDataCache,
    comparisonSubjects: null,
    comparisonAlignment: null,
  };

  return { snap, explorationPathIds, nodeCount: nodes.length };
}