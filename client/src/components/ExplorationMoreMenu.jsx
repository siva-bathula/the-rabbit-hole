import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';

function MenuSectionLabel({ children }) {
  return (
    <p className="px-3.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
      {children}
    </p>
  );
}

function MenuRowButton({ icon, title, subtitle, onClick, disabled, tourId }) {
  return (
    <button
      type="button"
      disabled={disabled}
      data-toolbar-tour={tourId}
      onClick={onClick}
      className="w-full px-3.5 py-2 flex items-start gap-2.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <span className="w-4 h-4 mt-0.5 shrink-0 text-brand-600 dark:text-brand-400 [&>svg]:w-4 [&>svg]:h-4">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">{title}</span>
        {subtitle ? (
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</span>
        ) : null}
      </span>
    </button>
  );
}

function MenuToggleRow({
  title,
  subtitle,
  checked,
  onToggle,
  tourId,
  disabled,
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      data-toolbar-tour={tourId}
      onClick={onToggle}
      className="w-full px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition text-left cursor-pointer disabled:opacity-40"
    >
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">{title}</span>
        {subtitle ? (
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</span>
        ) : null}
      </span>
      <span
        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
          checked ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-700'
        }`}
      >
        <span
          className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

function Divider() {
  return <div className="my-1.5 h-px bg-slate-200/80 dark:bg-slate-800" />;
}

const icons = {
  recap: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
      />
    </svg>
  ),
  replay: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"
      />
    </svg>
  ),
  export: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
      />
    </svg>
  ),
  sessions: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z"
      />
    </svg>
  ),
  addRoot: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
    </svg>
  ),
  pullLevel: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" d="M4 7.5h16" />
      <path strokeLinecap="round" d="M7 7.5V10M12 7.5V10M17 7.5V10" />
      <circle cx="7" cy="15.5" r="2.5" strokeWidth={2} />
      <circle cx="12" cy="15.5" r="2.5" strokeWidth={2} />
      <circle cx="17" cy="15.5" r="2.5" strokeWidth={2} />
    </svg>
  ),
  compare: (
    <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
      />
    </svg>
  ),
};

const ExplorationMoreMenu = forwardRef(function ExplorationMoreMenu(
  {
  colorTheme,
  onColorThemeToggle,
  preloadRingEnabled,
  onPreloadToggle,
  preloadSubtitle,
  preloadDisabled,
  onRecap,
  recapDisabled,
  onReplay,
  replayDisabled,
  onExportHtml,
  exportDisabled,
  onOpenSessions,
  sessionsCount = 0,
  graphAddRoot,
  graphPullLevel,
  graphCompare,
  signedIn = false,
},
  ref,
) {
  const showMapSection =
    signedIn && (graphAddRoot || graphPullLevel || graphCompare);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const menuId = useId();
  const isDark = colorTheme !== 'light';

  const close = () => setOpen(false);

  useImperativeHandle(ref, () => ({
    open: () => setOpen(true),
    close,
  }));

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) close();
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const run = (fn) => {
    if (typeof fn !== 'function') return;
    close();
    fn();
  };

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        id={`${menuId}-trigger`}
        aria-label="More options"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={open ? `${menuId}-panel` : undefined}
        data-toolbar-tour="more-menu"
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
        title="More options"
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>

      {open ? (
        <div
          id={`${menuId}-panel`}
          role="menu"
          aria-labelledby={`${menuId}-trigger`}
          className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#171624] border border-slate-200/90 dark:border-slate-700/90 shadow-2xl py-2 z-[60] text-left max-h-[min(70vh,28rem)] overflow-y-auto"
        >
          {signedIn ? (
            <>
              <MenuSectionLabel>This Rabbit Hole</MenuSectionLabel>
              <MenuRowButton
                tourId="session-recap"
                icon={icons.recap}
                title="What I Learned"
                subtitle="Summarize visited topics"
                disabled={recapDisabled}
                onClick={() => run(onRecap)}
              />
              <MenuRowButton
                tourId="replay"
                icon={icons.replay}
                title="Replay Journey"
                subtitle="Animate visited nodes in order"
                disabled={replayDisabled}
                onClick={() => run(onReplay)}
              />
              <MenuRowButton
                tourId="export"
                icon={icons.export}
                title="Export as HTML"
                subtitle="Download an offline copy"
                disabled={exportDisabled}
                onClick={() => run(onExportHtml)}
              />
            </>
          ) : null}

          {showMapSection ? (
            <>
              <Divider />
              <MenuSectionLabel>Map</MenuSectionLabel>
              {graphAddRoot?.visible ? (
                <MenuRowButton
                  tourId="add-root-level"
                  icon={icons.addRoot}
                  title="Add Topics to Map"
                  subtitle={graphAddRoot.subtitle}
                  disabled={graphAddRoot.disabled}
                  onClick={() => run(graphAddRoot.onClick)}
                />
              ) : null}
              {graphPullLevel ? (
                <MenuRowButton
                  tourId="pull-level"
                  icon={icons.pullLevel}
                  title="Pull Sibling Level"
                  subtitle={graphPullLevel.subtitle}
                  disabled={graphPullLevel.disabled}
                  onClick={() => run(graphPullLevel.onClick)}
                />
              ) : null}
              {graphCompare?.visible ? (
                <MenuRowButton
                  tourId="compare"
                  icon={icons.compare}
                  title="Compare Topics"
                  subtitle="Side-by-side matrix"
                  disabled={graphCompare.disabled}
                  onClick={() => run(graphCompare.onClick)}
                />
              ) : null}
            </>
          ) : null}

          {signedIn ? <Divider /> : null}

          <MenuSectionLabel>Library</MenuSectionLabel>
          <MenuRowButton
            tourId="sessions"
            icon={icons.sessions}
            title="Saved Sessions"
            subtitle={
              sessionsCount > 0 ? `${sessionsCount} saved` : 'Open past rabbit holes'
            }
            disabled={!onOpenSessions}
            onClick={() => run(onOpenSessions)}
          />

          <Divider />

          <MenuSectionLabel>Preferences</MenuSectionLabel>
          <MenuToggleRow
            tourId="theme"
            title="Dark Mode"
            subtitle={isDark ? 'Dark theme active' : 'Light theme active'}
            checked={isDark}
            onToggle={() => onColorThemeToggle?.()}
          />
          {signedIn ? (
            <MenuToggleRow
              tourId="preload-ring"
              title="Preload All Topics"
              subtitle={preloadSubtitle}
              checked={preloadRingEnabled}
              disabled={preloadDisabled}
              onToggle={() => onPreloadToggle?.()}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

export default ExplorationMoreMenu;