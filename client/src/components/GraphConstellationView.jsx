import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { graphPrimaryRootId, isPrimaryGraphRoot } from '../lib/graphRoot.js';
import {
  boundsForLayoutNodes,
  computeRadialConstellationLayout,
} from '../lib/layoutRadialConstellation.js';
import { useBlockBrowserZoomOnGraph } from '../hooks/useGraphViewport.js';

const MIN_ZOOM = 0.48;
const MAX_ZOOM = 1.45;
/** Match GraphReaderDrawer default width — reserve right side on desktop when reader is open. */
const READER_PANE_INSET_DESKTOP = 400;
const READER_PAN_SHIFT = Math.round(READER_PANE_INSET_DESKTOP * 0.58);
const READER_PAN_ANIM_MS = 420;

/** Native tooltip only when line-clamp / max-width hides part of the label. */
function GraphNodeChipLabel({ label, className, as: Tag = 'span' }) {
  const ref = useRef(null);
  const [title, setTitle] = useState(undefined);

  const syncTitle = useCallback(() => {
    const el = ref.current;
    if (!el || !label) {
      setTitle(undefined);
      return;
    }
    const clipped =
      el.scrollHeight > el.clientHeight + 1 ||
      el.scrollWidth > el.clientWidth + 1;
    setTitle(clipped ? label : undefined);
  }, [label]);

  useLayoutEffect(() => {
    syncTitle();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => syncTitle());
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncTitle]);

  return (
    <Tag ref={ref} className={className} title={title}>
      {label}
    </Tag>
  );
}

const GraphConstellationView = forwardRef(function GraphConstellationView(
  {
    graphData,
    selectedNode,
    expandedNodes,
    onNodeClick,
    readNodeIds = [],
    cameraFocusNodeId = null,
    onCameraFocusApplied,
    backgroundColor = '#F4F3EF',
    colorTheme = 'light',
    focusModeActive = false,
    focusHighlightIds = null,
    graphSessionKey = 0,
  },
  ref,
) {
  const viewportRef = useRef(null);
  useBlockBrowserZoomOnGraph(viewportRef);
  const readSet = useMemo(() => new Set(readNodeIds), [readNodeIds]);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.85);
  const dragRef = useRef(null);
  const pointersRef = useRef(new Map());
  const pinchRef = useRef(null);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  panRef.current = pan;
  zoomRef.current = zoom;

  const [isDesktop, setIsDesktop] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 768px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const readerInset =
    selectedNode && isDesktop ? READER_PANE_INSET_DESKTOP : 0;
  const readerInsetRef = useRef(readerInset);
  readerInsetRef.current = readerInset;
  const prevReaderInsetRef = useRef(0);
  const centeredPanRef = useRef({ x: 0, y: 0 });
  const [readerPanTransition, setReaderPanTransition] = useState(false);
  const isPanDraggingRef = useRef(false);

  const pointerDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const layout = useMemo(
    () =>
      computeRadialConstellationLayout({
        graphData,
        expandedNodes,
        focusModeActive,
        focusHighlightIds,
      }),
    [graphData, expandedNodes, focusModeActive, focusHighlightIds],
  );

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const isDark = colorTheme === 'dark';

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
    });
    ro.observe(el);
    setSize({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const applyFit = useCallback(
    (nodeFilter = null, targetZoomCap = 0.92) => {
      const { nodes } = layoutRef.current;
      const filtered = nodeFilter ? nodes.filter(nodeFilter) : nodes;
      const bounds = boundsForLayoutNodes(filtered);
      if (!bounds) return;
      const insetR = readerInsetRef.current;
      const vw = Math.max(320, size.width - 110 - insetR);
      const vh = Math.max(320, size.height - 105);
      const bw = Math.max(200, bounds.maxX - bounds.minX);
      const bh = Math.max(200, bounds.maxY - bounds.minY);
      const nextZoom = Math.min(
        targetZoomCap,
        Math.max(MIN_ZOOM, Math.min(vw / bw, vh / bh)),
      );
      setZoom(nextZoom);
      const panX = -insetR / 2 - bounds.cx * nextZoom;
      const panY = -bounds.cy * nextZoom;
      setPan({ x: panX, y: panY });
      centeredPanRef.current = {
        x: insetR > 0 ? panX + READER_PAN_SHIFT : panX,
        y: panY,
      };
    },
    [size.width, size.height],
  );

  useEffect(() => {
    const prev = prevReaderInsetRef.current;
    if (prev === readerInset) return;
    prevReaderInsetRef.current = readerInset;

    const openReader = readerInset > 0 && prev === 0;
    const closeReader = readerInset === 0 && prev > 0;
    if (!openReader && !closeReader) return;

    setReaderPanTransition(true);
    const endAnim = window.setTimeout(
      () => setReaderPanTransition(false),
      READER_PAN_ANIM_MS,
    );

    const runPanTransition = (nextPan) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setPan(nextPan));
      });
    };

    if (openReader) {
      centeredPanRef.current = { x: panRef.current.x, y: panRef.current.y };
      runPanTransition({
        x: centeredPanRef.current.x - READER_PAN_SHIFT,
        y: centeredPanRef.current.y,
      });
    } else {
      runPanTransition({ ...centeredPanRef.current });
    }

    return () => window.clearTimeout(endAnim);
  }, [readerInset]);

  useEffect(() => {
    if (graphData.nodes.length > 0) {
      applyFit(null, 0.92);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only on new exploration session
  }, [graphSessionKey]);

  useEffect(() => {
    if (!cameraFocusNodeId) return;
    applyFit((n) => n.focused || n.id === cameraFocusNodeId, 0.95);
    onCameraFocusApplied?.();
  }, [cameraFocusNodeId, applyFit, onCameraFocusApplied]);

  const expandedCount = expandedNodes?.size ?? 0;
  useEffect(() => {
    if (expandedCount > 0 && focusModeActive) {
      applyFit((n) => n.focused, 0.9);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit when branches expand in focus mode
  }, [expandedCount]);

  useImperativeHandle(
    ref,
    () => ({
      zoomToFit: (_duration, _padding) => applyFit(null, 0.92),
      zoomToFitNodeIds: (nodeIds, _duration, _padding) => {
        if (!nodeIds?.length) return;
        const set = new Set(nodeIds);
        applyFit((n) => set.has(n.id), 0.95);
      },
      focusNodeId: (nodeId) => {
        if (!nodeId) return;
        applyFit((n) => n.id === nodeId || n.focused, 1.05);
      },
      zoomByFactor: (factor) => {
        if (!factor) return;
        setZoom((z) =>
          Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * factor)),
        );
      },
      centerOnNodeId: (nodeId) => {
        const ln = layoutRef.current.nodes.find((n) => n.id === nodeId);
        if (!ln) return;
        setPan({ x: -ln.x * zoom, y: -ln.y * zoom });
      },
      replayStabilizeCamera: () => {},
    }),
    [applyFit, zoom],
  );

  const onPointerDown = (e) => {
    if (e.target.closest('.rh-constellation-node')) return;
    const vp = viewportRef.current;
    try {
      vp?.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      isPanDraggingRef.current = false;
      dragRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 2) {
      dragRef.current = null;
      const pts = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: pointerDistance(pts[0], pts[1]),
        zoom0: zoomRef.current,
      };
    }
  };

  const onPointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const pts = [...pointersRef.current.values()];
      const dist = pointerDistance(pts[0], pts[1]);
      const ratio = dist / pinchRef.current.dist;
      setZoom((z) =>
        Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, pinchRef.current.zoom0 * ratio)),
      );
      return;
    }

    if (!dragRef.current || pointersRef.current.size !== 1) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      if (!isPanDraggingRef.current) {
        isPanDraggingRef.current = true;
        setReaderPanTransition(false);
      }
    }
    setPan({
      x: dragRef.current.panX + dx,
      y: dragRef.current.panY + dy,
    });
  };

  const onPointerUp = (e) => {
    const vp = viewportRef.current;
    try {
      vp?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size === 0) {
      dragRef.current = null;
      pinchRef.current = null;
      isPanDraggingRef.current = false;
      if (readerInsetRef.current === 0) {
        centeredPanRef.current = { ...panRef.current };
      }
      return;
    }
    if (pointersRef.current.size === 1) {
      pinchRef.current = null;
      const pt = [...pointersRef.current.values()][0];
      dragRef.current = {
        x: pt.x,
        y: pt.y,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
    }
  };

  const onWheel = (e) => {
    const delta = e.deltaY > 0 ? 0.92 : 1.08;
    setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * delta)));
  };

  const edgeStroke = (focused) =>
    focused ? (isDark ? '#A78BFA' : '#7C3AED') : isDark ? '#475569' : '#94A3B8';

  return (
    <div
      ref={viewportRef}
      className="absolute inset-0 overflow-hidden rh-graph-viewport rh-graph-dots cursor-grab active:cursor-grabbing"
      style={{ backgroundColor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerUp}
      onWheel={onWheel}
      role="application"
      aria-label="Topic map"
    >
      <div
        className={[
          'rh-constellation-world absolute top-1/2 left-1/2 w-0 h-0',
          readerPanTransition ? 'rh-constellation-world-transition--reader' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        <svg className="absolute overflow-visible pointer-events-none" width={1} height={1}>
          {layout.edges.map((e) => {
            const mx = (e.x1 + e.x2) / 2;
            const my = (e.y1 + e.y2) / 2;
            const dx = e.x2 - e.x1;
            const dy = e.y2 - e.y1;
            const qx = mx - dy * 0.08;
            const qy = my + dx * 0.08;
            return (
              <path
                key={e.id}
                d={`M ${e.x1} ${e.y1} Q ${qx} ${qy} ${e.x2} ${e.y2}`}
                fill="none"
                stroke={e.focused ? edgeStroke(true) : edgeStroke(false)}
                strokeWidth={e.thick ? 2.4 : e.isSub ? 1.8 : 1.75}
                strokeOpacity={e.focused ? (e.isSub ? 0.68 : 0.82) : 0.22}
              />
            );
          })}
        </svg>

        {layout.nodes.map((ln) => {
          const isSelected = selectedNode?.id === ln.id;
          const isRead = readSet.has(ln.id);
          const dimClass = ln.focused ? '' : 'rh-constellation-dim';
          const isRoot = isPrimaryGraphRoot(ln.id);
          if (isRoot) {
            return (
              <button
                key={ln.id}
                type="button"
                className={`rh-constellation-node rh-constellation-node-root z-20 px-5 py-3 rounded-2xl bg-brand-50 dark:bg-[#221A3A] text-slate-900 dark:text-white shadow-lg border-2 max-w-[230px] text-center ${dimClass} ${
                  isSelected
                    ? 'ring-4 ring-brand-500/35 border-brand-600'
                    : 'ring-4 ring-brand-500/15 border-brand-400/80 dark:border-brand-500/60'
                }`}
                style={{ left: ln.x, top: ln.y }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onNodeClick?.(ln.node);
                }}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                  Root topic
                </p>
                <GraphNodeChipLabel
                  as="p"
                  label={ln.label}
                  className="text-sm font-extrabold leading-snug mt-0.5 line-clamp-3"
                />
              </button>
            );
          }

          if (ln.kind === 'followup') {
            return (
              <div
                key={ln.id}
                role="button"
                tabIndex={0}
                className={`rh-constellation-node z-12 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border max-w-[190px] ${dimClass} ${
                  isSelected
                    ? 'ring-2 ring-fuchsia-500 border-fuchsia-500 shadow-lg bg-fuchsia-50 dark:bg-fuchsia-950/40'
                    : 'border-fuchsia-300/90 dark:border-fuchsia-600/70 bg-fuchsia-50/90 dark:bg-fuchsia-950/25 shadow-sm hover:border-fuchsia-400'
                }`}
                style={{ left: ln.x, top: ln.y }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onNodeClick?.(ln.node);
                }}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    onNodeClick?.(ln.node);
                  }
                }}
              >
                <span className="text-fuchsia-600 dark:text-fuchsia-400 text-[10px] font-bold shrink-0">
                  ↳
                </span>
                <GraphNodeChipLabel
                  label={ln.label}
                  className="text-[10.5px] font-semibold text-fuchsia-900 dark:text-fuchsia-100 leading-tight line-clamp-2 min-w-0"
                />
              </div>
            );
          }

          if (ln.kind === 'branch') {
            return (
              <div
                key={ln.id}
                role="button"
                tabIndex={0}
                className={`rh-constellation-node z-15 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#1A1927] border shadow-md max-w-[215px] ${dimClass} ${
                  isSelected
                    ? 'ring-2 ring-brand-600 border-brand-500 shadow-lg'
                    : 'border-slate-200/90 dark:border-slate-700 hover:border-brand-400'
                }`}
                style={{ left: ln.x, top: ln.y }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onNodeClick?.(ln.node);
                }}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    onNodeClick?.(ln.node);
                  }
                }}
              >
                {isRead ? (
                  <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold flex items-center justify-center shrink-0">
                    ✓
                  </span>
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full border-[1.5px] border-slate-400 dark:border-slate-500 shrink-0" />
                )}
                <GraphNodeChipLabel
                  label={ln.label}
                  className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 min-w-0"
                />
                {ln.childCount > 0 ? (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-lg text-[10px] font-bold shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    +{ln.childCount}
                  </span>
                ) : null}
              </div>
            );
          }

          return (
            <div
              key={ln.id}
              role="button"
              tabIndex={0}
              className={`rh-constellation-node z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border max-w-[175px] ${dimClass} ${
                isSelected
                  ? 'ring-2 ring-brand-600 border-brand-500 shadow-lg bg-brand-50 dark:bg-brand-600/25'
                  : 'border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#181724] shadow-sm hover:border-brand-400'
              }`}
              style={{ left: ln.x, top: ln.y }}
              onClick={(ev) => {
                ev.stopPropagation();
                onNodeClick?.(ln.node);
              }}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault();
                  onNodeClick?.(ln.node);
                }
              }}
            >
              {isRead ? (
                <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[9px] font-bold flex items-center justify-center shrink-0">
                  ✓
                </span>
              ) : (
                <span className="w-2.5 h-2.5 rounded-full border-[1.5px] border-slate-400 dark:border-slate-500 shrink-0" />
              )}
              <GraphNodeChipLabel
                label={ln.label}
                className="text-[11.5px] font-semibold text-slate-800 dark:text-slate-100 leading-tight line-clamp-2 min-w-0"
              />
              {ln.childCount > 0 ? (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  +{ln.childCount}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default GraphConstellationView;

export function shouldUseConstellationView(graphData) {
  const rootId = graphPrimaryRootId(graphData?.nodes || []);
  return rootId !== 'meta_root';
}