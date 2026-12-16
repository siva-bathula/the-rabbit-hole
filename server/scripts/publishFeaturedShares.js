#!/usr/bin/env node
/**
 * Backfill shared_graphs with canonical links for existing featured packs.
 * Usage: node --import ./server/lib/loadServerEnv.js server/scripts/publishFeaturedShares.js [YYYY-MM-DD]
 * Without a date, publishes every local pack in server/data/featured-packs.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadFeaturedPackForDate } from '../lib/featuredStore.js';
import { ensureFeaturedSharedGraph } from '../lib/featuredSharePublish.js';
import { featuredShareIdForDateKey } from '../lib/featuredShareId.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACK_DIR = path.join(__dirname, '../data/featured-packs');

const argDate = process.argv.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));

async function publishOne(dateKey) {
  const pack = await loadFeaturedPackForDate(dateKey);
  if (!pack?.snapshot?.graphData?.nodes?.length) {
    console.warn(`[featured-share] skip ${dateKey} — no pack`);
    return false;
  }
  const id = await ensureFeaturedSharedGraph({ ...pack, dateKey });
  console.log(`[featured-share] ${dateKey} → ?share=${id || featuredShareIdForDateKey(dateKey)}`);
  return Boolean(id);
}

let dates = [];
if (argDate) {
  dates = [argDate];
} else if (fs.existsSync(PACK_DIR)) {
  dates = fs
    .readdirSync(PACK_DIR)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .map((f) => f.replace(/\.json$/, ''));
}

if (!dates.length) {
  console.error('No date keys to publish (pass YYYY-MM-DD or add packs under server/data/featured-packs)');
  process.exit(1);
}

let ok = 0;
for (const dateKey of dates) {
  if (await publishOne(dateKey)) ok += 1;
}
console.log(`[featured-share] Done — ${ok}/${dates.length} published`);
process.exit(ok > 0 ? 0 : 1);