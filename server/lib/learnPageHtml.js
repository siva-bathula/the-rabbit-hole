import fs from 'fs';
import {
  buildLearnExploreHref,
  LEARN_FLAGSHIP_GUIDES,
  LEARN_GUIDES,
} from './learnGuidesSeo.js';
import {
  getSiteOrigin,
  injectJsonLdIntoHtml,
  learnGuideJsonLd,
  learnIndexJsonLd,
} from './structuredData.js';

function decodeHtmlEntities(text) {
  return String(text || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function parseLearnStaticMeta(html) {
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
  const titleRaw = titleMatch?.[1]?.trim() || 'Topic guide';
  const title = titleRaw.replace(/\s*—\s*The Rabbit Hole\s*$/i, '').trim() || titleRaw;
  const descMatch = html.match(
    /<meta\s+name="description"\s+content="([^"]*)"\s*\/?>/i,
  );
  const description = decodeHtmlEntities(descMatch?.[1]?.trim() || '');
  const canonMatch = html.match(
    /<link\s+rel="canonical"\s+href="([^"]*)"\s*\/?>/i,
  );
  const canonical = canonMatch?.[1]?.trim() || '';
  return { title, description, canonical };
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Ensure /learn/ lists flagship guides first (single source: learnGuidesSeo.js). */
export function applyLearnIndexGuideSections(rawHtml) {
  const flagshipHrefs = new Set(LEARN_FLAGSHIP_GUIDES.map((g) => g.href));
  const rest = LEARN_GUIDES.filter((g) => !flagshipHrefs.has(g.href));
  const li = (g) =>
    `        <li>\n          <a href="${g.href}">${escapeHtml(g.label)}</a>\n        </li>`;
  const flagshipBlock = LEARN_FLAGSHIP_GUIDES.map(li).join('\n');
  const restBlock = rest.map(li).join('\n');
  const replacement = `      <h2>Start here</h2>
      <p>Five readable guides that pair well with exploring a map in the app.</p>
      <ul>
${flagshipBlock}
      </ul>

      <h2>All guides</h2>
      <ul>
${restBlock}
      </ul>`;

  const guidesRe = /      <h2>Guides<\/h2>\s*<ul>[\s\S]*?<\/ul>/;
  if (!guidesRe.test(rawHtml)) return rawHtml;
  return rawHtml.replace(guidesRe, replacement);
}

export function enrichLearnIndexHtml(rawHtml) {
  let html = applyLearnIndexGuideSections(rawHtml);
  html = injectJsonLdIntoHtml(html, learnIndexJsonLd());
  return html;
}

function normalizeLearnGuidePath(urlPath) {
  const p = String(urlPath || '').split('?')[0];
  if (p.startsWith('/learn/')) return p;
  if (p.startsWith('learn/')) return `/${p}`;
  return p;
}

/** Point “explore on the map” CTAs at /?topic=… (handled by App.jsx). */
export function applyLearnGuideCtaLinks(rawHtml, urlPath) {
  const path = normalizeLearnGuidePath(urlPath);
  const guide = LEARN_GUIDES.find((g) => g.href === path);
  if (!guide) return rawHtml;
  const topic = guide.exploreTopic ?? guide.label;
  const href = guide.exploreHref || buildLearnExploreHref(topic);
  // Match full opening tag — do not use href="[^"]*" (breaks on apostrophes in stale HTML).
  return rawHtml.replace(
    /<a class="learn-cta"[^>]*>/g,
    `<a class="learn-cta" href="${href}" rel="nofollow">`,
  );
}

export function enrichLearnGuideHtml(rawHtml, fallbackCanonicalPath) {
  let html = applyLearnGuideCtaLinks(rawHtml, fallbackCanonicalPath);
  const meta = parseLearnStaticMeta(html);
  const origin = getSiteOrigin();
  const pageUrl =
    meta.canonical ||
    (fallbackCanonicalPath ? `${origin}${fallbackCanonicalPath}` : origin);
  const data = learnGuideJsonLd({
    title: meta.title,
    description: meta.description,
    pageUrl,
  });
  return injectJsonLdIntoHtml(html, data);
}

export function sendLearnIndexPage(res, learnIndexPath) {
  const raw = fs.readFileSync(learnIndexPath, 'utf8');
  res.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  res.type('html').send(enrichLearnIndexHtml(raw));
}

export function sendLearnGuidePage(res, filePath, urlPath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  res.set('Cache-Control', 'no-cache, must-revalidate');
  res.type('html').send(enrichLearnGuideHtml(raw, urlPath));
}