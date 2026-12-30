import { useState, useCallback } from 'react';
import BrandMark from './home/BrandMark.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import AuthHeaderControl from './AuthHeaderControl.jsx';

export default function AppNavHeader({
  savedSessionCount = 0,
  colorTheme = 'dark',
  onColorThemeToggle,
  onHomeClick,
  onTakeTour,
  tourDisabled = false,
  /** When false, theme stays in search Preferences only on desktop; mobile drawer can still toggle if onColorThemeToggle is set. */
  showHeaderThemeToggle = true,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const navLinkClass =
    'px-3.5 py-1.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition';

  return (
    <header className="sticky top-0 z-30 backdrop-blur-md bg-[#FAF9F7]/85 dark:bg-[#0E0D14]/85 border-b border-slate-200/70 dark:border-slate-800/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onHomeClick}
          className="flex items-center gap-2.5 group focus:outline-none min-w-0"
        >
          <BrandMark size="lg" className="group-hover:scale-105 transition-transform" />
          <span className="font-extrabold tracking-tight text-base sm:text-lg text-slate-900 dark:text-white truncate">
            The Rabbit Hole
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-1" aria-label="Main">
          <a href="/featured" className={navLinkClass}>
            Explore featured
          </a>
          <a href="/library" className={`${navLinkClass} inline-flex items-center gap-1.5`}>
            Your Library
            {savedSessionCount > 0 ? (
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-100 dark:bg-brand-600/30 text-brand-700 dark:text-brand-200">
                {savedSessionCount}
              </span>
            ) : null}
          </a>
          {onTakeTour ? (
            <button
              type="button"
              onClick={onTakeTour}
              disabled={tourDisabled}
              className={`${navLinkClass} disabled:opacity-45 disabled:pointer-events-none text-brand-700 dark:text-brand-300 font-semibold`}
            >
              Take a tour
            </button>
          ) : null}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="/how-it-works.html"
            aria-label="How it works"
            title="How it works"
            className="hidden sm:flex w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 items-center justify-center text-slate-600 dark:text-slate-300 hover:border-brand-400 text-sm font-semibold transition"
          >
            ?
          </a>

          <AuthHeaderControl compact />

          {onColorThemeToggle && showHeaderThemeToggle ? (
            <ThemeToggle
              theme={colorTheme}
              onToggle={onColorThemeToggle}
              compact
              className="!border-slate-200 dark:!border-slate-700 !bg-white dark:!bg-slate-900 !text-slate-600 dark:!text-slate-300 hover:!border-brand-400 rh-home-theme-toggle"
            />
          ) : null}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200"
            onClick={() => setMobileOpen((o) => !o)}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
              {mobileOpen ? (
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1">
          <a href="/featured" className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800" onClick={closeMobile}>
            Explore featured
          </a>
          <a href="/library" className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800" onClick={closeMobile}>
            Your Library
            {savedSessionCount > 0 ? ` (${savedSessionCount})` : ''}
          </a>
          <a href="/how-it-works.html" className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800" onClick={closeMobile}>
            How it works
          </a>
          {onTakeTour ? (
            <button
              type="button"
              disabled={tourDisabled}
              onClick={() => {
                closeMobile();
                onTakeTour();
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45"
            >
              Take a tour
            </button>
          ) : null}
          {onColorThemeToggle ? (
            <div className="pt-2 mt-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between px-3 py-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Dark mode</span>
              <button
                type="button"
                onClick={() => onColorThemeToggle()}
                className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                {colorTheme === 'dark' ? 'On' : 'Off'}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}