const GROUPS = ['core', 'theory', 'mechanism', 'example', 'history'];
const PUSH = 260;
const CHILD_RING_R = 165;
const ARC = (4 / 3) * Math.PI;

export const LUCKY_EXPLORATION_TOPIC = 'Investment Options for Indians';
export const LUCKY_EXPLORATION_ID = 'lucky-investment-options';

function decodeHtml(text) {
  return String(text ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function stripTags(html) {
  return decodeHtml(String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
}

function htmlNodeIdToGraphId(htmlId) {
  const raw = String(htmlId || '').replace(/^node-/, '');
  return raw === 'root' ? 'root' : raw;
}

function parseIndex(html) {
  const nodes = [];
  const re =
    /<li class="index-node[^"]*"[^>]*style="margin-left:(\d+)px"[\s\S]*?<a href="#([^"]+)"><strong>([\s\S]*?)<\/strong><\/a>[\s\S]*?<span class="depth-tag">level (\d+)<\/span>/g;
  let match;
  while ((match = re.exec(html))) {
    nodes.push({
      id: htmlNodeIdToGraphId(match[2]),
      label: decodeHtml(match[3]),
      depth: Number(match[4]),
      indent: Number(match[1]),
    });
  }
  return nodes;
}

function parseListItems(blockHtml) {
  const items = [];
  const re = /<li>([\s\S]*?)<\/li>/g;
  let match;
  while ((match = re.exec(blockHtml))) {
    items.push(stripTags(match[1]));
  }
  return items.filter(Boolean);
}

function parseResources(sectionHtml) {
  const related = [];
  const block = sectionHtml.match(/<h4>Resources<\/h4>\s*<ul>([\s\S]*?)<\/ul>/i);
  if (!block) return related;
  const re = /<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let match;
  while ((match = re.exec(block[1]))) {
    related.push({ url: decodeHtml(match[1]), title: stripTags(match[2]) });
  }
  return related;
}

function parseNodeSections(html) {
  const byId = new Map();
  const re = /<section class="node-section" id="([^"]+)">([\s\S]*?)<\/section>/g;
  let match;
  while ((match = re.exec(html))) {
    const id = htmlNodeIdToGraphId(match[1]);
    const body = match[2];
    const heading = body.match(/<h2 class="node-heading">([\s\S]*?)<\/h2>/);
    const summary = body.match(/<p class="summary">([\s\S]*?)<\/p>/);
    const insightsBlock = body.match(/<h3>Key insights<\/h3>\s*<ul>([\s\S]*?)<\/ul>/);
    const takeaway = body.match(/<strong>Key takeaway:<\/strong>\s*([\s\S]*?)<\/div>/);
    byId.set(id, {
      label: heading
        ? stripTags(heading[1]).replace(/^Level\s+\d+\s+(?:Normal|ELI5|Layman|Expert|Verbose)\s+/i, '')
        : id,
      summary: summary ? stripTags(summary[1]) : '',
      details: insightsBlock ? parseListItems(insightsBlock[1]) : [],
      keyTakeaway: takeaway ? stripTags(takeaway[1]) : '',
      related: parseResources(body),
    });
  }
  return byId;
}

function assignParents(indexNodes) {
  const parentOf = new Map();
  let lastRoot = 'root';
  let lastLevel1 = null;
  for (const node of indexNodes) {
    if (node.depth === 0) {
      lastRoot = node.id;
      continue;
    }
    if (node.depth === 1) {
      parentOf.set(node.id, lastRoot);
      lastLevel1 = node.id;
      continue;
    }
    parentOf.set(node.id, lastLevel1 || lastRoot);
  }
  return parentOf;
}

function ringRadius(count) {
  return Math.min(360, Math.max(210, 150 + count * 14));
}

function layoutGraph(indexNodes, parentOf) {
  const childrenOf = new Map();
  for (const node of indexNodes) {
    const parent = parentOf.get(node.id);
    if (!parent) continue;
    if (!childrenOf.has(parent)) childrenOf.set(parent, []);
    childrenOf.get(parent).push(node.id);
  }

  const positions = new Map();
  const originalPosition = new Map();
  const root = indexNodes.find((n) => n.depth === 0);
  positions.set(root.id, { x: 0, y: 0 });

  const level1 = childrenOf.get(root.id) || [];
  const radius = ringRadius(level1.length);
  level1.forEach((id, i) => {
    const angle = (i / level1.length) * 2 * Math.PI - Math.PI / 2;
    positions.set(id, {
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
    });
  });

  function placeChildren(parentId) {
    const kids = childrenOf.get(parentId) || [];
    if (!kids.length) return;
    const parentPos = positions.get(parentId) || { x: 0, y: 0 };
    originalPosition.set(parentId, { x: parentPos.x, y: parentPos.y });
    const dx = parentPos.x;
    const dy = parentPos.y;
    const radialAngle = Math.abs(dx) < 1 && Math.abs(dy) < 1 ? 0 : Math.atan2(dy, dx);
    const parentX = parentPos.x + Math.cos(radialAngle) * PUSH;
    const parentY = parentPos.y + Math.sin(radialAngle) * PUSH;
    positions.set(parentId, { x: parentX, y: parentY });
    kids.forEach((id, i) => {
      const t = kids.length > 1 ? i / (kids.length - 1) : 0.5;
      const childAngle = radialAngle - ARC / 2 + t * ARC;
      positions.set(id, {
        x: parentX + Math.cos(childAngle) * CHILD_RING_R,
        y: parentY + Math.sin(childAngle) * CHILD_RING_R,
      });
      placeChildren(id);
    });
  }

  for (const id of level1) placeChildren(id);
  return { positions, originalPosition, childrenOf };
}

/**
 * Parse a Rabbit Hole HTML export into a restore()-compatible snapshot.
 * @param {string} html
 */
export function parseLuckyExplorationHtml(html) {
  const indexNodes = parseIndex(html);
  if (!indexNodes.length) {
    throw new Error('Lucky exploration HTML has no index nodes');
  }
  const sections = parseNodeSections(html);
  const parentOf = assignParents(indexNodes);
  const { positions, originalPosition, childrenOf } = layoutGraph(indexNodes, parentOf);
  const labels = new Map(indexNodes.map((n) => [n.id, n.label]));

  const nodes = indexNodes.map((node, i) => {
    const pos = positions.get(node.id) || { x: 0, y: 0 };
    return {
      id: node.id,
      label: node.label,
      group: node.depth === 0 ? 'core' : GROUPS[i % GROUPS.length],
      depth: node.depth,
      fx: pos.x,
      fy: pos.y,
      x: pos.x,
      y: pos.y,
    };
  });

  const links = [];
  for (const [childId, parentId] of parentOf.entries()) {
    links.push({ source: parentId, target: childId });
  }

  const explanationCache = [];
  for (const node of indexNodes) {
    const section = sections.get(node.id);
    if (!section) continue;
    explanationCache.push([
      node.id,
      {
        explanation: {
          title: section.label || node.label,
          summary: section.summary,
          details: section.details,
          keyTakeaway: section.keyTakeaway,
          related: section.related,
        },
        deeper: null,
      },
    ]);
  }

  const expandDataCache = [];
  for (const [parentId, childIds] of childrenOf.entries()) {
    expandDataCache.push([
      parentId,
      {
        nodes: childIds.map((id) => ({
          id,
          label: labels.get(id) || id,
          group: 'core',
        })),
        edges: childIds.map((id) => ({ source: parentId, target: id })),
      },
    ]);
  }

  const expandedNodes = [...childrenOf.keys()];
  const parentLabelOf = [...parentOf.entries()].map(([childId, parentId]) => [
    childId,
    labels.get(parentId) || LUCKY_EXPLORATION_TOPIC,
  ]);

  const root = indexNodes.find((n) => n.depth === 0);
  return {
    id: LUCKY_EXPLORATION_ID,
    topic: LUCKY_EXPLORATION_TOPIC,
    rootLabel: root?.label || LUCKY_EXPLORATION_TOPIC,
    nodeCount: nodes.length,
    snapshot: {
      graphData: { nodes, links },
      expandedNodes,
      rootLabel: root?.label || LUCKY_EXPLORATION_TOPIC,
      sessionTopic: LUCKY_EXPLORATION_TOPIC,
      groundingContext: '',
      parentLabelOf,
      originalPosition: [...originalPosition.entries()],
      explanationCache,
      expandDataCache,
      comparisonSubjects: null,
      comparisonAlignment: null,
    },
    explorationPathIds: [indexNodes.find((n) => n.depth === 0)?.id || 'root'],
    sections: indexNodes.map((node) => ({
      id: node.id,
      label: node.label,
      depth: node.depth,
      ...(sections.get(node.id) || {}),
    })),
  };
}
