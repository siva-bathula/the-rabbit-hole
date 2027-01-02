import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { graphPrimaryRootId } from '../lib/graphRoot.js';
import { getChildIds } from '../lib/graphTree.js';
import { computeMobileFocusRingLayout } from '../lib/layoutMobileFocusRing.js';
import { useBlockBrowserZoomOnGraph } from '../hooks/useGraphViewport.js';

const MobileFocusRingGraph = forwardRef(function MobileFocusRingGraph(
  {
    graphData,
    selectedNode,
    onNodeClick,
    readNodeIds = [],
    showAddRootLevel = false,
    onAddRootLevel,
    isAddingRootLevel = false,
    colorTheme = 'light',
  },
  ref,
) {
  const canvasRef = useRef(null);
  useBlockBrowserZoomOnGraph(canvasRef);
  const readSet = useMemo(() => new Set(readNodeIds), [readNodeIds]);
  const rootId = graphPrimaryRootId(graphData?.nodes || []);
  const [focusStack, setFocusStack] = useState([rootId]);
  const [size, setSize] = useState({ width: 386, height: 520 });

  const centerId = focusStack[focusStack.length - 1] || rootId;

  useEffect(() => {
    setFocusStack([rootId]);
  }, [rootId, graphData.nodes.length]);

  useEffect(() => {
    if (!graphData.nodes.some((n) => n.id === centerId)) {
      setFocusStack([rootId]);
    }
  }, [centerId, graphData.nodes, rootId]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
    });
    ro.observe(el);
    setSize({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(
    () =>
      computeMobileFocusRingLayout({
        graphData,
        centerNodeId: centerId,
        viewportWidth: size.width,
        viewportHeight: size.height,
      }),
    [graphData, centerId, size.width, size.height],
  );

  const isDark = colorTheme === 'dark';
  const parentNode =
    focusStack.length > 1
      ? graphData.nodes.find((n) => n.id === focusStack[focusStack.length - 2])
      : null;

  const branchInto = useCallback(
    (node) => {
      const kids = getChildIds(node.id, graphData.links);
      if (kids.length > 0) {
        setFocusStack((s) => [...s, node.id]);
        return true;
      }
      return false;
    },
    [graphData.links],
  );

  /** Nodes with subtopics on the ring → drill in; leaves → explain/expand chooser. */
  const handleNodeTap = useCallback(
    (node) => {
      if (!node) return;
      const kids = getChildIds(node.id, graphData.links);
      const isCenter = node.id === centerId;
      if (kids.length > 0 && !isCenter) {
        setFocusStack((s) => [...s, node.id]);
        return;
      }
      onNodeClick?.(node);
    },
    [centerId, graphData.links, onNodeClick],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomToFit: () => {},
      zoomToFitNodeIds: () => {},
      focusNodeId: () => {},
      zoomByFactor: () => {},
      centerOnNodeId: () => {},
      replayStabilizeCamera: () => {},
      branchInto,
    }),
    [branchInto],
  );

  const goUp = () => {
    if (focusStack.length <= 1) return;
    setFocusStack((s) => s.slice(0, -1));
  };

  const childCountLabel =
    layout.children.length +
    (centerId === rootId ? ' branches' : ' subtopics');

  return (
    <div className="absolute inset-0 flex flex-col bg-[#F5F4F0] dark:bg-[#0D0C13] overflow-hidden">
      <div className="px-3.5 py-2 bg-white/92 dark:bg-[#15141F]/92 backdrop-blur-sm border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 z-10">
        {focusStack.length > 1 ? (
          <button
            type="button"
            onClick={goUp}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 dark:bg-brand-600/20 border border-brand-200/80 dark:border-brand-500/30 text-[11px] font-semibold text-brand-700 dark:text-brand-300 truncate max-w-[55%] active:scale-95 transition"
          >
            <span>↑</span>
            <span className="truncate">{parentNode?.label || 'Back'}</span>
          </button>
        ) : (
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
            1-Level Focus Ring · Tap any node
          </span>
        )}
        {showAddRootLevel && centerId === rootId ? (
          <button
            type="button"
            disabled={isAddingRootLevel}
            onClick={onAddRootLevel}
            className="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 active:scale-95 transition disabled:opacity-50"
          >
            {isAddingRootLevel ? '…' : '+ Subtopic'}
          </button>
        ) : null}
      </div>

      <div
        ref={canvasRef}
        className="flex-1 relative overflow-hidden rh-graph-viewport rh-graph-dots"
      >
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox={`0 0 ${layout.W} ${layout.H}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {layout.edges.map((e, i) => {
            const mx = (e.x1 + e.x2) / 2;
            const my = (e.y1 + e.y2) / 2;
            const qx = mx - (e.y2 - e.y1) * 0.08;
            const qy = my + (e.x2 - e.x1) * 0.08;
            return (
              <path
                key={i}
                d={`M ${e.x1} ${e.y1} Q ${qx} ${qy} ${e.x2} ${e.y2}`}
                fill="none"
                stroke={isDark ? '#A78BFA' : '#7C3AED'}
                strokeWidth="1.8"
                strokeOpacity="0.55"
              />
            );
          })}
        </svg>

        {layout.center ? (
          <button
            type="button"
            className="rh-m-focus-node z-10 px-3.5 py-2.5 rounded-2xl bg-brand-50 dark:bg-[#221A3A] border-2 border-brand-500/80 dark:border-brand-400/70 shadow-lg ring-4 ring-brand-500/15 max-w-[46%] text-center"
            style={{ left: layout.center.x, top: layout.center.y }}
            onClick={() => handleNodeTap(layout.center.node)}
          >
            <p className="text-[9px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300 truncate">
              {layout.centerEyebrow}
            </p>
            <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug mt-0.5 line-clamp-2">
              {layout.center.node.label}
            </p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-white/90 dark:bg-brand-600/30 text-[9.5px] font-semibold text-brand-700 dark:text-brand-200">
              Tap to read
            </span>
          </button>
        ) : null}

        {layout.children.map((item) => {
          const ch = item.node;
          const isSelected = selectedNode?.id === ch.id;
          const isRead = readSet.has(ch.id);
          const kids = getChildIds(ch.id, graphData.links);
          const ringClass = isSelected
            ? 'ring-2 ring-brand-600 border-brand-500 bg-brand-50 dark:bg-brand-600/25 shadow-md'
            : 'border-slate-200/90 dark:border-slate-700 bg-white dark:bg-[#191825] shadow-sm active:border-brand-400';

          return (
            <button
              key={ch.id}
              type="button"
              className={`rh-m-focus-node z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border max-w-[42%] text-left ${ringClass}`}
              style={{ left: item.x, top: item.y }}
              onClick={() => handleNodeTap(ch)}
            >
              {isRead ? (
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[9px] font-bold flex items-center justify-center shrink-0">
                  ✓
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full border-[1.5px] border-slate-400 dark:border-slate-500 shrink-0" />
              )}
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 leading-tight line-clamp-2">
                {ch.label}
              </span>
              {kids.length > 0 ? (
                <span className="px-1 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[9px] font-bold text-slate-500 dark:text-slate-300 shrink-0">
                  +{kids.length}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="px-3.5 py-2 bg-white/95 dark:bg-[#15141F]/95 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400 shrink-0 z-10">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full ring-2 ring-brand-600 bg-brand-100 dark:bg-brand-600/30" />
            Active
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[9px] font-bold flex items-center justify-center">
              ✓
            </span>
            Read
          </span>
        </div>
        <span className="font-semibold text-slate-400">{childCountLabel}</span>
      </div>
    </div>
  );
});

export default MobileFocusRingGraph;