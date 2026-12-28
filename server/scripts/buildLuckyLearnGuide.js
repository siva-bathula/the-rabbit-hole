import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadLuckyExplorationFromDisk } from '../lib/luckyExplorationCache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(
  __dirname,
  '..',
  '..',
  'client',
  'public',
  'learn',
  'investment-options-for-indians.html',
);

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(label, id) {
  const base = String(label || id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || id;
}

const pack = loadLuckyExplorationFromDisk();
const sections = pack.sections;
const used = new Set();
const withIds = sections.map((section) => {
  let slug = slugify(section.label, section.id);
  if (used.has(slug)) slug = `${slug}-${section.id}`;
  used.add(slug);
  return { ...section, slug };
});

const toc = withIds
  .map((section) => {
    const cls = section.depth > 0 ? ' class="sub"' : '';
    return `          <li${cls}><a href="#${section.slug}">${escapeHtml(section.label)}</a></li>`;
  })
  .join('\n');

const articles = withIds
  .map((section) => {
    const details = (section.details || [])
      .map((item) => `          <li>${escapeHtml(item)}</li>`)
      .join('\n');
    const resources = (section.related || [])
      .map(
        (rel) =>
          `<a href="${escapeHtml(rel.url)}" target="_blank" rel="noopener">${escapeHtml(rel.title)}</a>`,
      )
      .join(' · ');
    return `      <article class="learn-node" id="${section.slug}">
        <h2>${escapeHtml(section.label)}</h2>
        <p class="learn-summary">${escapeHtml(section.summary || '')}</p>
        ${details ? `<h3>Key insights</h3>\n        <ul>\n${details}\n        </ul>` : ''}
        ${
          resources
            ? `<p class="learn-resources"><strong>Further reading:</strong> ${resources}</p>`
            : ''
        }
        ${
          section.keyTakeaway
            ? `<p class="learn-takeaway"><strong>Key takeaway:</strong> ${escapeHtml(section.keyTakeaway)}</p>`
            : ''
        }
      </article>`;
  })
  .join('\n\n');

const root = withIds[0];
const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Investment Options for Indians — The Rabbit Hole</title>
    <meta
      name="description"
      content="A readable map of investment options for Indians: deposits, PPF, mutual funds, equity, gold, NPS, EPF, real estate, and more — plus a Slow Burn exploration."
    />
    <link rel="canonical" href="https://rabbitholeorg.org/learn/investment-options-for-indians.html" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <script src="/legal-theme.js"></script>
    <link rel="stylesheet" href="/legal.css" />
    <link rel="stylesheet" href="/learn.css" />
  </head>
  <body>
    <div class="wrap">
      <a class="home-link" href="/">← Back to The Rabbit Hole</a>
      <a class="home-link" href="/learn/" style="margin-top: -0.75rem; display: block">← All topic guides</a>
      <h1>Investment Options for Indians</h1>
      <p class="updated">Last updated: 28 December 2026</p>

      <div class="learn-intro">
        <p>
          ${escapeHtml(root?.summary || 'A guided tour of common investment options available to Indian savers.')}
        </p>
      </div>

      <p>
        <a class="learn-cta" href="/?lucky=1" rel="nofollow">Open this exploration in Slow Burn →</a>
      </p>

      <p class="learn-disclaimer">
        Drafted with AI on The Rabbit Hole and edited for this page. <strong>Not financial or investment advice.</strong>
        Tax rules, rates, and product terms change — confirm current rules before investing.
      </p>

      <nav class="learn-toc" aria-label="On this page">
        <h2>On this page</h2>
        <ul>
${toc}
        </ul>
      </nav>

${articles}

      <p>
        <a class="learn-cta" href="/?lucky=1" rel="nofollow">Open this exploration in Slow Burn →</a>
      </p>

      <nav class="legal-nav" aria-label="Site pages">
        <a href="/how-it-works.html">How it works</a>
        <a href="/learn/">Topic guides</a>
        <a href="/?lucky=1">I'm Lucky</a>
        <a href="/about.html">About</a>
        <a href="/terms.html">Terms of Use</a>
        <a href="/privacy.html">Privacy Policy</a>
        <a href="mailto:rabbithole.srk@gmail.com">Contact</a>
      </nav>
    </div>
  </body>
</html>
`;

fs.writeFileSync(outPath, html);
console.log('wrote', outPath, 'sections', withIds.length);
