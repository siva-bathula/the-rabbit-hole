/** Stable 8-char ids for ?share= links (keep algorithm in sync with client/src/lib/featuredShareId.js). */
const SHARE_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export const FEATURED_SAMPLE_SHARE_DATE_KEY = '__sample__';

function fnv1a(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function featuredShareIdForDateKey(dateKey) {
  const seed = `rabbit-hole-featured-v1:${String(dateKey || '').trim()}`;
  let x = fnv1a(seed);
  let id = '';
  for (let i = 0; i < 8; i++) {
    id += SHARE_CHARS[x % 36];
    x = Math.imul(x, 2654435761) >>> 0;
  }
  return id;
}