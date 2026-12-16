import { Router } from 'express';
import { getFeaturedDateKey, parseFeaturedDateKey } from '../lib/featuredIstDate.js';
import {
  getFeaturedCatalogRow,
  getFeaturedCatalogBounds,
  getFeaturedCatalogTopicsForMonth,
} from '../lib/featuredCatalog.js';
import { getCachedFeaturedPack, warmFeaturedPackCache } from '../lib/featuredCache.js';
import { requestFeaturedPackIfMissing } from '../services/featuredDaily.js';
import {
  FEATURED_FIRST_DATE_KEY,
  isFeaturedDateKeyInArchiveRange,
} from '../lib/featuredConstants.js';
import { loadFeaturedPackForArchive } from '../lib/featuredArchiveLoad.js';
import { featuredShareIdForDateKey } from '../lib/featuredShareId.js';
import { ensureFeaturedSharedGraph } from '../lib/featuredSharePublish.js';

const router = Router();

/**
 * GET /api/featured/calendar
 * Bounds for the archive calendar UI (IST).
 */
router.get('/calendar', (_req, res) => {
  const todayKey = getFeaturedDateKey();
  const { last: catalogLast } = getFeaturedCatalogBounds();
  const lastSelectable =
    !catalogLast || todayKey <= catalogLast ? todayKey : catalogLast;
  res.json({
    firstDateKey: FEATURED_FIRST_DATE_KEY,
    lastSelectableDateKey: lastSelectable,
    todayDateKey: todayKey,
    catalogLastDateKey: catalogLast,
  });
});

/**
 * GET /api/featured/calendar/month?year=2026&month=12
 * Catalog titles/topics for archive calendar tooltips (IST month).
 */
router.get('/calendar/month', (req, res) => {
  const year = parseInt(String(req.query.year ?? ''), 10);
  const month = parseInt(String(req.query.month ?? ''), 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return res.status(400).json({ error: 'year and month (1–12) required' });
  }
  res.json({
    year,
    month,
    topics: getFeaturedCatalogTopicsForMonth(year, month),
  });
});

/**
 * GET /api/featured/archive/:dateKey
 * Past exploration — Firestore on demand; not served from container cache.
 */
router.get('/archive/:dateKey', async (req, res) => {
  const dateKey = parseFeaturedDateKey(req.params.dateKey);
  const todayKey = getFeaturedDateKey();
  if (!dateKey || !isFeaturedDateKeyInArchiveRange(dateKey, todayKey)) {
    return res.status(400).json({
      error: 'Date not available for archive',
      firstDateKey: FEATURED_FIRST_DATE_KEY,
      dateKey: dateKey || null,
    });
  }

  const catalog = getFeaturedCatalogRow(dateKey);
  if (!catalog) {
    return res.status(404).json({ error: 'No catalog entry for this date', dateKey });
  }

  let pack;
  try {
    pack = await loadFeaturedPackForArchive(dateKey);
  } catch (err) {
    console.error('[featured] Archive Firestore read failed:', err?.message || err);
    return res.status(503).json({ error: 'Failed to load exploration' });
  }

  const ready = Boolean(pack?.snapshot?.graphData?.nodes?.length);
  res.set('Cache-Control', 'private, no-store');

  if (!ready) {
    return res.status(404).json({
      error: 'Exploration not generated for this date yet',
      dateKey,
      ready: false,
      meta: {
        topic: catalog.topic,
        title: catalog.title,
        blurb: catalog.blurb,
        category: catalog.category,
      },
    });
  }

  void ensureFeaturedSharedGraph(pack);

  res.json({
    dateKey,
    ready: true,
    source: pack.source,
    shareId: featuredShareIdForDateKey(dateKey),
    meta: {
      topic: catalog.topic,
      title: catalog.title,
      blurb: catalog.blurb,
      category: catalog.category,
      nodeCount: pack.nodeCount ?? pack.snapshot.graphData.nodes.length,
    },
    explorationPathIds: pack.explorationPathIds || [],
    snapshot: pack.snapshot,
  });
});

/**
 * GET /api/featured/today
 * Full snapshot when pack exists; meta always from catalog for the IST day.
 * Serves today's pack from in-memory cache (Firestore on warm only).
 */
router.get('/today', async (req, res) => {
  const dateKey = getFeaturedDateKey();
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

  if (ready && pack) {
    void ensureFeaturedSharedGraph({ ...pack, dateKey });
  }

  const body = {
    dateKey,
    ready,
    source: pack?.source || null,
    shareId: ready ? featuredShareIdForDateKey(dateKey) : null,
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