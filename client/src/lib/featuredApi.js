/**
 * Daily featured exploration (IST) — full snapshot on home load.
 */

export async function fetchFeaturedToday() {
  const res = await fetch('/api/featured/today', { credentials: 'same-origin' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to load featured exploration');
  }
  return data;
}