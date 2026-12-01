/** Keyword-based affiliate search links from /api/explain (server-built). */

function partnerInitial(partner) {
  if (partner === 'amazon_in' || partner === 'amazon_us') return 'a';
  if (partner === 'flipkart') return 'f';
  if (partner === 'udemy') return 'U';
  if (partner === 'makemytrip') return 'M';
  return '↗';
}

export default function AffiliateOfferLinks({ offers }) {
  if (!Array.isArray(offers) || offers.length === 0) return null;

  return (
    <div className="mt-3">
      <h4 className="text-xs font-semibold uppercase tracking-widest text-emerald-500 mb-2">
        Explore &amp; shop
      </h4>
      <p className="rh-text-muted text-[10px] mb-2 leading-relaxed opacity-80">
        Search links matched to this topic. We may earn a commission if you buy (no extra cost to you).
      </p>
      <div className="flex flex-col gap-2">
        {offers.map((offer) => (
          <a
            key={offer.id}
            href={offer.url}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="rh-affiliate-link group"
          >
            <span
              className="flex-shrink-0 w-6 h-6 rounded-full bg-emerald-500/15 flex items-center justify-center text-[10px] font-bold uppercase text-emerald-600"
              aria-hidden
            >
              {partnerInitial(offer.partner)}
            </span>
            <span className="flex-1 min-w-0 text-left">
              <span className="block truncate rh-text-body">{offer.title}</span>
              {offer.subtitle ? (
                <span className="block text-[10px] rh-text-muted truncate">{offer.subtitle}</span>
              ) : null}
            </span>
            <svg
              className="w-3.5 h-3.5 flex-shrink-0 rh-explain-resource-chevron group-hover:opacity-100"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        ))}
      </div>
    </div>
  );
}