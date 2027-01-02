const STORAGE_KEY = 'rh-guest-id';

function randomUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Stable anonymous id sent as X-RH-Guest-Id for server-side free-tier counting. */
export function getOrCreateGuestId() {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing?.trim()) return existing.trim();
    const id = randomUuid();
    window.localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    return randomUuid();
  }
}