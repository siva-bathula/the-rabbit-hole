#!/usr/bin/env node
/**
 * Generate one day's featured pack (LLM) and persist to Firestore (once per date).
 * Usage:
 *   node server/scripts/generateFeaturedPack.js [YYYY-MM-DD] [--force]
 *
 * Without --force, exits successfully if the pack is already in Firestore.
 * Prefer Cloud Scheduler / cron calling this script in production.
 */
import '../lib/loadServerEnv.js';
import { getFeaturedDateKey } from '../lib/featuredIstDate.js';
import { ensureFeaturedPackForDate } from '../services/featuredDaily.js';

const args = process.argv.slice(2);
const force = args.includes('--force');
const dateKey = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) || getFeaturedDateKey();

try {
  const result = await ensureFeaturedPackForDate(dateKey, { force });
  if (result.skipped) {
    if (result.reason === 'exists') {
      console.log(`[featured] Pack already exists in Firestore for ${dateKey} — no regeneration`);
      process.exit(0);
    }
    if (result.reason === 'generating') {
      console.log(`[featured] Generation already in progress for ${dateKey}`);
      process.exit(0);
    }
    if (result.reason === 'no_catalog') {
      console.error(`[featured] No catalog row for ${dateKey}`);
      process.exit(1);
    }
    console.log(`[featured] Skipped ${dateKey}: ${result.reason}`);
    process.exit(0);
  }
  console.log(`[featured] Done for ${dateKey} — ${result.nodeCount} nodes`);
  process.exit(0);
} catch (err) {
  console.error('[featured] Generation failed:', err?.message || err);
  process.exit(1);
}