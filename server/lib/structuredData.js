const SITE_ORIGIN =
  String(process.env.PUBLIC_SITE_ORIGIN || 'https://rabbitholeorg.org').replace(/\/$/, '');

const SITE_NAME = 'The Rabbit Hole';

export function getSiteOrigin() {
  return SITE_ORIGIN;
}

export function organizationEntity() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: SITE_NAME,
    url: SITE_ORIGIN,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_ORIGIN}/og-image.jpg`,
    },
  };
}

export function webSiteEntity() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: SITE_NAME,
    alternateName: ['Rabbit Hole', 'The Rabbit Hole exploration app'],
    url: SITE_ORIGIN,
    description:
      'The Rabbit Hole is an interactive exploration app: ask questions, follow curiosity, and branch through AI knowledge graphs—plus daily featured explorations.',
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    keywords: 'rabbit hole, knowledge exploration, curiosity, knowledge graph, interactive learning',
  };
}

export function homePageJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationEntity(), webSiteEntity()],
  };
}

/**
 * @param {{ name: string, url: string }[]} items position order
 */
export function breadcrumbListEntity(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function learnIndexJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationEntity(),
      breadcrumbListEntity([
        { name: 'Home', url: `${SITE_ORIGIN}/` },
        { name: 'Topic guides', url: `${SITE_ORIGIN}/learn/` },
      ]),
      {
        '@type': 'CollectionPage',
        '@id': `${SITE_ORIGIN}/learn/#webpage`,
        name: 'Topic guides — The Rabbit Hole',
        url: `${SITE_ORIGIN}/learn/`,
        description:
          'Readable guides on curiosity topics, each linking to an interactive knowledge map.',
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      },
    ],
  };
}

export function learnGuideJsonLd({ title, description, pageUrl }) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationEntity(),
      breadcrumbListEntity([
        { name: 'Home', url: `${SITE_ORIGIN}/` },
        { name: 'Topic guides', url: `${SITE_ORIGIN}/learn/` },
        { name: title, url: pageUrl },
      ]),
      {
        '@type': 'Article',
        '@id': `${pageUrl}#article`,
        headline: title,
        description,
        url: pageUrl,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        mainEntityOfPage: pageUrl,
      },
    ],
  };
}

/**
 * @param {{ date: string, title?: string, topic?: string }[]} rows
 */
export function featuredArchiveJsonLd(rows) {
  const pageUrl = `${SITE_ORIGIN}/featured`;
  const itemListElement = rows.map((row, i) => {
    const name = row.title?.trim() || row.topic?.trim() || `Featured ${row.date}`;
    return {
      '@type': 'ListItem',
      position: i + 1,
      name,
      url: `${SITE_ORIGIN}/featured/${row.date}`,
    };
  });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationEntity(),
      breadcrumbListEntity([
        { name: 'Home', url: `${SITE_ORIGIN}/` },
        { name: 'Featured archive', url: pageUrl },
      ]),
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#webpage`,
        name: 'Featured Archive — daily explorations',
        url: pageUrl,
        description:
          'Calendar of daily featured knowledge-graph explorations (IST), by date.',
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      },
      {
        '@type': 'ItemList',
        '@id': `${pageUrl}#featured-list`,
        name: 'Featured explorations by date',
        numberOfItems: itemListElement.length,
        itemListElement,
      },
    ],
  };
}

/**
 * @param {{ date: string, title?: string, topic?: string, blurb?: string, category?: string }} row
 */
export function featuredDayJsonLd(row) {
  const headline = row.title?.trim() || row.topic?.trim() || `Featured exploration ${row.date}`;
  const pageUrl = `${SITE_ORIGIN}/featured/${row.date}`;
  const description =
    row.blurb?.trim() ||
    `Daily featured knowledge-graph exploration for ${row.date} on The Rabbit Hole.`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationEntity(),
      breadcrumbListEntity([
        { name: 'Home', url: `${SITE_ORIGIN}/` },
        { name: 'Featured archive', url: `${SITE_ORIGIN}/featured` },
        { name: headline, url: pageUrl },
      ]),
      {
        '@type': 'Article',
        '@id': `${pageUrl}#article`,
        headline,
        name: headline,
        description,
        url: pageUrl,
        datePublished: row.date,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        mainEntityOfPage: pageUrl,
      },
    ],
  };
}

const JSONLD_MARKER = 'rh-schema-jsonld';

export function jsonLdScriptTag(data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<script type="application/ld+json" data-${JSONLD_MARKER}>${json}</script>`;
}

/** Insert JSON-LD before </head>; skip if marker already present. */
export function injectJsonLdIntoHtml(html, data) {
  if (!data || html.includes(`data-${JSONLD_MARKER}`)) return html;
  const block = `<!-- ${JSONLD_MARKER} -->\n${jsonLdScriptTag(data)}\n`;
  return html.replace('</head>', `${block}</head>`);
}