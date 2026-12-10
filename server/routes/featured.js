import { Router } from 'express';
import { getFeaturedDateKey, parseFeaturedDateKey } from '../lib/featuredIstDate.js';
import { getFeaturedCatalogRow } from '../lib/featuredCatalog.js';
import { getCachedFeaturedPack, warmFeaturedPackCache } from '../lib/featuredCache.js';
import { requestFeaturedPackIfMissing } from '../services/featuredDaily.js';

const router = Router();

/**
 * GET /api/featured/today
 * Full snapshot when pack exists; meta always from catalog for the IST day.
 * Optional ?date=YYYY-MM-DD (preview). Serves today's pack from in-memory cache (Firestore on warm only).
 */
router.get('/today', async (req, res) => {
  const dateKey = parseFeaturedDateKey(req.query.date) || getFeaturedDateKey();
  const catalog = getFeaturedCatalogRow(dateKey);

  if (!catalog) {
    return res.status(404).json({
      error: 'No catalog entry for this date',
      dateKey,
    });
  }

  let pack = getCachedFeaturedPack(dateKey);
  if (pack === undefined) {
    pack = await warmFeaturedPackCache(dateKey);
  }
  const ready = Boolean(pack?.snapshot?.graphData?.nodes?.length);

  const body = {
    dateKey,
    ready,
    source: pack?.source || null,
    meta: {
      topic: catalog.topic,
      title: catalog.title,
      blurb: catalog.blurb,
      category: catalog.category,
      nodeCount: ready ? pack.nodeCount : null,
    },
    explorationPathIds: ready ? pack.explorationPathIds || [] : [],
    snapshot: ready ? pack.snapshot : null,
  };

  if (ready) {
    res.set('Cache-Control', 'public, max-age=300');
  } else {
    res.set('Cache-Control', 'public, max-age=60');
  }

  res.json(body);

  if (!ready && dateKey === getFeaturedDateKey()) {
    requestFeaturedPackIfMissing(dateKey);
  }
});

export default router;