/** Wikipedia search + relevance gating for explain-node resources. */

import { wikiDebugLog } from './wikiDebugLog.js';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'has', 'have', 'been',
  'not', 'but', 'what', 'all', 'can', 'her', 'his', 'how', 'its', 'may', 'new', 'now', 'old',
  'see', 'two', 'way', 'who', 'boy', 'did', 'get', 'she', 'use', 'many', 'then', 'them',
]);

/** Single-word “anchors” that match too many unrelated articles. */
const WEAK_WIKI_TOKENS = new Set([
  'theory', 'history', 'system', 'world', 'state', 'science', 'study', 'studies', 'overview',
  'introduction', 'list', 'index', 'type', 'model', 'process', 'concept', 'field', 'method',
  'general', 'basic', 'main', 'role', 'part', 'form', 'change', 'effect', 'impact', 'work',
  'life', 'time', 'first', 'social', 'economic', 'political', 'global', 'local', 'human',
  'indian', 'american', 'modern', 'ancient', 'class', 'group', 'area', 'case', 'issue',
  'teach', 'learn', 'about', 'explain',
]);

/** Session / stack hints — steer ambiguous node labels (e.g. producers & consumers). */
const COMPUTING_TOPIC_TOKENS = new Set([
  'bullmq', 'bull', 'redis', 'queue', 'queues', 'kafka', 'rabbitmq', 'celery', 'sidekiq',
  'worker', 'workers', 'job', 'jobs', 'async', 'nodejs', 'node', 'javascript', 'typescript',
  'programming', 'software', 'computer', 'computing', 'thread', 'threads', 'concurrency',
  'message', 'messaging', 'pubsub', 'publish', 'subscriber', 'api', 'backend', 'distributed',
]);

/** Titles that often win generic “producer/consumer” snippet matches in economics. */
const ECON_PRODUCER_CONSUMER_TITLE_RE =
  /\b(price\s+signal|free\s+price|price\s+system|supply\s+and\s+demand|market\s+equilibrium|invisible\s+hand|marginal\s+(utility|cost)|middleman\s+minority)\b/i;

const AMBIGUOUS_MULTIWORD_LABEL_RE =
  /\b(producers?\s+and\s+consumers?|consumers?\s+and\s+producers?|publishers?\s+and\s+subscribers?|subscribers?\s+and\s+publishers?)\b/i;

const WIKI_SEARCH_LIMIT = 8;
const WIKI_QUERY_MAX_LEN = 120;
const FETCH_TIMEOUT_MS = 4000;
const WIKI_MAX_QUERY_ROUNDS = 4;
const WIKI_EARLY_EXIT_SCORE = 28;
const WIKI_CACHE_MAX = 400;
const WIKI_CACHE_HIT_TTL_MS = 12 * 60 * 60 * 1000;
const WIKI_CACHE_MISS_TTL_MS = 90 * 1000;

/** @type {Map<string, { expiresAt: number, value: { title: string, url: string } | null }>} */
const wikiResultCache = new Map();

let wikiFetchChain = Promise.resolve();

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function wikiLookupCacheKey(nodeLabel, parentContext, rootTopic, sessionTopic) {
  return [nodeLabel, parentContext, rootTopic, sessionTopic]
    .map((s) => String(s || '').trim().toLowerCase())
    .join('\x1f');
}

function readWikiCache(key) {
  const row = wikiResultCache.get(key);
  if (!row || row.expiresAt <= Date.now()) {
    if (row) wikiResultCache.delete(key);
    return undefined;
  }
  return row.value;
}

function writeWikiCache(key, value) {
  if (wikiResultCache.size >= WIKI_CACHE_MAX) {
    const first = wikiResultCache.keys().next().value;
    if (first) wikiResultCache.delete(first);
  }
  wikiResultCache.set(key, {
    value,
    expiresAt: Date.now() + (value ? WIKI_CACHE_HIT_TTL_MS : WIKI_CACHE_MISS_TTL_MS),
  });
}

function stripHtml(html) {
  if (!html || typeof html !== 'string') return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Significant tokens (length >= 3) minus stopwords. */
export function contextTokensFrom(...strings) {
  const out = new Set();
  for (const str of strings) {
    if (!str || typeof str !== 'string') continue;
    for (const w of str.toLowerCase().split(/[^a-z0-9]+/)) {
      if (w.length >= 3 && !STOPWORDS.has(w)) out.add(w);
    }
  }
  return [...out];
}

/** Anchor tokens from the node label: 2+ char alnum words. */
export function labelAnchorTokens(nodeLabel) {
  if (!nodeLabel || typeof nodeLabel !== 'string') return [];
  const words = nodeLabel.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const out = new Set();
  for (const w of words) {
    if (w.length >= 2) out.add(w);
  }
  return [...out];
}

function significantLabelAnchors(labelAnchors) {
  return labelAnchors.filter((w) => w.length >= 3 && !WEAK_WIKI_TOKENS.has(w));
}

function wordSetFromHaystack(haystack) {
  return new Set(haystack.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
}

function wikiTokenMatches(words, token) {
  if (!token) return false;
  if (words.has(token)) return true;
  const singular = token.endsWith('s') && token.length > 3 ? token.slice(0, -1) : token;
  const plural = `${token}s`;
  if (words.has(singular) || words.has(plural)) return true;
  for (const w of words) {
    if (w.length >= 4 && singular.length >= 4) {
      if (w.startsWith(singular) || singular.startsWith(w)) return true;
    }
  }
  return false;
}

function normalizeLabel(label) {
  return String(label || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 0–1 overlap between node label and article title (significant words in title).
 */
export function labelTitleMatchStrength(nodeLabel, title) {
  const normLabel = normalizeLabel(nodeLabel);
  const normTitle = normalizeLabel(title);
  if (!normLabel || !normTitle) return 0;
  if (normTitle === normLabel) return 1;
  if (normTitle.includes(normLabel) || normLabel.includes(normTitle)) return 0.92;

  const anchors = significantLabelAnchors(labelAnchorTokens(nodeLabel));
  if (anchors.length === 0) {
    return normTitle.includes(normLabel) ? 0.85 : 0;
  }
  const titleWords = wordSetFromHaystack(normTitle);
  let hits = 0;
  for (const w of anchors) {
    if (wikiTokenMatches(titleWords, w)) hits++;
  }
  return hits / anchors.length;
}

function scoreHitForNode(hit, nodeLabel, labelAnchors, contextTokenList) {
  const snippet = stripHtml(hit.snippet || '');
  const hay = `${hit.title} ${snippet}`;
  const words = wordSetFromHaystack(hay);

  let labelHits = 0;
  for (const t of labelAnchors) {
    if (wikiTokenMatches(words, t)) labelHits++;
  }

  const sig = significantLabelAnchors(labelAnchors);
  let sigHits = 0;
  for (const t of sig) {
    if (wikiTokenMatches(words, t)) sigHits++;
  }

  let ctxHits = 0;
  for (const t of contextTokenList) {
    if (wikiTokenMatches(words, t)) ctxHits++;
  }

  const titleMatch = labelTitleMatchStrength(nodeLabel, hit.title || '');
  const score = Math.round(titleMatch * 20) + sigHits * 5 + labelHits * 2 + ctxHits;
  return { labelHits, sigHits, ctxHits, titleMatch, score };
}

function topicContextTokens(nodeLabel, parentContext, rootTopic, sessionTopic) {
  const labelWords = new Set(labelAnchorTokens(nodeLabel));
  return contextTokensFrom(parentContext, rootTopic, sessionTopic).filter(
    (t) => !labelWords.has(t) && !WEAK_WIKI_TOKENS.has(t),
  );
}

function countTopicTokenHits(topicTokens, words) {
  let n = 0;
  for (const t of topicTokens) {
    if (wikiTokenMatches(words, t)) n++;
  }
  return n;
}

function topicHitsBonus(hit, topicTokenList) {
  const snippet = stripHtml(hit.snippet || '');
  const words = wordSetFromHaystack(`${hit.title} ${snippet}`);
  const topicHits = countTopicTokenHits(topicTokenList, words);
  let bonus = topicHits * 4;
  const title = String(hit.title || '').toLowerCase();
  if (/\bproducer[\s–-]+consumer\b/i.test(title) || title.includes('message queue')) {
    bonus += 12;
  }
  if (title.includes('publish') && title.includes('subscribe')) bonus += 8;
  return bonus;
}

function hasComputingTopicContext(topicTokens) {
  return topicTokens.some((t) => COMPUTING_TOPIC_TOKENS.has(t));
}

export function wikipediaHitPassesGate(
  hit,
  nodeLabel,
  labelAnchors,
  contextTokenList,
  topicTokenList = [],
) {
  const { labelHits, sigHits, ctxHits, titleMatch } = scoreHitForNode(
    hit,
    nodeLabel,
    labelAnchors,
    contextTokenList,
  );

  const snippet = stripHtml(hit.snippet || '');
  const words = wordSetFromHaystack(`${hit.title} ${snippet}`);
  const topicHits = countTopicTokenHits(topicTokenList, words);
  const computingTopic = hasComputingTopicContext(topicTokenList);
  const ambiguousLabel = AMBIGUOUS_MULTIWORD_LABEL_RE.test(String(nodeLabel || ''));

  if (ambiguousLabel) {
    const title = String(hit.title || '');
    if (computingTopic && ECON_PRODUCER_CONSUMER_TITLE_RE.test(title) && topicHits === 0) {
      return false;
    }
    const titleLooksLikeCsPattern =
      /\bproducer[\s–-]+consumer\b/i.test(title) ||
      /\bmessage\s+queue\b/i.test(title) ||
      (title.toLowerCase().includes('publish') && title.toLowerCase().includes('subscribe'));
    if (titleLooksLikeCsPattern && sigHits >= 2) return true;
    if (titleMatch >= 0.5) return true;
    if (topicHits >= 1 && sigHits >= 1 && titleMatch >= 0.2) return true;
    if (topicHits >= 2) return true;
    if (!computingTopic) {
      const sig = significantLabelAnchors(labelAnchors);
      if (sig.length >= 2 && sigHits >= Math.ceil(sig.length * 0.6) && titleMatch >= 0.35) {
        return true;
      }
    }
    return false;
  }

  if (titleMatch >= 0.65) return true;

  const sig = significantLabelAnchors(labelAnchors);
  if (sig.length >= 2) {
    if (sigHits >= Math.ceil(sig.length * 0.6)) {
      if (computingTopic && topicHits === 0 && titleMatch < 0.45) return false;
      return true;
    }
    return false;
  }

  if (sig.length === 1) {
    if (sigHits >= 1 && titleMatch >= 0.45) return true;
    if (labelHits >= 1 && ctxHits >= 2 && titleMatch >= 0.35) return true;
    return false;
  }

  // Very short labels (e.g. "AI")
  const norm = normalizeLabel(nodeLabel);
  if (norm.length <= 4) {
    return titleMatch >= 0.5 || (labelHits >= 1 && ctxHits >= 1);
  }

  return false;
}

/**
 * Search queries: node label first, then label + parent/root/session hints.
 */
export function buildWikiSearchQueries(nodeLabel, parentContext, rootTopic = '', sessionTopic = '') {
  const label = String(nodeLabel || '').trim();
  if (!label) return [];

  const escaped = label.replace(/"/g, '').slice(0, 80);
  const queries = [];

  const topicTokens = topicContextTokens(label, parentContext, rootTopic, sessionTopic);
  const computing = hasComputingTopicContext(topicTokens);
  const techHint = topicTokens.find((t) => COMPUTING_TOPIC_TOKENS.has(t)) || '';

  if (AMBIGUOUS_MULTIWORD_LABEL_RE.test(label) && computing) {
    queries.push('Producer consumer problem computer science');
    queries.push('Message queue');
    if (techHint) queries.push(`Publish subscribe ${techHint}`);
  }

  if (escaped.includes(' ')) {
    queries.push(`intitle:"${escaped}"`);
    queries.push(`"${escaped}"`);
  } else {
    queries.push(`intitle:${escaped}`);
    queries.push(escaped);
  }

  const parent = String(parentContext || '').trim();
  if (parent && parent.toLowerCase() !== label.toLowerCase()) {
    const combined = `${escaped} ${parent}`.slice(0, WIKI_QUERY_MAX_LEN).trim();
    if (combined.length > escaped.length) queries.push(combined);
  }

  if (techHint) {
    const withTech = `${escaped} ${techHint}`.slice(0, WIKI_QUERY_MAX_LEN).trim();
    if (withTech.length > escaped.length) queries.push(withTech);
  }

  const root = String(rootTopic || sessionTopic || '').trim();
  if (root && root.toLowerCase() !== label.toLowerCase()) {
    const fromRoot = `${escaped} ${root}`.slice(0, WIKI_QUERY_MAX_LEN).trim();
    if (fromRoot.length > escaped.length) queries.push(fromRoot);
  }

  const unique = [...new Set(queries)];
  return unique.slice(0, WIKI_MAX_QUERY_ROUNDS + 1);
}

/**
 * @returns {Promise<{ hits: object[], rateLimited: boolean }>}
 */
async function fetchWikiSearchOnce(srsearch) {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&list=search` +
    `&srsearch=${encodeURIComponent(srsearch)}&srlimit=${WIKI_SEARCH_LIMIT}` +
    `&srprop=snippet&utf8=&format=json&origin=*`;
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) {
    wikiDebugLog('mediawiki search failed', {
      srsearch,
      httpStatus: res.status,
      httpStatusText: res.statusText,
    });
    return { hits: [], rateLimited: false };
  }
  const raw = await res.text();
  if (raw.startsWith('You are making too many requests')) {
    wikiDebugLog('mediawiki rate limited', { srsearch, rawPreview: raw.slice(0, 120) });
    return { hits: [], rateLimited: true };
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    wikiDebugLog('mediawiki invalid JSON', {
      srsearch,
      rawPreview: raw.slice(0, 200),
    });
    return { hits: [], rateLimited: false };
  }
  const hits = data?.query?.search;
  const list = Array.isArray(hits) ? hits : [];
  wikiDebugLog('mediawiki search ok', {
    srsearch,
    hitCount: list.length,
    titles: list.slice(0, 5).map((h) => h?.title).filter(Boolean),
  });
  return { hits: list, rateLimited: false };
}

async function fetchWikiSearch(srsearch) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { hits, rateLimited } = await fetchWikiSearchOnce(srsearch);
    if (hits.length > 0) return hits;
    if (!rateLimited) break;
    await sleep(400 * (attempt + 1));
  }
  return [];
}

/**
 * Wikipedia article for a graph node, or null if nothing passes relevance gates.
 * @param {string} nodeLabel
 * @param {string} parentContext
 * @param {{ rootTopic?: string, sessionTopic?: string }} [options]
 */
function pickBestWikiHit(hits, label, labelAnchors, contextTokenList, topicTokenList, seenTitles) {
  let best = null;
  let bestScore = -1;
  for (const hit of hits) {
    if (!hit?.title || seenTitles.has(hit.title)) continue;
    seenTitles.add(hit.title);
    const pass = wikipediaHitPassesGate(hit, label, labelAnchors, contextTokenList, topicTokenList);
    const scored = scoreHitForNode(hit, label, labelAnchors, contextTokenList);
    const adjustedScore = scored.score + topicHitsBonus(hit, topicTokenList);
    wikiDebugLog('candidate', {
      title: hit.title,
      gatePass: pass,
      score: scored.score,
      adjustedScore,
      titleMatch: scored.titleMatch,
    });
    if (!pass) continue;
    if (adjustedScore > bestScore) {
      bestScore = adjustedScore;
      best = hit;
    }
  }
  return { best, bestScore };
}

async function findWikipediaArticleForContextImpl(nodeLabel, parentContext, options = {}) {
  try {
    const label = String(nodeLabel || '').trim();
    if (!label) return null;

    const rootTopic = String(options.rootTopic || '').trim();
    const sessionTopic = String(options.sessionTopic || '').trim();
    const cacheKey = wikiLookupCacheKey(label, parentContext, rootTopic, sessionTopic);
    const cached = readWikiCache(cacheKey);
    if (cached !== undefined) {
      wikiDebugLog('cache hit', { cacheKey, title: cached?.title ?? null });
      return cached;
    }

    const labelAnchors = labelAnchorTokens(label);
    const contextTokenList = contextTokensFrom(label, parentContext, rootTopic, sessionTopic);
    const topicTokenList = topicContextTokens(label, parentContext, rootTopic, sessionTopic);
    const queries = buildWikiSearchQueries(label, parentContext, rootTopic, sessionTopic);
    wikiDebugLog('lookup start', {
      nodeLabel: label,
      parentContext,
      rootTopic,
      sessionTopic,
      topicTokens: topicTokenList,
      queries,
    });

    const seenTitles = new Set();
    let best = null;
    let bestScore = -1;
    let rounds = 0;

    for (const q of queries) {
      if (rounds >= WIKI_MAX_QUERY_ROUNDS) break;
      rounds += 1;
      const hits = await fetchWikiSearch(q);
      const picked = pickBestWikiHit(
        hits,
        label,
        labelAnchors,
        contextTokenList,
        topicTokenList,
        seenTitles,
      );
      if (picked.best && picked.bestScore > bestScore) {
        best = picked.best;
        bestScore = picked.bestScore;
      }
      if (best && bestScore >= WIKI_EARLY_EXIT_SCORE) break;
    }

    if (!best?.title) {
      wikiDebugLog('lookup miss', { nodeLabel: label, rounds, seenTitles: [...seenTitles] });
      return null;
    }

    const result = {
      title: best.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(best.title.replace(/ /g, '_'))}`,
    };
    wikiDebugLog('lookup hit', { nodeLabel: label, title: best.title, bestScore });
    writeWikiCache(cacheKey, result);
    return result;
  } catch (err) {
    wikiDebugLog('lookup error', { message: err?.message || String(err) });
    return null;
  }
}

/** Serialized Wikipedia lookups — avoids parallel /api/explain calls tripping API rate limits. */
export function findWikipediaArticleForContext(nodeLabel, parentContext, options = {}) {
  const run = () => findWikipediaArticleForContextImpl(nodeLabel, parentContext, options);
  const chained = wikiFetchChain.then(run, run);
  wikiFetchChain = chained.then(
    () => {},
    () => {},
  );
  return chained;
}