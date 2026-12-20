import { Router } from 'express';
import { findWikipediaArticleForContext } from '../lib/wikipediaMatch.js';

const router = Router();

/** POST /api/wikipedia — resolve a Wikipedia article when a node is opened (not with /api/explain). */
router.post('/', async (req, res) => {
  const { nodeLabel, parentContext, rootTopic, sessionTopic } = req.body || {};

  if (!nodeLabel || typeof nodeLabel !== 'string' || !nodeLabel.trim()) {
    return res.status(400).json({ error: 'nodeLabel is required' });
  }

  try {
    const article = await findWikipediaArticleForContext(nodeLabel.trim(), String(parentContext || '').trim(), {
      rootTopic: typeof rootTopic === 'string' ? rootTopic.trim() : '',
      sessionTopic: typeof sessionTopic === 'string' ? sessionTopic.trim() : '',
    });
    return res.json({ wikipedia: article });
  } catch {
    return res.json({ wikipedia: null });
  }
});

export default router;