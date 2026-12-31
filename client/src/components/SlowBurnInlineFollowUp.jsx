import { useEffect, useMemo, useState } from 'react';

function defaultPrompts(topicLabel) {
  const t = String(topicLabel || '').trim();
  if (!t) return [];
  return [
    `Give a real-world example of ${t}`,
    `Why does ${t} matter here?`,
  ];
}

export default function SlowBurnInlineFollowUp({
  onAskFollowUp,
  currentNode,
  disabled,
  topicLabel,
}) {
  if (!onAskFollowUp || !currentNode || currentNode.followUp) return null;

  const label = topicLabel || currentNode.label;
  const prompts = useMemo(() => defaultPrompts(label), [label]);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    setDraft('');
  }, [currentNode?.id]);

  const openFollowUp = (prefill = '') => {
    if (disabled) return;
    const q = String(prefill || draft || '').trim();
    onAskFollowUp(currentNode, q);
    setDraft('');
  };

  return (
    <section className="mt-7">
      <form
        className="flex items-center gap-2 p-2 rounded-2xl bg-white dark:bg-[#161522] border border-brand-200/90 dark:border-brand-500/30 shadow-sm focus-within:ring-2 focus-within:ring-brand-500/25 focus-within:border-brand-500 transition"
        onSubmit={(e) => {
          e.preventDefault();
          openFollowUp();
        }}
      >
        <div
          className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-600/20 text-brand-600 dark:text-brand-300 flex items-center justify-center shrink-0"
          aria-hidden
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"
            />
          </svg>
        </div>
        <label className="sr-only" htmlFor="slow-burn-followup">
          Ask a follow-up about this topic
        </label>
        <input
          id="slow-burn-followup"
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask a follow-up about this topic…"
          className="flex-1 min-w-0 bg-transparent text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          className="shrink-0 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-45"
        >
          Ask
        </button>
      </form>

      {prompts.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {prompts.map((q) => (
            <button
              key={q}
              type="button"
              disabled={disabled}
              onClick={() => openFollowUp(q)}
              className="px-3 py-1 rounded-full bg-white dark:bg-[#161522] border border-slate-200 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-500/60 text-[11.5px] font-medium text-slate-600 dark:text-slate-300 transition disabled:opacity-45"
            >
              {q}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}