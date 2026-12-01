/** Attach server-built affiliate links when explain payload came from client cache (pre-affiliate). */

export async function fetchAffiliateOffersForNode({
  nodeLabel,
  parentContext = '',
  rootTopic = '',
  sessionTopic = '',
}) {
  const params = new URLSearchParams({
    nodeLabel,
    parentContext,
    rootTopic,
    sessionTopic,
  });
  const r = await fetch(`/api/affiliate-offers?${params.toString()}`);
  if (!r.ok) return [];
  const data = await r.json();
  return Array.isArray(data.affiliateOffers) ? data.affiliateOffers : [];
}

export async function enrichExplanationWithAffiliate(explanation, ctx) {
  if (!explanation || typeof explanation !== 'object') return explanation;
  if (Array.isArray(explanation.affiliateOffers) && explanation.affiliateOffers.length > 0) {
    return explanation;
  }
  const offers = await fetchAffiliateOffersForNode(ctx);
  if (!offers.length) return explanation;
  return { ...explanation, affiliateOffers: offers };
}