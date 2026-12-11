import RegenerateExplanationButton from './RegenerateExplanationButton.jsx';
import { EXPLAIN_MODES } from '../lib/explainModes.js';

/**
 * Depth mode picker + regenerate. Five equal columns; full mode name in title/aria-label.
 */
export default function ExplainDepthControls({
  explainMode,
  onExplainModeChange,
  showRegenerate = false,
  onRegenerate,
  isLoading = false,
  headerSpinner = false,
  className = 'mt-3',
}) {
  return (
    <div className={`space-y-2 min-w-0 overflow-hidden ${className}`}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="rh-text-muted text-xs font-medium tracking-wide">Depth</span>
        <div className="flex items-center gap-2 flex-shrink-0">
          {headerSpinner && (
            <div
              className="w-3.5 h-3.5 rounded-full border-2 border-purple-400/30 border-t-purple-400 animate-spin"
              aria-hidden
            />
          )}
          {showRegenerate && (
            <RegenerateExplanationButton onClick={onRegenerate} disabled={isLoading} />
          )}
        </div>
      </div>

      <div
        className="rh-depth-switcher rh-depth-switcher-grid rounded-lg w-full max-w-full"
        role="group"
        aria-label="Explanation depth"
      >
        {EXPLAIN_MODES.map(({ id, label, shortLabel }) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            onClick={() => onExplainModeChange?.(id)}
            className={`rh-depth-chip rounded-md font-medium transition-all ${
              explainMode === id
                ? 'bg-purple-600 text-white shadow-sm'
                : 'rh-depth-opt'
            }`}
          >
            {shortLabel ?? label}
          </button>
        ))}
      </div>
    </div>
  );
}
