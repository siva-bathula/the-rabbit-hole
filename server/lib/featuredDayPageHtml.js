import {
  getFeaturedCatalogBounds,
  getFeaturedCatalogRow,
  listFeaturedCatalogRows,
} from './featuredCatalog.js';
import { getFeaturedDateKey } from './featuredIstDate.js';
import { FEATURED_FIRST_DATE_KEY } from './featuredConstants.js';
import {
  featuredDayJsonLd,
  injectJsonLdIntoHtml,
} from './structuredData.js';
import {
  getSpaIndexTemplateGeneration,
  readSpaIndexTemplate,
  reconcileSpaIndexAssetRefs,
  SPA_HTML_CACHE_CONTROL,
} from './spaIndexTemplate.js';
const SITE_ORIGIN =
  String(process.env.PUBLIC_SITE_ORIGIN || 'https://rabbitholeorg.org').replace(/\/$/, '');

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** @type {Map<string, { todayKey: string, templateGen: number, html: string }>} */
const renderedCache = new Map();

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function lastSelectableDateKey() {
  const todayKey = getFeaturedDateKey();
  const { last: catalogLast } = getFeaturedCatalogBounds();
  if (!catalogLast || todayKey <= catalogLast) return todayKey;
  return catalogLast;
}

export function isValidFeaturedDayDateKey(dateKey) {
  if (!DATE_KEY_RE.test(dateKey)) return false;
  if (dateKey < FEATURED_FIRST_DATE_KEY) return false;
  if (dateKey > lastSelectableDateKey()) return false;
  return Boolean(getFeaturedCatalogRow(dateKey));
}

function patchHeadMeta(html, { title, description, canonical }) {
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`,
  );
  out = out.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  );
  return out;
}

function buildDayLandingSection(row) {
  const title = row.title?.trim() || row.topic?.trim() || 'Featured exploration';
  const topic = row.topic?.trim() || '';
  const blurb = row.blurb?.trim() || '';
  const pageUrl = `${SITE_ORIGIN}/featured/${row.date}`;

  return `<!--
  Crawlable landing copy for a single featured day. React calendar mounts in #root.
-->
<main class="rh-featured-day-landing" id="featured-day-landing">
  <p><a href="${SITE_ORIGIN}/">The Rabbit Hole</a> · <a href="${SITE_ORIGIN}/featured">Featured archive</a></p>
  <h1>${escapeHtml(title)}</h1>
  <p><time datetime="${escapeHtml(row.date)}">${escapeHtml(row.date)}</time> (IST)</p>
  ${topic && topic !== title ? `<p>${escapeHtml(topic)}</p>` : ''}
  ${blurb ? `<p>${escapeHtml(blurb)}</p>` : ''}
  ${row.category ? `<p><small>${escapeHtml(row.category)}</small></p>` : ''}
  <p>
    <a href="${pageUrl}#open">Open this exploration as an interactive knowledge map</a>
    — click nodes, expand branches, and read short explanations in the app.
  </p>
</main>`;
}

const LANDING_STYLES = `<style>
.rh-featured-day-landing{max-width:42rem;margin:1rem auto 0;padding:0 1rem 1rem;font-family:system-ui,sans-serif;line-height:1.5;color:#e9e0f5}
.rh-featured-day-landing a{color:#c4b5fd}
.rh-featured-day-landing h1{font-size:1.35rem;margin:0.5rem 0}
@media (prefers-color-scheme:light){.rh-featured-day-landing{color:#1e1033}}
</style>`;

/**
 * @param {string} dateKey YYYY-MM-DD
 */
export function renderFeaturedDayHtml(publicIndexPath, dateKey) {
  const row = getFeaturedCatalogRow(dateKey);
  if (!row) return null;

  const todayKey = getFeaturedDateKey();
  const template = readSpaIndexTemplate(publicIndexPath);
  const templateGen = getSpaIndexTemplateGeneration();
  const cacheKey = dateKey;
  const hit = renderedCache.get(cacheKey);
  if (hit?.todayKey === todayKey && hit?.templateGen === templateGen) {
    return hit.html;
  }

  const headline = row.title?.trim() || row.topic?.trim() || `Featured exploration ${dateKey}`;
  const description =
    row.blurb?.trim() ||
    `Daily featured knowledge-graph exploration for ${dateKey} on The Rabbit Hole.`;
  const canonical = `${SITE_ORIGIN}/featured/${dateKey}`;
  const docTitle = `${headline} — Featured ${dateKey} | The Rabbit Hole`;

  const landing = buildDayLandingSection(row);
  let html = patchHeadMeta(template, {
    title: docTitle,
    description,
    canonical,
  });
  html = html.replace('</head>', `${LANDING_STYLES}\n</head>`);
  html = html.replace('<div id="root"></div>', `${landing}\n    <div id="root"></div>`);
  html = injectJsonLdIntoHtml(html, featuredDayJsonLd(row));

  renderedCache.set(cacheKey, { todayKey, templateGen, html });
  return html;
}

export function sendFeaturedDayPage(res, publicIndexPath, dateKey) {
  const html = renderFeaturedDayHtml(publicIndexPath, dateKey);
  if (!html) return false;
  const reconciled = reconcileSpaIndexAssetRefs(html, publicIndexPath);
  res.set('Cache-Control', SPA_HTML_CACHE_CONTROL);
  res.set('X-RH-Spa-Shell', '1');
  res.type('html').send(reconciled);
  return true;
}

/** Rows included in sitemap (same window as the archive calendar). */
export function listFeaturedSitemapRows() {
  return listFeaturedCatalogRows({
    firstDateKey: FEATURED_FIRST_DATE_KEY,
    lastDateKey: lastSelectableDateKey(),
  });
}