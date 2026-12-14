/**
 * Learn guide links use /?topic=… — capture once before React (StrictMode runs effects twice).
 */
let capturedTopic = null;
let captureDone = false;
let exploreClaimed = false;

export function captureLearnTopicFromUrl() {
  if (captureDone) return capturedTopic || '';
  captureDone = true;
  if (typeof window === 'undefined') {
    capturedTopic = '';
    return '';
  }
  const params = new URLSearchParams(window.location.search);
  const t = (params.get('topic') || params.get('q') || '').trim();
  if (t) {
    capturedTopic = t;
    window.history.replaceState({}, '', window.location.pathname || '/');
    return t;
  }
  capturedTopic = '';
  return '';
}

/** @returns {string} topic to explore, or '' if none / already claimed */
export function claimLearnTopicForExplore() {
  const t = capturedTopic ?? captureLearnTopicFromUrl();
  if (!t || exploreClaimed) return '';
  exploreClaimed = true;
  return t;
}

/** True on StrictMode’s second mount while the first mount is exploring. */
export function learnTopicExploreInProgress() {
  if (!exploreClaimed) return false;
  const t = capturedTopic ?? captureLearnTopicFromUrl();
  return Boolean(t);
}

export function releaseLearnTopicExploreClaim() {
  exploreClaimed = false;
  capturedTopic = '';
}