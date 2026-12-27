/** Bump when toolbar / mandatory tour content changes so returning users see the walkthrough again. */
export const GUIDED_TOUR_VERSION = 2;

/** When false, skip first-run gate, auto-start countdown, and exploration lock (re-enable later). */
export const MANDATORY_TOUR_ENABLED = false;

const STORAGE_KEY = `rabbit-hole-guided-tour-completed-v${GUIDED_TOUR_VERSION}`;
const SESSION_KEY = `rabbit-hole-guided-tour-session-v${GUIDED_TOUR_VERSION}`;
const COOKIE_NAME = `rh_guided_tour_v${GUIDED_TOUR_VERSION}`;

/** Delay on home before the pre-tour overlay. */
export const GUIDED_TOUR_AUTO_START_MS = 5000;

/** Full-screen “tour starting” overlay before the sample map opens. */
export const GUIDED_TOUR_PREFLIGHT_MS = 3000;

function readLocalFlag() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readSessionFlag() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function readCookieFlag() {
  try {
    if (typeof document === 'undefined') return false;
    return document.cookie.split(';').some((c) => c.trim().startsWith(`${COOKIE_NAME}=1`));
  } catch {
    return false;
  }
}

function writeCookieFlag() {
  try {
    if (typeof document === 'undefined') return false;
    const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE_NAME}=1; path=/; max-age=31536000; SameSite=Lax${secure}`;
    return readCookieFlag();
  } catch {
    return false;
  }
}

export function isGuidedTourCompleted() {
  if (!MANDATORY_TOUR_ENABLED) return true;
  return readLocalFlag() || readCookieFlag() || readSessionFlag();
}

/** True if we could not verify any durable store after marking complete (Brave / strict shields). */
export function tourCompletionPersistenceVerified() {
  return readLocalFlag() || readCookieFlag();
}

/**
 * @returns {boolean} whether a read-back thinks completion was stored for a future visit
 */
export function markGuidedTourCompleted() {
  let durable = false;
  try {
    localStorage.setItem(STORAGE_KEY, '1');
    durable = readLocalFlag();
  } catch {
    /* quota / blocked storage */
  }
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    /* ignore */
  }
  if (!durable) {
    durable = writeCookieFlag();
  }
  return durable || readSessionFlag();
}