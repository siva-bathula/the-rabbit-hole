import fs from 'fs';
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

export function enrichLearnIndexHtml(rawHtml) {
  return injectJsonLdIntoHtml(rawHtml, learnIndexJsonLd());
}

export function enrichLearnGuideHtml(rawHtml, fallbackCanonicalPath) {
  const meta = parseLearnStaticMeta(rawHtml);
  const origin = getSiteOrigin();
  const pageUrl =
    meta.canonical ||
    (fallbackCanonicalPath ? `${origin}${fallbackCanonicalPath}` : origin);
  const data = learnGuideJsonLd({
    title: meta.title,
    description: meta.description,
    pageUrl,
  });
  return injectJsonLdIntoHtml(rawHtml, data);
}

export function sendLearnIndexPage(res, learnIndexPath) {
  const raw = fs.readFileSync(learnIndexPath, 'utf8');
  res.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  res.type('html').send(enrichLearnIndexHtml(raw));
}

export function sendLearnGuidePage(res, filePath, urlPath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  res.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  res.type('html').send(enrichLearnGuideHtml(raw, urlPath));
}