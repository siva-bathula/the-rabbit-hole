import { useState, useRef, useEffect } from 'react';
import { isGraphViewMode } from '../../lib/explorationMode.js';

function ModeIconGraph({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="2.5" />
      <circle cx="5" cy="6" r="2" />
      <circle cx="19" cy="6" r="2" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="18" r="2" />
      <path d="M10 10.5L6.5 7.5M14 10.5l3.5-3M10 13.5l-2.5 3M14 13.5l2.5 3" />
    </svg>
  );
}

function ModeIconSlow({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" d="M4 6h16M4 12h12M4 18h8" />
    </svg>
  );
}

export default function HeroSearchCard({
  topic,
  onTopicChange,
  onSubmit,
  explorationLocked,
  isLoading,
  mode,
  onModeChange,
  preloadRingEnabled,
  onPreloadRingChange,
  preloadSubtitle,
  colorTheme = 'dark',
  onColorThemeToggle,
  starterTopics = [],
  onStarterTopic,
  inputRef: inputRefProp,
  placeholder,
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const localRef = useRef(null);
  const inputRef = inputRefProp || localRef;
  useEffect(() => {
    if (!optionsOpen) return;
    const close = (e) => {
      if (e.target.closest?.('[data-options-root]')) return;
      setOptionsOpen(false);
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [optionsOpen]);

  const graphActive = isGraphViewMode(mode);
  const isDark = colorTheme !== 'light';

  const modeBtnActive =
    'px-2.5 py-1 rounded-md bg-white dark:bg-slate-700 text-brand-700 dark:text-brand-300 shadow-sm flex items-center gap-1.5 transition';
  const modeBtnIdle =
    'px-2.5 py-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition';

  return (
    <section className="max-w-3xl mx-auto text-center">
      <h1 className="text-[26px] sm:text-3xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
        Explore any idea,{' '}
        <span className="text-brand-600 dark:text-brand-400">branch by branch.</span>
      </h1>
      <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
        Not another answer box — turn any question into an interactive knowledge map you can click
        through at your own depth.
      </p>

      <form
        onSubmit={onSubmit}
        className="mt-6 bg-white dark:bg-[#161522] rounded-2xl shadow-lg shadow-brand-600/5 dark:shadow-black/40 border border-slate-200/90 dark:border-slate-700/80 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15 transition-all p-2.5 sm:p-3 text-left"
      >
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={topic}
            onChange={(e) => onTopicChange(e.target.value)}
            placeholder={placeholder}
            disabled={explorationLocked || isLoading}
            autoFocus={!explorationLocked}
            className="w-full bg-transparent px-2.5 py-2 text-base sm:text-lg text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none disabled:opacity-55"
          />
          <button
            type="submit"
            disabled={explorationLocked || isLoading || !String(topic || '').trim()}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white font-semibold text-sm shadow-sm transition active:scale-95"
          >
            <span className="hidden sm:inline">Explore</span>
            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </button>
        </div>

        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 px-1">
          <div
            className="inline-flex items-center bg-slate-100 dark:bg-slate-800/90 p-0.5 rounded-lg text-xs font-medium"
            role="group"
            aria-label="Exploration view"
          >
            <button
              type="button"
              disabled={explorationLocked}
              onClick={() => onModeChange('fast')}
              className={graphActive ? modeBtnActive : modeBtnIdle}
            >
              <ModeIconGraph className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Graph view</span>
              <span className="sm:hidden">Graph</span>
            </button>
            <button
              type="button"
              disabled={explorationLocked}
              onClick={() => onModeChange('slow')}
              className={!graphActive ? modeBtnActive : modeBtnIdle}
            >
              <ModeIconSlow className="w-3.5 h-3.5" />
              Slow Burn
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="hidden sm:inline">
              {graphActive
                ? 'Pan & zoom the full map — click any node to read'
                : 'Guided reading, one branch at a time'}
            </span>
            <div className="relative" data-options-root>
              <button
                type="button"
                onClick={() => setOptionsOpen((o) => !o)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition"
                title="Preferences"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span className="hidden sm:inline">Preferences</span>
              </button>
              {optionsOpen ? (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#171624] border border-slate-200/90 dark:border-slate-700/90 shadow-2xl py-2 z-20 text-left">
                  <p className="px-3.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Preferences
                  </p>
                  {onColorThemeToggle ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isDark}
                      data-toolbar-tour="theme"
                      onClick={() => onColorThemeToggle()}
                      className="w-full px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition text-left cursor-pointer"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                          Dark Mode
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {isDark ? 'Dark theme active' : 'Light theme active'}
                        </span>
                      </span>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                          isDark ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                            isDark ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preloadRingEnabled}
                    disabled={explorationLocked}
                    data-toolbar-tour="preload-ring"
                    onClick={() => onPreloadRingChange?.(!preloadRingEnabled)}
                    className="w-full px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition text-left cursor-pointer disabled:opacity-40"
                  >
                    <span className="min-w-0 pr-2">
                      <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Preload All Topics
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {preloadSubtitle ||
                          (preloadRingEnabled
                            ? 'On · load hub and branches after search'
                            : 'Off · load each topic when opened')}
                      </span>
                    </span>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                        preloadRingEnabled ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                          preloadRingEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </form>

      {starterTopics.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs px-1">
          <span className="text-slate-400 dark:text-slate-500 font-medium">Try:</span>
          {starterTopics.map((t) => (
            <button
              key={t}
              type="button"
              disabled={explorationLocked || isLoading}
              onClick={() => onStarterTopic?.(t)}
              className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-brand-400 hover:text-brand-700 dark:hover:text-brand-300 transition shadow-sm disabled:opacity-45"
            >
              {t}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}