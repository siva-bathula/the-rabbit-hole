import { Router } from 'express';
import { CLIENT_EVENT_NAMES } from '../lib/clientInteractionEvents.js';
import { isEndpointMetricsEnabled, recordClientEventMetric } from '../lib/endpointMetrics.js';

const router = Router();

/** POST /api/client-event — increment app_metrics/client_event_<name> (no Firestore event log). */
router.post('/', (req, res) => {
  if (!isEndpointMetricsEnabled()) {
    return res.status(204).end();
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const event = String(body.event || '').trim();

  if (!event || !CLIENT_EVENT_NAMES.has(event)) {
    return res.status(400).json({ error: 'invalid event' });
  }

  recordClientEventMetric(event);
  return res.status(204).end();
});

export default router;