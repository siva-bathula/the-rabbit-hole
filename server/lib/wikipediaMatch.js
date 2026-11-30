/** Wikipedia search + relevance gating for explain-node resources. */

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
]);

const WIKI_SEARCH_LIMIT = 8;
const WIKI_QUERY_MAX_LEN = 120;
const FETCH_TIMEOUT_MS = 4000;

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
    if (titleWords.has(w)) hits++;
  }
  return hits / anchors.length;
}

function scoreHitForNode(hit, nodeLabel, labelAnchors, contextTokenList) {
  const snippet = stripHtml(hit.snippet || '');
  const hay = `${hit.title} ${snippet}`;
  const words = wordSetFromHaystack(hay);

  let labelHits = 0;
  for (const t of labelAnchors) {
    if (words.has(t)) labelHits++;
  }

  const sig = significantLabelAnchors(labelAnchors);
  let sigHits = 0;
  for (const t of sig) {
    if (words.has(t)) sigHits++;
  }

  let ctxHits = 0;
  for (const t of contextTokenList) {
    if (words.has(t)) ctxHits++;
  }

  const titleMatch = labelTitleMatchStrength(nodeLabel, hit.title || '');
  const score = Math.round(titleMatch * 20) + sigHits * 5 + labelHits * 2 + ctxHits;
  return { labelHits, sigHits, ctxHits, titleMatch, score };
}

export function wikipediaHitPassesGate(hit, nodeLabel, labelAnchors, contextTokenList) {
  const { labelHits, sigHits, ctxHits, titleMatch } = scoreHitForNode(
    hit,
    nodeLabel,
    labelAnchors,
    contextTokenList,
  );

  if (titleMatch >= 0.65) return true;

  const sig = significantLabelAnchors(labelAnchors);
  if (sig.length >= 2) {
    if (sigHits >= Math.ceil(sig.length * 0.6)) return true;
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
 * Search queries: node label first (intitle + phrase), then label + parent only.
 * Root/session topic omitted — they often skew results away from the subtopic.
 */
export function buildWikiSearchQueries(nodeLabel, parentContext) {
  const label = String(nodeLabel || '').trim();
  if (!label) return [];

  const escaped = label.replace(/"/g, '').slice(0, 80);
  const queries = [];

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

  return [...new Set(queries)];
}

async function fetchWikiSearch(srsearch) {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&list=search` +
    `&srsearch=${encodeURIComponent(srsearch)}&srlimit=${WIKI_SEARCH_LIMIT}` +
    `&srprop=snippet&utf8=&format=json&origin=*`;
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) return [];
  const data = await res.json();
  const hits = data?.query?.search;
  return Array.isArray(hits) ? hits : [];
}

/**
 * Wikipedia article for a graph node, or null if nothing passes relevance gates.
 */
export async function findWikipediaArticleForContext(nodeLabel, parentContext) {
  try {
    const label = String(nodeLabel || '').trim();
    if (!label) return null;

    const labelAnchors = labelAnchorTokens(label);
    const contextTokenList = contextTokensFrom(label, parentContext);
    const queries = buildWikiSearchQueries(label, parentContext);

    const seenTitles = new Set();
    const candidates = [];

    for (const q of queries) {
      const hits = await fetchWikiSearch(q);
      for (const hit of hits) {
        if (!hit?.title || seenTitles.has(hit.title)) continue;
        seenTitles.add(hit.title);
        candidates.push(hit);
      }
    }

    if (candidates.length === 0) return null;

    let best = null;
    let bestScore = -1;
    for (const hit of candidates) {
      if (!wikipediaHitPassesGate(hit, label, labelAnchors, contextTokenList)) continue;
      const { score } = scoreHitForNode(hit, label, labelAnchors, contextTokenList);
      if (score > bestScore) {
        bestScore = score;
        best = hit;
      }
    }

    if (!best?.title) return null;

    return {
      title: best.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(best.title.replace(/ /g, '_'))}`,
    };
  } catch {
    return null;
  }
}