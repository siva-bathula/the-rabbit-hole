import { UPFRONT_TOPICS_LABEL } from './upfrontTopicsCopy.js';

/**
 * Slow Burn reading panel + footer (sample tour).
 * @param {{ isMobile: boolean }} ctx
 */
export function getSlowBurnTourSteps(ctx) {
  const { isMobile } = ctx;
  const steps = [];

  if (isMobile) {
    steps.push({
      targetId: 'slow-sidebar-toggle',
      title: 'Topic outline',
      body: 'Open the topic tree to jump to any branch you have already visited.',
      mobileOnly: true,
      prepareDelay: 120,
    });
  }

  steps.push({
    targetId: 'slow-read-more',
    title: 'Read more',
    body: 'In the article, load a longer write-up on the same topic. The map does not change — only the article grows.',
    prepareDelay: 200,
  });

  steps.push({
    targetId: 'slow-quiz-me',
    title: 'Quiz me on this',
    body: 'Quick check on what you just read — right below the article, not in the ⋯ menu.',
    prepareDelay: 120,
  });

  steps.push({
    targetId: 'slow-follow-up',
    title: 'Ask a follow-up',
    body: 'Start a short Q&A thread from this topic — your question becomes a branch on the map.',
    prepareDelay: isMobile ? 280 : 200,
  });

  steps.push({
    targetId: 'slow-add-subtopics',
    title: 'Add subtopics',
    body: 'Grow the knowledge map with new AI branches from this idea (different from Read more, which stays on one node).',
    prepareDelay: 280,
  });

  steps.push({
    targetId: 'slow-next',
    title: 'Next',
    body: 'Move through the current level in order. Use Back to return after you go deeper into a branch.',
  });

  return steps;
}

/**
 * Steps for the post–sample-exploration toolbar walkthrough.
 * @param {{ isMobile: boolean, hasSessions: boolean, hasCompare: boolean, hasAddRootLevel: boolean, includeSlowBurn?: boolean }} ctx
 */
export function getToolbarTourSteps(ctx) {
  const { isMobile, hasSessions, hasCompare, hasAddRootLevel, includeSlowBurn } = ctx;
  const steps = [];

  if (includeSlowBurn) {
    steps.push(...getSlowBurnTourSteps({ isMobile }));
  }

  steps.push({
    targetId: 'more-menu',
    title: 'More options (⋯)',
    body: 'Recap, replay, export, map tools, saved sessions, and Preferences (dark mode + preload) live here — in both Slow Burn and Graph view.',
  });

  steps.push({
    targetId: 'session-recap',
    title: 'What I learned',
    requiresMoreMenu: true,
    body: 'After you open a few topics, get a brief recap of your visit path. Copy to paste into notes — the recap updates when you explore more.',
    prepareDelay: 120,
  });

  steps.push({
    targetId: 'replay',
    title: 'Replay journey',
    requiresMoreMenu: true,
    body: 'Step through the nodes you visited in order — handy after exploring in Graph view.',
    prepareDelay: 80,
  });

  steps.push({
    targetId: 'export',
    title: 'Export as HTML',
    requiresMoreMenu: true,
    body: 'Download a readable offline copy of explanations you have already loaded in this session.',
    prepareDelay: 80,
  });

  steps.push({
    targetId: 'pull-level',
    title: 'Pull sibling level',
    requiresMoreMenu: true,
    body: 'Fetch explanations for every topic at the same level as your active node. In Graph, tap a node first; in Slow Burn, open the topic you care about, then use this.',
    prepareDelay: 80,
  });

  if (hasAddRootLevel) {
    steps.push({
      targetId: 'add-root-level',
      title: 'Add topics to map',
      requiresMoreMenu: true,
      body: 'While the map is still only the centre plus first ring, add more top-level branches.',
      prepareDelay: 80,
    });
  }

  if (hasCompare) {
    steps.push({
      targetId: 'compare',
      title: 'Compare topics',
      requiresMoreMenu: true,
      body: 'Open a side-by-side matrix when this session is a comparison map.',
      prepareDelay: 80,
    });
  }

  if (hasSessions) {
    steps.push({
      targetId: 'sessions',
      title: 'Saved sessions',
      requiresMoreMenu: true,
      body: 'Open past explorations saved on this device, rename them, or export.',
      prepareDelay: 80,
    });
  }

  steps.push({
    targetId: 'theme',
    title: 'Dark mode',
    requiresMoreMenu: true,
    body: 'Under Preferences in this menu — toggle dark or light theme. Your choice is remembered on this device.',
    prepareDelay: 80,
  });

  steps.push({
    targetId: 'preload-ring',
    title: UPFRONT_TOPICS_LABEL,
    requiresMoreMenu: true,
    body: 'Also under Preferences — not the same as Graph vs Slow Burn. Turn on to prefetch the hub and surrounding branches after you search; turn off to load each topic when you open it.',
    prepareDelay: 80,
  });

  steps.push({
    targetId: 'share',
    title: 'Share',
    body: 'Copy a link so someone else can open this explored map in their browser.',
  });

  steps.push({
    targetId: 'mode-graph',
    title: isMobile ? 'Graph view' : 'Switch to Graph view',
    body: 'Slow Burn is guided reading one card at a time. Graph is the full interactive map — tap nodes to read and set which level “Pull sibling level” uses.',
  });

  steps.push({
    targetId: 'new-search',
    title: 'New search',
    body: 'Start a fresh topic and go back to the home screen. Your current map can still be saved under Saved sessions.',
  });

  return filterTourStepsForViewport(steps, isMobile);
}

/** @param {Array<{ mobileOnly?: boolean, desktopOnly?: boolean }>} steps */
export function filterTourStepsForViewport(steps, isMobile) {
  return steps.filter((s) => {
    if (s.mobileOnly && !isMobile) return false;
    if (s.desktopOnly && isMobile) return false;
    return true;
  });
}

/** Pick a visible tour target (first match with non-zero size). */
export function findToolbarTourTarget(targetId) {
  if (!targetId) return null;
  const nodes = document.querySelectorAll(`[data-toolbar-tour="${targetId}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width >= 2 && r.height >= 2) return el;
  }
  return nodes[0] ?? null;
}