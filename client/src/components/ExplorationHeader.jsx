import ThemeToggle from './ThemeToggle.jsx';
import { isGraphViewMode } from '../lib/explorationMode.js';

export default function ExplorationHeader({
  topicLabel = '',
  readCount = 0,
  totalNodes = 0,
  mode,
  onModeChange,
  onBack,
  onShare,
  shareCopied = false,
  isSharing = false,
  colorTheme,
  onColorThemeToggle,
  showSlowBurnTreeToggle = false,
  slowBurnSidebarOpen = true,
  onToggleSlowBurnSidebar,
  focusModeEnabled = false,
  onToggleFocusMode,
  showFocusMode = false,
  extraDesktopActions = null,
  mobileToolsToggle = null,
}) {
  const graphActive = isGraphViewMode(mode);
  const readBadge =
    totalNodes > 0 && readCount > 0 ? (
      <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
        ✓ {readCount} read
      </span>
    ) : null;

  const modeSwitch = (
    <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-xs font-semibold shrink-0">
      <button
        type="button"
        data-toolbar-tour="mode-graph"
        aria-pressed={graphActive}
        onClick={() => onModeChange('fast')}
        className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
          graphActive
            ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-brand-300 shadow-sm'
            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        Graph
      </button>
      <button
        type="button"
        data-toolbar-tour="mode-slow"
        aria-pressed={!graphActive}
        onClick={() => onModeChange('slow')}
        className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
          !graphActive
            ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-brand-300 shadow-sm'
            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        Slow Burn
      </button>
    </div>
  );

  return (
    <header className="pointer-events-auto h-14 px-3 sm:px-4 bg-white/95 dark:bg-[#15141F]/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onBack}
          data-toolbar-tour="new-search"
          className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0"
          title="Back to home"
          aria-label="Back to home"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
        </button>

        {showSlowBurnTreeToggle ? (
          <button
            type="button"
            onClick={onToggleSlowBurnSidebar}
            data-toolbar-tour="slow-sidebar-toggle"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0"
            title="Toggle topic tree"
            aria-label="Toggle topic tree"
            aria-pressed={slowBurnSidebarOpen}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16" />
            </svg>
          </button>
        ) : null}

        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[10rem] sm:max-w-md">
            {topicLabel || 'Exploration'}
          </span>
          {readBadge}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {modeSwitch}

        {showFocusMode && graphActive ? (
          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              focusModeEnabled
                ? 'bg-brand-50 dark:bg-brand-600/20 border-brand-300 dark:border-brand-500/40 text-brand-700 dark:text-brand-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
            title="Dim unrelated branches"
            aria-pressed={focusModeEnabled}
            aria-label="Focus mode"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                focusModeEnabled ? 'bg-brand-600 dark:bg-brand-400' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
            <span className="hidden lg:inline">Focus Mode</span>
          </button>
        ) : null}

        {onShare ? (
          <button
            type="button"
            onClick={onShare}
            disabled={isSharing}
            data-toolbar-tour="share"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-40"
          >
            {shareCopied ? 'Copied!' : 'Share'}
          </button>
        ) : null}

        {extraDesktopActions}

        {onColorThemeToggle ? (
          <ThemeToggle
            theme={colorTheme}
            onToggle={onColorThemeToggle}
            compact
            tourId="theme"
            className="!border-slate-200 dark:!border-slate-700 !bg-white dark:!bg-slate-900 rh-home-theme-toggle"
          />
        ) : null}

        {mobileToolsToggle}
      </div>

    </header>
  );
}