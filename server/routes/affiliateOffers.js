import {
  affiliateMonetizationConfigured,
  buildAffiliateOffers,
  clientCountryFromRequest,
} from '../lib/affiliateOffers.js';

export function affiliateOffersHandler(req, res) {
  if (!affiliateMonetizationConfigured()) {
    return res.json({ affiliateOffers: [] });
  }

  const nodeLabel = String(req.query.nodeLabel ?? '').trim();
  if (!nodeLabel) {
    return res.status(400).json({ error: 'nodeLabel is required' });
  }

  const affiliateOffers = buildAffiliateOffers({
    nodeLabel,
    parentContext: String(req.query.parentContext ?? '').trim(),
    rootTopic: String(req.query.rootTopic ?? '').trim(),
    sessionTopic: String(req.query.sessionTopic ?? '').trim(),
    countryCode: clientCountryFromRequest(req),
  });

  res.json({ affiliateOffers });
}