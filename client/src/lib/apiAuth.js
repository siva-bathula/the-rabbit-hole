import { getOrCreateGuestId } from './guestId.js';

export const SIGN_IN_REQUIRED_CODE = 'sign_in_required';

const USAGE_STORAGE_KEY = 'rh-guest-usage';
const DEFAULT_GUEST_LIMIT = 10;

const GATED_API_PATH =
  /^\/api\/(explore|expand(?:\/|$)|explain|deepen|quiz|followup|recap|compare)(?:\/|$)/;

/** @type {() => Promise<string | null>} */
let idTokenProvider = async () => null;

/** @param {() => Promise<string | null>} fn */
export function registerIdTokenProvider(fn) {
  idTokenProvider = fn;
}

/** @type {(snap: { used: number, limit: number, signedIn?: boolean }) => void} */
let usageListener = () => {};

export function onGuestUsageChange(listener) {
  usageListener = listener;
}

/** @type {(detail?: { used?: number, limit?: number }) => void} */
let signInRequiredListener = () => {};

export function onSignInRequired(listener) {
  signInRequiredListener = listener;
}

/** @type {() => boolean} */
let guestQuotaIsExhausted = () => false;

/** @type {() => boolean} Firebase session may still be restoring after a full reload. */
let authSessionPending = () => false;

/** @param {() => boolean} isExhausted */
export function registerGuestQuotaGuards({ isExhausted, isAuthPending }) {
  guestQuotaIsExhausted = typeof isExhausted === 'function' ? isExhausted : () => false;
  authSessionPending = typeof isAuthPending === 'function' ? isAuthPending : () => false;
}

export function currentGuestUsageTotals() {
  const persisted = loadPersistedGuestUsage();
  return {
    used: persisted?.used ?? 0,
    limit: persisted?.limit ?? DEFAULT_GUEST_LIMIT,
  };
}

/** Fail fast before Turnstile/session work when guest quota is exhausted. */
export async function assertGuestMayUseAi() {
  if (typeof window === 'undefined') return;
  if (await idTokenProvider()) return;
  if (!guestQuotaIsExhausted()) return;
  const { used, limit } = currentGuestUsageTotals();
  await notifySignInRequiredFromServer({ used, limit });
  const err = new Error(
    'You’ve used your free previews. Sign in with Google or Facebook to keep exploring.',
  );
  err.code = SIGN_IN_REQUIRED_CODE;
  throw err;
}

/** Stop gated AI fetches for signed-out users at quota (before network). */
export async function blockGuestAiFetchIfNeeded(url) {
  if (typeof window === 'undefined') return null;
  let path = '';
  try {
    path = new URL(url, window.location.origin).pathname;
  } catch {
    return null;
  }
  if (!isGatedAiApiPath(path)) return null;
  if (await idTokenProvider()) return null;
  if (!guestQuotaIsExhausted()) return null;

  const { used, limit } = currentGuestUsageTotals();
  void notifySignInRequiredFromServer({ used, limit });
  return new Response(
    JSON.stringify({
      error:
        'You’ve used your free previews. Sign in with Google or Facebook to keep exploring.',
      code: SIGN_IN_REQUIRED_CODE,
      used,
      limit,
    }),
    { status: 403, headers: { 'Content-Type': 'application/json' } },
  );
}

export function notifySignInRequired(detail = {}) {
  if (typeof detail.used === 'number') {
    publishGuestUsage(detail.used, detail.limit);
  }
  signInRequiredListener(detail);
}

/** Avoid reopening the sign-in gate when the browser is signed in but the server rejected the token. */
export async function notifySignInRequiredFromServer(detail = {}) {
  if (authSessionPending()) return false;
  if (await idTokenProvider()) {
    console.warn(
      '[auth] Server returned sign_in_required while you are signed in. The API host is not accepting your Firebase ID token (local dev: run `gcloud auth application-default login` and set GCLOUD_PROJECT=therabbithole-491011 in server/.env, then restart the server).',
    );
    return false;
  }
  notifySignInRequired(detail);
  return true;
}

export function clearPersistedGuestUsage() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(USAGE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadPersistedGuestUsage() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.used !== 'number') return null;
    return {
      used: Math.max(0, parsed.used),
      limit: Number(parsed.limit) > 0 ? Number(parsed.limit) : 10,
    };
  } catch {
    return null;
  }
}

export function isGatedAiApiPath(pathname) {
  return GATED_API_PATH.test(String(pathname || ''));
}

/** When the server omits usage metadata, still tick the UI for successful gated calls. */
export async function bumpLocalGuestUsageIfNeeded(url, res) {
  if (!res?.ok || typeof window === 'undefined') return;
  if (guestQuotaIsExhausted()) return;
  let path = '';
  try {
    path = new URL(url, window.location.origin).pathname;
  } catch {
    return;
  }
  if (!isGatedAiApiPath(path)) return;
  if (res.headers.get('X-RH-Guest-Usage') != null) return;
  const token = await idTokenProvider();
  if (token) return;
  const persisted = loadPersistedGuestUsage();
  const limit = persisted?.limit ?? DEFAULT_GUEST_LIMIT;
  const nextUsed = Math.min(limit, (persisted?.used ?? 0) + 1);
  publishGuestUsage(nextUsed, limit);
}

export function publishGuestUsage(used, limit) {
  const usedN = Math.max(0, Number(used) || 0);
  const limitN = Number(limit) > 0 ? Number(limit) : DEFAULT_GUEST_LIMIT;
  try {
    window.localStorage?.setItem(
      USAGE_STORAGE_KEY,
      JSON.stringify({ used: usedN, limit: limitN }),
    );
  } catch {
    /* ignore */
  }
  usageListener({ used: usedN, limit: limitN, signedIn: false });
}

/** Read `rhGuestUsage` (or sign-in gate fields) from API JSON bodies. */
export function applyGuestUsageFromApiPayload(data) {
  if (!data || typeof data !== 'object') return;
  if (data.rhGuestUsage && typeof data.rhGuestUsage.used === 'number') {
    publishGuestUsage(data.rhGuestUsage.used, data.rhGuestUsage.limit);
    return;
  }
  if (data.code === SIGN_IN_REQUIRED_CODE && typeof data.used === 'number') {
    publishGuestUsage(data.used, data.limit);
  }
}

export async function rhApiHeaders(extra = {}) {
  const headers = { ...extra };
  const guestId = getOrCreateGuestId();
  if (guestId) headers['X-RH-Guest-Id'] = guestId;
  const token = await idTokenProvider();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function captureGuestUsageFromResponse(res) {
  if (await idTokenProvider()) return;
  const used = res.headers.get('X-RH-Guest-Usage');
  const limit = res.headers.get('X-RH-Guest-Limit');
  if (used == null || limit == null) return;
  const usedN = Number(used);
  const limitN = Number(limit);
  if (!Number.isFinite(usedN) || !Number.isFinite(limitN)) return;
  publishGuestUsage(usedN, limitN);
}

/**
 * @param {{ guestOnly?: boolean }} [opts] — guestOnly: omit Bearer (use after sign-out so quota is not reported as signed-in).
 */
export async function fetchAuthUsage(opts = {}) {
  const headers = { Accept: 'application/json' };
  const guestId = getOrCreateGuestId();
  if (guestId) headers['X-RH-Guest-Id'] = guestId;
  if (!opts.guestOnly) {
    const token = await idTokenProvider();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch('/api/auth/usage', { headers, cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  if (data.signedIn) {
    usageListener({ used: 0, limit: data.limit ?? 10, signedIn: true });
    return data;
  }
  const persisted = loadPersistedGuestUsage();
  const serverUsed = typeof data.used === 'number' ? data.used : 0;
  const used = Math.max(serverUsed, persisted?.used ?? 0);
  const limit = data.limit ?? persisted?.limit ?? 10;
  publishGuestUsage(used, limit);
  return { ...data, used };
}