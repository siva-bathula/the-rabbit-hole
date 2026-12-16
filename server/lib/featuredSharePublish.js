import { Timestamp } from '@google-cloud/firestore';
import { getSharedFirestore } from './firestoreClient.js';
import { featuredShareIdForDateKey } from './featuredShareId.js';

const COLLECTION = 'shared_graphs';

function entriesToObject(entries) {
  if (!entries) return {};
  if (Array.isArray(entries)) return Object.fromEntries(entries);
  if (typeof entries === 'object') return { ...entries };
  return {};
}

export function sharedGraphDocFromFeaturedPack(pack) {
  const snap = pack.snapshot;
  const dateKey = pack.dateKey;
  if (!dateKey || !snap?.graphData?.nodes?.length) return null;

  return {
    id: featuredShareIdForDateKey(dateKey),
    topic: pack.topic || snap.sessionTopic || '',
    groundingContext: snap.groundingContext || '',
    graphData: snap.graphData,
    rootLabel: snap.rootLabel || '',
    expandedNodes: snap.expandedNodes || [],
    parentLabelOf: entriesToObject(snap.parentLabelOf),
    originalPosition: entriesToObject(snap.originalPosition),
    comparisonSubjects: snap.comparisonSubjects ?? null,
    comparisonAlignment: snap.comparisonAlignment ?? null,
    featuredDateKey: dateKey,
    createdAt: Timestamp.now(),
  };
}

/** Upsert canonical featured snapshot to shared_graphs (same id for every user). */
export async function upsertFeaturedSharedGraph(pack) {
  const doc = sharedGraphDocFromFeaturedPack(pack);
  if (!doc) return null;
  const firestore = getSharedFirestore();
  await firestore.collection(COLLECTION).doc(doc.id).set(doc);
  return doc.id;
}

export async function ensureFeaturedSharedGraph(pack) {
  try {
    return await upsertFeaturedSharedGraph(pack);
  } catch (err) {
    console.warn('[featured-share] publish failed:', err?.message || err);
    return null;
  }
}