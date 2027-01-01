import { Router } from 'express';
import {
  isSearchLogEnabled,
  recordSearchLog,
  SEARCH_SOURCES,
  signedInFieldsFromIdToken,
} from '../lib/searchLog.js';
import { isEndpointMetricsEnabled, recordSearchStart } from '../lib/endpointMetrics.js';
import { resolveSignedInUser } from '../lib/guestUsage.js';
import { getFirebaseAdmin } from '../lib/firebaseAdmin.js';

const router = Router();

async function signedInUserForSearchLog(req) {
  const decoded = await resolveSignedInUser(req);
  const base = signedInFieldsFromIdToken(decoded);
  if (!base) return null;
  if (base.email && base.displayName) return base;
  try {
    const rec = await getFirebaseAdmin().auth().getUser(base.uid);
    return {
      uid: base.uid,
      email: (base.email || rec.email || '').trim().slice(0, 320) || null,
      displayName: (base.displayName || rec.displayName || '').trim().slice(0, 320) || null,
    };
  } catch {
    return base;
  }
}

/** POST /api/search-log — log search-bar or chip search starts (no Turnstile). */
router.post('/', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const query = String(body.query || '').trim();
  const source = String(body.source || '').trim();
  const chipLabel =
    body.chipLabel == null || body.chipLabel === ''
      ? null
      : String(body.chipLabel).trim();

  if (!query) {
    return res.status(400).json({ error: 'query is required' });
  }
  if (!SEARCH_SOURCES.includes(source)) {
    return res.status(400).json({ error: 'invalid source' });
  }

  if (!isSearchLogEnabled() && !isEndpointMetricsEnabled()) {
    return res.status(204).end();
  }

  recordSearchStart();
  if (isSearchLogEnabled()) {
    const signedInUser = await signedInUserForSearchLog(req);
    void recordSearchLog({ query, source, chipLabel, signedInUser });
  }
  return res.status(204).end();
});

export default router;