import {
  guestFreeUsageLimit,
  isGuestUsageGateEnabled,
  normalizeGuestId,
  releaseQuotaUsageSlot,
  resolveAnonymousQuotaKey,
  resolveSignedInUser,
  reserveQuotaUsageSlot,
  getQuotaUsageCount,
  setGuestUsageHeaders,
} from '../lib/guestUsage.js';

function patchJsonWithGuestUsage(res, used, limit, basis) {
  const origJson = res.json.bind(res);
  res.json = function guestUsageJson(body) {
    if (body !== null && typeof body === 'object' && !Array.isArray(body)) {
      return origJson({
        ...body,
        rhGuestUsage: { used, limit, basis },
      });
    }
    return origJson(body);
  };
}

/**
 * Anonymous visitors get a small number of core AI calls (explore, expand, explain, deepen, quiz, follow-up).
 * Signed-in users (Firebase ID token) are unlimited here.
 */
export function createRequireGuestQuota() {
  return async function requireGuestQuota(req, res, next) {
    if (!isGuestUsageGateEnabled()) return next();

    try {
      const user = await resolveSignedInUser(req);
      if (user) {
        req.rhSignedInUid = user.uid;
        return next();
      }

      const limit = guestFreeUsageLimit();
      const guestId = normalizeGuestId(req.get('X-RH-Guest-Id'));
      const quota = resolveAnonymousQuotaKey(req, guestId);
      if (!quota) {
        return res.status(400).json({
          error: 'Missing anonymous session id — refresh the page and try again.',
          code: 'guest_id_required',
        });
      }

      const slot = await reserveQuotaUsageSlot(quota.storageKey, limit);
      if (!slot.ok) {
        setGuestUsageHeaders(res, slot.used, limit, quota.basis);
        return res.status(403).json({
          error: 'You’ve used your free previews. Sign in with Google or Facebook to keep exploring.',
          code: 'sign_in_required',
          used: slot.used,
          limit,
          basis: quota.basis,
        });
      }

      req.rhQuotaStorageKey = quota.storageKey;
      req.rhGuestUsageUsed = slot.used;
      req.rhGuestQuotaBasis = quota.basis;
      setGuestUsageHeaders(res, slot.used, limit, quota.basis);
      patchJsonWithGuestUsage(res, slot.used, limit, quota.basis);

      res.on('finish', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          void releaseQuotaUsageSlot(quota.storageKey);
        }
      });

      return next();
    } catch (err) {
      console.error('[guest-usage] gate error:', err?.message || err);
      return res.status(503).json({ error: 'Could not verify usage limit — try again.' });
    }
  };
}

/** Read-only usage for GET /api/auth/usage (no increment). */
export async function guestUsageSnapshot(req) {
  const limit = guestFreeUsageLimit();
  const user = await resolveSignedInUser(req);
  if (user) {
    return { signedIn: true, used: 0, limit, uid: user.uid };
  }
  const guestId = normalizeGuestId(req.get('X-RH-Guest-Id'));
  const quota = resolveAnonymousQuotaKey(req, guestId);
  if (!quota) {
    return { signedIn: false, used: 0, limit, basis: 'guest' };
  }
  const { used } = await getQuotaUsageCount(quota.storageKey);
  return { signedIn: false, used, limit, basis: quota.basis };
}