import { graphPrimaryRootId } from './graphRoot.js';
import {
  getChildIds,
  getNodeMap,
  nodeKind,
} from './graphTree.js';

const RX = 305;
const RY = 215;

const GROUP_STROKE = {
  core: '#3B82F6',
  theory: '#A855F7',
  application: '#22C55E',
  history: '#F97316',
  impact: '#EF4444',
  related: '#06B6D4',
  example: '#10B981',
  mechanism: '#8B5CF6',
  followup: '#E879F9',
  default: '#8B5CF6',
};

function strokeForNode(node, branchIndex) {
  if (node?.group && GROUP_STROKE[node.group]) return GROUP_STROKE[node.group];
  const palette = ['#7C3AED', '#2563EB', '#059669', '#D97706', '#DC2626', '#0891B2'];
  return palette[branchIndex % palette.length];
}

function halfExtents(label, kind) {
  const len = String(label || '').length;
  if (kind === 'root') return { hw: 128, hh: 48 };
  if (kind === 'branch') return { hw: 118, hh: 36 };
  if (kind === 'followup') {
    const lines = Math.max(1, Math.ceil(len / 22));
    return { hw: 96, hh: Math.max(26, 14 + lines * 12) };
  }
  const lines = Math.max(1, Math.ceil(len / 18));
  return { hw: 102, hh: Math.max(30, 16 + lines * 14) };
}

/** First direct follow-up child (linear thread), if any. */
function firstFollowUpChildId(parentId, links, nodeById) {
  for (const childId of getChildIds(parentId, links)) {
    if (nodeById.get(childId)?.followUp) return childId;
  }
  return null;
}

/** Place follow-up Q&A nodes chained off a visible layout parent (matches Slow Burn tree). */
function layoutFollowUpChain({
  anchorLayout,
  nodeById,
  links,
  focusModeActive,
  focusSet,
  nodesOut,
  edgesOut,
}) {
  let parentLayout = anchorLayout;
  let step = 0;
  while (true) {
    const fuId = firstFollowUpChildId(parentLayout.id, links, nodeById);
    if (!fuId) break;
    const fuNode = nodeById.get(fuId);
    if (!fuNode) break;

    step += 1;
    const angleRad = (parentLayout.baseAngleDeg * Math.PI) / 180;
    const stepR = 88 + step * 14;
    const cx = parentLayout.x + Math.cos(angleRad) * stepR * 0.9;
    const cy = parentLayout.y + Math.sin(angleRad) * stepR * 0.88;
    const displayLabel =
      (fuNode.followUpQuestion || fuNode.label || '').trim() || fuNode.label;
    const kind = 'followup';
    const { hw, hh } = halfExtents(displayLabel, kind);
    const focused = !focusModeActive || !focusSet || focusSet.has(fuNode.id);

    const fuLayout = {
      id: fuNode.id,
      kind,
      depth: (parentLayout.depth ?? 0) + 1,
      branchId: anchorLayout.branchId,
      branchIndex: anchorLayout.branchIndex,
      label: displayLabel,
      node: fuNode,
      x: cx,
      y: cy,
      hw,
      hh,
      childCount: getChildIds(fuNode.id, links).length,
      expanded: false,
      focused,
      stroke: GROUP_STROKE.followup,
      baseAngleDeg: parentLayout.baseAngleDeg,
    };
    nodesOut.push(fuLayout);
    edgesOut.push({
      id: `e_fu_${parentLayout.id}_${fuNode.id}`,
      fromId: parentLayout.id,
      toId: fuNode.id,
      focused,
      isSub: true,
      thick: false,
      stroke: GROUP_STROKE.followup,
    });
    parentLayout = fuLayout;
  }
}

function addSubtree({
  parentLayout,
  children,
  baseAngleDeg,
  branchId,
  branchIndex,
  expandedNodes,
  nodeById,
  links,
  rootId,
  focusModeActive,
  focusSet,
  nodesOut,
  edgesOut,
  depth,
}) {
  if (!children?.length) return;
  const count = children.length;
  const spreadDeg =
    depth === 2
      ? Math.min(144, Math.max(48, (count - 1) * 26))
      : Math.min(115, Math.max(36, (count - 1) * 32));
  const stepR =
    depth === 2 ? (count >= 5 ? 260 : 215) : count >= 3 ? 215 : 185;

  children.forEach((childId, cIdx) => {
    const child = nodeById.get(childId);
    if (!child || child.followUp) return;

    const offsetDeg = count === 1 ? 0 : -spreadDeg / 2 + (spreadDeg * cIdx) / (count - 1);
    const childAngleDeg = baseAngleDeg + offsetDeg;
    const cRad = (childAngleDeg * Math.PI) / 180;
    const cx =
      parentLayout.x + Math.cos(cRad) * (stepR * (depth === 2 ? 1.12 : 1.05));
    const cy =
      parentLayout.y + Math.sin(cRad) * (stepR * (depth === 2 ? 0.88 : 0.92));

    const kind = nodeKind(child, rootId);
    const grandKids = getChildIds(child.id, links);
    const isExpanded = expandedNodes?.has(child.id);
    const { hw, hh } = halfExtents(child.label, kind);
    const focused =
      !focusModeActive || !focusSet || focusSet.has(child.id);

    const layoutNode = {
      id: child.id,
      kind,
      depth,
      branchId,
      branchIndex,
      label: child.label,
      node: child,
      x: cx,
      y: cy,
      hw,
      hh,
      childCount: grandKids.length,
      expanded: isExpanded,
      focused,
      stroke: strokeForNode(child, branchIndex),
      baseAngleDeg: childAngleDeg,
    };
    nodesOut.push(layoutNode);

    edgesOut.push({
      id: `e_${parentLayout.id}_${child.id}`,
      fromId: parentLayout.id,
      toId: child.id,
      focused,
      isSub: true,
      thick: false,
      stroke: layoutNode.stroke,
    });

    layoutFollowUpChain({
      anchorLayout: layoutNode,
      nodeById,
      links,
      focusModeActive,
      focusSet,
      nodesOut,
      edgesOut,
    });

    if (isExpanded && grandKids.length > 0) {
      addSubtree({
        parentLayout: layoutNode,
        children: grandKids,
        baseAngleDeg: childAngleDeg,
        branchId,
        branchIndex,
        expandedNodes,
        nodeById,
        links,
        rootId,
        focusModeActive,
        focusSet,
        nodesOut,
        edgesOut,
        depth: depth + 1,
      });
    }
  });
}

function resolveCollisions(nodes) {
  const GAP = 14;
  for (let iter = 0; iter < 65; iter++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const minX = a.hw + b.hw + GAP;
        const minY = a.hh + b.hh + GAP;
        const ox = minX - Math.abs(dx);
        const oy = minY - Math.abs(dy);

        if (ox > 0 && oy > 0) {
          moved = true;
          if (dx === 0 && dy === 0) {
            dx = 1;
            dy = 1;
          }
          const wA = a.kind === 'root' ? 0 : a.depth < b.depth ? 0.25 : 0.5;
          const wB = b.kind === 'root' ? 0 : b.depth < a.depth ? 0.25 : 0.5;
          const wSum = wA + wB || 1;
          const fA = wA / wSum;
          const fB = wB / wSum;

          if (ox < oy) {
            const signX = dx >= 0 ? 1 : -1;
            a.x -= signX * ox * fA;
            b.x += signX * ox * fB;
          } else {
            const signY = dy >= 0 ? 1 : -1;
            a.y -= signY * oy * fA;
            b.y += signY * oy * fB;
          }
        }
      }
    }
    if (!moved) break;
  }
}

/**
 * Radial pill layout for desktop graph mockup (constellation + expand subtrees).
 */
export function computeRadialConstellationLayout({
  graphData,
  expandedNodes,
  focusModeActive = false,
  focusHighlightIds = null,
}) {
  const nodes = graphData?.nodes || [];
  const links = graphData?.links || [];
  if (!nodes.length) return { nodes: [], edges: [] };

  const rootId = graphPrimaryRootId(nodes);
  const nodeById = getNodeMap(nodes);
  const rootNode = nodeById.get(rootId);
  if (!rootNode) return { nodes: [], edges: [] };

  const focusSet =
    focusHighlightIds instanceof Set ? focusHighlightIds : null;

  const layoutNodes = [];
  const layoutEdges = [];

  const rootKind = 'root';
  const rootExtents = halfExtents(rootNode.label, rootKind);
  const rootFocused = !focusModeActive || !focusSet || focusSet.has(rootId);

  const rootLayout = {
    id: rootId,
    kind: rootKind,
    depth: 0,
    branchId: null,
    branchIndex: 0,
    label: rootNode.label,
    node: rootNode,
    x: 0,
    y: 0,
    hw: rootExtents.hw,
    hh: rootExtents.hh,
    childCount: getChildIds(rootId, links).length,
    expanded: expandedNodes?.has(rootId),
    focused: rootFocused,
    stroke: GROUP_STROKE.default,
    baseAngleDeg: -90,
  };
  layoutNodes.push(rootLayout);

  layoutFollowUpChain({
    anchorLayout: rootLayout,
    nodeById,
    links,
    focusModeActive,
    focusSet,
    nodesOut: layoutNodes,
    edgesOut: layoutEdges,
  });

  const branchIds = getChildIds(rootId, links);
  branchIds.forEach((branchId, bIdx) => {
    const branch = nodeById.get(branchId);
    if (!branch || branch.followUp) return;

    const angleDeg = branchIds.length
      ? -90 + (360 * bIdx) / branchIds.length
      : -90;
    const rad = (angleDeg * Math.PI) / 180;
    const bx = Math.cos(rad) * RX;
    const by = Math.sin(rad) * RY;

    const kids = getChildIds(branch.id, links);
    const isExpanded = expandedNodes?.has(branch.id);
    const { hw, hh } = halfExtents(branch.label, 'branch');
    const focused = !focusModeActive || !focusSet || focusSet.has(branch.id);
    const stroke = strokeForNode(branch, bIdx);

    const branchLayout = {
      id: branch.id,
      kind: 'branch',
      depth: 1,
      branchId: branch.id,
      branchIndex: bIdx,
      label: branch.label,
      node: branch,
      x: bx,
      y: by,
      hw,
      hh,
      childCount: kids.length,
      expanded: isExpanded,
      focused,
      stroke,
      baseAngleDeg: angleDeg,
    };
    layoutNodes.push(branchLayout);

    layoutEdges.push({
      id: `e_${rootId}_${branch.id}`,
      fromId: rootId,
      toId: branch.id,
      focused,
      isSub: false,
      thick: isExpanded,
      stroke,
    });

    layoutFollowUpChain({
      anchorLayout: branchLayout,
      nodeById,
      links,
      focusModeActive,
      focusSet,
      nodesOut: layoutNodes,
      edgesOut: layoutEdges,
    });

    if (isExpanded && kids.length > 0) {
      addSubtree({
        parentLayout: branchLayout,
        children: kids,
        baseAngleDeg: angleDeg,
        branchId: branch.id,
        branchIndex: bIdx,
        expandedNodes,
        nodeById,
        links,
        rootId,
        focusModeActive,
        focusSet,
        nodesOut: layoutNodes,
        edgesOut: layoutEdges,
        depth: 2,
      });
    }
  });

  resolveCollisions(layoutNodes);

  const byId = new Map(layoutNodes.map((n) => [n.id, n]));
  const edges = layoutEdges.map((e) => {
    const from = byId.get(e.fromId);
    const to = byId.get(e.toId);
    return {
      ...e,
      x1: from?.x ?? 0,
      y1: from?.y ?? 0,
      x2: to?.x ?? 0,
      y2: to?.y ?? 0,
    };
  });

  return { nodes: layoutNodes, edges };
}

export function boundsForLayoutNodes(layoutNodes, pad = 120) {
  if (!layoutNodes?.length) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  layoutNodes.forEach((n) => {
    minX = Math.min(minX, n.x - pad);
    maxX = Math.max(maxX, n.x + pad);
    minY = Math.min(minY, n.y - 42);
    maxY = Math.max(maxY, n.y + 42);
  });
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}