import { useEffect, useState } from 'react';
import { withTurnstilePayload, fetchWithTurnstile, readApiJson } from '../lib/turnstile.js';

/** @typedef {{ title: string, url: string } | null} WikipediaArticle */

/**
 * Fetch Wikipedia for the opened node only (POST /api/wikipedia).
 * @param {{
 *   node: { id: string, label: string, followUp?: boolean } | null,
 *   parentContext: string,
 *   rootTopic?: string,
 *   sessionTopic?: string,
 *   enabled?: boolean,
 *   wikiCacheRef?: React.MutableRefObject<Map<string, WikipediaArticle>>,
 * }} opts
 */
export function useNodeWikipedia({
  node,
  parentContext,
  rootTopic = '',
  sessionTopic = '',
  enabled = true,
  wikiCacheRef,
}) {
  const [wikipedia, setWikipedia] = useState(null);
  const [wikiLoading, setWikiLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !node?.id || node.followUp) {
      setWikipedia(null);
      setWikiLoading(false);
      return undefined;
    }

    const cacheKey = node.id;
    const cached = wikiCacheRef?.current?.get(cacheKey);
    // Only cache successful lookups — null is not stored so reopening the node retries.
    if (cached?.url) {
      setWikipedia(cached);
      setWikiLoading(false);
      return undefined;
    }

    let cancelled = false;
    setWikipedia(null);
    setWikiLoading(true);

    (async () => {
      try {
        const body = await withTurnstilePayload({
          nodeLabel: node.label,
          parentContext: parentContext || node.label,
          rootTopic: rootTopic || '',
          sessionTopic: sessionTopic || '',
        });
        const res = await fetchWithTurnstile(
          '/api/wikipedia',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
          { retries: 1 },
        );
        const data = await readApiJson(res);
        const article =
          data?.wikipedia && typeof data.wikipedia === 'object' && data.wikipedia.url
            ? data.wikipedia
            : null;
        if (!cancelled) {
          setWikipedia(article);
          if (article?.url) wikiCacheRef?.current?.set(cacheKey, article);
        }
      } catch {
        if (!cancelled) setWikipedia(null);
      } finally {
        if (!cancelled) setWikiLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    node?.id,
    node?.label,
    node?.followUp,
    parentContext,
    rootTopic,
    sessionTopic,
    enabled,
    wikiCacheRef,
  ]);

  return { wikipedia, wikiLoading };
}