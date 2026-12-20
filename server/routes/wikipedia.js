import { Router } from 'express';
import { findWikipediaArticleForContext } from '../lib/wikipediaMatch.js';
import { wikiDebugLog } from '../lib/wikiDebugLog.js';

const router = Router();

/** POST /api/wikipedia — resolve a Wikipedia article when a node is opened (not with /api/explain). */
router.post('/', async (req, res) => {
  const { nodeLabel, parentContext, rootTopic, sessionTopic } = req.body || {};

  if (!nodeLabel || typeof nodeLabel !== 'string' || !nodeLabel.trim()) {
    wikiDebugLog('POST /api/wikipedia rejected', { httpStatus: 400, reason: 'missing nodeLabel' });
    return res.status(400).json({ error: 'nodeLabel is required' });
  }

  const payload = {
    nodeLabel: nodeLabel.trim(),
    parentContext: String(parentContext || '').trim(),
    rootTopic: typeof rootTopic === 'string' ? rootTopic.trim() : '',
    sessionTopic: typeof sessionTopic === 'string' ? sessionTopic.trim() : '',
  };
  wikiDebugLog('POST /api/wikipedia request', payload);

  try {
    const article = await findWikipediaArticleForContext(payload.nodeLabel, payload.parentContext, {
      rootTopic: payload.rootTopic,
      sessionTopic: payload.sessionTopic,
    });
    wikiDebugLog('POST /api/wikipedia response', {
      httpStatus: 200,
      wikipedia: article,
    });
    return res.json({ wikipedia: article });
  } catch (err) {
    wikiDebugLog('POST /api/wikipedia error', {
      httpStatus: 200,
      message: err?.message || String(err),
    });
    return res.json({ wikipedia: null });
  }
});

export default router;