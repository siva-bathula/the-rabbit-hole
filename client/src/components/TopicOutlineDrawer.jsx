import { useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';

export const TOPIC_OUTLINE_DRAWER_EXIT_MS = 240;

export default function TopicOutlineDrawer({ open, onClose, children }) {
  const panelRef = useRef(null);
  const [present, setPresent] = useState(open);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (open) {
      setPresent(true);
      setExiting(false);
      return undefined;
    }
    if (!present) return undefined;
    setExiting(true);
    const t = window.setTimeout(() => {
      setPresent(false);
      setExiting(false);
    }, TOPIC_OUTLINE_DRAWER_EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, present]);

  useFocusTrap(open && present && !exiting, panelRef);

  if (!present) return null;

  return (
    <div
      className="sm:hidden fixed inset-0 z-40 flex pointer-events-auto"
      aria-hidden={exiting}
    >
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Topic outline"
        className={`w-[min(290px,88vw)] h-full bg-[#FAF9F6] dark:bg-[#13121C] border-r border-slate-200 dark:border-slate-800 shadow-xl outline-none will-change-transform ${
          exiting ? 'drawer-out' : 'drawer-in'
        }`}
        tabIndex={-1}
      >
        {children}
      </aside>
      <button
        type="button"
        className={`flex-1 bg-slate-950/50 ${exiting ? 'drawer-scrim-out' : 'drawer-scrim-in'}`}
        aria-label="Close outline"
        onClick={onClose}
        disabled={exiting}
      />
    </div>
  );
}