import { Timestamp } from '@google-cloud/firestore';
import { getSharedFirestore } from './firestoreClient.js';

export const SEARCH_LOG_COLLECTION = 'search_logs';

export const SEARCH_SOURCES = ['search_bar', 'popular_chip', 'trending_chip'];

const MAX_QUERY_LEN = 500;
const MAX_CHIP_LABEL_LEN = 200;
const MAX_USER_FIELD_LEN = 320;

/**
 * @param {import('firebase-admin/auth').DecodedIdToken | null | undefined} decoded
 */
export function signedInFieldsFromIdToken(decoded) {
  if (!decoded?.uid) return null;
  const email = String(decoded.email || '').trim().slice(0, MAX_USER_FIELD_LEN);
  const name = String(decoded.name || '').trim().slice(0, MAX_USER_FIELD_LEN);
  return {
    uid: decoded.uid,
    email: email || null,
    displayName: name || null,
  };
}

function isExplicitlyDisabled() {
  const v = String(process.env.SEARCH_LOG_ENABLED ?? '').trim();
  if (!v) return false;
  return /^(0|false|no|off)$/i.test(v);
}

export function isSearchLogEnabled() {
  return !isExplicitlyDisabled();
}

/**
 * Append one search-start event (auto id). Fire-and-forget; never throws.
 */
/**
 * @param {{ uid: string, email?: string | null, displayName?: string | null } | null} [signedInUser]
 */
export function recordSearchLog({ query, source, chipLabel = null, signedInUser = null }) {
  if (!isSearchLogEnabled()) return Promise.resolve();

  const q = String(query || '').trim().slice(0, MAX_QUERY_LEN);
  const src = String(source || '').trim();
  if (!q || !SEARCH_SOURCES.includes(src)) return Promise.resolve();

  const chip =
    chipLabel == null || chipLabel === ''
      ? null
      : String(chipLabel).trim().slice(0, MAX_CHIP_LABEL_LEN);

  const userFields = {};
  if (signedInUser?.uid) {
    userFields.signedIn = true;
    userFields.uid = signedInUser.uid;
    if (signedInUser.email) userFields.email = signedInUser.email;
    if (signedInUser.displayName) userFields.displayName = signedInUser.displayName;
  } else {
    userFields.signedIn = false;
  }

  return (async () => {
    const firestore = getSharedFirestore();
    await firestore.collection(SEARCH_LOG_COLLECTION).add({
      query: q,
      source: src,
      chipLabel: chip,
      createdAt: Timestamp.now(),
      ...userFields,
    });
    if (String(process.env.NODE_ENV ?? '').trim() !== 'production') {
      const who =
        signedInUser?.uid
          ? `uid=${signedInUser.uid} email=${signedInUser.email || '(none)'} name=${signedInUser.displayName || '(none)'}`
          : 'guest';
      console.log(
        '[search-log] recorded — %s source=%s chip=%s query=%s',
        who,
        src,
        chip || '(none)',
        q.slice(0, 80),
      );
    }
  })().catch((err) => {
    console.error('[search-log] Firestore write failed:', err?.code || err?.message || err);
  });
}