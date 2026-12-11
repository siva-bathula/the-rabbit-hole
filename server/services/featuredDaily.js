import {
  getFeaturedDateKey,
  isFeaturedFirestoreCanonical,
  msUntilNextIstTime,
  featuredIstMidnightSchedule,
} from '../lib/featuredIstDate.js';
import { getFeaturedCatalogRow } from '../lib/featuredCatalog.js';
import {
  loadFeaturedPackFromFirestore,
  tryClaimFeaturedGeneration,
  markFeaturedGenerationFailed,
  writeFeaturedPack,
} from '../lib/featuredStore.js';
import { generateFeaturedPackFromTopic } from './featuredGenerator.js';
import {
  getCachedFeaturedPack,
  setFeaturedPackCache,
  warmFeaturedPackCache,
  startFeaturedPackCache,
  resetTodayFeaturedCacheIfDayChanged,
} from '../lib/featuredCache.js';

/** Off only when FEATURED_AUTO_GENERATE=0. Production defaults on (no cron). */
export function isFeaturedGenerationEnabled() {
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
 * Read Firestore → if missing, claim lease → generate once → write Firestore.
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

const ensureInFlightByDate = new Map();

function logEnsureResult(dateKey, result) {
  if (!result) return;
  if (result.skipped && result.reason === 'exists') {
    console.log(`[featured] Pack ready in Firestore for ${dateKey}`);
  } else if (result.skipped && result.reason === 'generating') {
    console.log(`[featured] Another instance is generating ${dateKey}`);
  } else if (result.skipped) {
    console.log(`[featured] Ensure skipped for ${dateKey}: ${result.reason}`);
  } else if (!result.skipped) {
    console.log(`[featured] Generated pack for ${dateKey} (${result.nodeCount} nodes)`);
  }
}

/**
 * If today's pack is not in memory / Firestore, start background ensure (Firestore lock).
 */
export function requestFeaturedPackIfMissing(dateKey) {
  if (!isFeaturedGenerationEnabled()) return null;
  if (dateKey !== getFeaturedDateKey()) return null;

  resetTodayFeaturedCacheIfDayChanged();
  const cached = getCachedFeaturedPack(dateKey);
  if (cached) return null;

  if (ensureInFlightByDate.has(dateKey)) {
    return ensureInFlightByDate.get(dateKey);
  }

  const job = ensureFeaturedPackForDate(dateKey)
    .then((result) => {
      logEnsureResult(dateKey, result);
      if (result.skipped && result.reason === 'exists') {
        warmFeaturedPackCache(dateKey).catch(() => {});
      }
      return result;
    })
    .catch((err) => {
      console.error('[featured] Ensure failed:', err?.message || err);
    })
    .finally(() => {
      ensureInFlightByDate.delete(dateKey);
    });

  ensureInFlightByDate.set(dateKey, job);
  return job;
}

/**
 * Proactive ensure (IST new day, health wake, or boot). Does not require home page load.
 */
export async function proactiveFeaturedEnsureForToday() {
  if (!isFeaturedGenerationEnabled()) return;
  const dateKey = getFeaturedDateKey();
  resetTodayFeaturedCacheIfDayChanged();
  const pack = await warmFeaturedPackCache(dateKey);
  if (!pack) requestFeaturedPackIfMissing(dateKey);
}

function scheduleFeaturedIstDailyEnsure() {
  const { hour, minute } = featuredIstMidnightSchedule();

  const arm = () => {
    const ms = msUntilNextIstTime(hour, minute);
    const timer = setTimeout(() => {
      console.log(`[featured] IST scheduled ensure (${hour}:${String(minute).padStart(2, '0')} Asia/Kolkata)`);
      proactiveFeaturedEnsureForToday().catch((err) => {
        console.error('[featured] IST scheduled ensure failed:', err?.message || err);
      });
      arm();
    }, ms);
    timer.unref();
    const mins = Math.round(ms / 60_000);
    console.log(`[featured] Next IST ensure in ~${mins} min (${hour}:${String(minute).padStart(2, '0')} Asia/Kolkata)`);
  };

  arm();
}

/**
 * Container lifecycle: warm cache from Firestore; generate on miss (distributed lock).
 */
export function startFeaturedLifecycle() {
  startFeaturedPackCache((dateKey) => {
    requestFeaturedPackIfMissing(dateKey);
  });

  if (isFeaturedGenerationEnabled()) {
    void proactiveFeaturedEnsureForToday();
    scheduleFeaturedIstDailyEnsure();
    console.log(
      '[featured] Generation enabled — Firestore lock; IST daily ensure + wake via GET /api/health?featuredEnsure=1',
    );
  } else {
    console.log('[featured] On-demand generation off (FEATURED_AUTO_GENERATE=0); use npm run featured:generate');
  }
}

/** @deprecated Use startFeaturedLifecycle */
export function startFeaturedDailyGeneration() {
  startFeaturedLifecycle();
}