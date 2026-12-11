/** Explanation depth modes (server `mode` param on /api/explain and /api/deepen). */
export const EXPLAIN_MODES = [
  { id: 'eli5', label: 'Like I am 5', shortLabel: "I'm 5" },
  { id: 'layman', label: 'Layman', shortLabel: 'Layman' },
  { id: 'normal', label: 'Normal', shortLabel: 'Normal' },
  { id: 'expert', label: 'Expert', shortLabel: 'Expert' },
  { id: 'verbose', label: 'Verbose', shortLabel: 'Verbose' },
];

const LABEL_BY_ID = Object.fromEntries(EXPLAIN_MODES.map((m) => [m.id, m.label]));

export function explainModeLabel(modeId) {
  return LABEL_BY_ID[modeId] || modeId;
}