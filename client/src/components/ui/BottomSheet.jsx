import { useEffect, useRef } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';

export default function BottomSheet({
  open = true,
  onClose,
  children,
  labelledBy,
  maxHeightClass = 'max-h-[66vh]',
  className = '',
  scrimClassName = 'bg-slate-950/40',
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
    <>
      <button
        type="button"
        className={`fixed inset-0 z-40 md:hidden ${scrimClassName}`}
        aria-label="Close panel"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`fixed bottom-0 left-0 right-0 z-50 animate-slide-up md:hidden flex flex-col min-h-0 ${maxHeightClass} ${className}`}
      >
        {children}
      </div>
    </>
  );
}