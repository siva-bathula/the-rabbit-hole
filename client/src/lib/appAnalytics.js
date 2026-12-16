import { trackAnalyticsEvent, trackScreenView } from '../firebase.js';

/** Allow-listed GA4 event names. */
export const APP_EVENTS = [
  'app_open',
  'screen_view',
  'search_start',
  'sample_exploration_open',
  'featured_exploration_open',
  'tour_start',
  'tour_exit',
  'tour_complete',
  'mode_change',
  'node_select',
  'share_click',
  'export_html',
  'session_recap_open',
  'session_recap_generated',
  'session_recap_copy',
  'session_recap_explore_next',
  'sessions_open',
  'library_open',
  'past_session_open',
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
];

const ALLOWED = new Set(APP_EVENTS);

function trimPayload(params) {
  if (!params || typeof params !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v == null) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 100);
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
  }
  return out;
}

/** GA4 + app_metrics/client_event_<name> via POST /api/client-event (best-effort). */
export function trackInteraction(eventName, params = {}) {
  const event = String(eventName || '').trim();
  if (!ALLOWED.has(event)) return;

  const payload = trimPayload(params);
  void trackAnalyticsEvent(event, payload);

  void fetch('/api/client-event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}

export function trackAppScreen(screenName, params = {}) {
  const screen = String(screenName || '').trim();
  if (!screen) return;
  const payload = trimPayload(params);
  void trackScreenView(screen, payload);
  trackInteraction('screen_view', { screen, ...payload });
}