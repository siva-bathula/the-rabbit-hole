import { useEffect, useState } from 'react';
import { withTurnstilePayload, fetchWithTurnstile, readApiJson } from '../lib/turnstile.js';

const WIKI_CLIENT_DEBUG =
  import.meta.env.DEV || String(import.meta.env.VITE_DEBUG_WIKI || '').trim() === '1';

function wikiClientLog(label, payload) {
  if (!WIKI_CLIENT_DEBUG) return;
  if (payload === undefined) console.log(`[wiki-client] ${label}`);
  else console.log(`[wiki-client] ${label}`, payload);
}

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
      wikiClientLog('session cache hit', { nodeId: cacheKey, title: cached.title });
      setWikipedia(cached);
      setWikiLoading(false);
      return undefined;
    }

    let cancelled = false;
    setWikipedia(null);
    setWikiLoading(true);

    (async () => {
      const requestPayload = {
        nodeLabel: node.label,
        parentContext: parentContext || node.label,
        rootTopic: rootTopic || '',
        sessionTopic: sessionTopic || '',
      };
      wikiClientLog('fetch start', { nodeId: cacheKey, requestPayload });
      try {
        const body = await withTurnstilePayload(requestPayload);
        const res = await fetchWithTurnstile(
          '/api/wikipedia',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
          { retries: 1 },
        );
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        let data;
        if (ct.includes('application/json')) {
          data = await res.json();
        } else {
          const text = await res.text();
          wikiClientLog('non-JSON response', { status: res.status, textPreview: text.slice(0, 200) });
          data = { error: text.slice(0, 200) };
        }
        wikiClientLog('fetch response', {
          status: res.status,
          ok: res.ok,
          data,
        });
        if (!res.ok || data?.error) {
          if (!cancelled) setWikipedia(null);
          return;
        }
        const article =
          data?.wikipedia && typeof data.wikipedia === 'object' && data.wikipedia.url
            ? data.wikipedia
            : null;
        if (!cancelled) {
          setWikipedia(article);
          if (article?.url) wikiCacheRef?.current?.set(cacheKey, article);
        }
      } catch (err) {
        wikiClientLog('fetch error', { message: err?.message || String(err) });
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