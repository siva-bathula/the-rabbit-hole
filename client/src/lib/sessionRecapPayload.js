import { getCachedExplanationEntry, excerptFromExplanation } from './replayRecall.js';

const MAX_STEPS = 8;
const MAX_DETAILS_PER_STEP = 1;
const MAX_SUMMARY_CHARS = 200;

/**
 * Ordered unique path ids that still exist on the graph.
 * @param {string[]} pathIds
 * @param {{ id: string }[]} nodes
 */
export function orderedPathOnGraph(pathIds, nodes) {
  const ids = new Set((nodes || []).map((n) => n.id));
  const seen = new Set();
  const out = [];
  for (const id of pathIds || []) {
    if (!id || !ids.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function trimForRecap(text, max = MAX_SUMMARY_CHARS) {
  const s = String(text || '').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).trimEnd()}…`;
}

function stepFromFollowUpNode(node) {
  const q = (node.followUpQuestion || node.label || '').trim();
  const a = (node.followUpAnswer || '').trim();
  if (!q && !a) return null;
  return {
    label: q || 'Follow-up',
    summary: trimForRecap(a),
    keyTakeaway: '',
    details: [],
  };
}

function stepFromExplainNode(node, explanationCache, explainMode) {
  const entry = getCachedExplanationEntry(explanationCache, node.id, explainMode);
  if (!entry) return null;
  const summary = typeof entry.summary === 'string' ? entry.summary.trim() : '';
  const keyTakeaway =
    typeof entry.keyTakeaway === 'string' ? entry.keyTakeaway.trim() : '';
  const details = Array.isArray(entry.details)
    ? entry.details
        .map((d) => String(d || '').trim())
        .filter(Boolean)
        .slice(0, MAX_DETAILS_PER_STEP)
    : [];
  if (!summary && !keyTakeaway && details.length === 0) {
    const excerpt = excerptFromExplanation(entry);
    if (!excerpt) return null;
    return {
      label: (node.label || '').trim() || 'Topic',
      summary: excerpt,
      keyTakeaway: '',
      details: [],
    };
  }
  return {
    label: (node.label || '').trim() || 'Topic',
    summary: trimForRecap(summary),
    keyTakeaway: trimForRecap(keyTakeaway, 120),
    details: details.map((d) => trimForRecap(d, 120)),
  };
}

/**
 * @returns {{ topic: string, steps: object[] } | null}
 */
export function buildSessionRecapRequest({
  topic,
  rootLabel,
  graphData,
  pathIds,
  explanationCache,
  explainMode,
}) {
  const nodes = graphData?.nodes || [];
  const ordered = orderedPathOnGraph(pathIds, nodes);
  const steps = [];

  for (let i = 0; i < ordered.length && steps.length < MAX_STEPS; i += 1) {
    const node = nodes.find((n) => n.id === ordered[i]);
    if (!node) continue;
    const payload = node.followUp
      ? stepFromFollowUpNode(node)
      : stepFromExplainNode(node, explanationCache, explainMode);
    if (!payload) continue;
    steps.push({ order: steps.length + 1, ...payload });
  }

  const title = String(topic || rootLabel || '').trim();
  if (!title || steps.length === 0) return null;
  return { topic: title, steps };
}

export function formatSessionRecapForClipboard(recap, topic) {
  const headline = String(recap?.headline || '').trim();
  const narrative = String(recap?.narrative || '').trim();
  const takeaways = Array.isArray(recap?.takeaways) ? recap.takeaways.filter(Boolean) : [];
  const exploreNext = Array.isArray(recap?.exploreNext) ? recap.exploreNext.filter(Boolean) : [];

  const lines = [`What I learned — ${topic}`];
  if (headline) lines.push('', headline);
  if (narrative) lines.push('', narrative);
  if (takeaways.length) {
    lines.push('', 'Key takeaways:');
    for (const t of takeaways) lines.push(`• ${t}`);
  }
  if (exploreNext.length) {
    lines.push('', 'Explore next:');
    for (const t of exploreNext) lines.push(`• ${t}`);
  }
  lines.push('', '— The Rabbit Hole');
  return lines.join('\n').trim();
}