import { Router } from 'express';
import {
  CLIENT_EVENT_NAMES,
  isClientEventLogEnabled,
  recordClientEvent,
} from '../lib/clientEventLog.js';
import { isEndpointMetricsEnabled } from '../lib/endpointMetrics.js';

const router = Router();

/** POST /api/client-event — UI interactions for usage charts (no Turnstile). */
router.post('/', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const event = String(body.event || '').trim();
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};

  if (!event || !CLIENT_EVENT_NAMES.has(event)) {
    return res.status(400).json({ error: 'invalid event' });
  }

  if (!isClientEventLogEnabled() && !isEndpointMetricsEnabled()) {
    return res.status(204).end();
  }

  void recordClientEvent({ event, payload });
  return res.status(204).end();
});

export default router;