export { computeFocusHighlightIds } from './graphFocusHighlight.js';

/** Whether a layout node should render at full opacity when focus mode is on. */
export function isNodeFocusedInGraph(focusModeActive, focusHighlightIds, nodeId) {
  if (!focusModeActive) return true;
  if (!(focusHighlightIds instanceof Set)) return true;
  return focusHighlightIds.has(nodeId);
}