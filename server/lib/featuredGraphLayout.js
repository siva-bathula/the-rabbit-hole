/** Server-side layout mirroring client rootRingLayout + useGraph expand geometry. */

export function graphPrimaryRootId(nodes) {
  if (!nodes?.length) return 'root';
  return nodes.some((n) => n.id === 'meta_root') ? 'meta_root' : 'root';
}

export function getRootLevelChildIds(nodes, links, primaryRoot = null) {
  const root = primaryRoot || graphPrimaryRootId(nodes);
  const childIds = new Set();
  for (const l of links || []) {
    const s = typeof l.source === 'object' ? l.source.id : l.source;
    const t = typeof l.target === 'object' ? l.target.id : l.target;
    if (s === root && t !== root) childIds.add(t);
    if (t === root && s !== root) childIds.add(s);
  }
  return childIds;
}

export function layoutRootChildrenOnRing(nodes, links, viewportWidth = 1024) {
  const primaryRoot = graphPrimaryRootId(nodes);
  const childIds = getRootLevelChildIds(nodes, links, primaryRoot);
  const rootChildren = nodes.filter((n) => childIds.has(n.id));
  if (!rootChildren.length) return nodes;

  const nKids = rootChildren.length;
  let ringR = Math.min(320, Math.max(190, 150 + nKids * 14));
  if (viewportWidth < 640) {
    const scale = Math.min(1.35, Math.max(1, 420 / Math.max(viewportWidth, 280)));
    ringR = Math.min(360, ringR * scale);
  }

  rootChildren.forEach((node, i) => {
    const angle = (i / nKids) * 2 * Math.PI - Math.PI / 2;
    const px = ringR * Math.cos(angle);
    const py = ringR * Math.sin(angle);
    node.fx = px;
    node.fy = py;
    node.x = px;
    node.y = py;
    node.vx = 0;
    node.vy = 0;
  });

  const rootNode = nodes.find((n) => n.id === primaryRoot);
  if (rootNode) {
    rootNode.fx = 0;
    rootNode.fy = 0;
    rootNode.x = 0;
    rootNode.y = 0;
  }

  return nodes;
}

const GROUP_PRIORITY = { core: 0, mechanism: 1, theory: 2, example: 3, history: 4 };

/** Pick two distinct root-level nodes to pre-expand (L2 skeleton only). */
export function pickTwoExpandBranches(rootChildren) {
  const sorted = [...rootChildren].sort((a, b) => {
    const ga = GROUP_PRIORITY[a.group] ?? 5;
    const gb = GROUP_PRIORITY[b.group] ?? 5;
    if (ga !== gb) return ga - gb;
    return String(a.id).localeCompare(String(b.id));
  });
  const first = sorted[0];
  const second =
    sorted.find((n) => n.id !== first?.id && n.group !== first?.group) ||
    sorted.find((n) => n.id !== first?.id) ||
    sorted[1];
  return [first, second].filter(Boolean);
}

/**
 * Merge expand API result onto parent node (mutates nodes/links arrays).
 * Returns { nodes, links, expandDataEntry } for expandDataCache.
 */
export function mergeExpandOntoGraph(nodes, links, parentNode, expandData, parentLabelOf) {
  const primaryRoot = graphPrimaryRootId(nodes);
  const rootNode = nodes.find((n) => n.id === primaryRoot);
  const rootX = rootNode?.fx ?? rootNode?.x ?? 0;
  const rootY = rootNode?.fy ?? rootNode?.y ?? 0;
  const nodeX = parentNode.fx ?? parentNode.x ?? 0;
  const nodeY = parentNode.fy ?? parentNode.y ?? 0;
  const dx = nodeX - rootX;
  const dy = nodeY - rootY;
  const radialAngle =
    Math.abs(dx) < 1 && Math.abs(dy) < 1 ? 0 : Math.atan2(dy, dx);

  const originalPosition = { x: nodeX, y: nodeY };

  const PUSH = 260;
  const newParentX = nodeX + Math.cos(radialAngle) * PUSH;
  const newParentY = nodeY + Math.sin(radialAngle) * PUSH;

  parentNode.fx = newParentX;
  parentNode.fy = newParentY;
  parentNode.x = newParentX;
  parentNode.y = newParentY;

  const CHILD_RING_R = 165;
  const ARC = (4 / 3) * Math.PI;
  const count = expandData.nodes?.length || 1;
  const parentDepth = parentNode.depth ?? 1;

  const newNodes = (expandData.nodes || []).map((n, i) => {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const childAngle = radialAngle - ARC / 2 + t * ARC;
    const cx = newParentX + Math.cos(childAngle) * CHILD_RING_R;
    const cy = newParentY + Math.sin(childAngle) * CHILD_RING_R;
    parentLabelOf.set(n.id, parentNode.label);
    return {
      ...n,
      x: cx,
      y: cy,
      fx: cx,
      fy: cy,
      vx: 0,
      vy: 0,
      depth: parentDepth + 1,
    };
  });

  const childIds = new Set(newNodes.map((n) => n.id));
  const newLinks = [];
  for (const e of expandData.edges || []) {
    const source = e.source === 'parent' ? parentNode.id : e.source;
    const target = e.target === 'parent' ? parentNode.id : e.target;
    if (source === parentNode.id && childIds.has(target)) {
      newLinks.push({ source, target });
    }
  }
  // Expand payloads omit the parent node — never run full-graph sanitize on them.
  for (const n of newNodes) {
    if (!newLinks.some((l) => l.target === n.id)) {
      newLinks.push({ source: parentNode.id, target: n.id });
    }
  }

  return {
    nodes: [...nodes, ...newNodes],
    links: [...links, ...newLinks],
    originalPosition: [parentNode.id, originalPosition],
    expandDataEntry: [parentNode.id, expandData],
  };
}

export function buildDepthsAndParents(nodes, links, primaryRoot, rootLabel) {
  const adj = new Map();
  for (const l of links) {
    const s = typeof l.source === 'object' ? l.source.id : l.source;
    const t = typeof l.target === 'object' ? l.target.id : l.target;
    if (!adj.has(s)) adj.set(s, []);
    adj.get(s).push(t);
  }
  const depth = new Map([[primaryRoot, 0]]);
  const q = [primaryRoot];
  while (q.length) {
    const u = q.shift();
    const du = depth.get(u);
    for (const v of adj.get(u) || []) {
      if (!depth.has(v)) {
        depth.set(v, du + 1);
        q.push(v);
      }
    }
  }

  const parentIdOf = new Map();
  for (const l of links) {
    const s = typeof l.source === 'object' ? l.source.id : l.source;
    const t = typeof l.target === 'object' ? l.target.id : l.target;
    parentIdOf.set(t, s);
  }

  const parentLabelOf = new Map();
  for (const n of nodes) {
    if (n.id === primaryRoot) continue;
    const pid = parentIdOf.get(n.id);
    const pnode = nodes.find((x) => x.id === pid);
    parentLabelOf.set(n.id, pnode?.label || rootLabel);
  }

  for (const n of nodes) {
    n.depth = depth.has(n.id) ? depth.get(n.id) : 1;
  }

  return parentLabelOf;
}