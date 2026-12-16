import { deserializeStoredSnap, serializeShareSnap } from './persist.js';
import { featuredShareIdForDateKey } from './featuredShareId.js';
import { shareUrlForId } from './shareLinkParse.js';

export function resolveSessionShareId(session) {
  if (!session) return null;
  const direct = String(session.shareId || '').trim();
  if (/^[a-z0-9]{8}$/.test(direct)) return direct;
  const dateKey = String(session.featuredDateKey || '').trim();
  if (dateKey) return featuredShareIdForDateKey(dateKey);
  return null;
}

export function shareUrlForSession(session) {
  const id = resolveSessionShareId(session);
  return id ? shareUrlForId(id) : null;
}

export function snapFromStoredSession(session) {
  if (!session?.graphData?.nodes?.length) return null;
  return deserializeStoredSnap({
    graphData: session.graphData,
    expandedNodes: Array.isArray(session.expandedNodes)
      ? session.expandedNodes
      : [...(session.expandedNodes || [])],
    rootLabel: session.rootLabel,
    topic: session.topic,
    sessionTopic: session.topic,
    groundingContext: session.groundingContext || '',
    parentLabelOf: Array.isArray(session.parentLabelOf)
      ? session.parentLabelOf
      : [...(session.parentLabelOf?.entries?.() || [])],
    originalPosition: Array.isArray(session.originalPosition)
      ? session.originalPosition
      : [...(session.originalPosition?.entries?.() || [])],
    explanationCache: [],
    expandDataCache: [],
    comparisonSubjects: session.comparisonSubjects ?? null,
    comparisonAlignment: session.comparisonAlignment ?? null,
  });
}

export function buildSharePostBodyFromSession(session) {
  const snap = snapFromStoredSession(session);
  if (!snap) return null;
  const body = serializeShareSnap(snap, session.topic);
  const existingId = String(session.shareId || '').trim();
  if (existingId && /^[a-z0-9]{8}$/.test(existingId) && !session.featuredDateKey) {
    body.id = existingId;
  }
  return body;
}