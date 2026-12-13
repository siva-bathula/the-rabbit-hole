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
  'The Rabbit Hole — Interactive Knowledge Explorations & Curiosity Maps';

export const HOME_DESCRIPTION =
  'Go down the rabbit hole: ask a question, name a topic, or open a daily featured exploration. The Rabbit Hole turns curiosity into an interactive knowledge graph you explore branch by branch—click nodes, expand ideas, and learn at your own pace.';

export const HOME_OG_TITLE = 'The Rabbit Hole — Curiosity Explorations & Knowledge Maps';

export const HOME_OG_DESCRIPTION =
  'Ask, explore, branch by branch. AI-built knowledge maps for rabbit-hole style learning—not a single static answer.';

/** Bump when server-side home/JSON-LD SEO copy changes (invalidates render cache). */
export const SITE_SEO_VERSION = 1;