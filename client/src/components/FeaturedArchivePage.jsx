import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchFeaturedCalendarMeta,
  fetchFeaturedCalendarMonthTopics,
  getCachedFeaturedCalendarMeta,
} from '../lib/featuredApi.js';
import { FEATURED_FIRST_DATE_KEY, getIstDateKey } from '../lib/featuredConstants.js';
import { errorKindFromError } from '../lib/apiErrors.js';
import RequestNotice from './RequestNotice.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { y, m: m - 1, d };
}

function dateKeyFromParts(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function daysInMonth(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

function compareDateKeys(a, b) {
  return a.localeCompare(b);
}

function isDateKeyEnabled(dateKey, first, last) {
  return compareDateKeys(dateKey, first) >= 0 && compareDateKeys(dateKey, last) <= 0;
}

export default function FeaturedArchivePage({
  onPickArchiveDate,
  onCopyFeaturedShareLink,
  deepLinkDateKey = null,
  colorTheme = 'dark',
  onColorThemeToggle,
}) {
  const [meta, setMeta] = useState(() => getCachedFeaturedCalendarMeta());
  const [metaError, setMetaError] = useState('');
  const [view, setView] = useState(() => {
    const [y, m] = getIstDateKey().split('-').map(Number);
    return { y, m: m - 1 };
  });
  const [loadingDate, setLoadingDate] = useState(null);
  const [pickError, setPickError] = useState('');
  const [pickErrorKind, setPickErrorKind] = useState('error');
  const [viewInitialized, setViewInitialized] = useState(false);
  const [monthTopics, setMonthTopics] = useState({});
  const istToday = getIstDateKey();

  useEffect(() => {
    let cancelled = false;
    const month = view.m + 1;
    fetchFeaturedCalendarMonthTopics(view.y, month)
      .then((topics) => {
        if (!cancelled) setMonthTopics(topics);
      })
      .catch(() => {
        if (!cancelled) setMonthTopics({});
      });
    return () => {
      cancelled = true;
    };
  }, [view.y, view.m]);

  useEffect(() => {
    let cancelled = false;
    fetchFeaturedCalendarMeta()
      .then((data) => {
        if (!cancelled) setMeta(data);
      })
      .catch((e) => {
        if (!cancelled) setMetaError(e?.message || 'Could not load calendar');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const first = meta?.firstDateKey ?? FEATURED_FIRST_DATE_KEY;
  const last = meta?.lastSelectableDateKey ?? meta?.todayDateKey ?? istToday;
  const todayKey = meta?.todayDateKey ?? istToday;

  const monthLabel = useMemo(
    () =>
      new Date(view.y, view.m, 1).toLocaleString('en-IN', {
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }),
    [view.y, view.m],
  );

  const cells = useMemo(() => {
    const startDow = new Date(view.y, view.m, 1).getDay();
    const dim = daysInMonth(view.y, view.m);
    const out = [];
    for (let i = 0; i < startDow; i++) out.push({ empty: true, key: `e${i}` });
    for (let d = 1; d <= dim; d++) {
      const dateKey = dateKeyFromParts(view.y, view.m, d);
      const enabled = isDateKeyEnabled(dateKey, first, last);
      out.push({
        empty: false,
        key: dateKey,
        dateKey,
        day: d,
        enabled,
        isToday: dateKey === todayKey,
      });
    }
    return out;
  }, [view.y, view.m, first, last, todayKey]);

  const canPrev = useMemo(() => {
    const fk = dateKeyFromParts(view.y, view.m, 1);
    return compareDateKeys(fk, first) > 0;
  }, [view.y, view.m, first]);

  const canNext = useMemo(() => {
    const dim = daysInMonth(view.y, view.m);
    const lk = dateKeyFromParts(view.y, view.m, dim);
    return compareDateKeys(lk, last) < 0;
  }, [view.y, view.m, last]);

  const shiftMonth = (delta) => {
    setPickError('');
    setView((v) => {
      const nd = new Date(v.y, v.m + delta, 1);
      return { y: nd.getFullYear(), m: nd.getMonth() };
    });
  };

  const onPickDate = useCallback(
    async (dateKey) => {
      if (!isDateKeyEnabled(dateKey, first, last)) return;
      setPickError('');
      setPickErrorKind('error');
      setLoadingDate(dateKey);
      try {
        await onPickArchiveDate?.(dateKey);
      } catch (e) {
        const msg =
          e?.payload?.error ||
          e?.message ||
          'Could not load that day’s exploration';
        setPickError(msg);
        setPickErrorKind(errorKindFromError(e));
      } finally {
        setLoadingDate(null);
      }
    },
    [first, last, onPickArchiveDate],
  );

  useEffect(() => {
    if (!meta || viewInitialized) return;
    const anchorKey =
      deepLinkDateKey &&
      isDateKeyEnabled(deepLinkDateKey, first, last)
        ? deepLinkDateKey
        : todayKey;
    const { y, m } = parseDateKey(anchorKey);
    setView({ y, m });
    setViewInitialized(true);
  }, [meta, todayKey, viewInitialized, deepLinkDateKey, first, last]);

  const deepLinkCatalog = deepLinkDateKey ? monthTopics[deepLinkDateKey] : null;
  const deepLinkTitle =
    deepLinkCatalog?.title?.trim() ||
    deepLinkCatalog?.topic?.trim() ||
    (deepLinkDateKey ? deepLinkDateKey : '');
  const deepLinkBlurb = deepLinkCatalog?.blurb?.trim() || '';

  const autoOpenTriedRef = useRef(false);
  useEffect(() => {
    if (autoOpenTriedRef.current) return;
    if (!deepLinkDateKey || !meta) return;
    if (window.location.hash !== '#open') return;
    if (!isDateKeyEnabled(deepLinkDateKey, first, last)) return;
    autoOpenTriedRef.current = true;
    onPickDate(deepLinkDateKey);
  }, [deepLinkDateKey, meta, first, last, onPickDate]);

  return (
    <div className="min-h-screen flex flex-col rh-page-bg rh-hero-glow rh-home-grid px-4 py-10 relative">
      {onColorThemeToggle && (
        <div className="absolute top-4 right-4 z-20">
          <ThemeToggle theme={colorTheme} onToggle={onColorThemeToggle} compact />
        </div>
      )}
      <div className="max-w-md mx-auto w-full">
        <a
          href="/"
          className="text-sm text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 hover:underline mb-6 inline-block"
        >
          ← Back to home
        </a>
        <h1 className="text-2xl font-bold rh-text-heading mb-1">Featured Archive</h1>
        <p className="rh-home-hint text-sm mb-6">
          Pick a date from {first} onward (IST). On desktop, hover a date to preview its topic.
        </p>

        {deepLinkDateKey && isDateKeyEnabled(deepLinkDateKey, first, last) && (
          <div className="rh-home-panel rounded-2xl p-4 border border-brand-500/25 mb-6">
            <p className="text-[10px] uppercase tracking-wide rh-home-hint mb-1">
              Featured exploration
            </p>
            <h2 className="text-lg font-semibold rh-text-heading mb-1">{deepLinkTitle}</h2>
            <p className="text-xs rh-home-hint mb-2">{deepLinkDateKey} (IST)</p>
            {deepLinkBlurb && (
              <p className="text-sm rh-text-body mb-3 leading-snug">{deepLinkBlurb}</p>
            )}
            <button
              type="button"
              disabled={loadingDate === deepLinkDateKey}
              onClick={() => onPickDate(deepLinkDateKey)}
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60 transition-colors"
            >
              {loadingDate === deepLinkDateKey ? 'Opening map…' : 'Open interactive map'}
            </button>
            {onCopyFeaturedShareLink && (
              <button
                type="button"
                onClick={() => onCopyFeaturedShareLink(deepLinkDateKey)}
                className="w-full mt-2 py-2 rounded-xl text-xs font-semibold border border-brand-500/35 text-brand-700 dark:text-brand-300 hover:bg-brand-500/10"
              >
                Copy share link
              </button>
            )}
          </div>
        )}

        {metaError && (
          <p className="text-red-400/90 text-sm mb-4" role="alert">
            {metaError}
          </p>
        )}

        <div className="rh-home-panel rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => shiftMonth(-1)}
              className="px-2 py-1 rounded-lg text-sm rh-text-body disabled:opacity-30 hover:bg-brand-500/10"
              aria-label="Previous month"
            >
              ‹
            </button>
            <p className="text-sm font-semibold rh-text-body">{monthLabel}</p>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => shiftMonth(1)}
              className="px-2 py-1 rounded-lg text-sm rh-text-body disabled:opacity-30 hover:bg-brand-500/10"
              aria-label="Next month"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] rh-home-hint mb-1">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              if (cell.empty) {
                return <div key={cell.key} className="aspect-square" />;
              }
              const busy = loadingDate === cell.dateKey;
              const catalog = monthTopics[cell.dateKey];
              const titleHint = catalog?.title?.trim() || '';
              const topicHint = catalog?.topic?.trim() || '';
              const blurbHint = catalog?.blurb?.trim() || '';
              const labelHint = titleHint || topicHint;
              let dayTitle = 'Not available';
              if (cell.enabled) {
                if (labelHint) {
                  const detail = blurbHint || (topicHint && topicHint !== titleHint ? topicHint : '');
                  dayTitle = detail
                    ? `${labelHint} — ${detail} (${cell.dateKey})`
                    : `${labelHint} (${cell.dateKey})`;
                } else {
                  dayTitle = cell.dateKey;
                }
              }
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={!cell.enabled || busy}
                  onClick={() => onPickDate(cell.dateKey)}
                  className={`aspect-square rounded-lg text-sm font-medium transition-colors
                    ${cell.enabled
                      ? 'rh-text-body hover:bg-brand-500/15 border border-brand-500/30'
                      : 'opacity-25 cursor-not-allowed rh-text-muted'}
                    ${cell.isToday && cell.enabled ? 'ring-1 ring-brand-500/50' : ''}
                    ${busy ? 'animate-pulse' : ''}`}
                  title={dayTitle}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>

        {pickError && (
          <div className="mt-4">
            <RequestNotice kind={pickErrorKind} message={pickError} />
          </div>
        )}

        {loadingDate && (
          <p className="rh-home-hint text-sm mt-3 animate-pulse">Loading {loadingDate}…</p>
        )}
      </div>
    </div>
  );
}