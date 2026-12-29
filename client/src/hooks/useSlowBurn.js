import { useReducer, useEffect, useRef, useCallback } from 'react';

function findPathToNode(nodeId, links, graphRootId = 'root') {
  const parent = new Map([[graphRootId, null]]);
  const queue = [graphRootId];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr === nodeId) {
      const path = [];
      let n = nodeId;
      while (n !== null) { path.unshift(n); n = parent.get(n); }
      return path;
    }
    for (const link of links) {
      const s = typeof link.source === 'object' ? link.source.id : link.source;
      const t = typeof link.target === 'object' ? link.target.id : link.target;
      if (s === curr && !parent.has(t)) { parent.set(t, curr); queue.push(t); }
    }
  }
  return null;
}

function getChildIds(parentId, links) {
  const result = [];
  for (const link of links) {
    const s = typeof link.source === 'object' ? link.source.id : link.source;
    const t = typeof link.target === 'object' ? link.target.id : link.target;
    if (s === parentId) result.push(t);
  }
  return result;
}

function markVisited(visitedIds, nodeId) {
  if (!nodeId || visitedIds.has(nodeId)) return visitedIds;
  const next = new Set(visitedIds);
  next.add(nodeId);
  return next;
}

const initialState = {
  slowQueue: [],   // node IDs at the current depth level
  slowIndex: 0,    // current position within that level
  levelStack: [],  // [{queue, index, parentNodeId}] for back navigation
  visitedIds: new Set(),
};

function reducer(state, action) {
  switch (action.type) {
    case 'RESET':
      return { ...initialState, visitedIds: new Set() };

    case 'INIT_QUEUE': {
      const { queue, seedVisitedIds = [], graphNodeIds = [] } = action.payload;
      const valid = new Set(graphNodeIds);
      let vis = new Set();
      for (const id of seedVisitedIds) {
        if (id && valid.has(id)) vis.add(id);
      }
      const firstId = queue[0];
      vis = markVisited(vis, firstId);
      return {
        ...state,
        slowQueue: queue,
        slowIndex: 0,
        levelStack: [],
        visitedIds: vis,
      };
    }

    case 'NEXT': {
      if (state.slowIndex >= state.slowQueue.length - 1) return state;
      const nextIndex = state.slowIndex + 1;
      return {
        ...state,
        slowIndex: nextIndex,
        visitedIds: markVisited(state.visitedIds, state.slowQueue[nextIndex]),
      };
    }

    case 'GO_DEEPER': {
      const firstChildId = action.payload[0];
      return {
        ...state,
        levelStack: [
          ...state.levelStack,
          {
            queue: state.slowQueue,
            index: state.slowIndex,
            parentNodeId: action.parentNodeId ?? null,
          },
        ],
        slowQueue: action.payload,
        slowIndex: 0,
        visitedIds: markVisited(state.visitedIds, firstChildId),
      };
    }

    case 'BACK': {
      if (state.levelStack.length === 0) return state;
      const top = state.levelStack[state.levelStack.length - 1];
      return {
        ...state,
        slowQueue: top.queue,
        slowIndex: top.index,
        levelStack: state.levelStack.slice(0, -1),
      };
    }

    case 'JUMP_TO_NODE':
      return {
        ...state,
        slowQueue: action.payload.queue,
        slowIndex: action.payload.index,
        levelStack: action.payload.levelStack,
        visitedIds: markVisited(state.visitedIds, action.payload.nodeId),
      };

    default:
      return state;
  }
}

export function useSlowBurn({
  graphData,
  expandedNodes,
  expand,
  expandingNodeId,
  startWithRoot = true,
  graphRootId = 'root',
  /** Distinguish saved session vs live vs share so same node-count switches re-init slow burn */
  graphSessionKey = 'default',
  /** Unique node ids from persisted exploration path — seed FolderTree "read" ticks on load */
  seedVisitedIds = [],
  /** When reopening a map, jump to the last read node once slow burn has initialized */
  resumeNodeId = null,
  onResumeFocusConsumed,
}) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Refs so effects always read the latest values without needing them as deps
  const stateRef = useRef(state);
  stateRef.current = state;

  const graphDataRef = useRef(graphData);
  graphDataRef.current = graphData;

  const startWithRootRef = useRef(startWithRoot);
  startWithRootRef.current = startWithRoot;

  const seedVisitedIdsRef = useRef(seedVisitedIds);
  seedVisitedIdsRef.current = seedVisitedIds;

  const resumeNodeIdRef = useRef(resumeNodeId);
  resumeNodeIdRef.current = resumeNodeId;

  const onResumeFocusConsumedRef = useRef(onResumeFocusConsumed);
  onResumeFocusConsumedRef.current = onResumeFocusConsumed;

  const consumedResumeForSessionRef = useRef(null);

  const graphRootIdRef = useRef(graphRootId);
  graphRootIdRef.current = graphRootId;

  // nodeId currently waiting for expand() to complete
  const pendingExpandRef = useRef(null);
  const prevNodeCountRef = useRef(0);
  const prevGraphSessionKeyRef = useRef(graphSessionKey);

  // React to graphData node count changing (initial load or expand completing)
  useEffect(() => {
    const { nodes, links } = graphDataRef.current;
    const newCount = nodes.length;

    const sessionKeyChanged = graphSessionKey !== prevGraphSessionKeyRef.current;
    if (sessionKeyChanged) {
      prevGraphSessionKeyRef.current = graphSessionKey;
      consumedResumeForSessionRef.current = null;
      dispatch({ type: 'RESET' });
      prevNodeCountRef.current = 0;
      pendingExpandRef.current = null;
    }

    if (newCount === 0) {
      dispatch({ type: 'RESET' });
      prevNodeCountRef.current = 0;
      pendingExpandRef.current = null;
      return;
    }

    if (newCount === prevNodeCountRef.current) return;
    prevNodeCountRef.current = newCount;

    if (pendingExpandRef.current) {
      // expand() just finished — the new children are now in the graph
      const children = getChildIds(pendingExpandRef.current, links);
      if (children.length > 0) {
        dispatch({ type: 'GO_DEEPER', payload: children, parentNodeId: pendingExpandRef.current });
      }
      pendingExpandRef.current = null;
      return;
    }

    // Initial load: root overview first, then ring-1 children (unless startWithRoot is false).
    // After sessionKeyChanged, stateRef may still see pre-RESET slowQueue until next paint — use sessionKeyChanged to force init.
    const needInitQueue = sessionKeyChanged || stateRef.current.slowQueue.length === 0;
    if (needInitQueue) {
      const rootId = graphRootIdRef.current || 'root';
      const rootChildren = getChildIds(rootId, links);
      const graphNodeIds = nodes.map((n) => n.id);
      if (rootChildren.length > 0) {
        const queue = startWithRootRef.current ? [rootId, ...rootChildren] : rootChildren;
        dispatch({
          type: 'INIT_QUEUE',
          payload: {
            queue,
            seedVisitedIds: seedVisitedIdsRef.current,
            graphNodeIds,
          },
        });
      } else if (startWithRootRef.current) {
        dispatch({
          type: 'INIT_QUEUE',
          payload: {
            queue: [rootId],
            seedVisitedIds: seedVisitedIdsRef.current,
            graphNodeIds,
          },
        });
      }
    }
  }, [graphData.nodes.length, graphSessionKey, graphRootId]); // eslint-disable-line react-hooks/exhaustive-deps

  const jumpToNode = useCallback((nodeId) => {
    const { links } = graphDataRef.current;
    const rid = graphRootIdRef.current || 'root';

    if (nodeId === rid) {
      const rootChildren = getChildIds(rid, links);
      const queue = rootChildren.length > 0 ? [rid, ...rootChildren] : [rid];
      dispatch({
        type: 'JUMP_TO_NODE',
        payload: {
          queue,
          index: 0,
          levelStack: [],
          nodeId: rid,
        },
      });
      return;
    }

    const path = findPathToNode(nodeId, links, rid);
    if (!path || path.length < 2) return;
    const newLevelStack = [];
    for (let i = 1; i < path.length - 1; i++) {
      const q = getChildIds(path[i - 1], links);
      newLevelStack.push({ queue: q, index: Math.max(0, q.indexOf(path[i])), parentNodeId: path[i - 1] });
    }
    const parentId = path[path.length - 2];
    const newQueue = getChildIds(parentId, links);
    const newIndex = Math.max(0, newQueue.indexOf(nodeId));
    dispatch({ type: 'JUMP_TO_NODE', payload: { queue: newQueue, index: newIndex, levelStack: newLevelStack, nodeId } });
  }, []);

  useEffect(() => {
    const resumeId = resumeNodeIdRef.current;
    if (!resumeId || consumedResumeForSessionRef.current === graphSessionKey) return;
    if (state.slowQueue.length === 0) return;
    const valid = graphData.nodes.some((n) => n.id === resumeId);
    if (!valid) {
      consumedResumeForSessionRef.current = graphSessionKey;
      onResumeFocusConsumedRef.current?.();
      return;
    }
    const currentId = state.slowQueue[state.slowIndex] ?? null;
    if (currentId === resumeId) {
      consumedResumeForSessionRef.current = graphSessionKey;
      onResumeFocusConsumedRef.current?.();
      return;
    }
    jumpToNode(resumeId);
    consumedResumeForSessionRef.current = graphSessionKey;
    onResumeFocusConsumedRef.current?.();
  }, [
    graphSessionKey,
    state.slowQueue,
    state.slowIndex,
    graphData.nodes,
    jumpToNode,
  ]);

  // Derived current node
  const currentNodeId = state.slowQueue[state.slowIndex] ?? null;
  const currentNode = graphData.nodes.find((n) => n.id === currentNodeId) ?? null;

  // Parent node label (for context in explain API calls)
  const parentNode =
    state.levelStack.length > 0
      ? graphData.nodes.find(
          (n) => n.id === state.levelStack[state.levelStack.length - 1].parentNodeId
        ) ?? null
      : null;

  // Navigation state flags
  // Check that every node in the current queue has been visited before declaring done —
  // prevents "All explored" from firing when the user jumps directly to the last node.
  const allInQueueVisited =
    state.slowQueue.length > 0 &&
    state.slowQueue.every((id) => state.visitedIds.has(id));

  const isAtEnd =
    allInQueueVisited &&
    state.slowIndex === state.slowQueue.length - 1 &&
    state.levelStack.length === 0;

  const isLevelComplete =
    allInQueueVisited &&
    state.slowIndex === state.slowQueue.length - 1 &&
    state.levelStack.length > 0;

  const canGoNext =
    state.slowQueue.length > 0 && state.slowIndex < state.slowQueue.length - 1;

  const nextNodeId = canGoNext ? state.slowQueue[state.slowIndex + 1] : null;
  const nextNode =
    nextNodeId != null
      ? graphData.nodes.find((n) => n.id === nextNodeId) ?? null
      : null;

  const canGoBack = state.levelStack.length > 0;

  const isExpanding = !!pendingExpandRef.current || !!expandingNodeId;

  // Add subtopics: node not yet expanded — will call expand API
  const rootIdForNav = graphRootIdRef.current || 'root';

  const canGoDeeper =
    currentNode !== null &&
    currentNode.id !== rootIdForNav &&
    !currentNode.followUp &&
    !expandedNodes.has(currentNode.id) &&
    !isExpanding;

  // "Enter Subtopics": expanded branch node, or follow-up node with further follow-up replies (no API)
  const childIdsForCurrent =
    currentNode && graphData.links
      ? getChildIds(currentNode.id, graphData.links)
      : [];
  const canEnterChildren =
    currentNode !== null &&
    currentNode.id !== rootIdForNav &&
    childIdsForCurrent.length > 0 &&
    (expandedNodes.has(currentNode.id) || currentNode.followUp);

  const next = useCallback(() => {
    dispatch({ type: 'NEXT' });
  }, []);

  const goDeeper = useCallback(
    async (node) => {
      if (!node || !canGoDeeper) return;
      pendingExpandRef.current = node.id;
      await expand(node);
    },
    [canGoDeeper, expand]
  );

  const enterChildren = useCallback(() => {
    const node = stateRef.current
      ? graphDataRef.current.nodes.find(
          (n) => n.id === stateRef.current.slowQueue[stateRef.current.slowIndex]
        )
      : null;
    if (!node) return;
    const children = getChildIds(node.id, graphDataRef.current.links);
    if (children.length > 0) {
      dispatch({ type: 'GO_DEEPER', payload: children, parentNodeId: node.id });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const back = useCallback(() => {
    dispatch({ type: 'BACK' });
  }, []);

  return {
    currentNode,
    parentNode,
    visitedIds: state.visitedIds,
    slowQueue: state.slowQueue,
    slowIndex: state.slowIndex,
    levelStack: state.levelStack,
    next,
    goDeeper,
    enterChildren,
    back,
    jumpToNode,
    isAtEnd,
    canGoNext,
    nextNode,
    isLevelComplete,
    canGoBack,
    canGoDeeper,
    canEnterChildren,
    isExpanding,
  };
}
