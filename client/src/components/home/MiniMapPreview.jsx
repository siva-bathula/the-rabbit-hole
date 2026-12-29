import { useState, useMemo } from 'react';
import { featuredHomePreviewReadout } from '../../lib/featuredHomePreview.js';

const LAYOUT = [
  { pos: 'absolute left-[4%] sm:left-[8%] top-[10%]', key: 0 },
  { pos: 'absolute right-[4%] sm:right-[7%] top-[10%]', key: 1 },
  { pos: 'absolute left-[4%] sm:left-[6%] bottom-[10%]', key: 2 },
  { pos: 'absolute right-[4%] sm:right-[7%] bottom-[10%]', key: 3 },
];

function MobileGrid({ branches, activeId, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {branches.map((b) => {
        const active = b.id === activeId;
        return (
          <button
            key={b.id}
            type="button"
            onClick={() => onSelect(b.id)}
            className={`px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border text-left text-xs flex items-center gap-1.5 active:scale-95 transition ${
              active
                ? 'border-brand-500 ring-1 ring-brand-500/30 font-semibold text-slate-900 dark:text-white'
                : 'border-slate-200 dark:border-slate-700 font-medium text-slate-800 dark:text-slate-200'
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${b.dotClass}`} />
            <span className="truncate">{b.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function DesktopRadial({ rootTitle, branches, activeId, onSelect }) {
  return (
    <div className="relative w-full h-44 select-none">
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 500 180" preserveAspectRatio="none" aria-hidden>
        <line x1="250" y1="90" x2="115" y2="38" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.8" />
        <line x1="250" y1="90" x2="390" y2="38" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.8" />
        <line x1="250" y1="90" x2="105" y2="142" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.8" />
        <line x1="250" y1="90" x2="385" y2="142" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.8" />
      </svg>

      <button
        type="button"
        onClick={() => onSelect(null)}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/90 border-2 border-amber-400 text-slate-900 dark:text-amber-100 text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap max-w-[90%]"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
        <span className="truncate">{rootTitle}</span>
      </button>

      {branches.map((b, i) => {
        const layout = LAYOUT[i];
        if (!layout) return null;
        const active = b.id === activeId;
        return (
          <button
            key={b.id}
            type="button"
            onClick={() => onSelect(b.id)}
            className={`${layout.pos} px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border text-slate-800 dark:text-slate-100 text-xs shadow-sm flex items-center gap-1.5 whitespace-nowrap max-w-[46%] transition hover:-translate-y-px ${
              active
                ? 'border-brand-500 ring-1 ring-brand-500/30 font-semibold'
                : 'border-slate-300 dark:border-slate-600 font-medium'
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${b.dotClass}`} />
            <span className="truncate">{b.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function MiniMapPreview({
  rootTitle,
  rootBlurb = '',
  branches,
  explanationCache,
  variant = 'desktop',
}) {
  const [activeId, setActiveId] = useState(branches[0]?.id ?? null);

  const activeBranch = branches.find((b) => b.id === activeId) || null;
  const readout = useMemo(
    () =>
      featuredHomePreviewReadout({
        rootTitle,
        rootBlurb,
        activeBranch,
        explanationCache,
      }),
    [rootTitle, rootBlurb, activeBranch, explanationCache],
  );

  return (
    <div className="rounded-xl bg-[#F4F3F8] dark:bg-[#100F1A] border border-slate-200/80 dark:border-slate-800 p-3.5">
      <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400 mb-2">
        <span>{variant === 'mobile' ? 'Tap a branch to preview' : 'Interactive preview'}</span>
        {branches.length > 0 ? (
          <span className="text-brand-600 dark:text-brand-400 normal-case font-medium">
            {branches.length} branch{branches.length === 1 ? '' : 'es'} shown
          </span>
        ) : null}
      </div>

      {branches.length > 0 ? (
        variant === 'mobile' ? (
          <MobileGrid branches={branches} activeId={activeId} onSelect={setActiveId} />
        ) : (
          <DesktopRadial
            rootTitle={rootTitle}
            branches={branches}
            activeId={activeId}
            onSelect={setActiveId}
          />
        )
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
          Branch preview loads when today&apos;s map is ready.
        </p>
      )}

      <div className="mt-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
        <span className="font-semibold text-slate-900 dark:text-white">{readout.title}:</span>{' '}
        {readout.text}
      </div>
    </div>
  );
}