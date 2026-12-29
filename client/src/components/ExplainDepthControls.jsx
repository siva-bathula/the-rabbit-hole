import RegenerateExplanationButton from './RegenerateExplanationButton.jsx';
import { EXPLAIN_MODES_UI } from '../lib/explainModes.js';

/**
 * Depth mode picker + optional regenerate on one row. Full mode name in title/aria-label.
 * variant="editorial" matches desktop Slow Burn mockup (segmented control + regenerate on the right).
 */
export default function ExplainDepthControls({
  explainMode,
  onExplainModeChange,
  showRegenerate = false,
  onRegenerate,
  isLoading = false,
  headerSpinner = false,
  variant = 'default',
  className = 'mt-3',
}) {
  const editorial = variant === 'editorial';
  const chipBase = editorial
    ? 'px-4 py-1.5 rounded-lg text-xs font-semibold transition-all'
    : 'rh-depth-chip rounded-md font-medium transition-all';
  const chipActive = editorial
    ? 'bg-brand-600 text-white shadow-sm'
    : 'bg-brand-600 text-white shadow-sm';
  const chipIdle = editorial
    ? 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
    : 'rh-depth-opt';

  return (
    <div
      className={`flex flex-wrap items-center gap-2 min-w-0 overflow-hidden ${
        editorial ? 'sm:w-full sm:justify-between sm:gap-3' : ''
      } ${className}`}
    >
      <div
        className={
          editorial
            ? 'inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-[#191826] border border-slate-200/80 dark:border-slate-800 w-fit max-w-full'
            : 'rh-depth-switcher rh-depth-switcher-grid rounded-lg w-fit max-w-full'
        }
        role="group"
        aria-label="Explanation depth"
      >
        {EXPLAIN_MODES_UI.map(({ id, label, shortLabel }) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            onClick={() => onExplainModeChange?.(id)}
            className={`${chipBase} ${explainMode === id ? chipActive : chipIdle}`}
          >
            {shortLabel ?? label}
          </button>
        ))}
      </div>

      {headerSpinner && !showRegenerate && (
        <div
          className="w-3.5 h-3.5 rounded-full border-2 border-brand-400/30 border-t-brand-500 animate-spin flex-shrink-0"
          aria-hidden
        />
      )}

      {showRegenerate && (
        <RegenerateExplanationButton onClick={onRegenerate} disabled={isLoading} />
      )}
    </div>
  );
}