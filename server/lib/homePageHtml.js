import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getFeaturedCatalogRow } from './featuredCatalog.js';
import { getFeaturedDateKey } from './featuredIstDate.js';
import { LEARN_GUIDES } from './learnGuidesSeo.js';
import {
  HOME_DESCRIPTION,
  HOME_OG_DESCRIPTION,
  HOME_OG_TITLE,
  HOME_TITLE,
  SITE_KEYWORDS,
  SITE_SEO_VERSION,
} from './siteSeo.js';
import {
  homePageJsonLd,
  injectJsonLdIntoHtml,
} from './structuredData.js';
import {
  getSpaIndexTemplateGeneration,
  readSpaIndexTemplate,
  reconcileSpaIndexAssetRefs,
  SPA_HTML_CACHE_CONTROL,
} from './spaIndexTemplate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ORIGIN =
  String(process.env.PUBLIC_SITE_ORIGIN || 'https://rabbitholeorg.org').replace(/\/$/, '');

const POPULAR_TOPICS_PATH = path.join(
  __dirname,
  '../../client/src/data/popularTopics.json',
);

/** Stable list for SEO — first slice of `modern` in popularTopics.json at build time. */
const EXPLORE_TOPIC_COUNT = 18;

const SITE_LINKS = [
  { href: '/how-it-works.html', label: 'How it works' },
  { href: '/learn/', label: 'Topic guides' },
  { href: '/featured', label: 'Featured archive' },
  { href: '/library', label: 'Your library' },
  { href: '/about.html', label: 'About' },
];

const CRAWL_STYLE = `<style>
.rh-home-crawl-index{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
</style>`;

/** @type {{ todayKey: string, templateGen: number, seoVersion: number, html: string } | null} */
let renderedCache = null;

function patchHomeHeadMeta(html) {
  const canonical = `${SITE_ORIGIN}/`;
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(HOME_TITLE)}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(HOME_DESCRIPTION)}" />`,
  );
  out = out.replace(
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="keywords" content="${escapeHtml(SITE_KEYWORDS)}" />`,
  );
  if (!out.includes('name="keywords"')) {
    out = out.replace(
      '</head>',
      `<meta name="keywords" content="${escapeHtml(SITE_KEYWORDS)}" />\n</head>`,
    );
  }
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
    `<meta property="og:title" content="${escapeHtml(HOME_OG_TITLE)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(HOME_OG_DESCRIPTION)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonical}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(HOME_OG_TITLE)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(HOME_OG_DESCRIPTION)}" />`,
  );
  return out;
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadExploreTopics() {
  try {
    const data = JSON.parse(fs.readFileSync(POPULAR_TOPICS_PATH, 'utf8'));
    const modern = Array.isArray(data.modern) ? data.modern : [];
    return modern.slice(0, EXPLORE_TOPIC_COUNT);
  } catch {
    return [
      'Quantum Mechanics',
      'Artificial Intelligence',
      'How vaccines train your immune system',
      'Inflation and RBI/Fed',
      'How LLMs generate text',
    ];
  }
}

function buildHomeCrawlSection() {
  const topics = loadExploreTopics();
  const todayKey = getFeaturedDateKey();
  const featured = getFeaturedCatalogRow(todayKey);
  const topicItems = topics
    .map((t) => `<li>${escapeHtml(t)}</li>`)
    .join('\n');
  const guideItems = LEARN_GUIDES.map(
    (g) =>
      `<li><a href="${SITE_ORIGIN}${g.href}">${escapeHtml(g.label)}</a></li>`,
  ).join('\n');
  const navItems = SITE_LINKS.map(
    (l) =>
      `<li><a href="${SITE_ORIGIN}${l.href}">${escapeHtml(l.label)}</a></li>`,
  ).join('\n');

  let featuredBlock = '';
  if (featured?.title) {
    const line = featured.topic
      ? `${featured.title} — ${featured.topic}`
      : featured.title;
    featuredBlock = `<p>Today&apos;s featured exploration (${escapeHtml(todayKey)}): ${escapeHtml(line)}. <a href="${SITE_ORIGIN}/featured/${escapeHtml(todayKey)}">Read today&apos;s featured page</a> or <a href="${SITE_ORIGIN}/featured">browse the archive</a>.</p>`;
  }

  return `<!--
  Crawlable home page copy for search engines and no-JS clients.
  Visually hidden; React UI mounts in #root unchanged.
-->
<section class="rh-home-crawl-index" aria-label="About The Rabbit Hole">
  <h1>The Rabbit Hole — interactive knowledge explorations</h1>
  <p>
    <strong>The Rabbit Hole</strong> (rabbitholeorg.org) is a curiosity app for rabbit-hole style
    exploration: not another answer box, but a map you walk branch by branch. Ask a question, name a
    topic, or open a <strong>featured daily exploration</strong> and follow an interactive knowledge
    graph—click nodes, read short explanations, expand ideas, and explore at your own pace.
  </p>
  <p>
    <strong>Graph view</strong> shows the full exploration map you can pan and zoom.
    <strong>Slow Burn</strong> walks one idea at a time like a deck of cards. Quiz yourself, compare
    ideas, share an exploration with a link, and return to saved sessions on this device.
  </p>
  <p>
    Start on the home page with <strong>Explore</strong>, take a sample tour, read
    <a href="${SITE_ORIGIN}/learn/">topic guides</a>, or browse the
    <a href="${SITE_ORIGIN}/featured">featured exploration archive</a> by date (IST).
  </p>
  ${featuredBlock}
  <h3>Site pages</h3>
  <ul>
${navItems}
  </ul>
  <h3>Topic guides (readable summaries)</h3>
  <ul>
${guideItems}
  </ul>
  <h3>Popular topics to explore in the app</h3>
  <ul>
${topicItems}
  </ul>
</section>`;
}

export function renderHomePageHtml(publicIndexPath) {
  const todayKey = getFeaturedDateKey();
  const template = readSpaIndexTemplate(publicIndexPath);
  const templateGen = getSpaIndexTemplateGeneration();
  if (
    renderedCache?.todayKey === todayKey &&
    renderedCache?.templateGen === templateGen &&
    renderedCache?.seoVersion === SITE_SEO_VERSION
  ) {
    return renderedCache.html;
  }
  const crawlHtml = buildHomeCrawlSection();
  let html = patchHomeHeadMeta(template);
  if (!html.includes('rh-home-crawl-index')) {
    html = html.replace('</head>', `${CRAWL_STYLE}\n</head>`);
    html = html.replace(
      '</body>',
      `${crawlHtml}\n  </body>`,
    );
  }
  html = injectJsonLdIntoHtml(html, homePageJsonLd());

  renderedCache = { todayKey, templateGen, seoVersion: SITE_SEO_VERSION, html };
  return html;
}

export function sendHomePage(res, publicIndexPath) {
  let html = renderHomePageHtml(publicIndexPath);
  html = reconcileSpaIndexAssetRefs(html, publicIndexPath);
  res.set('Cache-Control', SPA_HTML_CACHE_CONTROL);
  res.set('X-RH-Spa-Shell', '1');
  res.type('html').send(html);
}