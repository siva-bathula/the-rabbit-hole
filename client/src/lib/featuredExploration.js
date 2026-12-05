/**
 * Pre-built sample map for the home page — shows root overview, ring-1 topics, and one
 * expanded branch with explanations cached (no API needed).
 */

const TOPIC = 'How do vaccines work?';

function ringPos(i, n, radius) {
  const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
  return {
    fx: radius * Math.cos(angle),
    fy: radius * Math.sin(angle),
    x: radius * Math.cos(angle),
    y: radius * Math.sin(angle),
  };
}

function childArc(parentX, parentY, radialAngle, i, count, ringR = 165) {
  const ARC = (4 / 3) * Math.PI;
  const t = count > 1 ? i / (count - 1) : 0.5;
  const childAngle = radialAngle - ARC / 2 + t * ARC;
  const cx = parentX + Math.cos(childAngle) * ringR;
  const cy = parentY + Math.sin(childAngle) * ringR;
  return { fx: cx, fy: cy, x: cx, y: cy, vx: 0, vy: 0 };
}

function explain(title, summary, details, keyTakeaway) {
  return { title, summary, details, keyTakeaway, related: [] };
}

const ROOT_ID = 'root';
const RING_R = 210;
const RING_N = 6;

const mrnaBase = ringPos(2, RING_N, RING_R);
const radialAngle = Math.atan2(mrnaBase.fy, mrnaBase.fx);
const PUSH = 260;
const mrnaParentX = mrnaBase.fx + Math.cos(radialAngle) * PUSH;
const mrnaParentY = mrnaBase.fy + Math.sin(radialAngle) * PUSH;

const mrnaPushed = { ...mrnaBase, fx: mrnaParentX, fy: mrnaParentY, x: mrnaParentX, y: mrnaParentY };

const childDefs = [
  { id: 'mrna_spike', label: 'Spike protein target', group: 'mechanism' },
  { id: 'mrna_lnp', label: 'Lipid nanoparticles', group: 'theory' },
  { id: 'mrna_cells', label: 'B-cells & T-cells', group: 'mechanism' },
  { id: 'mrna_boost', label: 'Boosters & variants', group: 'example' },
];

const childNodes = childDefs.map((c, i) => ({
  ...c,
  depth: 2,
  ...childArc(mrnaParentX, mrnaParentY, radialAngle, i, childDefs.length),
}));

const ringNodes = [
  { id: 'immune_memory', label: 'Immune memory', group: 'theory', depth: 1 },
  { id: 'antigens', label: 'Antigens & pathogens', group: 'mechanism', depth: 1 },
  { id: 'mrna', label: 'mRNA vaccines', group: 'core', depth: 1 },
  { id: 'safety', label: 'Safety & side effects', group: 'example', depth: 1 },
  { id: 'herd', label: 'Herd immunity', group: 'example', depth: 1 },
  { id: 'trials', label: 'Clinical trials', group: 'history', depth: 1 },
].map((n, i) => {
  if (n.id === 'mrna') return { ...n, ...mrnaPushed };
  return { ...n, ...ringPos(i, RING_N, RING_R) };
});

const nodes = [
  { id: ROOT_ID, label: TOPIC.replace('?', ''), group: 'core', depth: 0, fx: 0, fy: 0, x: 0, y: 0 },
  ...ringNodes,
  ...childNodes,
];

const links = [
  { source: ROOT_ID, target: 'immune_memory' },
  { source: ROOT_ID, target: 'antigens' },
  { source: ROOT_ID, target: 'mrna' },
  { source: ROOT_ID, target: 'safety' },
  { source: ROOT_ID, target: 'herd' },
  { source: ROOT_ID, target: 'trials' },
  ...childDefs.map((c) => ({ source: 'mrna', target: c.id })),
];

const parentLabelOf = new Map([
  ['immune_memory', TOPIC.replace('?', '')],
  ['antigens', TOPIC.replace('?', '')],
  ['mrna', TOPIC.replace('?', '')],
  ['safety', TOPIC.replace('?', '')],
  ['herd', TOPIC.replace('?', '')],
  ['trials', TOPIC.replace('?', '')],
  ...childDefs.map((c) => [c.id, 'mRNA vaccines']),
]);

const explanationCache = new Map([
  [
    ROOT_ID,
    {
      explanation: explain(
        TOPIC.replace('?', ''),
        'Vaccines train your immune system to recognise germs before you meet the real thing — so your body can respond faster and often prevent serious illness.',
        [
          'They expose you to a safe form of a pathogen or its blueprint, not a full infection.',
          'Memory B- and T-cells remember that target for months or years.',
          'Herd immunity appears when enough people are protected that spread slows for everyone.',
        ],
        'A vaccine is practice for your immune system — not a cure for an active infection.',
      ),
      deeper: null,
    },
  ],
  [
    'immune_memory',
    {
      explanation: explain(
        'Immune memory',
        'After a first encounter, some lymphocytes become long-lived memory cells. A second exposure triggers a faster, stronger response.',
        [
          'Memory B-cells can churn out antibodies quickly.',
          'Memory T-cells help kill infected cells and coordinate the response.',
        ],
        'Vaccination works because immune memory sticks around.',
      ),
      deeper: null,
    },
  ],
  [
    'antigens',
    {
      explanation: explain(
        'Antigens & pathogens',
        'Antigens are molecular shapes on viruses or bacteria that the immune system learns to detect. Vaccines use selected antigens or instructions to build them.',
        [
          'Your body does not need the whole pathogen to learn — often one protein is enough.',
          'Too little stimulus may mean weak memory; too much live pathogen can mean disease risk.',
        ],
        'Vaccines pick the safest antigen signal that still teaches memory.',
      ),
      deeper: null,
    },
  ],
  [
    'mrna',
    {
      explanation: explain(
        'mRNA vaccines',
        'mRNA vaccines deliver temporary genetic instructions so your own cells make a harmless viral protein (for example spike). Your immune system then targets that protein.',
        [
          'The mRNA is broken down within days; it does not enter the cell nucleus.',
          'No live virus is used, so you cannot get COVID from the mRNA vaccine itself.',
          'Try Add subtopics on other ring nodes — or Read more here for depth without growing the map.',
        ],
        'mRNA is a message, not the virus — your cells make the practice target.',
      ),
      deeper: null,
    },
  ],
  [
    'mrna_spike',
    {
      explanation: explain(
        'Spike protein target',
        'Coronaviruses use spike protein to enter cells. Training immunity against spike blocks that entry step.',
        [
          'The vaccine shows spike shape without delivering infectious virus.',
          'Updated boosters can match newly common spike variants.',
        ],
        'Block the spike, block the front door.',
      ),
      deeper: null,
    },
  ],
  [
    'safety',
    {
      explanation: explain(
        'Safety & side effects',
        'Common effects are sore arm, fatigue, or fever for a day or two — signs the immune system is responding. Rare serious events are monitored continuously.',
        [
          'Large trials establish benefit versus risk before rollout.',
          'Reporting systems track rare events after millions of doses.',
        ],
        'Mild short-term reactions are expected; safety monitoring does not stop after approval.',
      ),
      deeper: null,
    },
  ],
]);

export const FEATURED_EXPLORATION_MODE = 'slow';

export const FEATURED_EXPLORATION = {
  topic: TOPIC,
  /** Shorter label for the home card */
  title: 'How do vaccines work?',
  blurb: 'Guided Slow Burn sample — start at the overview, move with Next, and try Add subtopics on a branch.',
  nodeCount: nodes.length,
  suggestedMode: FEATURED_EXPLORATION_MODE,
};

export function getFeaturedExplorationSnap() {
  return {
    graphData: { nodes, links },
    expandedNodes: new Set(['mrna']),
    rootLabel: TOPIC.replace('?', ''),
    sessionTopic: TOPIC,
    groundingContext: '',
    parentLabelOf,
    originalPosition: new Map([['mrna', { x: mrnaBase.x, y: mrnaBase.y }]]),
    explanationCache,
    expandDataCache: new Map(),
    comparisonSubjects: null,
    comparisonAlignment: null,
  };
}

/** Exploration path for path replay / folder ticks on the sample route */
export const FEATURED_EXPLORATION_PATH = [ROOT_ID, 'immune_memory', 'mrna', 'mrna_spike'];