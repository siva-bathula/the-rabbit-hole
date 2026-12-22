import { Router } from 'express';
import { generateNodes, generateComparisonAlignment } from '../services/deepseek.js';
import { isExploreDebug } from '../lib/exploreDebugLog.js';
import {
  tryParseComparisonSubjects,
  remapSubjectGraphForMerge,
  mergeComparisonGraphs,
  sanitizeMergedComparisonGraph,
  labelsPerHubChildren,
} from '../lib/comparisonExplore.js';
import {
  fetchArticlePlainText,
  mergeArticleIntoGrounding,
  isSafeHttpUrlForServerFetch,
} from '../services/articleFetch.js';
import {
  respondIfGraphSafetyPayload,
  sendContentSafetyResponse,
  sendRouteError,
  sendSelfHarmSupportResponse,
  sendSensitiveTopicResponse,
} from '../lib/contentSafety.js';
import { detectProhibitedUserInput } from '../lib/inputSafety.js';
import { detectSelfHarmUserInput } from '../lib/selfHarmInput.js';
import { detectSensitiveExplorationTopic } from '../lib/sensitiveTopicInput.js';
import { sanitizeGraph } from '../lib/sanitizeGraph.js';

const router = Router();

/** Same rule as deepseek isNewsAnchoredTopic — trending "label — headline" sessions only. */
function isNewsAnchoredTopic(topic) {
  return typeof topic === 'string' && /\s[—–]\s/.test(topic);
}

router.post('/', async (req, res) => {
  const { topic, groundingContext, articleUrl } = req.body;

  if (!topic?.trim()) {
    return res.status(400).json({ error: 'Topic is required' });
  }

  const topicTrim = topic.trim();
  const safetyLog = { req, queryText: topicTrim, source: /** @type {const} */ ('search') };

  if (detectSelfHarmUserInput(topicTrim)) {
    return sendSelfHarmSupportResponse(res);
  }

  if (detectProhibitedUserInput(topicTrim)) {
    return sendContentSafetyResponse(res, safetyLog);
  }

  const sensitiveReason = detectSensitiveExplorationTopic(topicTrim);
  if (sensitiveReason) {
    return sendSensitiveTopicResponse(res, sensitiveReason);
  }

  try {
    const base =
      typeof groundingContext === 'string' ? groundingContext.trim() : '';

    let effectiveGrounding = base;
    const url = typeof articleUrl === 'string' ? articleUrl.trim() : '';
    if (isNewsAnchoredTopic(topicTrim) && url && isSafeHttpUrlForServerFetch(url)) {
      const fetched = await fetchArticlePlainText(url);
      if (fetched.ok && fetched.text) {
        effectiveGrounding = mergeArticleIntoGrounding(base, fetched.text);
      }
    }

    const comparisonSubjects =
      !isNewsAnchoredTopic(topicTrim) ? tryParseComparisonSubjects(topicTrim) : null;

    if (comparisonSubjects && comparisonSubjects.length >= 2) {
      const graphs = await Promise.all(
        comparisonSubjects.map((subject, i) =>
          generateNodes(subject.trim(), {
            groundingContext: effectiveGrounding,
            comparisonContext: {
              focusSubject: subject.trim(),
              peerSubjects: comparisonSubjects
                .filter((_, j) => j !== i)
                .map((s) => s.trim()),
              fullComparisonTopic: topicTrim,
            },
          }),
        ),
      );

      for (const raw of graphs) {
        if (respondIfGraphSafetyPayload(res, raw, safetyLog)) return;
        if (!raw.nodes || !raw.edges) {
          if (isExploreDebug()) {
            console.error('[explore-debug] /api/explore comparison: invalid subgraph', {
              topicPreview: topicTrim.slice(0, 120),
              errorField: typeof raw?.error === 'string' ? raw.error : undefined,
              nodes: Array.isArray(raw?.nodes) ? `array(len=${raw.nodes.length})` : raw?.nodes,
              edges: Array.isArray(raw?.edges) ? `array(len=${raw.edges.length})` : raw?.edges,
            });
          }
          return res.status(500).json({ error: 'Invalid response from AI' });
        }
      }

      const remapped = graphs.map((raw, i) =>
        remapSubjectGraphForMerge(sanitizeGraph(raw), i, comparisonSubjects[i]),
      );
      const merged = sanitizeMergedComparisonGraph(
        mergeComparisonGraphs(remapped, topicTrim),
      );

      let alignment = null;
      try {
        const lp = labelsPerHubChildren(merged, comparisonSubjects.length);
        alignment = await generateComparisonAlignment(comparisonSubjects, lp);
      } catch (alignErr) {
        console.error('[explore] comparison alignment:', alignErr.message);
      }

      return res.json({
        nodes: merged.nodes,
        edges: merged.edges,
        groundingContext: effectiveGrounding,
        comparison: {
          mode: 'comparison',
          subjects: comparisonSubjects,
          ...(alignment?.rows?.length ? { alignment } : {}),
        },
      });
    }

    const raw = await generateNodes(topicTrim, {
      groundingContext: effectiveGrounding,
    });

    if (respondIfGraphSafetyPayload(res, raw, safetyLog)) return;

    if (!raw.nodes || !raw.edges) {
      if (isExploreDebug()) {
        console.error('[explore-debug] /api/explore: rejecting response — missing nodes or edges (point 3)', {
          topicPreview: topicTrim.slice(0, 120),
          topKeys: raw && typeof raw === 'object' ? Object.keys(raw) : [],
          errorField: typeof raw?.error === 'string' ? raw.error : undefined,
          nodes: Array.isArray(raw?.nodes) ? `array(len=${raw.nodes.length})` : raw?.nodes,
          edges: Array.isArray(raw?.edges) ? `array(len=${raw.edges.length})` : raw?.edges,
        });
      }
      return res.status(500).json({ error: 'Invalid response from AI' });
    }

    const data = sanitizeGraph(raw);
    res.json({ ...data, groundingContext: effectiveGrounding });
  } catch (err) {
    if (isExploreDebug()) {
      console.error('[explore-debug] /api/explore: caught error (often JSON.parse or API)', {
        message: err?.message,
        name: err?.name,
        stack: err?.stack,
      });
    }
    sendRouteError(res, err, 'explore', 'Failed to generate knowledge graph', safetyLog);
  }
});

export default router;
