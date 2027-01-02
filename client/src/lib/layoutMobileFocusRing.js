import { graphPrimaryRootId } from './graphRoot.js';
import { getChildIds, getNodeMap, getParentId } from './graphTree.js';

/**
 * One center node + orbiting direct children (mobile 1-level focus ring).
 */
export function computeMobileFocusRingLayout({
  graphData,
  centerNodeId,
  viewportWidth,
  viewportHeight,
}) {
  const nodes = graphData?.nodes || [];
  const links = graphData?.links || [];
  const nodeById = getNodeMap(nodes);
  const rootId = graphPrimaryRootId(nodes);

  const centerId = centerNodeId || rootId;
  const centerNode = nodeById.get(centerId);
  if (!centerNode) {
    return { center: null, children: [], edges: [], W: viewportWidth, H: viewportHeight };
  }

  const W = Math.max(280, viewportWidth || 386);
  const H = Math.max(320, viewportHeight || 540);
  const cx = W / 2;
  const cy = H / 2 - 6;

  const childIds = getChildIds(centerId, links).filter((id) => {
    const n = nodeById.get(id);
    return n && !n.followUp;
  });

  const items = [
    {
      isCenter: true,
      node: centerNode,
      x: cx,
      y: cy,
      hw: 78,
      hh: 34,
    },
  ];

  const count = childIds.length;
  const rx = Math.min(132, W * 0.34);
  const ry = Math.min(182, H * 0.34);

  childIds.forEach((id, idx) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * idx) / Math.max(1, count);
    const child = nodeById.get(id);
    items.push({
      isCenter: false,
      node: child,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
      hw: 66,
      hh: 25,
    });
  });

  for (let iter = 0; iter < 40; iter++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const ox = a.hw + b.hw + 8 - Math.abs(dx);
        const oy = a.hh + b.hh + 8 - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (dx === 0 && dy === 0) {
            dx = 1;
            dy = 1;
          }
          const fA = a.isCenter ? 0 : 0.5;
          const fB = b.isCenter ? 0 : a.isCenter ? 1 : 0.5;
          if (ox < oy) {
            const sx = dx >= 0 ? 1 : -1;
            a.x -= sx * ox * fA;
            b.x += sx * ox * fB;
          } else {
            const sy = dy >= 0 ? 1 : -1;
            a.y -= sy * oy * fA;
            b.y += sy * oy * fB;
          }
        }
      }
    }
    for (let i = 1; i < items.length; i++) {
      items[i].x = Math.max(items[i].hw + 10, Math.min(W - items[i].hw - 10, items[i].x));
      items[i].y = Math.max(items[i].hh + 14, Math.min(H - items[i].hh - 14, items[i].y));
    }
  }

  const center = items[0];
  const children = items.slice(1);
  const parentLabel = nodeById.get(getParentId(centerId, links) || '')?.label;

  const edges = children.map((ch) => ({
    x1: center.x,
    y1: center.y,
    x2: ch.x,
    y2: ch.y,
  }));

  return {
    center,
    children,
    edges,
    W,
    H,
    centerEyebrow:
      centerId === rootId ? 'Root topic' : parentLabel || 'Subtopic',
    rootId,
  };
}