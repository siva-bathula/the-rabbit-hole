/** First day featured explorations are available (IST calendar). */
export const FEATURED_FIRST_DATE_KEY = '2026-12-10';

export function compareFeaturedDateKeys(a, b) {
  return String(a).localeCompare(String(b));
}

export function isFeaturedDateKeyInArchiveRange(dateKey, todayKey = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) return false;
  if (compareFeaturedDateKeys(dateKey, FEATURED_FIRST_DATE_KEY) < 0) return false;
  if (todayKey && compareFeaturedDateKeys(dateKey, todayKey) > 0) return false;
  return true;
}