import { renderHomePageHtml } from './homePageHtml.js';
import {
  reconcileSpaIndexAssetRefs,
  SPA_HTML_CACHE_CONTROL,
} from './spaIndexTemplate.js';

const SITE_ORIGIN =
  String(process.env.PUBLIC_SITE_ORIGIN || 'https://rabbitholeorg.org').replace(/\/$/, '');

/** Device-local library UI — crawlable for discovery but not indexed as its own SERP URL. */
function patchLibraryHeadMeta(html) {
  const canonical = `${SITE_ORIGIN}/library`;
  let out = html;
  out = out.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonical}" />`,
  );
  const robotsTag = `<meta name="robots" content="noindex, follow" />`;
  if (/<meta\s+name="robots"/i.test(out)) {
    out = out.replace(/<meta\s+name="robots"[^>]*\s*\/?>/i, robotsTag);
  } else {
    out = out.replace(
      /<meta\s+name="viewport"[^>]*\s*\/?>/i,
      (match) => `${match}\n    ${robotsTag}`,
    );
  }
  return out;
}

export function sendLibraryPage(res, publicIndexPath) {
  let html = patchLibraryHeadMeta(renderHomePageHtml(publicIndexPath));
  html = reconcileSpaIndexAssetRefs(html, publicIndexPath);
  res.set('Cache-Control', SPA_HTML_CACHE_CONTROL);
  res.set('X-RH-Spa-Shell', '1');
  res.type('html').send(html);
}