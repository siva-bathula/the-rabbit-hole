import fs from 'fs';
import {
  getFeaturedCatalogBounds,
  listFeaturedCatalogRows,
} from './featuredCatalog.js';
import { getFeaturedDateKey } from './featuredIstDate.js';
import { FEATURED_FIRST_DATE_KEY } from './featuredConstants.js';
import {
  featuredArchiveJsonLd,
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

const FEATURED_TITLE = 'Featured exploration archive — daily rabbit-hole maps | The Rabbit Hole';
const FEATURED_DESCRIPTION =
  'Daily featured explorations on The Rabbit Hole: pick a date (IST) and open a ready-made knowledge-map exploration—science, history, tech, and more.';

/** @type {{ todayKey: string, templateGen: number, html: string } | null} */
let renderedCache = null;

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function patchHeadMeta(html) {
  const canonical = `${SITE_ORIGIN}/featured`;
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${FEATURED_TITLE}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(FEATURED_DESCRIPTION)}" />`,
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
    `<meta property="og:title" content="${escapeHtml(FEATURED_TITLE)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(FEATURED_DESCRIPTION)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(FEATURED_TITLE)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(FEATURED_DESCRIPTION)}" />`,
  );
  return out;
}

function buildTopicIndexSection(rows) {
  const items = rows
    .map((row) => {
      const title = row.title?.trim() || row.topic?.trim() || 'Featured exploration';
      const topic = row.topic?.trim() || '';
      const blurb = row.blurb?.trim() || '';
      const dayUrl = `${SITE_ORIGIN}/featured/${row.date}`;
      const parts = [
        `<article id="featured-${row.date}">`,
        `<h2><a href="${dayUrl}"><time datetime="${escapeHtml(row.date)}">${escapeHtml(row.date)}</time> — ${escapeHtml(title)}</a></h2>`,
      ];
      if (topic && topic !== title) {
        parts.push(`<p>${escapeHtml(topic)}</p>`);
      }
      if (blurb) {
        parts.push(`<p>${escapeHtml(blurb)}</p>`);
      }
      if (row.category) {
        parts.push(
          `<p><small>${escapeHtml(row.category)}</small></p>`,
        );
      }
      parts.push('</article>');
      return parts.join('\n');
    })
    .join('\n');

  return `<!--
  Crawlable topic index for /featured (matches calendar tooltip titles).
  Rendered server-side from featured-topics CSV; React calendar mounts in #root.
-->
<section class="rh-featured-crawl-index" aria-label="Featured exploration topics by date">
  <h1>Featured Archive</h1>
  <p>Daily knowledge-graph explorations (IST). Open the interactive calendar in The Rabbit Hole to explore a date.</p>
  <div>
${items}
  </div>
</section>`;
}

function lastSelectableDateKey() {
  const todayKey = getFeaturedDateKey();
  const { last: catalogLast } = getFeaturedCatalogBounds();
  if (!catalogLast || todayKey <= catalogLast) return todayKey;
  return catalogLast;
}

/**
 * SPA shell + server-rendered topic index (tooltip text) for crawlers and no-JS clients.
 */
export function renderFeaturedArchiveHtml(publicIndexPath) {
  const todayKey = getFeaturedDateKey();
  const template = readSpaIndexTemplate(publicIndexPath);
  const templateGen = getSpaIndexTemplateGeneration();
  if (
    renderedCache?.todayKey === todayKey &&
    renderedCache?.templateGen === templateGen
  ) {
    return renderedCache.html;
  }
  const last = lastSelectableDateKey();
  const rows = listFeaturedCatalogRows({
    firstDateKey: FEATURED_FIRST_DATE_KEY,
    lastDateKey: last,
  });
  const indexHtml = buildTopicIndexSection(rows);
  const crawlStyles = `<style>
.rh-featured-crawl-index{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
</style>`;

  let html = patchHeadMeta(template);
  html = html.replace('</head>', `${crawlStyles}\n</head>`);
  html = html.replace('<div id="root"></div>', `${indexHtml}\n    <div id="root"></div>`);
  html = injectJsonLdIntoHtml(html, featuredArchiveJsonLd(rows));

  renderedCache = { todayKey, templateGen, html };
  return html;
}

export function sendFeaturedArchivePage(res, publicIndexPath) {
  let html = renderFeaturedArchiveHtml(publicIndexPath);
  html = reconcileSpaIndexAssetRefs(html, publicIndexPath);
  res.set('Cache-Control', SPA_HTML_CACHE_CONTROL);
  res.set('X-RH-Spa-Shell', '1');
  res.type('html').send(html);
}