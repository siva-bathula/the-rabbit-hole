import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getFeaturedCatalogRow } from './featuredCatalog.js';
import { getFeaturedDateKey } from './featuredIstDate.js';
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

const LEARN_GUIDES = [
  { href: '/learn/how-vaccines-train-immunity.html', label: 'How vaccines train your immune system' },
  { href: '/learn/how-the-stock-market-works.html', label: 'How the stock market actually works (beginner)' },
  { href: '/learn/how-credit-scores-work.html', label: 'How credit scores work' },
  { href: '/learn/inflation-explained.html', label: 'Inflation: why prices rise and what RBI/Fed do' },
  { href: '/learn/how-solar-panels-work.html', label: 'How solar panels turn sunlight into electricity' },
  { href: '/learn/nuclear-energy-explained.html', label: 'Nuclear energy: how it works and why people argue about it' },
  { href: '/learn/how-llms-work.html', label: 'How LLMs (like ChatGPT) generate text' },
  { href: '/learn/quantum-computing-in-plain-english.html', label: 'Quantum computing in plain English' },
  { href: '/learn/how-sleep-affects-memory-and-learning.html', label: 'How sleep affects memory and learning' },
  { href: '/learn/what-blockchain-is-beyond-cryptocurrency.html', label: 'What blockchain is (beyond cryptocurrency)' },
  { href: '/learn/how-weather-forecasts-are-made.html', label: 'How weather forecasts are made' },
  { href: '/learn/how-electric-vehicles-work.html', label: 'How electric vehicles work' },
  { href: '/learn/indias-upi-how-instant-payments-work.html', label: "India's UPI: how instant payments work" },
  { href: '/learn/how-misinformation-spreads-online.html', label: 'How misinformation spreads online' },
];

const SITE_LINKS = [
  { href: '/how-it-works.html', label: 'How it works' },
  { href: '/learn/', label: 'Topic guides' },
  { href: '/featured', label: 'Featured archive' },
  { href: '/about.html', label: 'About' },
];

const CRAWL_STYLE = `<style>
.rh-home-crawl-index{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
</style>`;

/** @type {{ todayKey: string, templateGen: number, html: string } | null} */
let renderedCache = null;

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
    featuredBlock = `<p>Today&apos;s featured exploration (${escapeHtml(todayKey)}): ${escapeHtml(line)}. <a href="${SITE_ORIGIN}/featured">Browse the featured archive</a>.</p>`;
  }

  return `<!--
  Crawlable home page copy for search engines and no-JS clients.
  Visually hidden; React UI mounts in #root unchanged.
-->
<section class="rh-home-crawl-index" aria-label="About The Rabbit Hole">
  <h2>The Rabbit Hole — interactive knowledge maps</h2>
  <p>
    The Rabbit Hole is not another answer box. Ask a question or name a topic and explore an
    interactive knowledge graph: click nodes, read short explanations, expand branches, and follow
    curiosity one step at a time.
  </p>
  <p>
    <strong>Graph view</strong> shows the full map you can pan and zoom. <strong>Slow Burn</strong>
    walks one idea at a time like a deck of cards. You can quiz yourself, compare ideas, share a map
    with a link, and return to saved sessions.
  </p>
  <p>
    Start by typing a topic on the home page and pressing Explore, open a sample tour from the home
    screen, or pick a day from the featured archive.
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
    renderedCache?.templateGen === templateGen
  ) {
    return renderedCache.html;
  }
  const crawlHtml = buildHomeCrawlSection();
  let html = template;
  if (!html.includes('rh-home-crawl-index')) {
    html = html.replace('</head>', `${CRAWL_STYLE}\n</head>`);
    html = html.replace(
      '</body>',
      `${crawlHtml}\n  </body>`,
    );
  }

  renderedCache = { todayKey, templateGen, html };
  return html;
}

export function sendHomePage(res, publicIndexPath) {
  let html = renderHomePageHtml(publicIndexPath);
  html = reconcileSpaIndexAssetRefs(html, publicIndexPath);
  res.set('Cache-Control', SPA_HTML_CACHE_CONTROL);
  res.set('X-RH-Spa-Shell', '1');
  res.type('html').send(html);
}