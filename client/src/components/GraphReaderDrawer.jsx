import { useEffect, useRef } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';

export default function GraphReaderDrawer({
  open = true,
  onClose,
  drawerWidth,
  onDrawerWidthChange,
  children,
  labelledBy,
}) {
  const panelRef = useRef(null);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      className="hidden md:flex fixed top-14 right-0 bottom-0 z-50 flex-col shadow-2xl border-l border-slate-200/90 dark:border-slate-800 bg-white/98 dark:bg-[#15141F]/98 backdrop-blur-md drawer-slide outline-none [touch-action:pan-y]"
      style={{ width: drawerWidth, maxWidth: '40vw', minWidth: 300 }}
      tabIndex={-1}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize reader panel"
        className="absolute top-0 bottom-0 left-0 w-2 -translate-x-1/2 cursor-col-resize z-10 group flex items-center justify-center"
        onPointerDown={(e) => {
          e.preventDefault();
          const startX = e.clientX;
          const startW = drawerWidth;
          const onMove = (ev) => {
            const max = Math.min(window.innerWidth * 0.4, 560);
            const next = Math.min(max, Math.max(300, startW - (ev.clientX - startX)));
            onDrawerWidthChange(next);
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }}
      >
        <div className="w-1 h-12 rounded-full bg-slate-300/90 dark:bg-slate-600/90 group-hover:bg-brand-500" />
      </div>
      <div className="flex flex-col h-full min-h-0">{children}</div>
    </div>
  );
}