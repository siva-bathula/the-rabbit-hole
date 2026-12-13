import { getFeaturedDateKey } from './featuredIstDate.js';
import { LEARN_FLAGSHIP_GUIDES, LEARN_GUIDES } from './learnGuidesSeo.js';
import { listFeaturedSitemapRows } from './featuredDayPageHtml.js';

const SITE_ORIGIN =
  String(process.env.PUBLIC_SITE_ORIGIN || 'https://rabbitholeorg.org').replace(/\/$/, '');

const STATIC_PAGES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/learn/', changefreq: 'weekly', priority: '0.75' },
  { path: '/featured', changefreq: 'daily', priority: '0.8' },
  { path: '/how-it-works.html', changefreq: 'monthly', priority: '0.7' },
  { path: '/about.html', changefreq: 'monthly', priority: '0.6' },
  { path: '/privacy.html', changefreq: 'monthly', priority: '0.5' },
  { path: '/terms.html', changefreq: 'monthly', priority: '0.5' },
];

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function urlEntry({ loc, lastmod, changefreq, priority }) {
  return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

export function buildSitemapXml() {
  const todayKey = getFeaturedDateKey();
  const flagshipHrefs = new Set(LEARN_FLAGSHIP_GUIDES.map((g) => g.href));
  const entries = [];

  for (const page of STATIC_PAGES) {
    const lastmod =
      page.path === '/featured' || page.path === '/' ? todayKey : '2026-12-13';
    entries.push(
      urlEntry({
        loc: `${SITE_ORIGIN}${page.path}`,
        lastmod,
        changefreq: page.changefreq,
        priority: page.priority,
      }),
    );
  }

  for (const guide of LEARN_GUIDES) {
    const priority = flagshipHrefs.has(guide.href) ? '0.75' : '0.7';
    entries.push(
      urlEntry({
        loc: `${SITE_ORIGIN}${guide.href}`,
        lastmod: '2026-12-13',
        changefreq: 'monthly',
        priority,
      }),
    );
  }

  for (const row of listFeaturedSitemapRows()) {
    entries.push(
      urlEntry({
        loc: `${SITE_ORIGIN}/featured/${row.date}`,
        lastmod: row.date,
        changefreq: 'monthly',
        priority: '0.65',
      }),
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
}

export function sendSitemapXml(res) {
  const body = buildSitemapXml();
  res.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  res.type('application/xml').send(body);
}