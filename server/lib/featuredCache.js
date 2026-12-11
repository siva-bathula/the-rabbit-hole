import { getFeaturedDateKey } from './featuredIstDate.js';
import { loadFeaturedPackForDate } from './featuredStore.js';

/** In-process cache for the IST “today” pack (filled once per day per container). */
let todaySlot = { dateKey: null, pack: null, loaded: false };

/** Optional ?date= previews — at most one Firestore read per date per process. */
const previewByDate = new Map();

const RETRY_WARM_MS = 30 * 60 * 1000;

function isTodayDateKey(dateKey) {
  return dateKey === getFeaturedDateKey();
}

export function isFeaturedCacheReadyForToday() {
  const dateKey = getFeaturedDateKey();
  return todaySlot.dateKey === dateKey && todaySlot.loaded && todaySlot.pack != null;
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

/** Drop in-memory today slot when the IST calendar day changes. */
export function resetTodayFeaturedCacheIfDayChanged() {
  const dateKey = getFeaturedDateKey();
  if (todaySlot.dateKey !== dateKey) {
    todaySlot = { dateKey, pack: null, loaded: false };
  }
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
 * Boot + periodic re-read from Firestore. Calls `onTodayMissing(dateKey)` when today has no pack.
 * @param {(dateKey: string) => void} [onTodayMissing]
 */
export function startFeaturedPackCache(onTodayMissing) {
  const tick = async () => {
    const dateKey = getFeaturedDateKey();
    try {
      const pack = await warmFeaturedPackCache(dateKey);
      if (!pack && onTodayMissing) onTodayMissing(dateKey);
    } catch (err) {
      console.warn('[featured] Cache warm failed:', err?.message || err);
      if (todaySlot.dateKey !== dateKey || !todaySlot.loaded) {
        todaySlot = { dateKey, pack: null, loaded: true };
      }
      if (onTodayMissing) onTodayMissing(dateKey);
    }
  };

  tick();

  const timer = setInterval(() => {
    const dateKey = getFeaturedDateKey();
    const dayRolled = todaySlot.dateKey !== dateKey;
    const stillMissing = todaySlot.loaded && todaySlot.pack == null;
    if (dayRolled || !todaySlot.loaded || stillMissing) {
      tick();
    }
  }, RETRY_WARM_MS);

  timer.unref();
  console.log(
    '[featured] In-memory cache — load from Firestore on start; retry warm while today pack missing',
  );
}