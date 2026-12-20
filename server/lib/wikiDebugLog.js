/**
 * Wikipedia match + /api/wikipedia diagnostics.
 * Enable: DEBUG_WIKI=1 (or any non-production NODE_ENV unless DEBUG_WIKI=0).
 */
export function isWikiDebug() {
  const flag = String(process.env.DEBUG_WIKI ?? '').trim();
  if (flag === '0' || flag.toLowerCase() === 'false') return false;
  if (flag === '1' || flag.toLowerCase() === 'true') return true;
  return String(process.env.NODE_ENV ?? '').trim() !== 'production';
}

export function wikiDebugLog(label, payload) {
  if (!isWikiDebug()) return;
  if (payload === undefined) {
    console.log(`[wiki-debug] ${label}`);
    return;
  }
  console.log(`[wiki-debug] ${label}`, payload);
}