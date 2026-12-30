import { resolveClientIp } from './clientIp.js';
import { verifyFirebaseIdToken } from './firebaseAdmin.js';
import {
  readQuotaUsageCount,
  releaseQuotaUsageSlot,
  reserveQuotaUsageSlot,
} from './guestUsageStore.js';

export const GUEST_USAGE_COLLECTION = 'guest_free_usage';

export { readQuotaUsageCount, releaseQuotaUsageSlot, reserveQuotaUsageSlot };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isGuestUsageGateEnabled() {
  const v = String(process.env.GUEST_USAGE_GATE_ENABLED ?? '').trim();
  if (v && /^(0|false|no|off)$/i.test(v)) return false;
  return true;
}

export function guestFreeUsageLimit() {
  const n = parseInt(String(process.env.GUEST_FREE_USAGE_LIMIT ?? '10'), 10);
  return Number.isFinite(n) && n > 0 ? n : 10;
}

/** @param {string | undefined} raw */
export function normalizeGuestId(raw) {
  const id = String(raw || '').trim().toLowerCase();
  if (!UUID_RE.test(id)) return null;
  return id;
}

function bearerToken(req) {
  const h = req.get('Authorization') || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1].trim() : '';
}

function isQuotaIpEnforcementDisabled() {
  const v = String(process.env.GUEST_QUOTA_BY_IP ?? '').trim();
  if (v && /^(0|false|no|off)$/i.test(v)) return true;
  return false;
}

/** Loopback / missing IP — count per browser guest id instead (local preview). */
export function shouldUseIpQuotaKey(ip) {
  if (isQuotaIpEnforcementDisabled()) return false;
  if (!ip) return false;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return false;
  return true;
}

export function quotaDocIdForIp(ip) {
  return `ip:${String(ip).replace(/\//g, '_')}`;
}

export function quotaDocIdForGuest(guestId) {
  return `guest:${guestId}`;
}

/**
 * Storage key for anonymous free-tier counting.
 * Production visitors: client IP (incognito shares the same bucket).
 * Localhost: browser guest id from X-RH-Guest-Id.
 * @returns {{ storageKey: string, basis: 'ip' | 'guest' } | null}
 */
export function resolveAnonymousQuotaKey(req, guestId) {
  const ip = resolveClientIp(req);
  if (shouldUseIpQuotaKey(ip)) {
    return { storageKey: quotaDocIdForIp(ip), basis: 'ip' };
  }
  if (!guestId) return null;
  return { storageKey: quotaDocIdForGuest(guestId), basis: 'guest' };
}

/**
 * @returns {Promise<import('firebase-admin/auth').DecodedIdToken | null>}
 */
export async function resolveSignedInUser(req) {
  return verifyFirebaseIdToken(bearerToken(req));
}

export async function getQuotaUsageCount(storageKey) {
  return readQuotaUsageCount(storageKey);
}

export { releaseQuotaUsageSlot as releaseGuestUsageSlot };
export { reserveQuotaUsageSlot as reserveGuestUsageSlot };

export function setGuestUsageHeaders(res, used, limit, basis = 'guest') {
  res.setHeader('X-RH-Guest-Usage', String(used));
  res.setHeader('X-RH-Guest-Limit', String(limit));
  res.setHeader('X-RH-Guest-Quota-Basis', basis);
}