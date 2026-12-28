import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseLuckyExplorationHtml } from './luckyExplorationParse.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.join(__dirname, '..', 'data', 'lucky-exploration.html');

/** In-process cache filled once from disk. */
let cached = null;
let loadError = null;

export function getLuckyExplorationHtmlPath() {
  return HTML_PATH;
}

export function loadLuckyExplorationFromDisk() {
  if (cached) return cached;
  if (loadError) throw loadError;
  try {
    const html = fs.readFileSync(HTML_PATH, 'utf8');
    cached = parseLuckyExplorationHtml(html);
    console.log(
      '[lucky] loaded exploration from disk — nodes=%s topic=%s',
      cached.nodeCount,
      cached.topic,
    );
    return cached;
  } catch (err) {
    loadError = err;
    console.error('[lucky] failed to load exploration from disk:', err?.message || err);
    throw err;
  }
}

export function getCachedLuckyExploration() {
  return loadLuckyExplorationFromDisk();
}
