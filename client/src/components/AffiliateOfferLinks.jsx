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
      <h4 className="text-xs font-semibold uppercase tracking-widest text-emerald-400/90 mb-2">
        Explore &amp; shop
      </h4>
      <p className="text-white/25 text-[10px] mb-2 leading-relaxed">
        Search links matched to this topic. We may earn a commission if you buy (no extra cost to you).
      </p>
      <div className="flex flex-col gap-2">
        {offers.map((offer) => (
          <a
            key={offer.id}
            href={offer.url}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors
              bg-emerald-500/5 hover:bg-emerald-500/10 border border-emerald-500/15 hover:border-emerald-500/30
              text-white/75 hover:text-white group"
          >
            <span
              className="flex-shrink-0 w-6 h-6 rounded-full bg-emerald-500/15 flex items-center justify-center text-[10px] font-bold uppercase text-emerald-300"
              aria-hidden
            >
              {partnerInitial(offer.partner)}
            </span>
            <span className="flex-1 min-w-0 text-left">
              <span className="block truncate text-white/85">{offer.title}</span>
              {offer.subtitle ? (
                <span className="block text-[10px] text-white/35 truncate">{offer.subtitle}</span>
              ) : null}
            </span>
            <svg
              className="w-3.5 h-3.5 flex-shrink-0 text-white/30 group-hover:text-white/60"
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