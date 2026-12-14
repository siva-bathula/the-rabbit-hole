import { useEffect, useRef, useState } from 'react';
import { getRootAndRingOneNodes } from '../lib/ringOneNodes.js';
import {
  fetchNodeExplanation,
  hasExplanationCached,
} from '../lib/fetchNodeExplanation.js';
import { modeCacheKey } from '../lib/replayRecall.js';

const CONCURRENCY = 4;

/**
 * Preload mode: after /api/explore, fetch explanations for the hub and every ring-1 node.
 */
export function usePrefetchRingOneExplanations({
  enabled,
  graphData,
  graphSessionKey,
  explainMode,
  rootLabel,
  sessionTopic,
  groundingContext,
  explanationCache,
  getParentLabelForNode,
  onCached,
}) {
  const genRef = useRef(0);
  const getParentRef = useRef(getParentLabelForNode);
  getParentRef.current = getParentLabelForNode;
  const onCachedRef = useRef(onCached);
  onCachedRef.current = onCached;

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, label: '' });

  useEffect(() => {
    if (!enabled) {
      genRef.current += 1;
      setRunning(false);
      setProgress({ done: 0, total: 0, label: '' });
      return undefined;
    }

    const nodes = graphData?.nodes;
    const links = graphData?.links;
    if (!nodes?.length) return undefined;

    const targets = getRootAndRingOneNodes(nodes, links).filter(
      (n) => !hasExplanationCached(explanationCache, n.id, explainMode),
    );
    if (!targets.length) return undefined;

    const gen = ++genRef.current;
    let cancelled = false;
    setRunning(true);
    const total = targets.length;
    let done = 0;
    setProgress({ done: 0, total, label: '' });

    (async () => {
      for (let i = 0; i < targets.length; i += CONCURRENCY) {
        if (cancelled || gen !== genRef.current) return;
        const chunk = targets.slice(i, i + CONCURRENCY);
        await Promise.all(
          chunk.map(async (node) => {
            if (cancelled || gen !== genRef.current) return;
            setProgress({ done, total, label: node.label || '' });
            try {
              const parentContext = getParentRef.current?.(node.id) || node.label;
              const data = await fetchNodeExplanation({
                node,
                parentContext,
                rootTopic: rootLabel,
                sessionTopic,
                groundingContext,
                explainMode,
              });
              if (cancelled || gen !== genRef.current) return;
              explanationCache?.current?.set(modeCacheKey(node.id, explainMode), {
                explanation: data,
                deeper: null,
              });
              onCachedRef.current?.();
            } catch {
              /* leave node for manual open */
            } finally {
              done += 1;
              if (!cancelled && gen === genRef.current) {
                setProgress({ done, total, label: '' });
              }
            }
          }),
        );
      }
      if (!cancelled && gen === genRef.current) {
        setRunning(false);
        setProgress({ done: 0, total: 0, label: '' });
      }
    })();

    return () => {
      cancelled = true;
      genRef.current += 1;
    };
  }, [
    enabled,
    graphData?.nodes,
    graphData?.links,
    graphSessionKey,
    explainMode,
    rootLabel,
    sessionTopic,
    groundingContext,
    explanationCache,
  ]);

  return { running, progress };
}