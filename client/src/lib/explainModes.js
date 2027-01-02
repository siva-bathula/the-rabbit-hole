/** Explanation depth modes (server `mode` param on /api/explain and /api/deepen). */
export const EXPLAIN_MODES = [
  { id: 'eli5', label: 'Like I am 5', shortLabel: "I'm 5" },
  { id: 'layman', label: 'Layman', shortLabel: 'Layman' },
  { id: 'normal', label: 'Normal', shortLabel: 'Normal' },
  { id: 'expert', label: 'Expert', shortLabel: 'Expert' },
  { id: 'verbose', label: 'Verbose', shortLabel: 'Verbose' },
];

/** Modes shown in the depth picker (Layman and Verbose remain API/cache-only). */
export const EXPLAIN_MODES_UI = EXPLAIN_MODES.filter((m) =>
  ['eli5', 'normal', 'expert'].includes(m.id),
);

const UI_MODE_IDS = new Set(EXPLAIN_MODES_UI.map((m) => m.id));

/** Map persisted or cached hidden modes to a visible picker value. */
export function normalizeExplainModeForUi(modeId) {
  if (UI_MODE_IDS.has(modeId)) return modeId;
  return 'normal';
}

const LABEL_BY_ID = Object.fromEntries(EXPLAIN_MODES.map((m) => [m.id, m.label]));

export function explainModeLabel(modeId) {
  return LABEL_BY_ID[modeId] || modeId;
}