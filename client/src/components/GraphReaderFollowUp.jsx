import { useState } from 'react';

/** Compact inline follow-up row — desktop graph reader drawer mockup. */
export default function GraphReaderFollowUp({ node, onAskFollowUp, disabled = false }) {
  const [draft, setDraft] = useState('');

  if (!node || !onAskFollowUp) return null;

  return (
    <form
      className="pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled) return;
        const q = draft.trim();
        onAskFollowUp(node, q);
        setDraft('');
      }}
    >
      <div className="flex items-center gap-2 p-1.5 rounded-xl bg-brand-50/80 dark:bg-brand-600/15 border border-brand-200/90 dark:border-brand-500/30 focus-within:ring-2 focus-within:ring-brand-500/25 transition">
        <label className="sr-only" htmlFor={`graph-followup-${node.id}`}>
          Ask a follow-up on this topic
        </label>
        <input
          id={`graph-followup-${node.id}`}
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask a follow-up on this node…"
          className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shrink-0 disabled:opacity-45 transition"
        >
          Ask
        </button>
      </div>
    </form>
  );
}