import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Timestamp } from '@google-cloud/firestore';
import { getSharedFirestore } from './firestoreClient.js';
import { serializeFeaturedSnap } from './featuredPackSerialize.js';
import { isFeaturedFirestoreCanonical } from './featuredIstDate.js';
import { ensureFeaturedSharedGraph } from './featuredSharePublish.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DIR = path.join(__dirname, '../data/featured-packs');
const CALENDAR_COL = 'featured_calendar';
const PACKS_COL = 'featured_packs';
const SCHEMA_VERSION = 1;

/** Stale `generating` lease — featured gen can run many minutes of LLM calls. */
const GENERATION_LEASE_MS = 90 * 60 * 1000;

function ensureLocalDir() {
  if (!fs.existsSync(LOCAL_DIR)) {
    fs.mkdirSync(LOCAL_DIR, { recursive: true });
  }
}

export function localPackPath(dateKey) {
  return path.join(LOCAL_DIR, `${dateKey}.json`);
}

function calendarRef(firestore, dateKey) {
  return firestore.collection(CALENDAR_COL).doc(dateKey);
}

function packRef(firestore, packId) {
  return firestore.collection(PACKS_COL).doc(packId);
}

function packLooksReady(data) {
  return Boolean(data?.snapshot?.graphData?.nodes?.length);
}

/**
 * Load today's pack from Firestore only (canonical for clients in production).
 */
export async function loadFeaturedPackFromFirestore(dateKey) {
  const firestore = getSharedFirestore();
  const cal = await calendarRef(firestore, dateKey).get();
  if (!cal.exists) return null;

  const calData = cal.data();
  if (calData?.status !== 'ready' || !calData?.packId) return null;

  const pack = await packRef(firestore, calData.packId).get();
  if (!pack.exists) return null;

  const data = pack.data();
  if (!packLooksReady(data)) return null;

  return { source: 'firestore', ...data };
}

/**
 * Claim exclusive generation for `dateKey`. Another instance holding a fresh lease wins.
 */
export async function tryClaimFeaturedGeneration(dateKey, { leaseHolder }) {
  const firestore = getSharedFirestore();
  const ref = calendarRef(firestore, dateKey);

  const run = () => firestore.runTransaction(async (tx) => {
    const calSnap = await tx.get(ref);
    const calData = calSnap.data();
    const now = Date.now();

    if (calData?.status === 'ready' && calData?.packId) {
      const existingPack = await tx.get(packRef(firestore, calData.packId));
      if (existingPack.exists && packLooksReady(existingPack.data())) {
        return { claimed: false, reason: 'exists' };
      }
    }

    if (calData?.status === 'generating') {
      const updatedMs = calData.updatedAt?.toMillis?.() ?? 0;
      if (now - updatedMs < GENERATION_LEASE_MS) {
        return { claimed: false, reason: 'generating' };
      }
    }

    tx.set(
      ref,
      {
        dateKey,
        packId: dateKey,
        status: 'generating',
        leaseHolder: leaseHolder || 'unknown',
        updatedAt: Timestamp.now(),
      },
      { merge: true },
    );

    return { claimed: true };
  });

  try {
    return await run();
  } catch (err) {
    if (isFeaturedFirestoreCanonical()) throw err;
    console.warn('[featured] Generation lease skipped (dev, no Firestore):', err?.message || err);
    return { claimed: true, devBypass: true };
  }
}

export async function markFeaturedGenerationFailed(dateKey, err) {
  try {
    const firestore = getSharedFirestore();
    await calendarRef(firestore, dateKey).set(
      {
        status: 'failed',
        lastError: String(err?.message || err).slice(0, 500),
        updatedAt: Timestamp.now(),
      },
      { merge: true },
    );
  } catch (e) {
    console.warn('[featured] Failed to mark generation failed:', e?.message || e);
  }
}

export async function writeFeaturedPack(dateKey, catalogRow, snap, explorationPathIds) {
  const packId = dateKey;
  const serialized = serializeFeaturedSnap(snap);
  const nodeCount = snap.graphData?.nodes?.length ?? 0;
  const payload = {
    packId,
    dateKey,
    schemaVersion: SCHEMA_VERSION,
    topic: catalogRow.topic,
    title: catalogRow.title,
    blurb: catalogRow.blurb,
    category: catalogRow.category,
    nodeCount,
    explorationPathIds,
    snapshot: serialized,
    generatedAt: new Date().toISOString(),
  };

  const firestore = getSharedFirestore();
  try {
    await firestore.collection(PACKS_COL).doc(packId).set({
      ...payload,
      generatedAt: Timestamp.now(),
    });
    await firestore.collection(CALENDAR_COL).doc(dateKey).set({
      dateKey,
      packId,
      status: 'ready',
      topic: catalogRow.topic,
      title: catalogRow.title,
      updatedAt: Timestamp.now(),
    });
  } catch (err) {
    if (isFeaturedFirestoreCanonical()) throw err;
    console.warn('[featured] Firestore write failed (dev):', err?.message || err);
    ensureLocalDir();
    fs.writeFileSync(localPackPath(dateKey), JSON.stringify(payload, null, 2), 'utf8');
    await ensureFeaturedSharedGraph({ ...payload, dateKey });
    return { ...payload, source: 'local' };
  }

  if (!isFeaturedFirestoreCanonical()) {
    ensureLocalDir();
    fs.writeFileSync(localPackPath(dateKey), JSON.stringify(payload, null, 2), 'utf8');
  }

  await ensureFeaturedSharedGraph({ ...payload, dateKey });

  return { ...payload, source: 'firestore' };
}

/**
 * API loader: Firestore first; local JSON only in non-production (dev convenience).
 */
export async function loadFeaturedPackForDate(dateKey) {
  try {
    const fromFs = await loadFeaturedPackFromFirestore(dateKey);
    if (fromFs) return fromFs;
  } catch (err) {
    console.warn('[featured] Firestore read failed:', err?.message || err);
    if (isFeaturedFirestoreCanonical()) return null;
  }

  if (isFeaturedFirestoreCanonical()) {
    return null;
  }

  const localPath = localPackPath(dateKey);
  if (fs.existsSync(localPath)) {
    const raw = JSON.parse(fs.readFileSync(localPath, 'utf8'));
    if (packLooksReady(raw)) return { source: 'local', ...raw };
  }

  return null;
}