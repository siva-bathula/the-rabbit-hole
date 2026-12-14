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
      title: 'Topic map sidebar',
      body: 'Tap this tab on the left to open or hide the topic tree — jump to any branch you have already visited.',
      mobileOnly: true,
      prepareDelay: 120,
    });
  }

  steps.push({
    targetId: 'slow-read-more',
    title: 'Read more',
    body: 'Load a longer write-up on the same topic. The map does not change — only the article grows.',
  });

  steps.push({
    targetId: 'slow-quiz-me',
    title: 'Quiz me on this',
    body: 'Quick check on what you just read. Great after finishing a card.',
  });

  steps.push({
    targetId: 'slow-follow-up',
    title: 'Ask a follow-up',
    body: 'Open a short Q&A thread from this topic — your question becomes a branch on the map.',
    prepareDelay: 280,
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

import { UPFRONT_TOPICS_LABEL } from './upfrontTopicsCopy.js';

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

  if (isMobile) {
    steps.push({
      targetId: 'mobile-tools-toggle',
      title: 'Open the toolbar',
      body: 'On a phone, tools live in this pull tab. Tap it to expand the row of buttons above.',
    });
  }

  steps.push({
    targetId: 'new-search',
    title: 'New search',
    body: 'Start a fresh topic and go back to the home screen. Your current map can still be saved under Sessions.',
  });

  steps.push({
    targetId: 'theme',
    title: 'Light / dark',
    body: 'Switch colour theme. Your choice is remembered on this device.',
    requiresMobileTray: isMobile,
  });

  steps.push({
    targetId: 'contact',
    title: 'Contact',
    body: 'Send feedback or questions to the developer by email.',
    requiresMobileTray: isMobile,
  });

  if (hasAddRootLevel) {
    steps.push({
      targetId: 'add-root-level',
      title: 'Add map topics',
      body: 'While the map is still only the centre plus first ring, add more top-level branches.',
      requiresMobileTray: isMobile,
    });
  }

  steps.push({
    targetId: 'share',
    title: 'Share',
    body: 'Copy a link so someone else can open this explored map in their browser.',
    requiresMobileTray: isMobile,
  });

  steps.push({
    targetId: 'pull-level',
    title: 'Explain siblings',
    body: 'Fetch explanations for every topic at the same level as the card or node you are on (great after you add subtopics).',
    requiresMobileTray: isMobile,
  });

  steps.push({
    targetId: 'preload-ring',
    title: UPFRONT_TOPICS_LABEL,
    body: 'Not the same as Graph vs Slow Burn — turn this on to fetch the main topic and every branch around it as soon as you search. Turn off to load each topic only when you open it.',
    requiresMobileTray: isMobile,
  });

  steps.push({
    targetId: 'export',
    title: 'Export HTML',
    body: 'Download a readable HTML file of explanations you have already loaded in this session.',
    requiresMobileTray: isMobile,
  });

  steps.push({
    targetId: 'session-recap',
    title: 'What I learned',
    body: 'After you open a few topics, tap here for a brief recap of your visit path. Use Copy to paste into WhatsApp or notes — same path reuses the saved recap until you explore more.',
    requiresMobileTray: isMobile,
    prepareDelay: isMobile ? 100 : 0,
  });

  if (hasCompare) {
    steps.push({
      targetId: 'compare',
      title: 'Compare',
      body: 'Open a side-by-side matrix when this session is a comparison map.',
      requiresMobileTray: isMobile,
    });
  }

  steps.push({
    targetId: 'replay',
    title: 'Replay my path',
    body: 'Step through the nodes you visited in order — handy after you explore in Graph view.',
    requiresMobileTray: isMobile,
  });

  if (hasSessions) {
    steps.push({
      targetId: 'sessions',
      title: 'Saved sessions',
      body: 'Open past explorations saved on this device, rename them, or export.',
      requiresMobileTray: isMobile,
    });
  }

  steps.push({
    targetId: 'mode-toggle',
    title: modeToggleTitle(isMobile),
    body: 'You are in Slow Burn — one topic at a time with Next in the panel. Switch here for the full interactive graph.',
    requiresMobileTray: isMobile,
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

function modeToggleTitle(isMobile) {
  return isMobile ? 'Graph view' : 'Slow Burn ↔ Graph view';
}

/** Pick a visible tour target when buttons are rendered twice (mobile tray + desktop). */
export function findToolbarTourTarget(targetId) {
  if (!targetId) return null;
  const nodes = document.querySelectorAll(`[data-toolbar-tour="${targetId}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width >= 2 && r.height >= 2) return el;
  }
  return nodes[0] ?? null;
}