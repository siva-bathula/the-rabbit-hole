import { Timestamp } from '@google-cloud/firestore';
import { getSharedFirestore } from './firestoreClient.js';
import { recordClientEventMetric } from './endpointMetrics.js';

export const CLIENT_EVENTS_COLLECTION = 'client_events';

/** Allow-listed interaction names (keep in sync with client/src/lib/appAnalytics.js). */
export const CLIENT_EVENT_NAMES = new Set([
  'app_open',
  'screen_view',
  'search_start',
  'sample_exploration_open',
  'tour_start',
  'tour_exit',
  'tour_complete',
  'mode_change',
  'node_select',
  'share_click',
  'export_html',
  'sessions_open',
  'path_replay_open',
  'new_search',
  'shared_graph_open',
  'theme_toggle',
  'quiz_open',
  'follow_up_open',
  'compare_open',
  'add_root_level_click',
  'pull_level_click',
  'explain_depth_change',
  'exploration_step',
  'expand_node',
]);

function isExplicitlyDisabled() {
  const v = String(process.env.CLIENT_EVENT_LOG_ENABLED ?? '').trim();
  if (!v) return false;
  return /^(0|false|no|off)$/i.test(v);
}

export function isClientEventLogEnabled() {
  return !isExplicitlyDisabled();
}

/**
 * Append one client interaction for usage charts (time series). Fire-and-forget.
 */
export function recordClientEvent({ event, payload = null }) {
  const name = String(event || '').trim();
  if (!CLIENT_EVENT_NAMES.has(name)) return Promise.resolve();
  if (!isClientEventLogEnabled()) {
    recordClientEventMetric(name);
    return Promise.resolve();
  }

  return (async () => {
    const firestore = getSharedFirestore();
    const safePayload =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
    await firestore.collection(CLIENT_EVENTS_COLLECTION).add({
      event: name,
      payload: sanitizePayload(safePayload),
      createdAt: Timestamp.now(),
    });
    recordClientEventMetric(name);
    if (String(process.env.NODE_ENV ?? '').trim() !== 'production') {
      console.log('[client-event] %s', name);
    }
  })().catch((err) => {
    console.error('[client-event] Firestore write failed:', err?.code || err?.message || err);
    recordClientEventMetric(name);
  });
}

function sanitizePayload(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = String(k).slice(0, 40);
    if (v == null) continue;
    if (typeof v === 'string') out[key] = v.slice(0, 200);
    else if (typeof v === 'number' || typeof v === 'boolean') out[key] = v;
  }
  return out;
}