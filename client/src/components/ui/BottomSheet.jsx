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
  /** Pin below graph exploration header (avoids notch/header covering sheet top). */
  belowExplorationChrome = false,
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

  const scrimZ = belowExplorationChrome ? 'z-[54]' : 'z-40';
  const panelZ = belowExplorationChrome ? 'z-[60]' : 'z-50';
  const scrimPosition = belowExplorationChrome
    ? 'top-[var(--rh-exploration-chrome-top,3.5rem)]'
    : 'inset-0';
  const panelPosition = belowExplorationChrome
    ? 'top-[var(--rh-exploration-chrome-top,3.5rem)] max-h-none h-auto'
    : 'pt-[env(safe-area-inset-top,0px)]';

  return (
    <>
      <button
        type="button"
        className={`fixed ${scrimPosition} bottom-0 left-0 right-0 ${scrimZ} md:hidden ${scrimClassName}`}
        aria-label="Close panel"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`fixed bottom-0 left-0 right-0 ${panelZ} animate-slide-up md:hidden flex flex-col min-h-0 ${panelPosition} ${maxHeightClass} ${className}`}
      >
        {children}
      </div>
    </>
  );
}