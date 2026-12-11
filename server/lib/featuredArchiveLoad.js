import fs from 'fs';
import { isFeaturedFirestoreCanonical } from './featuredIstDate.js';
import { loadFeaturedPackFromFirestore, localPackPath } from './featuredStore.js';

/** Archive API only — always Firestore read; never updates in-memory today cache. */
export async function loadFeaturedPackForArchive(dateKey) {
  try {
    const fromFs = await loadFeaturedPackFromFirestore(dateKey);
    if (fromFs) return { ...fromFs, source: 'firestore' };
  } catch (err) {
    if (isFeaturedFirestoreCanonical()) throw err;
  }

  if (isFeaturedFirestoreCanonical()) {
    return null;
  }

  const localPath = localPackPath(dateKey);
  if (fs.existsSync(localPath)) {
    const raw = JSON.parse(fs.readFileSync(localPath, 'utf8'));
    if (raw?.snapshot?.graphData?.nodes?.length) {
      return { source: 'local', ...raw };
    }
  }
  return null;
}