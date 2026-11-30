export function adsenseClientId() {
  return String(import.meta.env.VITE_ADSENSE_CLIENT ?? '').trim();
}

export function adsenseHomeSlot() {
  return String(import.meta.env.VITE_ADSENSE_SLOT_HOME ?? '').trim();
}

export function adsenseExplainSlot() {
  return String(import.meta.env.VITE_ADSENSE_SLOT_EXPLAIN ?? '').trim();
}

export function isAdSenseHomeEnabled() {
  return Boolean(adsenseClientId() && adsenseHomeSlot());
}

export function isAdSenseExplainEnabled() {
  return Boolean(adsenseClientId() && adsenseExplainSlot());
}

/** Request fill for the most recently mounted `ins.adsbygoogle` in the tree (call after mount). */
export function pushAdSense() {
  if (typeof window === 'undefined') return;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch (e) {
    console.warn('[adsense] push failed', e);
  }
}