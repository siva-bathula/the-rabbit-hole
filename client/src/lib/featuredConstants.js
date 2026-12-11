export const FEATURED_FIRST_DATE_KEY = '2026-12-10';

export function getIstDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isFeaturedArchivePath(pathname = '') {
  return /^\/featured\/?$/.test(pathname);
}