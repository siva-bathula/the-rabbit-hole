import { Router } from 'express';
import { explainNode } from '../services/deepseek.js';
import { sendRouteError } from '../lib/contentSafety.js';
import { findWikipediaArticleForContext } from '../lib/wikipediaMatch.js';
import { buildAffiliateOffers, clientCountryFromRequest } from '../lib/affiliateOffers.js';

const router = Router();

/** Host suffixes allowed for model-suggested learnMore (blocks invented URLs on random domains). */
const LEARN_MORE_HOST_SUFFIXES = [
  'wikipedia.org',
  'wikimedia.org',
  'developer.mozilla.org',
  'mdn.dev',
  'khanacademy.org',
  'investopedia.com',
  'britannica.com',
  'nasa.gov',
  'nih.gov',
  'cdc.gov',
  'who.int',
  'python.org',
  'docs.python.org',
  'plato.stanford.edu',
  'arxiv.org',
  'nature.com',
  'sciencedirect.com',
  'ieee.org',
];

function learnMoreHostAllowed(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h.includes('..')) return false;
  return LEARN_MORE_HOST_SUFFIXES.some((suffix) => h === suffix || h.endsWith(`.${suffix}`));
}

function isLearnMoreShape(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.url === 'string' &&
    typeof obj.title === 'string' &&
    obj.url.trim().length > 0 &&
    obj.title.trim().length > 0
  );
}

/**
 * Keep learnMore when URL is https, well-formed, and on an allowlisted host.
 * No live HEAD/GET — avoids timeouts; allowlist stops most hallucinated links.
 */
function sanitizeLearnMore(learnMore, nodeLabel) {
  if (!isLearnMoreShape(learnMore)) return null;

  let parsed;
  try {
    parsed = new URL(learnMore.url.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (!parsed.hostname || !learnMoreHostAllowed(parsed.hostname)) return null;

  const title = learnMore.title.trim().slice(0, 240);
  const label = String(nodeLabel || '').toLowerCase();
  if (label.length >= 4) {
    const titleLower = title.toLowerCase();
    const anchors = label
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);
    const anyAnchorInTitle = anchors.some((w) => titleLower.includes(w));
    const anyAnchorInUrl = anchors.some((w) => parsed.pathname.toLowerCase().includes(w));
    if (anchors.length >= 1 && !anyAnchorInTitle && !anyAnchorInUrl) return null;
  }

  return { title, url: parsed.href };
}

router.post('/', async (req, res) => {
  const { nodeLabel, parentContext, rootTopic, mode, sessionTopic, groundingContext } = req.body;

  if (!nodeLabel) {
    return res.status(400).json({ error: 'nodeLabel is required' });
  }

  const parent = parentContext || '';
  const root = rootTopic || '';
  const session = sessionTopic || '';

  try {
    const [data, wikipedia] = await Promise.all([
      explainNode(
        nodeLabel,
        parent,
        root,
        mode || 'normal',
        session,
        typeof groundingContext === 'string' ? groundingContext : '',
      ),
      findWikipediaArticleForContext(nodeLabel, parent),
    ]);

    if (!data.title || !data.summary) {
      return res.status(500).json({ error: 'Invalid response from AI' });
    }

    const learnMore = sanitizeLearnMore(data.learnMore, nodeLabel);
    const country = clientCountryFromRequest(req);
    const affiliateOffers = buildAffiliateOffers({
      nodeLabel,
      parentContext: parent,
      rootTopic: root,
      sessionTopic: session,
      countryCode: country,
    });

    const payload = { ...data, wikipedia: wikipedia ?? null };
    if (learnMore) payload.learnMore = learnMore;
    else delete payload.learnMore;
    if (affiliateOffers.length > 0) payload.affiliateOffers = affiliateOffers;

    res.json(payload);
  } catch (err) {
    sendRouteError(res, err, 'explain', 'Failed to explain node');
  }
});

export default router;