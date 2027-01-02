import { Router } from 'express';
import { guestUsageSnapshot } from '../middleware/requireGuestQuota.js';
import { isGuestUsageGateEnabled } from '../lib/guestUsage.js';

const router = Router();

/** GET /api/auth/usage — guest quota snapshot (does not consume a slot). */
router.get('/usage', async (req, res) => {
  try {
    const snap = await guestUsageSnapshot(req);
    res.json({
      gateEnabled: isGuestUsageGateEnabled(),
      ...snap,
    });
  } catch (err) {
    console.error('[auth] usage read failed:', err?.message || err);
    res.status(503).json({ error: 'Could not load usage.' });
  }
});

export default router;