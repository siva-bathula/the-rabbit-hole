/**
 * Dark ↔ light colour theme (persisted). Use on home + graph toolbar.
 */
export default function ThemeToggle({
  theme = 'dark',
  onToggle,
  compact = false,
  className = '',
  tourId,
}) {
  const isLight = theme === 'light';
  const label = isLight ? 'Switch to dark mode' : 'Switch to light mode';

  return (
    <button
      type="button"
      onClick={onToggle}
      data-toolbar-tour={tourId || undefined}
      title={label}
      aria-label={label}
      className={`rh-theme-toggle inline-flex items-center justify-center rounded-xl border transition-all
        text-white/55 hover:text-white/90 hover:bg-white/10 border-white/10 hover:border-white/20
        ${compact ? 'p-2 flex-shrink-0' : 'gap-2 px-3 py-2 text-sm font-medium'}
        ${className}`}
      style={{ background: 'rgba(255,255,255,0.04)' }}
    >
      {isLight ? (
        <svg className={compact ? 'w-4 h-4' : 'w-4 h-4'} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
          />
        </svg>
      ) : (
        <svg className={compact ? 'w-4 h-4' : 'w-4 h-4'} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>
      )}
      {!compact && <span>{isLight ? 'Dark' : 'Light'}</span>}
    </button>
  );
}