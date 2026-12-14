/** Bump when toolbar / mandatory tour content changes so returning users see the walkthrough again. */
export const GUIDED_TOUR_VERSION = 2;

const STORAGE_KEY = `rabbit-hole-guided-tour-completed-v${GUIDED_TOUR_VERSION}`;

/** Delay on home before the pre-tour overlay. */
export const GUIDED_TOUR_AUTO_START_MS = 5000;

/** Full-screen “tour starting” overlay before the sample map opens. */
export const GUIDED_TOUR_PREFLIGHT_MS = 3000;

export function isGuidedTourCompleted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGuidedTourCompleted() {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    /* quota / private mode */
  }
}