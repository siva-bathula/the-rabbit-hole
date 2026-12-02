import { useEffect, useRef } from 'react';
import { graphPrimaryRootId } from '../lib/graphRoot.js';
import { fetchNodeExplanation, hasExplanationCached } from '../lib/fetchNodeExplanation.js';
import { modeCacheKey } from '../lib/replayRecall.js';

/** Best-effort cache warm for the hub node so graph + slow modes show an overview without an extra click. */
export function usePrefetchRootExplanation({
  enabled,
  graphData,
  graphSessionKey,
  explainMode,
  rootLabel,
  sessionTopic,
  groundingContext,
  explanationCache,
  onCached,
}) {
  const genRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const nodes = graphData?.nodes;
    if (!nodes?.length) return;

    const rootId = graphPrimaryRootId(nodes);
    const rootNode = nodes.find((n) => n.id === rootId);
    if (!rootNode || rootNode.followUp) return;
    if (hasExplanationCached(explanationCache, rootId, explainMode)) return;

    const gen = ++genRef.current;
    let cancelled = false;

    (async () => {
      try {
        const data = await fetchNodeExplanation({
          node: rootNode,
          parentContext: rootNode.label,
          rootTopic: rootLabel,
          sessionTopic,
          groundingContext,
          explainMode,
        });
        if (cancelled || gen !== genRef.current) return;
        explanationCache?.current?.set(modeCacheKey(rootId, explainMode), {
          explanation: data,
          deeper: null,
        });
        onCached?.();
      } catch {
        /* user can still open the node */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    enabled,
    graphData?.nodes,
    graphSessionKey,
    explainMode,
    rootLabel,
    sessionTopic,
    groundingContext,
    explanationCache,
    onCached,
  ]);
}