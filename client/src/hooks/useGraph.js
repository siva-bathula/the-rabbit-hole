import { useState, useCallback, useRef } from 'react';
import { graphPrimaryRootId } from '../lib/graphRoot.js';
import { layoutRootChildrenOnRing, MAX_ROOT_LEVEL_CHILDREN } from '../lib/rootRingLayout.js';
import { canAddMoreRootLevelTopics } from '../lib/baseLevelGraph.js';
import {
  withTurnstilePayload,
  fetchWithTurnstile,
  TURNSTILE_TOKEN_TIMEOUT_MS,
} from '../lib/turnstile.js';

/** Wall clock for explore POST (after Turnstile session is ready). */
const EXPLORE_FETCH_TIMEOUT_MS = 120_000;
import { apiErrorFromPayload } from '../lib/apiErrors.js';
import { applyGuestUsageFromApiPayload } from '../lib/apiAuth.js';
import { collectFollowUpMessages, getFollowUpChainLeafId } from '../lib/followUpGraph.js';

export const ROOT_LEVEL_EXPANDING_ID = '__root_level__';

function buildOutgoingAdj(links) {
  const m = new Map();
  for (const l of links) {
    const s = typeof l.source === 'object' ? l.source.id : l.source;
    const t = typeof l.target === 'object' ? l.target.id : l.target;
    if (!m.has(s)) m.set(s, []);
    m.get(s).push(t);
  }
  return m;
}

/** BFS depth along directed edges from the graph primary root. */
function depthsFromPrimaryRoot(primaryRoot, links) {
  const adj = buildOutgoingAdj(links);
  const depth = new Map([[primaryRoot, 0]]);
  const q = [primaryRoot];
  while (q.length > 0) {
    const u = q.shift();
    const du = depth.get(u);
    for (const v of adj.get(u) || []) {
      if (!depth.has(v)) {
        depth.set(v, du + 1);
        q.push(v);
      }
    }
  }
  return depth;
}

/**
 * BFS from `nodeId` through `links` to collect all descendant node IDs.
 * Handles both string IDs and D3-mutated node objects as source/target.
 */
function getDescendantIds(nodeId, links) {
  const descendants = new Set();
  const queue = [nodeId];
  while (queue.length > 0) {
    const curr = queue.shift();
    for (const link of links) {
      const s = typeof link.source === 'object' ? link.source.id : link.source;
      const t = typeof link.target === 'object' ? link.target.id : link.target;
      if (s === curr && !descendants.has(t)) {
        descendants.add(t);
        queue.push(t);
      }
    }
  }
  return descendants;
}

export function useGraph() {
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [expandedNodes, setExpandedNodes] = useState(new Set());
  const [expandingNodeId, setExpandingNodeId] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [isExploring, setIsExploring] = useState(false);
  const [error, setError] = useState(null);
  const [errorCode, setErrorCode] = useState(null);
  const [errorTitle, setErrorTitle] = useState(null);
  const [rootLabel, setRootLabel] = useState('');
  const [comparisonSubjects, setComparisonSubjects] = useState(null);
  const [comparisonAlignment, setComparisonAlignment] = useState(null);

  const nodesRef = useRef([]);
  const linksRef = useRef([]);
  const rootLabelRef = useRef('');
  const sessionTopicRef = useRef('');
  const groundingContextRef = useRef('');
  // nodeId → label of its direct parent (for accurate context in explain/expand)
  const parentLabelOfRef = useRef(new Map());
  // nodeId → {x, y} before it was pushed outward (for restoring on collapse)
  const originalPositionRef = useRef(new Map());
  // nodeId → fetched explanation object (avoids redundant API calls)
  const explanationCacheRef = useRef(new Map());
  // nodeId → raw API response from /api/expand (avoids re-fetching on collapse+re-expand)
  const expandDataCacheRef = useRef(new Map());
  const exploreAbortRef = useRef(null);
  const exploreUserCancelRef = useRef(false);

  const explore = useCallback(async (payload) => {
    const topic = typeof payload === 'string' ? payload : payload.topic;
    const groundingContext =
      typeof payload === 'string' ? '' : (payload.groundingContext || '');
    const articleUrl =
      typeof payload === 'string' ? '' : String(payload.articleUrl || '').trim();
    const fromTrending =
      typeof payload === 'object' && Boolean(payload.fromTrending);

    setIsExploring(true);
    setError(null);
    setErrorCode(null);
    setErrorTitle(null);
    setSelectedNode(null);
    setExpandedNodes(new Set());
    // Clear graph immediately so Graph.jsx resets its seeded flag
    setGraphData({ nodes: [], links: [] });
    nodesRef.current = [];
    linksRef.current = [];
    rootLabelRef.current = '';
    sessionTopicRef.current = topic;
    groundingContextRef.current = groundingContext;
    parentLabelOfRef.current = new Map();
    originalPositionRef.current = new Map();
    explanationCacheRef.current = new Map();
    expandDataCacheRef.current = new Map();
    setComparisonSubjects(null);
    setComparisonAlignment(null);

    exploreAbortRef.current?.abort();
    exploreUserCancelRef.current = false;
    const controller = new AbortController();
    exploreAbortRef.current = controller;
    const fetchTimeoutId = setTimeout(() => controller.abort(), EXPLORE_FETCH_TIMEOUT_MS);

    try {
      const verifyTimeoutMs = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()
        ? TURNSTILE_TOKEN_TIMEOUT_MS + 5_000
        : 5_000;
      let verifyTimer;
      const bodyPromise = withTurnstilePayload({
        topic,
        groundingContext,
        articleUrl,
        fromTrending,
      });
      const body = await Promise.race([
        bodyPromise,
        new Promise((_, reject) => {
          verifyTimer = setTimeout(
            () => reject(new Error('Verification timed out — please try again.')),
            verifyTimeoutMs,
          );
        }),
      ]).finally(() => clearTimeout(verifyTimer));

      if (controller.signal.aborted) {
        throw new DOMException('Explore aborted', 'AbortError');
      }

      const res = await fetchWithTurnstile('/api/explore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const data = await res.json();
      applyGuestUsageFromApiPayload(data);
      if (!res.ok) throw apiErrorFromPayload(data, 'Server error', res.status);

      if (typeof data.groundingContext === 'string') {
        groundingContextRef.current = data.groundingContext;
      }

      if (data.comparison?.subjects?.length >= 2) {
        setComparisonSubjects(data.comparison.subjects);
        setComparisonAlignment(
          data.comparison.alignment?.rows?.length ? data.comparison.alignment : null,
        );
      } else {
        setComparisonSubjects(null);
        setComparisonAlignment(null);
      }

      const links = (data.edges || []).map((e) => ({
        source: e.source,
        target: e.target,
      }));

      const primaryRoot = graphPrimaryRootId(data.nodes || []);
      const depthMap = depthsFromPrimaryRoot(primaryRoot, links);

      const nodes = (data.nodes || []).map((n) => ({
        ...n,
        depth: depthMap.has(n.id) ? depthMap.get(n.id) : 1,
      }));

      const rootNode = nodes.find((n) => n.id === primaryRoot);
      const label = rootNode?.label || topic;
      rootLabelRef.current = label;
      setRootLabel(label);

      const parentIdOf = new Map();
      for (const l of links) {
        const s = typeof l.source === 'object' ? l.source.id : l.source;
        const t = typeof l.target === 'object' ? l.target.id : l.target;
        parentIdOf.set(t, s);
      }
      nodes.forEach((n) => {
        if (n.id === primaryRoot) return;
        const pid = parentIdOf.get(n.id);
        const pnode = nodes.find((x) => x.id === pid);
        parentLabelOfRef.current.set(n.id, pnode?.label || label);
      });

      nodesRef.current = nodes;
      linksRef.current = links;
      setGraphData({ nodes, links });

      return {
        rootNode: rootNode ?? null,
        fromTrending,
      };
    } catch (err) {
      const aborted =
        err?.name === 'AbortError' || controller.signal.aborted;
      if (aborted && exploreUserCancelRef.current) {
        exploreUserCancelRef.current = false;
        return null;
      }
      const message = aborted
        ? 'This is taking too long — please try again.'
        : err?.message || 'Something went wrong — please try again.';
      setError(message);
      setErrorCode(err.code || null);
      setErrorTitle(err.title || null);
      return null;
    } finally {
      clearTimeout(fetchTimeoutId);
      if (exploreAbortRef.current === controller) exploreAbortRef.current = null;
      setIsExploring(false);
    }
  }, []);

  const addRootLevel = useCallback(async () => {
    if (expandingNodeId) return;

    const nodes = nodesRef.current;
    const links = linksRef.current;
    if (
      !canAddMoreRootLevelTopics({
        graphData: { nodes, links },
        comparisonSubjects,
      })
    ) {
      return;
    }

    const primaryRoot = graphPrimaryRootId(nodes);
    const rootTopic = rootLabelRef.current || nodes.find((n) => n.id === primaryRoot)?.label || '';
    if (!rootTopic.trim()) return;

    setExpandingNodeId(ROOT_LEVEL_EXPANDING_ID);
    setError(null);
    setErrorCode(null);
    setErrorTitle(null);

    try {
      const existingLabels = nodes.map((n) => n.label).filter(Boolean);
      const body = await withTurnstilePayload({
        rootId: primaryRoot,
        rootTopic,
        existingLabels,
        sessionTopic: sessionTopicRef.current || '',
        groundingContext: groundingContextRef.current || '',
      });
      const res = await fetchWithTurnstile('/api/expand/root-level', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const parsed = await res.json();
      applyGuestUsageFromApiPayload(parsed);
      if (!res.ok) throw apiErrorFromPayload(parsed, 'Server error', res.status);

      const newNodes = (parsed.nodes || []).map((n) => ({
        ...n,
        depth: 1,
      }));

      const newLinks = (parsed.edges || []).map((e) => ({
        source: e.source,
        target: e.target,
      }));

      for (const n of newNodes) {
        parentLabelOfRef.current.set(n.id, rootTopic);
      }

      const mergedNodes = [...nodesRef.current, ...newNodes];
      const mergedLinks = [...linksRef.current, ...newLinks];
      layoutRootChildrenOnRing(mergedNodes, mergedLinks);

      nodesRef.current = mergedNodes;
      linksRef.current = mergedLinks;
      setGraphData({ nodes: mergedNodes, links: mergedLinks });
      setSelectedNode(null);
    } catch (err) {
      setError(err.message);
      setErrorCode(err.code || null);
      setErrorTitle(err.title || null);
    } finally {
      setExpandingNodeId(null);
    }
  }, [expandedNodes, expandingNodeId, comparisonSubjects]);

  const cancelExplore = useCallback(() => {
    exploreUserCancelRef.current = true;
    exploreAbortRef.current?.abort();
    exploreAbortRef.current = null;
    setIsExploring(false);
  }, []);

  const expand = useCallback(
    async (node) => {
      if (node.followUp) return;
      if (expandedNodes.has(node.id) || expandingNodeId) return;

      setExpandingNodeId(node.id);
      setError(null);
      setErrorCode(null);

      try {
        // Use the node's actual parent label for context, not always root
        const nodeParentLabel = parentLabelOfRef.current.get(node.id) || rootLabelRef.current || node.label;

        // Check cache first — avoids re-fetching after a collapse
        let data = expandDataCacheRef.current.get(node.id);
        if (!data) {
          const existingLabels = nodesRef.current.map((n) => n.label);
          const expandBody = await withTurnstilePayload({
            nodeId: node.id,
            nodeLabel: node.label,
            parentContext: nodeParentLabel,
            existingLabels,
            sessionTopic: sessionTopicRef.current || '',
            groundingContext: groundingContextRef.current || '',
          });
          const res = await fetchWithTurnstile('/api/expand', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expandBody),
          });
          const parsed = await res.json();
          applyGuestUsageFromApiPayload(parsed);
          if (!res.ok) throw apiErrorFromPayload(parsed, 'Server error', res.status);
          data = parsed;
          expandDataCacheRef.current.set(node.id, data);
        }

        // Compute radial direction from primary root to this node
        const primaryRoot = graphPrimaryRootId(nodesRef.current);
        const rootNode = nodesRef.current.find((n) => n.id === primaryRoot);
        const rootX = rootNode?.fx ?? rootNode?.x ?? 0;
        const rootY = rootNode?.fy ?? rootNode?.y ?? 0;
        const nodeX = node.fx ?? node.x ?? 0;
        const nodeY = node.fy ?? node.y ?? 0;
        const dx = nodeX - rootX;
        const dy = nodeY - rootY;
        const radialAngle = Math.abs(dx) < 1 && Math.abs(dy) < 1
          ? 0
          : Math.atan2(dy, dx);

        // Store original position BEFORE pushing, so we can restore on collapse
        originalPositionRef.current.set(node.id, { x: nodeX, y: nodeY });

        const PUSH = 260;
        const newParentX = nodeX + Math.cos(radialAngle) * PUSH;
        const newParentY = nodeY + Math.sin(radialAngle) * PUSH;

        node.fx = newParentX;
        node.fy = newParentY;
        node.x = newParentX;
        node.y = newParentY;

        // 240° arc on the far side (away from root)
        const CHILD_RING_R = 165;
        const ARC = (4 / 3) * Math.PI;
        const count = data.nodes?.length || 1;
        const parentDepth = node.depth ?? 1;

        const newNodes = (data.nodes || []).map((n, i) => {
          const t = count > 1 ? i / (count - 1) : 0.5;
          const childAngle = radialAngle - ARC / 2 + t * ARC;
          const cx = newParentX + Math.cos(childAngle) * CHILD_RING_R;
          const cy = newParentY + Math.sin(childAngle) * CHILD_RING_R;
          // Record this node's parent label for future context propagation
          parentLabelOfRef.current.set(n.id, node.label);
          return { ...n, x: cx, y: cy, fx: cx, fy: cy, vx: 0, vy: 0, depth: parentDepth + 1 };
        });

        const newLinks = (data.edges || []).map((e) => ({
          source: e.source,
          target: e.target,
        }));

        nodesRef.current = [...nodesRef.current, ...newNodes];
        linksRef.current = [...linksRef.current, ...newLinks];
        setGraphData((prev) => ({
          nodes: [...prev.nodes, ...newNodes],
          links: [...prev.links, ...newLinks],
        }));
        setExpandedNodes((prev) => new Set([...prev, node.id]));
        setSelectedNode(null);
      } catch (err) {
        setError(err.message);
        setErrorCode(err.code || null);
        setErrorTitle(err.title || null);
      } finally {
        setExpandingNodeId(null);
      }
    },
    [expandedNodes, expandingNodeId]
  );

  const collapse = useCallback((node) => {
    // Restore node to its original pre-push position
    const orig = originalPositionRef.current.get(node.id);
    if (orig) {
      node.fx = orig.x;
      node.fy = orig.y;
      node.x = orig.x;
      node.y = orig.y;
    }

    // Find all descendants using current links
    const descendants = getDescendantIds(node.id, linksRef.current);

    // Remove descendants from refs
    nodesRef.current = nodesRef.current.filter((n) => !descendants.has(n.id));
    linksRef.current = linksRef.current.filter((l) => {
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      const t = typeof l.target === 'object' ? l.target.id : l.target;
      return !descendants.has(s) && !descendants.has(t);
    });
    descendants.forEach((id) => {
      originalPositionRef.current.delete(id);
      parentLabelOfRef.current.delete(id);
    });

    setGraphData({
      nodes: nodesRef.current,
      links: linksRef.current,
    });
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      next.delete(node.id);
      descendants.forEach((id) => next.delete(id));
      return next;
    });
  }, []);

  const snapshot = useCallback(() => ({
    graphData: { nodes: [...nodesRef.current], links: [...linksRef.current] },
    expandedNodes: new Set(expandedNodes),
    rootLabel: rootLabelRef.current,
    sessionTopic: sessionTopicRef.current,
    groundingContext: groundingContextRef.current,
    parentLabelOf: new Map(parentLabelOfRef.current),
    originalPosition: new Map(originalPositionRef.current),
    explanationCache: new Map(explanationCacheRef.current),
    expandDataCache: new Map(expandDataCacheRef.current),
    comparisonSubjects,
    comparisonAlignment,
  }), [expandedNodes, comparisonSubjects, comparisonAlignment]);

  const restore = useCallback((snap) => {
    nodesRef.current = snap.graphData.nodes;
    linksRef.current = snap.graphData.links;
    rootLabelRef.current = snap.rootLabel;
    sessionTopicRef.current = snap.sessionTopic || '';
    groundingContextRef.current = snap.groundingContext || '';
    parentLabelOfRef.current = snap.parentLabelOf;
    originalPositionRef.current = snap.originalPosition;
    explanationCacheRef.current = snap.explanationCache;
    expandDataCacheRef.current = snap.expandDataCache;
    setComparisonSubjects(snap.comparisonSubjects ?? null);
    setComparisonAlignment(snap.comparisonAlignment ?? null);
    setGraphData(snap.graphData);
    setExpandedNodes(snap.expandedNodes);
    setRootLabel(snap.rootLabel);
    setSelectedNode(null);
    setExpandingNodeId(null);
    setError(null);
    setErrorCode(null);
    setErrorTitle(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setErrorCode(null);
    setErrorTitle(null);
  }, []);

  const reset = useCallback(() => {
    setGraphData({ nodes: [], links: [] });
    setExpandedNodes(new Set());
    setSelectedNode(null);
    setExpandingNodeId(null);
    setError(null);
    setErrorCode(null);
    setErrorTitle(null);
    setRootLabel('');
    nodesRef.current = [];
    linksRef.current = [];
    rootLabelRef.current = '';
    sessionTopicRef.current = '';
    groundingContextRef.current = '';
    parentLabelOfRef.current = new Map();
    originalPositionRef.current = new Map();
    explanationCacheRef.current = new Map();
    expandDataCacheRef.current = new Map();
    setComparisonSubjects(null);
    setComparisonAlignment(null);
  }, []);

  /** Append a follow-up chat turn as a graph node under parentId (linear thread). */
  const addFollowUpNode = useCallback((parentId, payload) => {
    const {
      fullQuestion,
      answer,
      followUpAnchorId,
      followUpAnchorLabel,
    } = payload;
    const parent = nodesRef.current.find((n) => n.id === parentId);
    if (!parent || !fullQuestion?.trim()) return null;

    const id = `fu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    const parentDepth = parent.depth ?? 1;
    const px = (parent.x ?? parent.fx ?? 0) + 95;
    const py = (parent.y ?? parent.fy ?? 0) + 55;
    const short =
      fullQuestion.trim().length > 72
        ? `${fullQuestion.trim().slice(0, 70)}…`
        : fullQuestion.trim();

    const anchorId = followUpAnchorId || parent.followUpAnchorId || parentId;
    const anchorLabel =
      followUpAnchorLabel || parent.followUpAnchorLabel || parent.label;

    const newNode = {
      id,
      label: short,
      group: 'followup',
      followUp: true,
      followUpQuestion: fullQuestion.trim(),
      followUpAnswer: answer || '',
      followUpAnchorId: anchorId,
      followUpAnchorLabel: anchorLabel,
      x: px,
      y: py,
      fx: px,
      fy: py,
      vx: 0,
      vy: 0,
      depth: parentDepth + 1,
    };

    parentLabelOfRef.current.set(id, parent.label);
    const newLink = { source: parentId, target: id };
    nodesRef.current = [...nodesRef.current, newNode];
    linksRef.current = [...linksRef.current, newLink];
    setGraphData({ nodes: nodesRef.current, links: linksRef.current });
    return { id };
  }, []);

  const getParentLabelForNode = useCallback((nodeId) => {
    return parentLabelOfRef.current.get(nodeId) || rootLabelRef.current || '';
  }, []);

  const getFollowUpThreadMessages = useCallback((branchAnchorId) => {
    return collectFollowUpMessages(nodesRef.current, linksRef.current, branchAnchorId);
  }, []);

  const getFollowUpLeafId = useCallback((branchAnchorId) => {
    return getFollowUpChainLeafId(nodesRef.current, linksRef.current, branchAnchorId);
  }, []);

  return {
    graphData,
    expandedNodes,
    expandingNodeId,
    selectedNode,
    setSelectedNode,
    isExploring,
    error,
    errorCode,
    errorTitle,
    clearError,
    rootLabel,
    groundingContext: groundingContextRef.current,
    explore,
    cancelExplore,
    expand,
    addRootLevel,
    collapse,
    maxRootLevelChildren: MAX_ROOT_LEVEL_CHILDREN,
    reset,
    snapshot,
    restore,
    addFollowUpNode,
    getFollowUpThreadMessages,
    getFollowUpLeafId,
    getParentLabelForNode,
    explanationCache: explanationCacheRef,
    comparisonSubjects,
    comparisonAlignment,
  };
}
