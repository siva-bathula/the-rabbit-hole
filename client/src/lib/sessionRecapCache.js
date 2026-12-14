const STORAGE_PREFIX = 'rabbit-hole-session-recap-v1:';
const MAX_STORED = 6;

/** @type {Map<string, object>} */
const memory = new Map();

export function recapCacheKey(request) {
  if (!request?.topic || !request?.steps?.length) return '';
  const stepSig = request.steps
    .map((s) => `${s.order}:${String(s.label || '').trim()}`)
    .join('|');
  return `${String(request.topic).trim()}::${stepSig}`.slice(0, 480);
}

function diskKey(key) {
  try {
    return STORAGE_PREFIX + btoa(unescape(encodeURIComponent(key))).slice(0, 180);
  } catch {
    return STORAGE_PREFIX + key.slice(0, 120);
  }
}

export function loadCachedSessionRecap(key) {
  if (!key) return null;
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = sessionStorage.getItem(diskKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.recap && parsed.key === key) {
      memory.set(key, parsed.recap);
      return parsed.recap;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function saveCachedSessionRecap(key, recap) {
  if (!key || !recap) return;
  memory.set(key, recap);
  try {
    sessionStorage.setItem(diskKey(key), JSON.stringify({ key, recap, savedAt: Date.now() }));
    pruneSessionRecapStorage();
  } catch {
    /* quota */
  }
}

function pruneSessionRecapStorage() {
  try {
    const keys = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(STORAGE_PREFIX)) keys.push(k);
    }
    if (keys.length <= MAX_STORED) return;
    keys
      .map((k) => {
        let savedAt = 0;
        try {
          savedAt = JSON.parse(sessionStorage.getItem(k) || '{}').savedAt || 0;
        } catch {
          /* ignore */
        }
        return { k, savedAt };
      })
      .sort((a, b) => a.savedAt - b.savedAt)
      .slice(0, keys.length - MAX_STORED)
      .forEach(({ k }) => sessionStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export function clearSessionRecapCacheForTopic(topic) {
  const prefix = String(topic || '').trim();
  if (!prefix) return;
  for (const k of [...memory.keys()]) {
    if (k.startsWith(`${prefix}::`)) memory.delete(k);
  }
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = sessionStorage.key(i);
      if (!k?.startsWith(STORAGE_PREFIX)) continue;
      const raw = sessionStorage.getItem(k);
      const parsed = JSON.parse(raw || '{}');
      if (String(parsed.key || '').startsWith(`${prefix}::`)) sessionStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}