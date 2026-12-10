import { getFeaturedDateKey } from './featuredIstDate.js';
import { loadFeaturedPackForDate } from './featuredStore.js';

/** In-process cache for the IST “today” pack (filled once per day per container). */
let todaySlot = { dateKey: null, pack: null, loaded: false };

/** Optional ?date= previews — at most one Firestore read per date per process. */
const previewByDate = new Map();

const DAY_CHECK_MS = 30 * 60 * 1000;

function isTodayDateKey(dateKey) {
  return dateKey === getFeaturedDateKey();
}

export function isFeaturedCacheReadyForToday() {
  const dateKey = getFeaturedDateKey();
  return todaySlot.dateKey === dateKey && todaySlot.loaded;
}

/**
 * @returns {object | null | undefined} pack, null if known-missing, undefined if not loaded
 */
export function getCachedFeaturedPack(dateKey) {
  if (isTodayDateKey(dateKey)) {
    if (todaySlot.dateKey !== dateKey || !todaySlot.loaded) return undefined;
    return todaySlot.pack;
  }
  if (!previewByDate.has(dateKey)) return undefined;
  return previewByDate.get(dateKey);
}

export function setFeaturedPackCache(dateKey, pack) {
  if (isTodayDateKey(dateKey)) {
    todaySlot = { dateKey, pack: pack ?? null, loaded: true };
    return;
  }
  previewByDate.set(dateKey, pack ?? null);
}

/** Single Firestore (or dev local) read — not used on hot request paths after warm. */
export async function warmFeaturedPackCache(dateKey) {
  const pack = await loadFeaturedPackForDate(dateKey);
  setFeaturedPackCache(dateKey, pack);
  const nodes = pack?.nodeCount ?? pack?.snapshot?.graphData?.nodes?.length;
  console.log(
    `[featured] Cache warm ${dateKey} — ${pack ? `ready (${nodes ?? '?'} nodes, ${pack.source})` : 'no pack'}`,
  );
  return pack;
}

/**
 * Load today's pack into memory on boot; refresh when the IST calendar day changes.
 */
export function startFeaturedPackCache() {
  const tick = () =>
    warmFeaturedPackCache(getFeaturedDateKey()).catch((err) => {
      console.warn('[featured] Cache warm failed:', err?.message || err);
      const dateKey = getFeaturedDateKey();
      if (todaySlot.dateKey !== dateKey || !todaySlot.loaded) {
        todaySlot = { dateKey, pack: null, loaded: true };
      }
    });

  tick();

  const timer = setInterval(() => {
    const dateKey = getFeaturedDateKey();
    const dayRolled = todaySlot.dateKey !== dateKey;
    const stillMissing = todaySlot.loaded && todaySlot.pack == null;
    if (dayRolled || !todaySlot.loaded || stillMissing) {
      tick();
    }
  }, DAY_CHECK_MS);

  timer.unref();
  console.log('[featured] In-memory cache enabled — today loaded on start / IST day rollover');
}