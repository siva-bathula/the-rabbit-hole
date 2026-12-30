import { Timestamp, FieldValue } from '@google-cloud/firestore';
import { getSharedFirestore } from './firestoreClient.js';
const GUEST_USAGE_COLLECTION = 'guest_free_usage';

/** @type {Map<string, number>} */
const memoryCounts = new Map();
let memoryMode = String(process.env.GUEST_USAGE_STORE ?? '').trim().toLowerCase() === 'memory';
let memoryWarned = false;

function preferMemory(err) {
  if (memoryMode) return true;
  if (!err) return false;
  memoryMode = true;
  if (!memoryWarned) {
    memoryWarned = true;
    console.warn(
      '[guest-usage] Firestore unavailable — using in-memory guest counters for this process (%s)',
      err?.message || err,
    );
  }
  return true;
}

export async function readQuotaUsageCount(storageKey) {
  if (memoryMode) {
    return { used: memoryCounts.get(storageKey) || 0 };
  }
  try {
    const firestore = getSharedFirestore();
    const snap = await firestore.collection(GUEST_USAGE_COLLECTION).doc(storageKey).get();
    if (!snap.exists) return { used: 0 };
    const count = snap.data()?.count;
    return { used: Number.isFinite(count) ? Math.max(0, count) : 0 };
  } catch (err) {
    if (!preferMemory(err)) throw err;
    return { used: memoryCounts.get(storageKey) || 0 };
  }
}

/** @returns {Promise<{ ok: boolean, used: number }>} */
export async function reserveQuotaUsageSlot(storageKey, limit) {
  if (memoryMode) {
    const prev = memoryCounts.get(storageKey) || 0;
    if (prev >= limit) return { ok: false, used: prev };
    const next = prev + 1;
    memoryCounts.set(storageKey, next);
    return { ok: true, used: next };
  }

  try {
    const firestore = getSharedFirestore();
    const ref = firestore.collection(GUEST_USAGE_COLLECTION).doc(storageKey);
    return await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const prev = snap.exists ? Number(snap.data()?.count) || 0 : 0;
      if (prev >= limit) return { ok: false, used: prev };
      const next = prev + 1;
      tx.set(ref, { count: next, updatedAt: Timestamp.now() }, { merge: true });
      return { ok: true, used: next };
    });
  } catch (err) {
    if (!preferMemory(err)) throw err;
    return reserveQuotaUsageSlot(storageKey, limit);
  }
}

export async function releaseQuotaUsageSlot(storageKey) {
  if (memoryMode) {
    const prev = memoryCounts.get(storageKey) || 0;
    if (prev > 0) memoryCounts.set(storageKey, prev - 1);
    return;
  }
  try {
    const firestore = getSharedFirestore();
    const ref = firestore.collection(GUEST_USAGE_COLLECTION).doc(storageKey);
    await ref.set(
      { count: FieldValue.increment(-1), updatedAt: Timestamp.now() },
      { merge: true },
    );
  } catch (err) {
    if (!preferMemory(err)) return;
    const prev = memoryCounts.get(storageKey) || 0;
    if (prev > 0) memoryCounts.set(storageKey, prev - 1);
  }
}

// Back-compat aliases for any external imports
export const readGuestUsageCount = readQuotaUsageCount;
export const reserveGuestUsageSlot = reserveQuotaUsageSlot;
export const releaseGuestUsageSlot = releaseQuotaUsageSlot;