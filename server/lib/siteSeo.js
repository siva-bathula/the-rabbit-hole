/**
 * Shared SEO copy (also mirror headline keywords in client/index.html for the Vite template).
 */
export const SITE_KEYWORDS = [
  'rabbit hole',
  'the rabbit hole',
  'knowledge exploration',
  'interactive exploration',
  'explore topics',
  'curiosity',
  'knowledge graph',
  'learn by exploring',
  'daily exploration',
  'featured exploration',
  'branch by branch learning',
].join(', ');

export const HOME_TITLE =
  'The Rabbit Hole — Explore Any Idea, Branch by Branch';

export const HOME_DESCRIPTION =
  'Explore any idea branch by branch: ask a question, open today’s featured map, or pick up a saved session. The Rabbit Hole turns curiosity into an interactive knowledge graph—read in Slow Burn or graph view, expand subtopics when you are ready.';

export const HOME_OG_TITLE = 'The Rabbit Hole — Branch-by-Branch Knowledge Maps';

export const HOME_OG_DESCRIPTION =
  'Explore any idea, branch by branch. AI-built maps for rabbit-hole learning—not a single static answer.';

/** Bump when server-side home/JSON-LD SEO copy changes (invalidates render cache). */
export const SITE_SEO_VERSION = 2;