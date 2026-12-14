/** Extract an 8-char share id from pasted text or URL. */
export function parseShareIdFromText(text) {
  const raw = String(text || '').trim();
  if (/^[a-z0-9]{8}$/.test(raw)) return raw;
  try {
    const url = new URL(raw.includes('://') ? raw : `https://x/?${raw}`);
    const fromQuery = url.searchParams.get('share');
    if (fromQuery && /^[a-z0-9]{8}$/.test(fromQuery)) return fromQuery;
  } catch {
    /* not a URL */
  }
  const m = raw.match(/share=([a-z0-9]{8})/i) || raw.match(/\/([a-z0-9]{8})(?:\?|$)/);
  return m?.[1] || null;
}

export function shareUrlForId(shareId) {
  return `${window.location.origin}/?share=${shareId}`;
}