import { useEffect, useState } from 'react';

/** Size the force-graph canvas to its container, not the whole window (avoids bleed under the reader drawer). */
export function useGraphViewportSize(containerRef, { enabled = true } = {}) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!enabled) return undefined;
    const el = containerRef.current;
    if (!el) return undefined;

    const apply = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) setSize({ width: w, height: h });
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef, enabled]);

  return size;
}

/**
 * Pinch / trackpad zoom on the map must change graph camera only, not browser page zoom.
 * React onWheel is passive — preventDefault must use a native listener.
 */
export function useBlockBrowserZoomOnGraph(containerRef) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const onWheel = (e) => {
      e.preventDefault();
    };
    const onGestureStart = (e) => {
      e.preventDefault();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('gesturestart', onGestureStart);
    el.addEventListener('gesturechange', onGestureStart);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', onGestureStart);
      el.removeEventListener('gesturechange', onGestureStart);
    };
  }, [containerRef]);
}