import { getCachedLuckyExploration } from '../lib/luckyExplorationCache.js';

/** GET /api/lucky — prebuilt exploration snapshot (disk → memory cache). */
export function luckyExplorationHandler(_req, res) {
  try {
    const pack = getCachedLuckyExploration();
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      id: pack.id,
      topic: pack.topic,
      rootLabel: pack.rootLabel,
      nodeCount: pack.nodeCount,
      snapshot: pack.snapshot,
      explorationPathIds: pack.explorationPathIds,
    });
  } catch (err) {
    console.error('[lucky] GET failed:', err?.message || err);
    res.status(503).json({ error: 'Lucky exploration is not available' });
  }
}
