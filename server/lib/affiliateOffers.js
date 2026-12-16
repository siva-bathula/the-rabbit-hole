/**
 * Automated affiliate search/category links from node context + visitor country.
 * No per-SKU curation — keyword deeplinks only.
 */

const FASHION_RE =
  /\b(fashion|clothing|apparel|textile|textiles|saree|sari|fabric|dress|wear|footwear|shoes|myntra|ajio|style|couture|garment)\b/i;
const TRAVEL_RE =
  /\b(travel|tourism|flight|flights|hotel|hotels|trip|vacation|holiday|itinerary|airport|destination|visa|backpack)\b/i;
const ELECTRONICS_RE =
  /\b(phone|smartphone|laptop|computer|gadget|electronics|iphone|android|tablet|gpu|cpu)\b/i;
/** Topics where a “… book” search is usually relevant. */
const BOOKISH_RE =
  /\b(history|science|physics|chemistry|biology|mathematics|maths|economics|psychology|philosophy|literature|sociology|anthropology|archaeology|astronomy|geology|ecology|genetics|neuroscience|political|constitution|law|ethics|theology|mythology|biography|memoir|textbook|handbook|encyclopedia|guide to|introduction to|basics of|fundamentals|upsc|jee|neet|exam|revision|curriculum|ancient|medieval|renaissance|revolution|empire|civilization|democracy|capitalism|quantum|relativity|evolution)\b/i;
/** Original search is about writers / books-by (not only child node labels). */
const AUTHOR_INTENT_RE =
  /\b(authors?|writers?|novelists?|poets?|playwrights?|books?\s+by|written\s+by|biography\s+of|life\s+of|literary\s+works?\s+(?:of|by))\b/i;
const COLLECTIVE_AUTHOR_RE = /\b(authors?|writers?|novelists?|poets?)\s+of\b/i;
const TOPIC_NOT_PERSON_RE =
  /\b(revolution|period|movement|era|century|school|genre|physics|chemistry|theory|democracy|economics|renaissance|enlightenment|romanticism|modernism)\b/i;
const LEARN_COURSE_RE =
  /\b(course|tutorial|programming|python|javascript|typescript|react|machine learning|data science|web development|certification|udemy|skill|learn|coding|aws|devops)\b/i;

function envFlag(name) {
  return String(process.env[name] ?? '').trim();
}

export function affiliateMonetizationConfigured() {
  return Boolean(
    envFlag('AMAZON_IN_ASSOC_TAG') ||
      envFlag('AMAZON_US_ASSOC_TAG') ||
      envFlag('FLIPKART_AFFILIATE_ID') ||
      envFlag('UDEMY_AFFILIATE_ID'),
  );
}

/** Cloudflare CF-IPCountry or AFFILIATE_DEV_COUNTRY in dev. */
export function clientCountryFromRequest(req) {
  const cf = req.headers['cf-ipcountry'] || req.headers['CF-IPCountry'];
  if (typeof cf === 'string' && cf.length === 2 && cf !== 'XX') {
    return cf.toUpperCase();
  }
  const dev = envFlag('AFFILIATE_DEV_COUNTRY');
  if (dev.length === 2) return dev.toUpperCase();
  return '';
}

function searchQuery(nodeLabel, rootTopic, sessionTopic) {
  const primary = normalizeAffiliateQuery(nodeLabel);
  if (primary.length >= 2) return primary.slice(0, 80);
  const root = normalizeAffiliateQuery(rootTopic || sessionTopic);
  return root.slice(0, 80) || 'learning';
}

/** Strip question phrasing so Amazon gets a title/topic, not a full sentence. */
function normalizeAffiliateQuery(raw) {
  let q = String(raw || '').trim().replace(/\?+$/, '').trim();
  q = q.replace(
    /^(what is|how (?:does|do)|why (?:is|are|do)|when (?:is|were|did)|where (?:is|are|did)|who (?:is|was|were))\s+(the\s+)?/i,
    '',
  );
  return q.trim();
}

/** Books dept search: avoid redundant “… book” when the label is already title-like. */
function amazonBookSearchKeyword(query) {
  const q = normalizeAffiliateQuery(query);
  if (!q) return 'books';
  if (/\bbooks?\b/i.test(q)) return q;
  const wordCount = q.split(/\s+/).filter(Boolean).length;
  if (wordCount >= 5) return q;
  return `${q} book`;
}

function authorIntentInText(...parts) {
  const hay = parts.map((p) => String(p || '')).join(' ');
  return AUTHOR_INTENT_RE.test(hay);
}

/**
 * When the exploration started with an author / books-by query, build a better Books search.
 * @returns {{ kind: 'author' | 'collective', authorName: string, bookQuery: string } | null}
 */
export function resolveAuthorAffiliateContext(sessionTopic, rootTopic) {
  const session = normalizeAffiliateQuery(sessionTopic);
  const root = normalizeAffiliateQuery(rootTopic);
  const source = session.length >= 2 ? session : root;
  if (!source || !AUTHOR_INTENT_RE.test(source)) return null;

  const collective = COLLECTIVE_AUTHOR_RE.test(source);

  if (collective) {
    const topic = source
      .replace(/\b(authors?|writers?|novelists?|poets?)\s+of\s+(the\s+)?/i, '')
      .replace(/\b(authors?|writers?)\s*$/i, '')
      .trim();
    return {
      kind: 'collective',
      authorName: '',
      bookQuery: amazonBookSearchKeyword(topic || source),
    };
  }

  const booksBy = source.match(/\bbooks?\s+by\s+(.+)$/i);
  const writtenBy = source.match(/\bwritten\s+by\s+(.+)$/i);
  const bioOf = source.match(/\b(?:biography|life)\s+of\s+(.+)$/i);
  const worksOf = source.match(/\bliterary\s+works?\s+of\s+(.+)$/i);

  let name = '';
  if (booksBy) name = booksBy[1].trim();
  else if (writtenBy) name = writtenBy[1].trim();
  else if (bioOf) name = bioOf[1].trim();
  else if (worksOf) name = worksOf[1].trim();
  else {
    name = source
      .replace(/\b(books?\s+by|written\s+by|biography\s+of|life\s+of|literary\s+works?\s+of)\s*/gi, '')
      .replace(/\b(authors?|writers?|novelists?|poets?|playwrights?)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    name = name.replace(/\s+authors?\s*$/i, '').replace(/^authors?\s+/i, '').trim();
  }

  name = normalizeAffiliateQuery(name);
  const words = name.split(/\s+/).filter(Boolean);
  const tooLongForPerson = words.length > 5;
  const topicLike = TOPIC_NOT_PERSON_RE.test(name);

  if (!name || name.length < 2 || tooLongForPerson || (topicLike && words.length > 2)) {
    return {
      kind: 'collective',
      authorName: '',
      bookQuery: amazonBookSearchKeyword(name || source),
    };
  }

  return {
    kind: 'author',
    authorName: name,
    bookQuery: amazonBookSearchKeyword(name),
  };
}

function labelsOverlap(a, b) {
  const x = normalizeAffiliateQuery(a).toLowerCase();
  const y = normalizeAffiliateQuery(b).toLowerCase();
  if (!x || !y) return false;
  return x.includes(y) || y.includes(x);
}

function pushAmazonBookOffers(push, { treatAsIndia, treatAsUS, amazonInTag, amazonUsTag, title, bookQuery }) {
  if (treatAsIndia && amazonInTag) {
    push({
      id: 'amazon_in_books',
      title,
      subtitle: 'Book search (affiliate)',
      url: amazonSearchUrl('amazon.in', amazonInTag, bookQuery, { books: true }),
      partner: 'amazon_in',
    });
  }
  if (treatAsUS && amazonUsTag) {
    push({
      id: 'amazon_us_books',
      title,
      subtitle: 'Book search (affiliate)',
      url: amazonSearchUrl('amazon.com', amazonUsTag, bookQuery, { books: true }),
      partner: 'amazon_us',
    });
  }
}

function contextHay(nodeLabel, parentContext, rootTopic, sessionTopic) {
  return `${nodeLabel} ${parentContext} ${rootTopic} ${sessionTopic}`;
}

function classifyHints(nodeLabel, parentContext, rootTopic, sessionTopic) {
  const hay = contextHay(nodeLabel, parentContext, rootTopic, sessionTopic);
  const authorFocus = authorIntentInText(sessionTopic, rootTopic);
  return {
    fashion: FASHION_RE.test(hay),
    travel: TRAVEL_RE.test(hay),
    electronics: ELECTRONICS_RE.test(hay),
    bookish: BOOKISH_RE.test(hay) || authorFocus,
    learnCourse: LEARN_COURSE_RE.test(hay),
    authorFocus,
  };
}

function amazonSearchUrl(domain, tag, query, { books = false } = {}) {
  const k = encodeURIComponent(query);
  const t = encodeURIComponent(tag);
  let url = `https://www.${domain}/s?k=${k}&tag=${t}`;
  if (books) url += '&i=stripbooks';
  return url;
}

function flipkartSearchUrl(query, affiliateId) {
  const q = encodeURIComponent(query);
  let url = `https://www.flipkart.com/search?q=${q}`;
  if (affiliateId) url += `&affid=${encodeURIComponent(affiliateId)}`;
  return url;
}

function udemySearchUrl(query, affiliateId) {
  const q = encodeURIComponent(query);
  const base = `https://www.udemy.com/courses/search/?q=${q}`;
  if (!affiliateId) return base;
  return `${base}&referralCode=${encodeURIComponent(affiliateId)}`;
}

function makemytripSearchUrl(query) {
  const q = encodeURIComponent(query.slice(0, 60));
  return `https://www.makemytrip.com/holidays-india/search?hquery=${q}`;
}

/**
 * @returns {{ id: string, title: string, subtitle: string, url: string, partner: string }[]}
 */
export function buildAffiliateOffers({
  nodeLabel,
  parentContext = '',
  rootTopic = '',
  sessionTopic = '',
  countryCode = '',
}) {
  if (!affiliateMonetizationConfigured()) return [];

  const country = String(countryCode || '').toUpperCase();
  const treatAsIndia = !country || country === 'IN';
  const treatAsUS = country === 'US' || country === 'CA' || country === 'GB' || country === 'AU';

  const query = searchQuery(nodeLabel, rootTopic, sessionTopic);
  const label = String(nodeLabel || '').trim() || query;
  const hints = classifyHints(nodeLabel, parentContext, rootTopic, sessionTopic);
  const offers = [];
  const seen = new Set();

  const push = (offer) => {
    if (!offer?.url || seen.has(offer.url)) return;
    seen.add(offer.url);
    offers.push(offer);
  };

  const amazonInTag = envFlag('AMAZON_IN_ASSOC_TAG');
  const amazonUsTag = envFlag('AMAZON_US_ASSOC_TAG');
  const flipkartAff = envFlag('FLIPKART_AFFILIATE_ID');
  const udemyAff = envFlag('UDEMY_AFFILIATE_ID');

  if (treatAsIndia && hints.fashion && amazonInTag) {
    push({
      id: 'amazon_in_fashion',
      title: `Fashion on Amazon: “${label}”`,
      subtitle: 'Search results (affiliate)',
      url: amazonSearchUrl('amazon.in', amazonInTag, label),
      partner: 'amazon_in',
    });
  }

  if (treatAsIndia && flipkartAff && (hints.fashion || hints.electronics)) {
    push({
      id: 'flipkart_search',
      title: `Search Flipkart: “${label}”`,
      subtitle: 'Search results (affiliate)',
      url: flipkartSearchUrl(label, flipkartAff),
      partner: 'flipkart',
    });
  }

  if (treatAsIndia && hints.travel) {
    push({
      id: 'makemytrip_search',
      title: `Explore travel: “${label}”`,
      subtitle: 'Search on MakeMyTrip',
      url: makemytripSearchUrl(label),
      partner: 'makemytrip',
    });
  }

  const authorCtx = resolveAuthorAffiliateContext(sessionTopic, rootTopic);

  if (hints.bookish) {
    if (authorCtx?.kind === 'author' && authorCtx.authorName) {
      pushAmazonBookOffers(push, {
        treatAsIndia,
        treatAsUS,
        amazonInTag,
        amazonUsTag,
        title: `Books by ${authorCtx.authorName} on Amazon`,
        bookQuery: authorCtx.bookQuery,
      });
      const nodeBookQuery = amazonBookSearchKeyword(searchQuery(nodeLabel, rootTopic, sessionTopic));
      const nodeTitle = String(nodeLabel || '').trim() || query;
      if (nodeTitle.length >= 2 && !labelsOverlap(nodeTitle, authorCtx.authorName)) {
        pushAmazonBookOffers(push, {
          treatAsIndia,
          treatAsUS,
          amazonInTag,
          amazonUsTag,
          title: `“${nodeTitle}” on Amazon Books`,
          bookQuery: nodeBookQuery,
        });
      }
    } else {
      const bookQuery =
        authorCtx?.bookQuery && authorCtx.kind === 'collective'
          ? authorCtx.bookQuery
          : amazonBookSearchKeyword(query);
      const bookTitle =
        authorCtx?.kind === 'collective'
          ? `Books on Amazon: “${normalizeAffiliateQuery(sessionTopic || rootTopic || query)}”`
          : `Books on Amazon: “${query}”`;
      pushAmazonBookOffers(push, {
        treatAsIndia,
        treatAsUS,
        amazonInTag,
        amazonUsTag,
        title: bookTitle,
        bookQuery,
      });
    }
  }

  const travelOnly =
    hints.travel && !hints.bookish && !hints.fashion && !hints.electronics;

  if (!hints.bookish && !hints.fashion && !travelOnly) {
    if (treatAsIndia && amazonInTag) {
      push({
        id: 'amazon_in_search',
        title: `Search Amazon: “${query}”`,
        subtitle: 'Products & more (affiliate)',
        url: amazonSearchUrl('amazon.in', amazonInTag, query),
        partner: 'amazon_in',
      });
    } else if (treatAsUS && amazonUsTag) {
      push({
        id: 'amazon_us_search',
        title: `Search Amazon: “${query}”`,
        subtitle: 'Products & more (affiliate)',
        url: amazonSearchUrl('amazon.com', amazonUsTag, query),
        partner: 'amazon_us',
      });
    }
  }

  if (udemyAff && (hints.learnCourse || hints.bookish)) {
    push({
      id: 'udemy_courses',
      title: `Courses on Udemy: “${query}”`,
      subtitle: 'Search results (affiliate)',
      url: udemySearchUrl(query, udemyAff),
      partner: 'udemy',
    });
  }

  return offers.slice(0, 4);
}