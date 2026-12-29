import { useRef } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';

export default function TopicOutlineDrawer({ open, onClose, children }) {
  const panelRef = useRef(null);
  useFocusTrap(open, panelRef);

  if (!open) return null;

  return (
    <div className="sm:hidden fixed inset-0 z-40 flex">
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Topic outline"
        className="w-[min(290px,88vw)] h-full bg-[#FAF9F6] dark:bg-[#13121C] border-r border-slate-200 dark:border-slate-800 shadow-xl drawer-in outline-none"
        tabIndex={-1}
      >
        {children}
      </aside>
      <button
        type="button"
        className="flex-1 bg-slate-950/50"
        aria-label="Close outline"
        onClick={onClose}
      />
    </div>
  );
}