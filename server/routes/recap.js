import { Router } from 'express';
import { generateSessionRecap } from '../services/deepseek.js';
import { sendRouteError } from '../lib/contentSafety.js';

const router = Router();

router.post('/', async (req, res) => {
  const { topic, steps } = req.body;
  if (!topic || !Array.isArray(steps) || steps.length === 0) {
    return res.status(400).json({ error: 'topic and at least one step are required' });
  }
  if (steps.length > 16) {
    return res.status(400).json({ error: 'Too many steps in recap request' });
  }
  try {
    const recap = await generateSessionRecap(String(topic).trim(), steps);
    res.json({ recap });
  } catch (err) {
    sendRouteError(res, err, 'recap', 'Failed to generate session recap');
  }
});

export default router;