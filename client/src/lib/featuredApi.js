/**
 * Daily featured exploration (IST) — full snapshot on home load.
 */

import { apiErrorFromPayload } from './apiErrors.js';
import { getIstDateKey } from './featuredConstants.js';

let calendarMetaCache = null;
let calendarMetaCacheIstDay = null;

export async function fetchFeaturedToday() {
  const res = await fetch('/api/featured/today', { credentials: 'same-origin' });
  const data = await res.json();
  if (!res.ok) {
    throw apiErrorFromPayload(data, 'Failed to load featured exploration', res.status);
  }
  return data;
}

export function getCachedFeaturedCalendarMeta() {
  const istDay = getIstDateKey();
  if (calendarMetaCache && calendarMetaCacheIstDay === istDay) {
    return calendarMetaCache;
  }
  return null;
}

export async function fetchFeaturedCalendarMeta() {
  const istDay = getIstDateKey();
  if (calendarMetaCache && calendarMetaCacheIstDay === istDay) {
    return calendarMetaCache;
  }
  const res = await fetch('/api/featured/calendar', { credentials: 'same-origin' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to load calendar');
  }
  calendarMetaCache = data;
  calendarMetaCacheIstDay = istDay;
  return data;
}

const calendarMonthTopicsCache = new Map();

/** @returns {Promise<Record<string, { title: string, topic: string }>>} */
export async function fetchFeaturedCalendarMonthTopics(year, month) {
  const key = `${year}-${month}`;
  if (calendarMonthTopicsCache.has(key)) {
    return calendarMonthTopicsCache.get(key);
  }
  const res = await fetch(
    `/api/featured/calendar/month?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`,
    { credentials: 'same-origin' },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to load calendar topics');
  }
  const topics = data.topics || {};
  calendarMonthTopicsCache.set(key, topics);
  return topics;
}

/** Past date — always hits server (Firestore on demand; not container cache). */
export async function fetchFeaturedArchive(dateKey) {
  const res = await fetch(`/api/featured/archive/${encodeURIComponent(dateKey)}`, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) {
    const err = apiErrorFromPayload(data, 'Failed to load exploration', res.status);
    err.payload = data;
    throw err;
  }
  return data;
}