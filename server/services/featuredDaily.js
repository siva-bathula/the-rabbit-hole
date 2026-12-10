import { getFeaturedDateKey, isFeaturedFirestoreCanonical } from '../lib/featuredIstDate.js';
import { getFeaturedCatalogRow } from '../lib/featuredCatalog.js';
import {
  loadFeaturedPackFromFirestore,
  tryClaimFeaturedGeneration,
  markFeaturedGenerationFailed,
  writeFeaturedPack,
} from '../lib/featuredStore.js';
import { generateFeaturedPackFromTopic } from './featuredGenerator.js';
import {
  isFeaturedCacheReadyForToday,
  setFeaturedPackCache,
  warmFeaturedPackCache,
} from '../lib/featuredCache.js';

/** How often to verify today's pack exists (idempotent; no LLM if already ready). */
const CHECK_INTERVAL_MS = 30 * 60 * 1000;

function featuredAutoGenerateEnabled() {
  const raw = String(process.env.FEATURED_AUTO_GENERATE ?? '').trim();
  if (raw === '1' || raw.toLowerCase() === 'true') return true;
  if (raw === '0' || raw.toLowerCase() === 'false') return false;
  return isFeaturedFirestoreCanonical();
}

function generationLeaseHolder() {
  const host =
    process.env.K_REVISION ||
    process.env.HOSTNAME ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    'local';
  return `${host}-${process.pid}`;
}

/**
 * Generate at most one pack per IST date. Stores in Firestore; skips if already ready.
 * @returns {{ ok: boolean, skipped?: boolean, reason?: string, nodeCount?: number }}
 */
export async function ensureFeaturedPackForDate(dateKey, { force = false } = {}) {
  const row = getFeaturedCatalogRow(dateKey);
  if (!row) {
    return { ok: false, skipped: true, reason: 'no_catalog' };
  }

  if (!force) {
    try {
      const existing = await loadFeaturedPackFromFirestore(dateKey);
      if (existing) {
        setFeaturedPackCache(dateKey, existing);
        return { ok: true, skipped: true, reason: 'exists', nodeCount: existing.nodeCount };
      }
    } catch (err) {
      if (isFeaturedFirestoreCanonical()) {
        throw err;
      }
      console.warn('[featured] Firestore check failed (dev):', err?.message || err);
    }
  }

  if (!force) {
    const claim = await tryClaimFeaturedGeneration(dateKey, {
      leaseHolder: generationLeaseHolder(),
    });
    if (!claim.claimed) {
      return { ok: false, skipped: true, reason: claim.reason };
    }
  }

  console.log(`[featured] Generating pack for ${dateKey}: ${row.title}`);
  try {
    const { snap, explorationPathIds, nodeCount } = await generateFeaturedPackFromTopic(row.topic);
    const saved = await writeFeaturedPack(dateKey, row, snap, explorationPathIds);
    setFeaturedPackCache(dateKey, saved);
    console.log(
      `[featured] Saved to Firestore — ${dateKey}, ${nodeCount} nodes, ${snap.explanationCache.size} explains`,
    );
    return { ok: true, skipped: false, nodeCount };
  } catch (err) {
    await markFeaturedGenerationFailed(dateKey, err);
    throw err;
  }
}

let ensureInFlight = null;

function runEnsureToday() {
  if (ensureInFlight) return ensureInFlight;

  const dateKey = getFeaturedDateKey();
  ensureInFlight = ensureFeaturedPackForDate(dateKey)
    .then((result) => {
      if (result.skipped && result.reason === 'exists') {
        console.log(`[featured] Pack already ready for ${dateKey} (Firestore)`);
        if (!isFeaturedCacheReadyForToday()) {
          warmFeaturedPackCache(dateKey).catch(() => {});
        }
      } else if (result.skipped) {
        console.log(`[featured] Ensure skipped for ${dateKey}: ${result.reason}`);
      }
      return result;
    })
    .catch((err) => {
      console.error('[featured] Ensure failed:', err?.message || err);
    })
    .finally(() => {
      ensureInFlight = null;
    });

  return ensureInFlight;
}

/**
 * On server start + periodic check: create today's pack once if missing.
 * Safe with multiple Cloud Run instances (Firestore lease).
 */
export function startFeaturedDailyGeneration() {
  if (!featuredAutoGenerateEnabled()) {
    console.log(
      '[featured] Auto-generation disabled (set FEATURED_AUTO_GENERATE=1 to enable in dev)',
    );
    return;
  }

  runEnsureToday();

  const timer = setInterval(() => {
    console.log('[featured] Scheduled ensure for today (IST)');
    runEnsureToday();
  }, CHECK_INTERVAL_MS);

  timer.unref();
  console.log(
    `[featured] Auto-generation enabled — ensure today every ${CHECK_INTERVAL_MS / 60000} min (IST day key)`,
  );
}