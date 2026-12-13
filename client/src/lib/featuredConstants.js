export const FEATURED_FIRST_DATE_KEY = '2026-12-10';

export function getIstDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

const FEATURED_DAY_PATH_RE = /^\/featured\/(\d{4}-\d{2}-\d{2})\/?$/;

/** @returns {{ mode: 'archive' } | { mode: 'day', dateKey: string } | null} */
export function parseFeaturedPathname(pathname = '') {
  if (/^\/featured\/?$/.test(pathname)) return { mode: 'archive' };
  const m = pathname.match(FEATURED_DAY_PATH_RE);
  if (m) return { mode: 'day', dateKey: m[1] };
  return null;
}

export function isFeaturedArchivePath(pathname = '') {
  return parseFeaturedPathname(pathname) !== null;
}