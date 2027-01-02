import { useState, useEffect, useCallback, useRef } from 'react';
import { isPrimaryGraphRoot } from '../lib/graphRoot.js';
import { withTurnstilePayload, fetchWithTurnstile, readApiJson } from '../lib/turnstile.js';
import { errorKindFromPayload, errorKindFromError } from '../lib/apiErrors.js';
import { SIGN_IN_REQUIRED_CODE } from '../lib/apiAuth.js';
import { clearExplainInFlight, fetchNodeExplanation } from '../lib/fetchNodeExplanation.js';
import { enrichExplanationWithAffiliate } from '../lib/enrichExplanationAffiliate.js';

export function modeCacheKey(nodeId, mode) {
  return mode === 'normal' ? nodeId : `${nodeId}::${mode}`;
}

/** True when the reader can show something immediately (cache or follow-up text). */
export function graphNodeHasReadableContent(node, explanationCache, explainMode = 'normal') {
  if (!node) return false;
  if (node.followUp) {
    return Boolean(String(node.followUpAnswer || node.followUpQuestion || '').trim());
  }
  const cache = explanationCache?.current;
  if (!cache || !node.id) return false;
  return cache.has(modeCacheKey(node.id, explainMode));
}

export function explainParentContext(node, rootTopic) {
  if (isPrimaryGraphRoot(node.id)) return node.label;
  return rootTopic || node.label;
}

export function useNodeReaderExplanation({
  node,
  rootTopic,
  sessionTopic = '',
  groundingContext = '',
  explanationCache,
  explainMode = 'normal',
  onExplanationCached,
}) {
  const [explanation, setExplanation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [errorKind, setErrorKind] = useState('error');
  const [deeperContent, setDeeperContent] = useState(null);
  const [isPulling, setIsPulling] = useState(false);
  const [deeperError, setDeeperError] = useState(null);
  const [deeperErrorKind, setDeeperErrorKind] = useState('error');
  const [reloadNonce, setReloadNonce] = useState(0);
  const onCachedRef = useRef(onExplanationCached);
  onCachedRef.current = onExplanationCached;

  const handleReload = useCallback(() => {
    if (!node || node.followUp) return;
    const cacheKey = modeCacheKey(node.id, explainMode);
    clearExplainInFlight(node.id, explainMode);
    explanationCache?.current?.delete(cacheKey);
    setReloadNonce((n) => n + 1);
  }, [node, explainMode, explanationCache]);

  useEffect(() => {
    if (!node) return;
    if (node.followUp) {
      setExplanation(null);
      setIsLoading(false);
      setError(null);
      setDeeperContent(null);
      return;
    }

    const cacheKey = modeCacheKey(node.id, explainMode);
    setDeeperContent(null);
    setDeeperError(null);
    setIsPulling(false);

    const cached = explanationCache?.current?.get(cacheKey);
    if (cached) {
      const base = cached.explanation ?? cached;
      setDeeperContent(cached.deeper ?? null);
      setError(null);
      setIsLoading(false);
      setExplanation(base);
      let cancelledCache = false;
      enrichExplanationWithAffiliate(base, {
        nodeLabel: node.label,
        parentContext: explainParentContext(node, rootTopic),
        rootTopic: rootTopic || '',
        sessionTopic: sessionTopic || '',
      }).then((merged) => {
        if (cancelledCache) return;
        setExplanation(merged);
        if (merged !== base) {
          explanationCache?.current?.set(cacheKey, { explanation: merged, deeper: cached.deeper ?? null });
          onCachedRef.current?.();
        }
      });
      return () => {
        cancelledCache = true;
      };
    }

    let cancelled = false;
    setExplanation(null);
    setError(null);
    setIsLoading(true);

    (async () => {
      try {
        const data = await fetchNodeExplanation({
          node,
          parentContext: explainParentContext(node, rootTopic),
          rootTopic: rootTopic || '',
          sessionTopic: sessionTopic || '',
          groundingContext: groundingContext || '',
          explainMode,
        });
        if (!cancelled) {
          setExplanation(data);
          explanationCache?.current?.set(cacheKey, { explanation: data, deeper: null });
          onCachedRef.current?.();
        }
      } catch (err) {
        if (!cancelled) {
          if (err?.code === SIGN_IN_REQUIRED_CODE) {
            setError(err.message);
            setErrorKind(errorKindFromError(err));
          } else {
            setError(err.message || 'Failed to load explanation.');
            setErrorKind(errorKindFromError(err));
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    node?.id,
    node?.followUp,
    node?.label,
    explainMode,
    rootTopic,
    sessionTopic,
    groundingContext,
    reloadNonce,
    explanationCache,
  ]);

  const handlePullThread = useCallback(async () => {
    if (!explanation || isPulling || !node) return;
    setIsPulling(true);
    setDeeperError(null);
    const cacheKey = modeCacheKey(node.id, explainMode);
    try {
      const body = await withTurnstilePayload({
        nodeLabel: node.label,
        parentContext: explainParentContext(node, rootTopic),
        rootTopic: rootTopic || '',
        sessionTopic: sessionTopic || '',
        groundingContext: groundingContext || '',
        existingSummary: explanation.summary || '',
        mode: explainMode,
      });
      const res = await fetchWithTurnstile(
        '/api/deepen',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        { retries: explainMode === 'verbose' ? 0 : 1 },
      );
      const data = await readApiJson(res);
      if (data.error) {
        setDeeperError(data.error);
        setDeeperErrorKind(errorKindFromPayload(data));
      } else {
        setDeeperContent(data);
        const entry = explanationCache?.current?.get(cacheKey);
        if (entry) {
          explanationCache.current.set(cacheKey, { ...entry, deeper: data });
          onCachedRef.current?.();
        }
      }
    } catch {
      setDeeperError('Failed to pull deeper content.');
      setDeeperErrorKind('error');
    } finally {
      setIsPulling(false);
    }
  }, [explanation, isPulling, node, rootTopic, sessionTopic, groundingContext, explainMode, explanationCache]);

  return {
    explanation,
    isLoading,
    error,
    errorKind,
    deeperContent,
    isPulling,
    deeperError,
    deeperErrorKind,
    handleReload,
    handlePullThread,
    reloadNonce,
  };
}