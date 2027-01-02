import { useState, useEffect } from 'react';
import BottomSheet from './ui/BottomSheet.jsx';
import GraphReaderDrawer from './GraphReaderDrawer.jsx';
import NodeReaderPanel from './NodeReaderPanel.jsx';

export default function NodeOverlay({
  node,
  rootTopic,
  sessionTopic = '',
  groundingContext = '',
  onClose,
  onExpand,
  onCollapse,
  onExplore,
  isExpanding,
  isExpanded,
  showAddRootLevel = false,
  onAddRootLevel,
  isAddingRootLevel = false,
  explanationCache,
  onForkHole,
  onExplanationCached,
  onAskFollowUp,
  onQuizMe,
  explainMode = 'normal',
  onExplainModeChange,
  presentation = 'auto',
}) {
  const [isWide, setIsWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  );
  const [drawerWidth, setDrawerWidth] = useState(410);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const useDrawerLayout =
    presentation === 'drawer' || (presentation === 'auto' && isWide);

  if (!node) return null;

  if (node.followUp) {
    const followUpTitleId = 'node-followup-title';
    const followUpBody = (
      <>
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-[color:var(--rh-border-subtle)] flex items-start justify-between flex-shrink-0 gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <span className="text-xs font-medium uppercase tracking-widest text-fuchsia-500 dark:text-fuchsia-400/90 mb-1 block">
              Follow-up
            </span>
            <h2
              id={followUpTitleId}
              className="text-lg sm:text-xl font-bold rh-text-heading leading-snug line-clamp-3"
              title={node.followUpQuestion || node.label}
            >
              {node.followUpQuestion || node.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-0.5 p-1.5 rounded-lg rh-text-muted hover:text-[var(--rh-heading)] hover:bg-white/10 flex-shrink-0"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-5 sm:px-6 py-5 overflow-y-auto flex-1 min-h-0">
          <p className="rh-explain-disclaimer mb-4" role="note">
            AI-generated follow-up answer. May be incomplete or imprecise.
          </p>
          <div className="rh-text-body leading-relaxed text-sm whitespace-pre-wrap">{node.followUpAnswer}</div>
        </div>
        <div className="px-5 sm:px-6 pt-4 pb-4 border-t border-[color:var(--rh-border-subtle)] flex flex-col gap-2 flex-shrink-0">
          {onAskFollowUp && (
            <button
              type="button"
              onClick={() => {
                onAskFollowUp(node);
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium transition-all rh-followup-cta active:scale-95"
            >
              Continue thread
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl text-sm font-medium rh-text-muted hover:text-[var(--rh-heading)] hover:bg-white/10"
          >
            Close
          </button>
        </div>
      </>
    );

    if (useDrawerLayout) {
      return (
        <GraphReaderDrawer
          open
          onClose={onClose}
          drawerWidth={drawerWidth}
          onDrawerWidthChange={setDrawerWidth}
          labelledBy={followUpTitleId}
        >
          <div className="rh-explain-panel flex flex-col h-full min-h-0 border-0 shadow-none rounded-none">
            {followUpBody}
          </div>
        </GraphReaderDrawer>
      );
    }

    return (
      <BottomSheet open onClose={onClose} belowExplorationChrome maxHeightClass="max-h-none">
        <div className="mx-auto max-w-2xl">
          <div
            className="rh-explain-panel rounded-t-2xl border shadow-2xl flex flex-col min-h-0"
            style={{ backdropFilter: 'blur(20px)', maxHeight: '85vh' }}
          >
            <div className="flex justify-center pt-3 pb-1 flex-shrink-0 md:hidden">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            {followUpBody}
          </div>
        </div>
      </BottomSheet>
    );
  }

  const panelProps = {
    node,
    rootTopic,
    sessionTopic,
    groundingContext,
    explanationCache,
    explainMode,
    onExplainModeChange,
    onExplanationCached,
    titleId: 'node-reader-title',
    onClose,
    onExpand,
    onCollapse,
    isExpanding,
    isExpanded,
    showAddRootLevel,
    onAddRootLevel,
    isAddingRootLevel,
    onExplore,
    onForkHole,
    onAskFollowUp,
    onQuizMe,
  };

  if (useDrawerLayout) {
    return (
      <GraphReaderDrawer
        open
        onClose={onClose}
        drawerWidth={drawerWidth}
        onDrawerWidthChange={setDrawerWidth}
        labelledBy="node-reader-title"
      >
        <NodeReaderPanel {...panelProps} layout="drawer" />
      </GraphReaderDrawer>
    );
  }

  return (
    <BottomSheet
      open
      onClose={onClose}
      labelledBy="node-reader-title"
      belowExplorationChrome
      maxHeightClass="max-h-none"
      className="flex flex-col min-h-0 pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="mx-auto w-full flex flex-col flex-1 min-h-0 h-full max-w-2xl">
        <NodeReaderPanel {...panelProps} layout="sheet" />
      </div>
    </BottomSheet>
  );
}