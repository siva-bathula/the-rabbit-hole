import { useEffect, useRef } from 'react';
import { adsenseClientId, pushAdSense } from '../lib/adsense.js';

/**
 * One display ad unit (AdSense). Use `refreshKey` on explain panel to remount per node.
 */
export default function AdSenseSlot({ slotId, refreshKey = 'static', className = '' }) {
  const client = adsenseClientId();
  const slot = String(slotId ?? '').trim();
  const insRef = useRef(null);
  const pushed = useRef(false);

  useEffect(() => {
    pushed.current = false;
  }, [refreshKey, slot]);

  useEffect(() => {
    if (!client || !slot) return undefined;
    const el = insRef.current;
    if (!el || pushed.current) return undefined;
    if (el.getAttribute('data-adsbygoogle-status')) return undefined;

    const t = window.setTimeout(() => {
      pushAdSense();
      pushed.current = true;
    }, 0);
    return () => window.clearTimeout(t);
  }, [client, slot, refreshKey]);

  if (!client || !slot) return null;

  return (
    <aside className={className} aria-label="Advertisement">
      <p className="text-[10px] uppercase tracking-widest text-white/25 mb-2 text-center">
        Advertisement
      </p>
      <div key={`ad-${slot}-${refreshKey}`} className="w-full flex justify-center">
      <ins
        ref={insRef}
        className="adsbygoogle block mx-auto"
        style={{ display: 'block', minHeight: 50 }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      </div>
    </aside>
  );
}