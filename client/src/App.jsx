import { useState, useCallback, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import SearchBar, { pickWeightedPopularTopics } from './components/SearchBar.jsx';
import Graph from './components/Graph.jsx';
import GraphConstellationView, {
  shouldUseConstellationView,
} from './components/GraphConstellationView.jsx';
import MobileFocusRingGraph from './components/MobileFocusRingGraph.jsx';
import MobileExplorationShell from './components/MobileExplorationShell.jsx';
import NodeOverlay from './components/NodeOverlay.jsx';
import GraphNodeQuickActions from './components/GraphNodeQuickActions.jsx';
import SlowBurnView from './components/SlowBurnView.jsx';
import PathReplayOverlay from './components/PathReplayOverlay.jsx';
import SessionRecapOverlay from './components/SessionRecapOverlay.jsx';
import { buildSessionRecapRequest } from './lib/sessionRecapPayload.js';
import SessionsDrawer from './components/SessionsDrawer.jsx';
import FollowUpChatPanel from './components/FollowUpChatPanel.jsx';
import { useGraph, ROOT_LEVEL_EXPANDING_ID } from './hooks/useGraph.js';
import { canAddMoreRootLevelTopics } from './lib/baseLevelGraph.js';
import { countRootLevelChildren } from './lib/rootRingLayout.js';
import { useExplorationPath } from './hooks/useExplorationPath.js';
import { usePullLevel } from './hooks/usePullLevel.js';
import { usePrefetchRootExplanation } from './hooks/usePrefetchRootExplanation.js';
import { usePrefetchRingOneExplanations } from './hooks/usePrefetchRingOneExplanations.js';
import { graphNodeHasReadableContent } from './hooks/useNodeReaderExplanation.js';
import { isGraphViewMode } from './lib/explorationMode.js';
import {
  filterPathToGraph,
  lastResumeNodeId,
} from './lib/explorationPathUtils.js';
import { UPFRONT_TOPICS_LABEL } from './lib/upfrontTopicsCopy.js';
import QuizOverlay from './components/QuizOverlay.jsx';
import CompareMatrixOverlay from './components/CompareMatrixOverlay.jsx';
import ContactDeveloperButton from './components/ContactDeveloperButton.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import ExplorationHeader from './components/ExplorationHeader.jsx';
import { computeFocusHighlightIds } from './lib/focusModeController.js';
import { applyColorTheme, toggleColorTheme } from './lib/theme.js';
import { getGraphCanvasPalette } from './lib/graphTheme.js';
import RequestNotice from './components/RequestNotice.jsx';
import ActionStatusOverlay from './components/ActionStatusOverlay.jsx';
import ToolbarFeatureTour from './components/ToolbarFeatureTour.jsx';
import MandatoryTourGate from './components/MandatoryTourGate.jsx';
import { getToolbarTourSteps } from './lib/toolbarTourSteps.js';
import {
  GUIDED_TOUR_VERSION,
  MANDATORY_TOUR_ENABLED,
  isGuidedTourCompleted,
  markGuidedTourCompleted,
} from './lib/mandatoryTour.js';
import { useActionStatus } from './hooks/useActionStatus.js';
import { errorKindFromError } from './lib/apiErrors.js';
import { withTurnstilePayload, fetchWithTurnstile } from './lib/turnstile.js';
import {
  buildExplorationHtml,
  downloadExplorationHtml,
  countExploredExportNodes,
  sessionToExportSnap,
} from './lib/buildExplorationHtml.js';
import {
  saveLive, loadLive, clearLive,
  saveSessions, loadSessions,
  saveMode, loadMode,
  savePreloadRingEnabled, loadPreloadRingEnabled,
  saveExplainMode, loadExplainMode,
  loadColorTheme,
  serializeShareSnap,
  deserializeShareSnap,
  deserializeStoredSnap,
  capSessionsByRecency,
  MAX_SAVED_SESSIONS,
  isStorageQuotaError,
} from './lib/persist.js';
import { graphPrimaryRootId, isPrimaryGraphRoot } from './lib/graphRoot.js';
import {
  FEATURED_EXPLORATION,
  FEATURED_EXPLORATION_PATH,
  getFeaturedExplorationSnap,
} from './lib/featuredExploration.js';
import { fetchFeaturedArchive, fetchFeaturedToday } from './lib/featuredApi.js';
import {
  clearLuckyExploreQuery,
  fetchLuckyExploration,
  findLuckySession,
  isLuckyExploreRequest,
} from './lib/luckyExploration.js';
import { parseFeaturedPathname } from './lib/featuredConstants.js';
import { explainModeLabel, normalizeExplainModeForUi } from './lib/explainModes.js';
import FeaturedArchivePage from './components/FeaturedArchivePage.jsx';
import HomeLibraryPage from './components/HomeLibraryPage.jsx';
import { resolveAppSurface, isLibraryPath } from './lib/appPaths.js';
import { logSearchStart } from './lib/logSearch.js';
import {
  claimLearnTopicForExplore,
  learnTopicExploreInProgress,
  releaseLearnTopicExploreClaim,
} from './lib/learnTopicDeeplink.js';
import { trackAppScreen, trackInteraction } from './lib/appAnalytics.js';
import {
  featuredShareIdForDateKey,
} from './lib/featuredShareId.js';
import {
  buildSharePostBodyFromSession,
} from './lib/sessionShare.js';
import { shareUrlForId } from './lib/shareLinkParse.js';

/** Same step as PathReplayOverlay — graph view zoom buttons */
const GRAPH_VIEW_ZOOM_IN = 1.32;
const GRAPH_VIEW_ZOOM_OUT = 1 / GRAPH_VIEW_ZOOM_IN;

function buildSession(
  topic,
  mode,
  snap,
  shareId = null,
  explorationPathIds = [],
  featuredDateKey = null,
  luckyExploration = false,
  isTourSample = false,
) {
  const primary = graphPrimaryRootId(snap.graphData.nodes);
  const previewNodes = snap.graphData.nodes
    .filter((n) => n.id !== primary)
    .slice(0, 3)
    .map((n) => n.label);
  const now = Date.now();
  const path = Array.isArray(explorationPathIds) ? explorationPathIds : [];
  return {
    id: crypto.randomUUID(),
    topic,
    rootLabel: snap.rootLabel,
    mode,
    createdAt: now,
    lastUsedAt: now,
    nodeCount: snap.graphData.nodes.length,
    previewNodes,
    shareId: shareId || null,
    featuredDateKey: featuredDateKey || null,
    luckyExploration: Boolean(luckyExploration),
    /** True for the guided tour / sample map — never show in Your Library */
    isTourSample: Boolean(isTourSample),
    explorationPathIds: [...path],
    // full restorable state
    graphData: snap.graphData,
    expandedNodes: snap.expandedNodes,
    parentLabelOf: snap.parentLabelOf,
    originalPosition: snap.originalPosition,
    explanationCache: snap.explanationCache,
    expandDataCache: snap.expandDataCache,
    groundingContext: snap.groundingContext || '',
    comparisonSubjects: snap.comparisonSubjects ?? null,
    comparisonAlignment: snap.comparisonAlignment ?? null,
  };
}

function normalizeTopicKey(topic) {
  return (topic || '').trim().toLowerCase();
}

/** Append without duplicating the same display topic (case-insensitive). */
function upsertSessionByTopic(prev, session) {
  const key = normalizeTopicKey(session.topic);
  if (!key) return [...prev, session];
  return [...prev.filter((s) => normalizeTopicKey(s.topic) !== key), session];
}

/** Keep one session per topic; prefer the one with the latest lastUsedAt/createdAt. */
function dedupeSessionsByTopic(sessions) {
  if (!Array.isArray(sessions) || sessions.length < 2) return sessions;
  const byKey = new Map();
  for (const s of sessions) {
    const key = normalizeTopicKey(s.topic) || s.id;
    const prev = byKey.get(key);
    const score = (x) => x.lastUsedAt ?? x.createdAt ?? 0;
    if (!prev || score(s) >= score(prev)) byKey.set(key, s);
  }
  return Array.from(byKey.values());
}

function findSessionByShareId(sessions, shareId) {
  const id = String(shareId || '').trim();
  if (!id) return null;
  return sessions.find((s) => s.shareId === id) ?? null;
}

/** Match a recent-search chip to a saved session (topic, display name, or root label). */
function findSessionForRecentQuery(sessions, query) {
  const key = normalizeTopicKey(query);
  if (!key || !Array.isArray(sessions)) return null;
  let best = null;
  let bestScore = -1;
  for (const s of sessions) {
    if (!s?.graphData?.nodes?.length) continue;
    const keys = new Set(
      [s.topic, s.displayName, s.rootLabel].map(normalizeTopicKey).filter(Boolean),
    );
    if (!keys.has(key)) continue;
    const score = s.lastUsedAt ?? s.createdAt ?? 0;
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

/** Merge live graph into the sessions list; returns updated list + session id to mark active. */
function applySessionSync(prev, session, activeId) {
  const sharedId = String(session.shareId || '').trim();
  if (sharedId) {
    const byShare = prev.find((s) => s.shareId === sharedId);
    if (byShare) {
      return {
        next: prev.map((s) =>
          s.id === byShare.id
            ? {
                ...session,
                id: byShare.id,
                displayName: s.displayName,
                createdAt: s.createdAt,
                lastUsedAt: Date.now(),
              }
            : s,
        ),
        activeId: byShare.id,
      };
    }
  }

  if (activeId && prev.some((s) => s.id === activeId)) {
    return {
      next: prev.map((s) =>
        s.id === activeId
          ? {
              ...session,
              id: activeId,
              displayName: s.displayName,
              createdAt: s.createdAt,
              lastUsedAt: Date.now(),
            }
          : s,
      ),
      activeId,
    };
  }
  const next = upsertSessionByTopic(prev, { ...session, lastUsedAt: Date.now() });
  const key = normalizeTopicKey(session.topic);
  const match = key
    ? next.find((s) => normalizeTopicKey(s.topic) === key)
    : next.find((s) => s.id === session.id);
  return { next, activeId: match?.id ?? session.id };
}

export default function App() {
  const [phase, setPhase] = useState('search'); // 'search' | 'graph'
  const [appSurface, setAppSurface] = useState(() =>
    typeof window !== 'undefined' ? resolveAppSurface(window.location.pathname) : 'home',
  );
  const [featuredPathInfo, setFeaturedPathInfo] = useState(() =>
    typeof window !== 'undefined' ? parseFeaturedPathname(window.location.pathname) : null,
  );

  const [currentTopic, setCurrentTopic] = useState('');

  // Static topic picks — refreshed each time the user navigates to the search screen.
  // Held here (not inside SearchBar) so StrictMode double-mount doesn't reshuffle them.
  const [staticPicks, setStaticPicks] = useState(() => pickWeightedPopularTopics(4));

  /** Daily featured exploration from GET /api/featured/today (full snapshot when ready). */
  const [featuredToday, setFeaturedToday] = useState(null);

  // Mode — initialised from localStorage (#4)
  const [mode, setMode] = useState(() => loadMode());
  const [preloadRingEnabled, setPreloadRingEnabled] = useState(() => loadPreloadRingEnabled());
  const [colorTheme, setColorTheme] = useState(() => loadColorTheme());

  // Explain depth (ELI5 / Normal / Expert) — session-level, persisted
  const [explainMode, setExplainMode] = useState(() =>
    normalizeExplainModeForUi(loadExplainMode()),
  );

  // Search history — persisted to localStorage, cap 10, case-normalised (#5)
  const [searchHistory, setSearchHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('rabbit-hole-history') || '[]');
    } catch {
      return [];
    }
  });

  // Sessions — initialised from localStorage (#2), deduped + capped
  const [sessions, setSessions] = useState(() =>
    capSessionsByRecency(dedupeSessionsByTopic(loadSessions()), MAX_SAVED_SESSIONS, null),
  );
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const activeSessionIdRef = useRef(activeSessionId);
  useLayoutEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  const commitSessions = useCallback((updater) => {
    setSessions((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return capSessionsByRecency(next, MAX_SAVED_SESSIONS, activeSessionIdRef.current);
    });
  }, []);

  const librarySessions = useMemo(
    () => sessions.filter((s) => !s.isTourSample),
    [sessions],
  );

  // Prefill topic for fork flow (carries a node label to the search screen)
  const [prefillTopic, setPrefillTopic] = useState('');

  // Follow-up modal — triggered from NodeOverlay
  const [followUpNode, setFollowUpNode] = useState(null);

  // Quiz overlay — { node, explanation }
  const [quizTarget, setQuizTarget] = useState(null);

  // Share graph state
  const [shareId, setShareId] = useState(null);
  const [isSharing, setIsSharing] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  /** Slow Burn: current card node (graph mode uses selectedNode). */
  const [slowBurnAnchor, setSlowBurnAnchor] = useState(null);
  /** One-shot reopen: last read node when restoring a saved map (graph overlay or slow-burn card). */
  const [sessionResumeNodeId, setSessionResumeNodeId] = useState(null);
  /** Graph camera — zoom/pan to last node when resuming in graph mode */
  const [graphResumeCameraNodeId, setGraphResumeCameraNodeId] = useState(null);

  const [comparePanelOpen, setComparePanelOpen] = useState(false);
  const [mobileGraphToolbarOpen, setMobileGraphToolbarOpen] = useState(false);
  const [slowBurnSidebarOpen, setSlowBurnSidebarOpen] = useState(true);
  const [graphFocusMode, setGraphFocusMode] = useState(true);
  /** Graph tap — explain / expand chooser before opening the reader. */
  const [graphNodeQuickMenu, setGraphNodeQuickMenu] = useState(null);
  const [toolbarTourOpen, setToolbarTourOpen] = useState(false);
  const [mandatoryTourActive, setMandatoryTourActive] = useState(false);
  const [guidedTourDone, setGuidedTourDone] = useState(() => isGuidedTourCompleted());

  useEffect(() => {
    const syncTourDoneFromStorage = () => {
      if (isGuidedTourCompleted()) setGuidedTourDone(true);
    };
    syncTourDoneFromStorage();
    window.addEventListener('pageshow', syncTourDoneFromStorage);
    window.addEventListener('focus', syncTourDoneFromStorage);
    return () => {
      window.removeEventListener('pageshow', syncTourDoneFromStorage);
      window.removeEventListener('focus', syncTourDoneFromStorage);
    };
  }, []);
  const slowBurnTourApiRef = useRef(null);
  const mandatoryTourLaunchRef = useRef(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setIsMobileViewport(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const { message: actionStatusMessage, fading: actionStatusFading, show: showActionStatus } =
    useActionStatus();
  const wasAddingRootLevelRef = useRef(false);
  const wasPullingLevelRef = useRef(false);

  const saveToHistory = useCallback((topic) => {
    const normalised = topic.trim();
    if (!normalised) return;
    setSearchHistory((prev) => {
      const filtered = prev.filter(
        (t) => t.toLowerCase() !== normalised.toLowerCase(),
      );
      let next = [normalised, ...filtered].slice(0, 10);
      try {
        localStorage.setItem('rabbit-hole-history', JSON.stringify(next));
      } catch (e) {
        if (isStorageQuotaError(e)) {
          next = next.slice(0, 5);
          try {
            localStorage.setItem('rabbit-hole-history', JSON.stringify(next));
          } catch {
            /* give up */
          }
        }
      }
      return next;
    });
  }, []);

  const {
    graphData,
    expandedNodes,
    expandingNodeId,
    selectedNode,
    setSelectedNode,
    isExploring,
    error,
    errorCode,
    errorTitle,
    clearError,
    rootLabel,
    groundingContext,
    explore,
    cancelExplore,
    expand,
    addRootLevel,
    maxRootLevelChildren,
    collapse,
    reset,
    snapshot,
    restore,
    explanationCache,
    addFollowUpNode,
    getFollowUpThreadMessages,
    getFollowUpLeafId,
    getParentLabelForNode,
    comparisonSubjects,
    comparisonAlignment,
  } = useGraph();

  const leaveLibraryRouteForGraph = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (isLibraryPath(window.location.pathname)) {
      window.history.replaceState({}, '', '/');
      setAppSurface('home');
    }
  }, []);

  useEffect(() => {
    const syncFromLocation = () => {
      const parsed = parseFeaturedPathname(window.location.pathname);
      setFeaturedPathInfo(parsed);
      setAppSurface(resolveAppSurface(window.location.pathname));
      if (parsed !== null || isLibraryPath(window.location.pathname)) {
        setPhase('search');
        setSelectedNode(null);
      }
    };
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [setSelectedNode]);

  useEffect(() => {
    if (phase === 'search' && appSurface === 'library') {
      trackInteraction('library_open');
    }
  }, [phase, appSurface]);

  useEffect(() => {
    if (!comparisonSubjects?.length) setComparePanelOpen(false);
  }, [comparisonSubjects]);

  const isAddingRootLevel = expandingNodeId === ROOT_LEVEL_EXPANDING_ID;

  const showAddRootLevelButton = useMemo(
    () =>
      canAddMoreRootLevelTopics({
        graphData,
        comparisonSubjects,
      }),
    [graphData, comparisonSubjects],
  );

  const rootLevelChildCount = useMemo(
    () => countRootLevelChildren(graphData.nodes, graphData.links),
    [graphData.nodes, graphData.links],
  );

  const { pathIds, appendStep, resetPath, replacePath, canReplay } = useExplorationPath();

  const queueSessionResume = useCallback((explorationPathIds, nodes) => {
    const id = lastResumeNodeId(explorationPathIds, nodes);
    setSessionResumeNodeId(id);
    setGraphResumeCameraNodeId(id);
  }, []);

  const handleGraphResumeCameraApplied = useCallback(() => {
    setGraphResumeCameraNodeId(null);
  }, []);

  const recordExplorationStep = useCallback(
    (nodeId) => {
      appendStep(nodeId);
      if (nodeId) {
        trackInteraction('exploration_step', { node_id: String(nodeId).slice(0, 40) });
      }
    },
    [appendStep],
  );

  const pullAnchorNode = mode === 'slow' ? slowBurnAnchor : selectedNode;

  /** Bumped only when the graph is replaced (explore, restore, new search) — not when saving a session id. */
  const [graphInteractionEpoch, setGraphInteractionEpoch] = useState(0);
  const bumpGraphEpoch = useCallback(() => {
    setGraphInteractionEpoch((n) => n + 1);
  }, []);

  const useRadialGraphView = useMemo(
    () => shouldUseConstellationView(graphData),
    [graphData],
  );

  const graphFocusHighlightIds = useMemo(
    () =>
      computeFocusHighlightIds(
        graphData,
        selectedNode?.id,
        expandedNodes,
      ),
    [graphData, selectedNode?.id, expandedNodes],
  );

  const explorationReadIds = useMemo(
    () => [...new Set(filterPathToGraph(pathIds, graphData.nodes))],
    [pathIds, graphData.nodes],
  );
  const [pathReplayOpen, setPathReplayOpen] = useState(false);
  const [replayStepIndex, setReplayStepIndex] = useState(0);
  const [sessionRecapOpen, setSessionRecapOpen] = useState(false);

  const closePathReplay = useCallback(() => {
    setPathReplayOpen(false);
  }, []);

  const canSessionRecap = useMemo(
    () =>
      Boolean(
        buildSessionRecapRequest({
          topic: currentTopic,
          rootLabel,
          graphData,
          pathIds,
          explanationCache,
          explainMode,
        }),
      ),
    [currentTopic, rootLabel, graphData, pathIds, explanationCache, explainMode],
  );

  const openSessionRecap = useCallback(() => {
    if (!canSessionRecap) {
      showActionStatus('Open and read at least one topic to get a recap');
      return;
    }
    trackInteraction('session_recap_open');
    setSessionRecapOpen(true);
  }, [canSessionRecap, showActionStatus]);

  const resetSessionPath = useCallback(() => {
    resetPath();
    setPathReplayOpen(false);
  }, [resetPath]);

  const openPathReplay = useCallback(() => {
    if (pathIds.length < 2) return;
    trackInteraction('path_replay_open', { steps: pathIds.length });
    showActionStatus('Opening path replay…');
    setReplayStepIndex(0);
    setPathReplayOpen(true);
  }, [pathIds.length, showActionStatus]);

  useEffect(() => {
    if (phase !== 'graph' || !isGraphViewMode(mode)) return;
    if (selectedNode?.id) recordExplorationStep(selectedNode.id);
  }, [phase, mode, selectedNode?.id, recordExplorationStep]);

  useEffect(() => {
    if (phase !== 'graph' || isExploring || !sessionResumeNodeId) return;
    if (!isGraphViewMode(mode)) return;
    const node = graphData.nodes.find((n) => n.id === sessionResumeNodeId);
    if (node) setSelectedNode(node);
    setSessionResumeNodeId(null);
  }, [
    phase,
    isExploring,
    sessionResumeNodeId,
    mode,
    graphData.nodes,
    setSelectedNode,
  ]);

  // Path replay: manual steps only (Previous / Next / arrow keys) — no autoplay.

  // ── Persistence effects ────────────────────────────────────────────────────

  // #4 — Save mode whenever it changes
  useEffect(() => { saveMode(mode); }, [mode]);
  useEffect(() => { savePreloadRingEnabled(preloadRingEnabled); }, [preloadRingEnabled]);

  // Save explain depth whenever it changes
  useEffect(() => { saveExplainMode(explainMode); }, [explainMode]);
  useEffect(() => {
    if (phase !== 'graph') return;
    trackInteraction('explain_depth_change', { mode: explainMode });
  }, [explainMode, phase]);
  useEffect(() => {
    applyColorTheme(colorTheme);
  }, [colorTheme]);

  const handleColorThemeToggle = useCallback(() => {
    setColorTheme((prev) => {
      const next = toggleColorTheme(prev);
      trackInteraction('theme_toggle', { theme: next });
      return next;
    });
  }, []);

  useEffect(() => {
    const screen =
      phase === 'search'
        ? 'search'
        : mode === 'slow'
          ? 'explore_slow'
          : 'explore_graph';
    trackAppScreen(screen, {
      app_phase: phase,
      view_mode: mode,
      ...(currentTopic ? { session_topic: currentTopic.slice(0, 100) } : {}),
    });
  }, [phase, mode, currentTopic]);

  // #2 — Save sessions whenever they change
  useEffect(() => {
    const result = saveSessions(sessions, { activeSessionId: activeSessionIdRef.current });
    if (result.ok && result.evicted > 0) {
      setSessions(result.sessions);
      const n = result.evicted;
      showActionStatus(
        n === 1
          ? 'An older session was removed to make room for this one'
          : `${n} older sessions were removed to make room for this one`,
      );
    } else if (!result.ok) {
      showActionStatus('Could not save sessions — browser storage may be full');
    }
  }, [sessions, showActionStatus]);

  // #1 + #3 — Save live graph (including explanation cache) whenever graphData
  // changes. Guard: don't save while a fetch is in-flight (graphData is empty
  // during explore) or before the restore-on-mount effect has run.
  const restoredRef = useRef(false);
  /** IST date key when the live graph came from featured (today or archive); cleared on new search. */
  const currentFeaturedDateKeyRef = useRef(null);
  const currentLuckyRef = useRef(false);
  /** Guided tour / “Take a tour” sample map — must not sync to Your Library or live restore */
  const tourSampleExplorationRef = useRef(false);
  const graphViewRef = useRef(null);
  const endTourSampleExploration = useCallback(() => {
    if (!tourSampleExplorationRef.current) return;
    tourSampleExplorationRef.current = false;
    commitSessions((prev) => prev.filter((s) => !s.isTourSample));
  }, [commitSessions]);
  const persistLive = useCallback(() => {
    if (!restoredRef.current || tourSampleExplorationRef.current) return;
    const snap = snapshot();
    if (!snap.graphData.nodes.length) return;
    saveLive({
      snap,
      topic: currentTopic,
      mode,
      activeSessionId,
      shareId,
      explorationPathIds: pathIds,
      luckyExploration: currentLuckyRef.current,
    });
  }, [snapshot, currentTopic, mode, activeSessionId, shareId, pathIds]);

  const {
    pullLevel,
    cancelPull,
    running: isPullingLevel,
    progress: pullProgress,
    canPull: canPullLevel,
    pendingCount: pullPendingCount,
    lastError: pullLevelError,
    clearError: clearPullLevelError,
  } = usePullLevel({
    anchorNode: pullAnchorNode,
    nodes: graphData.nodes,
    links: graphData.links,
    explainMode,
    rootLabel,
    sessionTopic: currentTopic,
    groundingContext,
    explanationCache,
    onCached: persistLive,
  });

  usePrefetchRootExplanation({
    enabled:
      phase === 'graph' &&
      graphData.nodes.length > 0 &&
      !preloadRingEnabled,
    graphData,
    graphSessionKey: graphInteractionEpoch,
    explainMode,
    rootLabel,
    sessionTopic: currentTopic,
    groundingContext,
    explanationCache,
    onCached: persistLive,
  });

  const { running: isPreloadingRing, progress: preloadProgress } =
    usePrefetchRingOneExplanations({
      enabled: phase === 'graph' && preloadRingEnabled,
      graphData,
      graphSessionKey: graphInteractionEpoch,
      explainMode,
      rootLabel,
      sessionTopic: currentTopic,
      groundingContext,
      explanationCache,
      getParentLabelForNode,
      onCached: persistLive,
    });

  useEffect(() => {
    if (isPullingLevel) {
      wasPullingLevelRef.current = true;
      const { done, total, label } = pullProgress;
      const step = total > 0 ? Math.min(done + 1, total) : 0;
      const msg = label
        ? `Fetching “${label}” (${step}/${total})…`
        : `Explaining map siblings (${done}/${total})…`;
      showActionStatus(msg, { persist: true });
      return;
    }
    if (wasPullingLevelRef.current) {
      wasPullingLevelRef.current = false;
      showActionStatus(
        pullLevelError ? 'Sibling explanations failed — try again' : 'Finished explaining siblings',
      );
    }
  }, [isPullingLevel, pullProgress, pullLevelError, showActionStatus]);

  const wasPreloadingRingRef = useRef(false);
  useEffect(() => {
    if (isPreloadingRing) {
      wasPreloadingRingRef.current = true;
      const { done, total, label } = preloadProgress;
      const step = total > 0 ? Math.min(done + 1, total) : 0;
      const msg = label
        ? `Loading topics — “${label}” (${step}/${total})…`
        : `Loading all topics (${done}/${total})…`;
      showActionStatus(msg, { persist: true });
      return;
    }
    if (wasPreloadingRingRef.current) {
      wasPreloadingRingRef.current = false;
      showActionStatus('All starter topics ready — open any branch on the map');
    }
  }, [isPreloadingRing, preloadProgress, showActionStatus]);

  useEffect(() => {
    if (isAddingRootLevel) {
      wasAddingRootLevelRef.current = true;
      return;
    }
    if (wasAddingRootLevelRef.current) {
      wasAddingRootLevelRef.current = false;
      showActionStatus(
        error ? errorTitle || error || 'Could not add topics' : 'New topics added to the map',
      );
    }
  }, [isAddingRootLevel, error, errorTitle, showActionStatus]);

  useEffect(() => {
    if (phase === 'graph' && !isExploring) persistLive();
  }, [graphData, pathIds, phase, isExploring, persistLive]);

  // Auto-add / update the active session while exploring (not only on "New Search").
  const syncSessionFromLiveGraph = useCallback(() => {
    if (!restoredRef.current || tourSampleExplorationRef.current) return;
    const snap = snapshot();
    if (!snap.graphData.nodes.length) return;

    const session = buildSession(
      currentTopic,
      mode,
      snap,
      shareId,
      pathIds,
      currentFeaturedDateKeyRef.current,
      currentLuckyRef.current,
    );
    const aid = activeSessionIdRef.current;
    let resolvedActiveId = aid;

    commitSessions((prev) => {
      const { next, activeId } = applySessionSync(prev, session, aid);
      resolvedActiveId = activeId;
      return next;
    });

    if (resolvedActiveId && resolvedActiveId !== aid) {
      setActiveSessionId(resolvedActiveId);
    }
  }, [snapshot, currentTopic, mode, shareId, pathIds, commitSessions]);

  useEffect(() => {
    if (phase !== 'graph' || isExploring) return;
    syncSessionFromLiveGraph();
  }, [graphData, pathIds, phase, isExploring, shareId, syncSessionFromLiveGraph]);

  useEffect(() => {
    if (phase !== 'search') return;
    let cancelled = false;
    fetchFeaturedToday()
      .then((data) => {
        if (!cancelled) setFeaturedToday(data);
      })
      .catch((err) => {
        console.warn('[featured] home load failed:', err);
        if (!cancelled) setFeaturedToday(null);
      });
    return () => {
      cancelled = true;
    };
  }, [phase]);

  const featuredHomeCard = useMemo(() => {
    if (featuredToday?.meta?.title) {
      return {
        title: featuredToday.meta.title,
        blurb: featuredToday.meta.blurb,
        nodeCount: featuredToday.ready ? featuredToday.meta.nodeCount : null,
        ready: Boolean(featuredToday.ready),
        dateKey: featuredToday.dateKey,
        shareId: featuredToday.ready
          ? featuredToday.shareId || featuredShareIdForDateKey(featuredToday.dateKey)
          : null,
      };
    }
    return {
      ...FEATURED_EXPLORATION,
      ready: true,
      dateKey: null,
      shareId: null,
    };
  }, [featuredToday]);

  const restoreFeaturedSavedSession = useCallback(
    (saved, dateKey, statusMessage, source) => {
      restoredRef.current = true;
      currentFeaturedDateKeyRef.current = dateKey;
      currentLuckyRef.current = false;
      restore({
        graphData: saved.graphData,
        expandedNodes: saved.expandedNodes,
        rootLabel: saved.rootLabel,
        sessionTopic: saved.topic || '',
        parentLabelOf: saved.parentLabelOf,
        originalPosition: saved.originalPosition,
        explanationCache: saved.explanationCache,
        expandDataCache: saved.expandDataCache,
        groundingContext: saved.groundingContext || '',
        comparisonSubjects: saved.comparisonSubjects ?? null,
        comparisonAlignment: saved.comparisonAlignment ?? null,
      });
      const restoredPath = filterPathToGraph(
        saved.explorationPathIds,
        saved.graphData.nodes,
      );
      replacePath(restoredPath);
      queueSessionResume(restoredPath, saved.graphData.nodes);
      setCurrentTopic(saved.topic);
      setMode(saved.mode);
      setPhase('graph');
      setActiveSessionId(saved.id);
      setShareId(
        saved.shareId || featuredShareIdForDateKey(dateKey),
      );
      setSelectedNode(null);
      setGraphInteractionEpoch((n) => n + 1);
      setAppSurface('home');
      commitSessions((prev) =>
        prev.map((s) =>
          s.id === saved.id ? { ...s, lastUsedAt: Date.now() } : s,
        ),
      );
      showActionStatus(statusMessage);
      trackInteraction('featured_exploration_open', {
        date_key: dateKey,
        ready: true,
        source,
      });
    },
    [
      restore,
      replacePath,
      commitSessions,
      showActionStatus,
      setSelectedNode,
      setGraphInteractionEpoch,
      queueSessionResume,
    ],
  );

  const openFeaturedExploration = useCallback(() => {
    if (!guidedTourDone) return;
    const viewMode = loadMode();
    saveMode(viewMode);
    setMode(viewMode);

    let useApi =
      featuredToday?.ready && featuredToday.snapshot?.graphData?.nodes?.length;
    const todayKey = featuredToday?.dateKey;
    if (useApi && todayKey) {
      const saved = sessions.find((s) => s.featuredDateKey === todayKey);
      if (saved) {
        restoreFeaturedSavedSession(
          saved,
          todayKey,
          `${saved.displayName || saved.rootLabel || saved.topic} — from your saved session`,
          'today_session',
        );
        return;
      }
    }
    let snap;
    try {
      snap = useApi
        ? deserializeStoredSnap(featuredToday.snapshot)
        : getFeaturedExplorationSnap();
    } catch (err) {
      console.error('[featured] restore snapshot failed:', err);
      useApi = false;
      snap = getFeaturedExplorationSnap();
    }
    const topic = useApi ? featuredToday.meta.topic : FEATURED_EXPLORATION.topic;
    const pathIds = useApi
      ? featuredToday.explorationPathIds || []
      : FEATURED_EXPLORATION_PATH;

    currentFeaturedDateKeyRef.current = useApi ? featuredToday?.dateKey || null : null;
    currentLuckyRef.current = false;

    if (!useApi && featuredToday?.meta?.title && featuredToday.ready === false) {
      showActionStatus('Today’s map is still preparing — opening the sample exploration');
    }

    resetSessionPath();
    restoredRef.current = true;
    restore(snap);
    const featuredId =
      useApi && todayKey
        ? featuredToday.shareId || featuredShareIdForDateKey(todayKey)
        : null;
    setShareId(featuredId);
    setCurrentTopic(topic);
    const featuredPath = filterPathToGraph(pathIds, snap.graphData.nodes);
    replacePath(featuredPath);
    queueSessionResume(featuredPath, snap.graphData.nodes);
    setPhase('graph');
    setActiveSessionId(null);
    setSelectedNode(null);
    setGraphInteractionEpoch((n) => n + 1);
    showActionStatus(
      viewMode === 'slow'
        ? 'Today’s exploration — use Next in the sidebar or switch to graph view in the toolbar'
        : 'Today’s exploration — tap nodes to read prefetched explanations',
    );
    trackInteraction('featured_exploration_open', {
      date_key: featuredToday?.dateKey || 'fallback',
      ready: Boolean(useApi),
    });
    if (!useApi) {
      tourSampleExplorationRef.current = true;
      commitSessions((prev) => prev.filter((s) => !s.isTourSample));
      trackInteraction('sample_exploration_open');
      window.setTimeout(() => {
        setToolbarTourOpen(true);
        trackInteraction('tour_start');
      }, 550);
    }
  }, [
    featuredToday,
    sessions,
    restore,
    restoreFeaturedSavedSession,
    resetSessionPath,
    replacePath,
    showActionStatus,
    setSelectedNode,
    setGraphInteractionEpoch,
    guidedTourDone,
    queueSessionResume,
    commitSessions,
  ]);

  const openFeaturedFromArchive = useCallback(
    (data) => {
      if (!data?.ready || !data.snapshot?.graphData?.nodes?.length) return;

      currentFeaturedDateKeyRef.current = data.dateKey || null;
      currentLuckyRef.current = false;

      const viewMode = loadMode();
      saveMode(viewMode);
      setMode(viewMode);

      let snap;
      try {
        snap = deserializeStoredSnap(data.snapshot);
      } catch (err) {
        console.error('[featured] archive snapshot failed:', err);
        showActionStatus('Could not open that exploration');
        return;
      }

      resetSessionPath();
      restoredRef.current = true;
      restore(snap);
      setShareId(
        data.shareId || featuredShareIdForDateKey(data.dateKey),
      );
      setCurrentTopic(data.meta.topic);
      const archivePath = filterPathToGraph(
        data.explorationPathIds || [],
        snap.graphData.nodes,
      );
      replacePath(archivePath);
      queueSessionResume(archivePath, snap.graphData.nodes);
      setPhase('graph');
      setActiveSessionId(null);
      setSelectedNode(null);
      setGraphInteractionEpoch((n) => n + 1);
      setAppSurface('home');
      window.history.pushState({ featuredArchiveParent: data.dateKey }, '', '/');
      showActionStatus(
        `${data.meta.title} (${data.dateKey}) — archived exploration`,
      );
      trackInteraction('featured_exploration_open', {
        date_key: data.dateKey,
        ready: true,
        source: 'archive',
      });
    },
    [
      restore,
      resetSessionPath,
      replacePath,
      showActionStatus,
      setSelectedNode,
      setGraphInteractionEpoch,
    ],
  );

  const openFeaturedArchiveByDate = useCallback(
    async (dateKey) => {
      const saved = sessions.find((s) => s.featuredDateKey === dateKey);
      if (saved) {
        restoreFeaturedSavedSession(
          saved,
          dateKey,
          `${saved.displayName || saved.rootLabel || saved.topic} (${dateKey}) — from your saved session`,
          'archive_session',
        );
        window.history.pushState({ featuredArchiveParent: dateKey }, '', '/');
        return;
      }

      const data = await fetchFeaturedArchive(dateKey);
      openFeaturedFromArchive(data);
    },
    [sessions, restoreFeaturedSavedSession, openFeaturedFromArchive],
  );

  const openSampleExploration = useCallback((options = {}) => {
    const userInitiated = options.userInitiated === true;
    if (!userInitiated && !guidedTourDone && !mandatoryTourLaunchRef.current) return;
    if (userInitiated) mandatoryTourLaunchRef.current = true;
    tourSampleExplorationRef.current = true;
    commitSessions((prev) => prev.filter((s) => !s.isTourSample));
    currentFeaturedDateKeyRef.current = null;
    currentLuckyRef.current = false;
    const viewMode = loadMode() || FEATURED_EXPLORATION_MODE;
    saveMode(viewMode);
    setMode(viewMode);
    const snap = getFeaturedExplorationSnap();

    resetSessionPath();
    restoredRef.current = true;
    restore(snap);
    setShareId(null);
    setCurrentTopic(FEATURED_EXPLORATION.topic);
    replacePath(filterPathToGraph(FEATURED_EXPLORATION_PATH, snap.graphData.nodes));
    setPhase('graph');
    setActiveSessionId(null);
    setSelectedNode(null);
    setGraphInteractionEpoch((n) => n + 1);
    showActionStatus(
      'Sample map — use Next in the sidebar or switch to graph view in the toolbar',
    );
    trackInteraction('sample_exploration_open');
    window.setTimeout(() => {
      setToolbarTourOpen(true);
      trackInteraction('tour_start');
    }, 550);
  }, [
    restore,
    resetSessionPath,
    replacePath,
    showActionStatus,
    setSelectedNode,
    setGraphInteractionEpoch,
    guidedTourDone,
    commitSessions,
  ]);

  const openLuckyExploration = useCallback(async () => {
    clearLuckyExploreQuery();
    saveMode('slow');
    setMode('slow');
    currentFeaturedDateKeyRef.current = null;
    currentLuckyRef.current = true;

    const saved = findLuckySession(sessions);
    if (saved) {
      restoredRef.current = true;
      restore({
        graphData: saved.graphData,
        expandedNodes: saved.expandedNodes,
        rootLabel: saved.rootLabel,
        sessionTopic: saved.topic || '',
        parentLabelOf: saved.parentLabelOf,
        originalPosition: saved.originalPosition,
        explanationCache: saved.explanationCache,
        expandDataCache: saved.expandDataCache,
        groundingContext: saved.groundingContext || '',
        comparisonSubjects: saved.comparisonSubjects ?? null,
        comparisonAlignment: saved.comparisonAlignment ?? null,
      });
      const restoredPath = filterPathToGraph(
        saved.explorationPathIds,
        saved.graphData.nodes,
      );
      replacePath(restoredPath);
      queueSessionResume(restoredPath, saved.graphData.nodes);
      setCurrentTopic(saved.topic);
      setPhase('graph');
      setActiveSessionId(saved.id);
      setShareId(saved.shareId || null);
      setSelectedNode(null);
      setAppSurface('home');
      setGraphInteractionEpoch((n) => n + 1);
      commitSessions((prev) =>
        prev.map((s) =>
          s.id === saved.id ? { ...s, lastUsedAt: Date.now(), mode: 'slow' } : s,
        ),
      );
      showActionStatus('I’m Lucky — continuing your saved exploration');
      return;
    }

    try {
      const data = await fetchLuckyExploration();
      const snap = deserializeStoredSnap(data.snapshot);
      resetSessionPath();
      restoredRef.current = true;
      restore(snap);
      setShareId(null);
      setCurrentTopic(data.topic);
      const luckyPath = filterPathToGraph(
        data.explorationPathIds || [],
        snap.graphData.nodes,
      );
      replacePath(luckyPath);
      queueSessionResume(luckyPath, snap.graphData.nodes);
      setPhase('graph');
      setActiveSessionId(null);
      setSelectedNode(null);
      setAppSurface('home');
      setGraphInteractionEpoch((n) => n + 1);
      showActionStatus('I’m Lucky — Slow Burn with every topic loaded');
    } catch (err) {
      currentLuckyRef.current = false;
      console.error('[lucky] open failed:', err);
      showActionStatus('Could not open I’m Lucky');
    }
  }, [
    sessions,
    restore,
    resetSessionPath,
    replacePath,
    queueSessionResume,
    commitSessions,
    showActionStatus,
    setSelectedNode,
    setGraphInteractionEpoch,
  ]);

  const beginMandatoryTour = useCallback(() => {
    if (mandatoryTourLaunchRef.current) return;
    mandatoryTourLaunchRef.current = true;
    setMandatoryTourActive(true);
    openSampleExploration();
  }, [openSampleExploration]);

  useEffect(() => {
    if (phase === 'search' && appSurface === 'home' && !guidedTourDone) {
      mandatoryTourLaunchRef.current = false;
    }
  }, [phase, appSurface, guidedTourDone]);

  const openSharedGraph = useCallback((rawId) => {
    const shareId = String(rawId || '').trim();
    if (!/^[a-z0-9]{8}$/.test(shareId)) return false;

    const existing = findSessionByShareId(loadSessions(), shareId);
    if (existing) {
      resetSessionPath();
      restore({
        graphData: existing.graphData,
        expandedNodes: existing.expandedNodes,
        rootLabel: existing.rootLabel,
        sessionTopic: existing.topic || '',
        parentLabelOf: existing.parentLabelOf,
        originalPosition: existing.originalPosition,
        explanationCache: existing.explanationCache,
        expandDataCache: existing.expandDataCache,
        groundingContext: existing.groundingContext || '',
        comparisonSubjects: existing.comparisonSubjects ?? null,
        comparisonAlignment: existing.comparisonAlignment ?? null,
      });
      const sharedPath = filterPathToGraph(
        existing.explorationPathIds,
        existing.graphData.nodes,
      );
      replacePath(sharedPath);
      queueSessionResume(sharedPath, existing.graphData.nodes);
      setShareId(shareId);
      setCurrentTopic(existing.topic);
      setMode(existing.mode);
      leaveLibraryRouteForGraph();
      setPhase('graph');
      setActiveSessionId(existing.id);
      setSelectedNode(null);
      commitSessions((prev) =>
        prev.map((s) =>
          s.id === existing.id ? { ...s, lastUsedAt: Date.now() } : s,
        ),
      );
      setGraphInteractionEpoch((n) => n + 1);
      return true;
    }

    fetch(`/api/share/${shareId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) return;
        trackInteraction('shared_graph_open');
        const snap = deserializeShareSnap(data);
        const topic =
          (data.topic || snap.rootLabel || '').trim() || 'Shared exploration';
        resetSessionPath();
        restore(snap);
        setShareId(shareId);
        setCurrentTopic(topic);
        leaveLibraryRouteForGraph();
        setPhase('graph');
        setGraphInteractionEpoch((n) => n + 1);

        const session = buildSession(topic, loadMode(), snap, shareId, []);
        let resolvedActiveId = null;
        commitSessions((prev) => {
          const { next, activeId } = applySessionSync(prev, session, null);
          resolvedActiveId = activeId;
          return next;
        });
        if (resolvedActiveId) setActiveSessionId(resolvedActiveId);
      })
      .catch((err) => console.error('[share restore]', err));
    return true;
  }, [
    restore,
    resetSessionPath,
    replacePath,
    commitSessions,
    setGraphInteractionEpoch,
    leaveLibraryRouteForGraph,
    queueSessionResume,
    setSelectedNode,
  ]);

  // #1 — Restore live graph on first mount (runs once)
  // ?share= shared map; ?topic= / ?q= from learn guides → start exploration.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('share');

    if (shareId) {
      window.history.replaceState({}, '', window.location.pathname);
      openSharedGraph(shareId);
      restoredRef.current = true;
      return;
    }

    if (isLuckyExploreRequest()) {
      restoredRef.current = true;
      void openLuckyExploration();
      return;
    }

    const topicFromLearn = claimLearnTopicForExplore();
    if (topicFromLearn) {
      restoredRef.current = true;
      setAppSurface('home');
      setPhase('search');
      logSearchStart({ query: topicFromLearn, source: 'learn_guide' });
      currentFeaturedDateKeyRef.current = null;
      currentLuckyRef.current = false;
      setPrefillTopic('');
      setCurrentTopic(topicFromLearn);
      resetSessionPath();
      saveToHistory(topicFromLearn);
      explore(topicFromLearn)
        .then((result) => {
          if (!result) return;
          bumpGraphEpoch();
          setPhase('graph');
          setActiveSessionId(null);
        })
        .finally(() => releaseLearnTopicExploreClaim());
      return;
    }

    if (learnTopicExploreInProgress()) {
      restoredRef.current = true;
      return;
    }

    const saved = loadLive();
    if (
      saved &&
      saved.snap.graphData.nodes.length > 0 &&
      isGuidedTourCompleted()
    ) {
      restore(saved.snap);
      const livePath = filterPathToGraph(
        saved.explorationPathIds,
        saved.snap.graphData.nodes,
      );
      replacePath(livePath);
      queueSessionResume(livePath, saved.snap.graphData.nodes);
      setCurrentTopic(saved.topic);
      setMode(saved.mode);
      setPhase('graph');
      if (saved.activeSessionId) setActiveSessionId(saved.activeSessionId);
      if (saved.shareId) setShareId(saved.shareId);
      currentLuckyRef.current = Boolean(saved.luckyExploration);
      setGraphInteractionEpoch((n) => n + 1);
    }
    restoredRef.current = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── End persistence effects ────────────────────────────────────────────────

  // Save the live graph into the sessions list.
  // Returns the new session id so callers can set activeSessionId.
  const saveCurrentSession = useCallback((topicOverride, modeOverride) => {
    if (tourSampleExplorationRef.current) return null;
    const snap = snapshot();
    if (!snap.graphData.nodes.length) return null;
    const session = buildSession(
      topicOverride ?? currentTopic,
      modeOverride ?? mode,
      snap,
      shareId,
      pathIds,
      currentFeaturedDateKeyRef.current,
      currentLuckyRef.current,
    );
    const aid = activeSessionIdRef.current;
    let resolvedActiveId = aid;
    commitSessions((prev) => {
      const { next, activeId } = applySessionSync(prev, session, aid);
      resolvedActiveId = activeId;
      return next;
    });
    if (resolvedActiveId && resolvedActiveId !== aid) {
      setActiveSessionId(resolvedActiveId);
    }
    return resolvedActiveId;
  }, [snapshot, currentTopic, mode, shareId, pathIds, commitSessions]);

  // Switch to a saved session (saves current first)
  const switchToSession = useCallback((id) => {
    if (!guidedTourDone) return;
    const target = sessions.find((s) => s.id === id);
    if (!target?.graphData?.nodes?.length) return;

    // Save current live graph back to its own session (only if there is one)
    if (graphData.nodes.length > 0 && activeSessionId) {
      const snap = snapshot();
      const updated = buildSession(
        currentTopic,
        mode,
        snap,
        shareId,
        pathIds,
        currentFeaturedDateKeyRef.current,
        currentLuckyRef.current,
      );
      commitSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? { ...updated, id: s.id, displayName: s.displayName }
            : s,
        ),
      );
    }

    currentFeaturedDateKeyRef.current = target.featuredDateKey || null;
    currentLuckyRef.current = Boolean(target.luckyExploration);

    restore({
      graphData: target.graphData,
      expandedNodes: target.expandedNodes,
      rootLabel: target.rootLabel,
      sessionTopic: target.topic || '',
      parentLabelOf: target.parentLabelOf,
      originalPosition: target.originalPosition,
      explanationCache: target.explanationCache,
      expandDataCache: target.expandDataCache,
      groundingContext: target.groundingContext || '',
      comparisonSubjects: target.comparisonSubjects ?? null,
      comparisonAlignment: target.comparisonAlignment ?? null,
    });
    const restoredPath = filterPathToGraph(
      target.explorationPathIds,
      target.graphData.nodes,
    );
    replacePath(restoredPath);
    queueSessionResume(restoredPath, target.graphData.nodes);
    setCurrentTopic(target.topic);
    setMode(target.mode);
    setPhase('graph');
    setActiveSessionId(id);
    setShareId(target.shareId || null);
    setSessionsOpen(false);
    setSelectedNode(null);

    commitSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, lastUsedAt: Date.now() } : s)),
    );
    trackInteraction('past_session_open');
    leaveLibraryRouteForGraph();
    bumpGraphEpoch();
  }, [
    snapshot,
    restore,
    replacePath,
    bumpGraphEpoch,
    graphData.nodes.length,
    currentTopic,
    mode,
    activeSessionId,
    shareId,
    pathIds,
    commitSessions,
    guidedTourDone,
    leaveLibraryRouteForGraph,
    sessions,
    queueSessionResume,
    setSelectedNode,
  ]);

  const deleteSession = useCallback((id) => {
    commitSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) setActiveSessionId(null);
  }, [activeSessionId, commitSessions]);

  const renameSession = useCallback((id, name) => {
    const trimmed = (name || '').trim();
    commitSessions((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        if (!trimmed) {
          const copy = { ...s };
          delete copy.displayName;
          return copy;
        }
        return { ...s, displayName: trimmed };
      }),
    );
  }, [commitSessions]);

  // Wipe all saved sessions, clear live graph, return to home (from sessions drawer)
  const handleClearAllSessions = useCallback(() => {
    setSessions([]);
    clearLive();
    reset();
    resetSessionPath();
    setPhase('search');
    setStaticPicks(pickWeightedPopularTopics(4));
    setCurrentTopic('');
    setPrefillTopic('');
    setActiveSessionId(null);
    setShareId(null);
    setExplainMode('normal');
    setSelectedNode(null);
    setFollowUpNode(null);
    setQuizTarget(null);
    setSessionsOpen(false);
  }, [reset, resetSessionPath, setSelectedNode]);

  const copyShareUrl = useCallback(async (url, statusMessage = 'Share link copied to clipboard') => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link:', url);
    }
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2500);
    showActionStatus(statusMessage);
  }, [showActionStatus]);

  const handleShare = useCallback(async () => {
    if (isSharing) return;
    trackInteraction('share_click');
    const featuredDateKey = currentFeaturedDateKeyRef.current;
    const canonicalFeaturedId = featuredDateKey
      ? featuredShareIdForDateKey(featuredDateKey)
      : null;
    if (canonicalFeaturedId && shareId === canonicalFeaturedId) {
      await copyShareUrl(shareUrlForId(canonicalFeaturedId));
      return;
    }

    setIsSharing(true);
    showActionStatus('Creating share link…', { persist: true });
    try {
      const snap = snapshot();
      const body = await withTurnstilePayload({
        ...serializeShareSnap(snap, currentTopic),
        ...(shareId ? { id: shareId } : {}),
      });
      const res = await fetchWithTurnstile('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Share failed');
      const { id } = await res.json();
      setShareId(id);
      const aid = activeSessionIdRef.current;
      if (aid) {
        commitSessions((prev) =>
          prev.map((s) => (s.id === aid ? { ...s, shareId: id } : s)),
        );
      }
      await copyShareUrl(shareUrlForId(id));
    } catch (err) {
      console.error('[share]', err);
      showActionStatus('Could not create share link');
    } finally {
      setIsSharing(false);
    }
  }, [
    snapshot,
    currentTopic,
    shareId,
    isSharing,
    showActionStatus,
    copyShareUrl,
    commitSessions,
  ]);

  const handleCopySessionShareLink = useCallback(
    async (session) => {
      if (!session?.graphData?.nodes?.length) {
        showActionStatus('Nothing to share yet');
        return;
      }
      const canonicalFeaturedId = session.featuredDateKey
        ? featuredShareIdForDateKey(session.featuredDateKey)
        : null;
      const customShareId = String(session.shareId || '').trim();
      const isCanonicalFeatured =
        canonicalFeaturedId &&
        (!customShareId || customShareId === canonicalFeaturedId);
      if (isCanonicalFeatured) {
        await copyShareUrl(
          shareUrlForId(canonicalFeaturedId),
          'Featured map link copied',
        );
        return;
      }
      if (/^[a-z0-9]{8}$/.test(customShareId)) {
        await copyShareUrl(shareUrlForId(customShareId));
        return;
      }

      showActionStatus('Creating share link…', { persist: true });
      try {
        const body = buildSharePostBodyFromSession(session);
        if (!body) throw new Error('empty session');
        const res = await fetchWithTurnstile('/api/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(await withTurnstilePayload(body)),
        });
        if (!res.ok) throw new Error('Share failed');
        const { id } = await res.json();
        commitSessions((prev) =>
          prev.map((s) => (s.id === session.id ? { ...s, shareId: id } : s)),
        );
        if (session.id === activeSessionIdRef.current) setShareId(id);
        await copyShareUrl(shareUrlForId(id));
      } catch (err) {
        console.error('[share session]', err);
        showActionStatus('Could not create share link');
      }
    },
    [copyShareUrl, showActionStatus, commitSessions],
  );

  const handleCopyFeaturedShareLink = useCallback(
    async (dateKey) => {
      const key = String(dateKey || '').trim();
      if (!key) return;
      await copyShareUrl(
        shareUrlForId(featuredShareIdForDateKey(key)),
        'Featured map link copied',
      );
    },
    [copyShareUrl],
  );

  const handleExportHtml = useCallback(() => {
    const snap = snapshot();
    if (countExploredExportNodes(snap) === 0) {
      showActionStatus('Nothing to export yet — read at least one node first');
      return;
    }
    trackInteraction('export_html');
    showActionStatus('Preparing HTML download…');
    const html = buildExplorationHtml({
      topic: currentTopic,
      rootLabel,
      snap,
    });
    downloadExplorationHtml(html, currentTopic || rootLabel);
    showActionStatus('Download started');
  }, [snapshot, currentTopic, rootLabel, showActionStatus]);

  const handlePullLevelClick = useCallback(() => {
    if (isPullingLevel) {
      cancelPull();
      showActionStatus('Cancelled sibling explanations');
      return;
    }
    clearPullLevelError();
    trackInteraction('pull_level_click');
    showActionStatus('Explaining sibling topics on the map…', { persist: true });
    pullLevel();
  }, [isPullingLevel, cancelPull, clearPullLevelError, pullLevel, showActionStatus]);

  const pullLevelTitle = useMemo(() => {
    if (isPullingLevel) {
      const { done, total, label } = pullProgress;
      if (label) {
        return `Fetching “${label}” (${Math.min(done + 1, total)}/${total}) — click to cancel`;
      }
      return `Explaining siblings (${done}/${total}) — click to cancel`;
    }
    if (pullLevelError) return pullLevelError;
    if (isGraphViewMode(mode) && !pullAnchorNode) {
      return 'Select a node to explain its sibling topics on the map';
    }
    if (!pullAnchorNode) {
      return 'Open a topic card to explain siblings at this level';
    }
    if (!canPullLevel) {
      return 'Every sibling at this level already has an explanation for the current mode (or this node has no siblings)';
    }
    return `Explain ${pullPendingCount} sibling topic(s) at this level (${explainModeLabel(explainMode)})`;
  }, [
    isPullingLevel,
    pullProgress,
    pullLevelError,
    mode,
    pullAnchorNode,
    canPullLevel,
    pullPendingCount,
    explainMode,
  ]);

  const pullLevelDisabled =
    graphData.nodes.length === 0 ||
    isExploring ||
    isSharing ||
    (!isPullingLevel && !canPullLevel);

  const handleExportSessionHtml = useCallback(
    (session) => {
      const snap = sessionToExportSnap(session);
      if (countExploredExportNodes(snap) === 0) {
        window.alert('This session has no explored content saved yet.');
        return;
      }
      const html = buildExplorationHtml({
        topic: session.topic,
        rootLabel: session.rootLabel || '',
        snap,
      });
      downloadExplorationHtml(html, session.displayName || session.topic);
    },
    [],
  );

  // "Open in new exploration" from NodeOverlay — saves current, goes to search pre-filled
  const handleForkHole = useCallback((nodeTopic) => {
    if (graphData.nodes.length > 0 && !tourSampleExplorationRef.current) {
      const snap = snapshot();
      const session = buildSession(
        currentTopic,
        mode,
        snap,
        shareId,
        pathIds,
        currentFeaturedDateKeyRef.current,
        currentLuckyRef.current,
      );
      commitSessions((prev) => {
        if (activeSessionId) {
          const exists = prev.some((s) => s.id === activeSessionId);
          if (exists) {
            return prev.map((s) =>
              s.id === activeSessionId
                ? { ...session, id: activeSessionId, displayName: s.displayName }
                : s,
            );
          }
        }
        return upsertSessionByTopic(prev, session);
      });
    }
    currentFeaturedDateKeyRef.current = null;
    currentLuckyRef.current = false;
    setSelectedNode(null);
    setPrefillTopic(nodeTopic);
    reset();
    resetSessionPath();
    bumpGraphEpoch();
    setPhase('search');
    setStaticPicks(pickWeightedPopularTopics(4));
    setCurrentTopic('');
    setActiveSessionId(null);
    setShareId(null);
    if (tourSampleExplorationRef.current) {
      endTourSampleExploration();
    }
  }, [snapshot, graphData.nodes.length, currentTopic, mode, activeSessionId, shareId, pathIds, reset, resetSessionPath, setSelectedNode, bumpGraphEpoch, commitSessions, endTourSampleExploration]);

  const [followUpPrefill, setFollowUpPrefill] = useState('');
  const openFollowUpPanel = useCallback((node, prefillQuestion = '') => {
    trackInteraction('follow_up_open', { node_id: node?.id?.slice(0, 40) });
    setFollowUpPrefill(String(prefillQuestion || '').trim());
    setFollowUpNode(node);
    setSelectedNode(null);
  }, []);

  const openQuiz = useCallback((node, explanation) => {
    trackInteraction('quiz_open', { node_id: node?.id?.slice(0, 40) });
    setQuizTarget({ node, explanation, rootTopic: rootLabel });
  }, [rootLabel]);

  /** Start a brand-new exploration from a follow-up question (off-topic path). */
  const handleNewExplorationFromFollowUp = useCallback(
    (topic) => {
      const trimmed = topic.trim();
      if (!trimmed) return;
      if (tourSampleExplorationRef.current) {
        endTourSampleExploration();
      }
      saveToHistory(trimmed);
      setFollowUpNode(null);
      setCurrentTopic(trimmed);
      setActiveSessionId(null);
      setShareId(null);
      resetSessionPath();
      explore(trimmed).then((result) => {
        if (!result) return;
        bumpGraphEpoch();
        setPhase('graph');
      });
    },
    [explore, resetSessionPath, saveToHistory, bumpGraphEpoch, endTourSampleExploration],
  );

  const handleSearch = useCallback(
    async (input) => {
      if (!guidedTourDone) return;
      if (tourSampleExplorationRef.current) {
        endTourSampleExploration();
      }
      leaveLibraryRouteForGraph();
      // Plain string, or chip payload: { query, displayLabel, source?, groundingContext?, articleUrl?, fromTrending? }
      const displayLabel = typeof input === 'string' ? input : input.displayLabel;
      const query = typeof input === 'string' ? input : input.query;
      const searchSource =
        typeof input === 'string'
          ? 'search_bar'
          : input.fromTrending
            ? 'trending_chip'
            : input.source === 'popular_chip'
              ? 'popular_chip'
              : 'search_bar';
      const chipLabel =
        searchSource === 'search_bar'
          ? null
          : (typeof input === 'string' ? null : input.displayLabel || input.chipLabel || null);
      logSearchStart({
        query: typeof input === 'string' ? input : (query || displayLabel || ''),
        source: searchSource,
        chipLabel,
      });
      const gc = typeof input === 'string' ? '' : (input.groundingContext || '');
      const articleUrl =
        typeof input === 'string' ? '' : String(input.articleUrl || '').trim();
      const fromTrending = typeof input === 'object' && Boolean(input.fromTrending);
      saveToHistory(displayLabel);
      currentFeaturedDateKeyRef.current = null;
      currentLuckyRef.current = false;
      setPrefillTopic('');
      setCurrentTopic(query);
      resetSessionPath();
      const payload =
        typeof input === 'string'
          ? input
          : {
              topic: query,
              groundingContext: gc,
              articleUrl,
              fromTrending,
            };
      const result = await explore(payload);
      if (!result) return;
      bumpGraphEpoch();
      if (result?.fromTrending && isGraphViewMode(mode) && result.rootNode) {
        setSelectedNode(result.rootNode);
      }
      setPhase('graph');
      setActiveSessionId(null);
    },
    [
      explore,
      resetSessionPath,
      saveToHistory,
      mode,
      setSelectedNode,
      bumpGraphEpoch,
      guidedTourDone,
      leaveLibraryRouteForGraph,
      endTourSampleExploration,
    ],
  );

  const handleExploreNextFromRecap = useCallback(
    async (raw) => {
      const query = String(raw || '').trim();
      if (!query || !guidedTourDone || isExploring) return;
      setSessionRecapOpen(false);
      if (graphData.nodes.length > 0 && !tourSampleExplorationRef.current) {
        const snap = snapshot();
        const session = buildSession(
          currentTopic,
          mode,
          snap,
          shareId,
          pathIds,
          currentFeaturedDateKeyRef.current,
          currentLuckyRef.current,
        );
        commitSessions((prev) => {
          if (activeSessionId) {
            const exists = prev.some((s) => s.id === activeSessionId);
            if (exists) {
              return prev.map((s) =>
                s.id === activeSessionId
                  ? { ...session, id: activeSessionId, displayName: s.displayName }
                  : s,
              );
            }
          }
          return upsertSessionByTopic(prev, session);
        });
      }
      if (tourSampleExplorationRef.current) {
        endTourSampleExploration();
      }
      currentFeaturedDateKeyRef.current = null;
      currentLuckyRef.current = false;
      setSelectedNode(null);
      setPrefillTopic('');
      trackInteraction('session_recap_explore_next', { query: query.slice(0, 80) });
      showActionStatus(
        `Starting new exploration — ${query.length > 48 ? `${query.slice(0, 45)}…` : query}`,
      );
      await handleSearch({
        query,
        displayLabel: query,
        source: 'recap_explore_next',
      });
    },
    [
      guidedTourDone,
      isExploring,
      graphData.nodes.length,
      snapshot,
      currentTopic,
      mode,
      shareId,
      pathIds,
      activeSessionId,
      commitSessions,
      handleSearch,
      endTourSampleExploration,
      setSelectedNode,
      showActionStatus,
    ],
  );

  const handleRecentSearch = useCallback(
    (query) => {
      if (!guidedTourDone) return;
      const trimmed = String(query || '').trim();
      if (!trimmed || isExploring) return;
      const saved = findSessionForRecentQuery(sessions, trimmed);
      if (saved) {
        trackInteraction('search_restore', { source: 'recent_chip' });
        saveToHistory(trimmed);
        currentFeaturedDateKeyRef.current = null;
        currentLuckyRef.current = false;
        setPrefillTopic('');
        switchToSession(saved.id);
        showActionStatus(
          `Picked up where you left off — ${saved.nodeCount} nodes`,
        );
        return;
      }
      handleSearch(trimmed);
    },
    [
      sessions,
      isExploring,
      saveToHistory,
      switchToSession,
      showActionStatus,
      handleSearch,
      guidedTourDone,
    ],
  );

  const handleGraphNodePress = useCallback(
    (node) => {
      if (!node) return;
      trackInteraction('node_select', { node_id: node.id?.slice(0, 40) });

      const canExpand =
        !isPrimaryGraphRoot(node.id) && !node.followUp && !expandedNodes.has(node.id);

      const hasReadableContent = graphNodeHasReadableContent(
        node,
        explanationCache,
        explainMode,
      );

      if (!canExpand || hasReadableContent) {
        setGraphNodeQuickMenu(null);
        setSelectedNode((prev) => (prev?.id === node.id ? null : node));
        return;
      }

      setGraphNodeQuickMenu((prev) => (prev?.id === node.id ? null : node));
    },
    [expandedNodes, setSelectedNode, explanationCache, explainMode],
  );

  const handleGraphNodeExplain = useCallback(
    (node) => {
      setGraphNodeQuickMenu(null);
      setSelectedNode(node);
    },
    [setSelectedNode],
  );

  const handleExpand = useCallback(
    async (node) => {
      trackInteraction('expand_node', { node_id: node?.id?.slice(0, 40) });
      await expand(node);
    },
    [expand],
  );

  const handleGraphNodeExpand = useCallback(
    async (node) => {
      setGraphNodeQuickMenu(null);
      if (isMobileViewport && isGraphViewMode(mode)) {
        const drilled = graphViewRef.current?.branchInto?.(node);
        if (drilled) return;
      }
      await handleExpand(node);
    },
    [isMobileViewport, mode, handleExpand],
  );

  const handleCollapse = useCallback(
    (node) => {
      collapse(node);
      setSelectedNode(null);
    },
    [collapse, setSelectedNode],
  );

  const handleRelatedExplore = useCallback(
    async (topic) => {
      const q = String(topic || '').trim();
      if (q) {
        trackInteraction('search_start', { source: 'related', query_len: q.length });
      }
      saveToHistory(topic);
      setSelectedNode(null);
      setCurrentTopic(topic);
      resetSessionPath();
      await explore(topic);
      bumpGraphEpoch();
      setPhase('graph');
      setActiveSessionId(null);
    },
    [explore, resetSessionPath, setSelectedNode, saveToHistory, bumpGraphEpoch],
  );

  const handleModeToggle = useCallback(() => {
    setMode((m) => {
      const next = m === 'slow' ? 'fast' : 'slow';
      trackInteraction('mode_change', { view_mode: next });
      showActionStatus(next === 'slow' ? 'Switching to Slow Burn…' : 'Switching to Graph view…');
      return next;
    });
  }, [showActionStatus]);

  const handlePreloadToggle = useCallback(() => {
    setPreloadRingEnabled((on) => {
      const next = !on;
      trackInteraction('preload_ring_toggle', { enabled: next });
      showActionStatus(
        next
          ? `${UPFRONT_TOPICS_LABEL} on — main topic and branches load when you search`
          : `${UPFRONT_TOPICS_LABEL} off — load each topic when you open it`,
      );
      return next;
    });
  }, [showActionStatus]);

  const preloadToolbarTitle = useMemo(() => {
    if (isPreloadingRing) return `${UPFRONT_TOPICS_LABEL} — loading…`;
    if (preloadRingEnabled) {
      return `${UPFRONT_TOPICS_LABEL} on — tap to load topics only when you open them`;
    }
    return `${UPFRONT_TOPICS_LABEL} off — tap to load main topic and branches at once`;
  }, [preloadRingEnabled, isPreloadingRing]);

  const handleOpenCompare = useCallback(() => {
    trackInteraction('compare_open');
    showActionStatus('Opening topic comparison…');
    setComparePanelOpen(true);
  }, [showActionStatus]);

  const handleOpenSessions = useCallback(() => {
    trackInteraction('sessions_open');
    showActionStatus('Opening saved sessions…');
    setSessionsOpen(true);
  }, [showActionStatus]);

  const handleAddRootLevel = useCallback(() => {
    if (expandingNodeId || isAddingRootLevel) return;
    if (!showAddRootLevelButton) {
      showActionStatus('Add subtopics on nodes before adding more top-level map topics');
      return;
    }
    trackInteraction('add_root_level_click');
    showActionStatus('Adding topics to the map…', { persist: true });
    addRootLevel();
  }, [
    addRootLevel,
    showActionStatus,
    expandingNodeId,
    isAddingRootLevel,
    showAddRootLevelButton,
  ]);

  const handleGraphZoomIn = useCallback(() => {
    graphViewRef.current?.zoomByFactor?.(GRAPH_VIEW_ZOOM_IN, 160);
  }, []);

  const handleGraphZoomOut = useCallback(() => {
    graphViewRef.current?.zoomByFactor?.(GRAPH_VIEW_ZOOM_OUT, 160);
  }, []);

  const handleGraphFitView = useCallback(() => {
    const n = graphData.nodes.length;
    const w = typeof window !== 'undefined' ? window.innerWidth : 800;
    const h = typeof window !== 'undefined' ? window.innerHeight : 600;
    const narrow = w < 640;
    const shortEdge = Math.min(w, h);
    const padding = narrow
      ? Math.min(shortEdge * 0.2, Math.max(24, 32 + n * 4))
      : Math.min(168, 52 + n * 5);
    graphViewRef.current?.zoomToFit?.(500, padding);
  }, [graphData.nodes.length]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = () => {
      if (mq.matches) setMobileGraphToolbarOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const mobileGraphTopInset = useMemo(() => {
    const tray = mobileGraphToolbarOpen ? '10.5rem' : '5.5rem';
    return `calc(${tray} + env(safe-area-inset-top, 0px))`;
  }, [mobileGraphToolbarOpen]);

  const handleNewSearch = () => {
    if (mandatoryTourActive && toolbarTourOpen) return;
    trackInteraction('new_search');
    // Save live graph before going home (not the guided tour sample map)
    if (graphData.nodes.length > 0 && !tourSampleExplorationRef.current) {
      const snap = snapshot();
      const session = buildSession(
        currentTopic,
        mode,
        snap,
        shareId,
        pathIds,
        currentFeaturedDateKeyRef.current,
        currentLuckyRef.current,
      );
      commitSessions((prev) => {
        if (activeSessionId) {
          const exists = prev.some((s) => s.id === activeSessionId);
          if (exists) {
            return prev.map((s) =>
              s.id === activeSessionId
                ? { ...session, id: activeSessionId, displayName: s.displayName }
                : s,
            );
          }
        }
        return upsertSessionByTopic(prev, session);
      });
    }
    if (tourSampleExplorationRef.current) {
      endTourSampleExploration();
    }
    currentFeaturedDateKeyRef.current = null;
    currentLuckyRef.current = false;
    clearLive(); // user explicitly left — don't auto-restore this graph
    reset();
    resetSessionPath();
    bumpGraphEpoch();
    setPhase('search');
    setStaticPicks(pickWeightedPopularTopics(4));
    setCurrentTopic('');
    setPrefillTopic('');
    setActiveSessionId(null);
    setShareId(null);
    setSlowBurnAnchor(null);
    setSessionResumeNodeId(null);
    setGraphResumeCameraNodeId(null);
    setExplainMode('normal');
    setMobileGraphToolbarOpen(false);
    setToolbarTourOpen(false);
    setSessionRecapOpen(false);
    setAppSurface('home');
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
  };

  const graphBg = getGraphCanvasPalette(colorTheme).background;

  const handleTourPrepareStep = useCallback(
    (step) => {
      if (step?.targetId?.startsWith('slow-')) {
        if (isMobileViewport) setMobileGraphToolbarOpen(false);
        slowBurnTourApiRef.current?.prepareForTourStep?.(step.targetId);
      }
      if (step?.targetId === 'mobile-tools-toggle' && isMobileViewport) {
        setMobileGraphToolbarOpen(false);
      }
    },
    [isMobileViewport],
  );

  const toolbarTourSteps = useMemo(
    () =>
      getToolbarTourSteps({
        isMobile: isMobileViewport,
        hasSessions: sessions.length > 0,
        hasCompare: comparisonSubjects?.length >= 2,
        hasAddRootLevel: showAddRootLevelButton,
        includeSlowBurn: mode === 'slow',
      }),
    [
      isMobileViewport,
      sessions.length,
      comparisonSubjects,
      showAddRootLevelButton,
      mode,
    ],
  );

  const closeToolbarTour = useCallback((reason = 'exit') => {
    setToolbarTourOpen(false);
    if (isMobileViewport) setMobileGraphToolbarOpen(false);
    if (reason === 'complete') {
      const persisted = markGuidedTourCompleted();
      setGuidedTourDone(true);
      setMandatoryTourActive(false);
      if (!persisted) {
        showActionStatus(
          'Tour finished for this visit. Allow site data (or cookies) for this site so the tour stays completed in Brave and similar browsers.',
          { persist: true },
        );
      }
      currentFeaturedDateKeyRef.current = null;
      currentLuckyRef.current = false;
      clearLive();
      reset();
      resetSessionPath();
      bumpGraphEpoch();
      setAppSurface('home');
      setPhase('search');
      setStaticPicks(pickWeightedPopularTopics(4));
      setCurrentTopic('');
      setPrefillTopic('');
      setActiveSessionId(null);
      setShareId(null);
      setSlowBurnAnchor(null);
      setExplainMode('normal');
      setSelectedNode(null);
      endTourSampleExploration();
    }
    trackInteraction(
      reason === 'complete' ? 'tour_complete' : 'tour_exit',
      reason === 'complete' ? { tour_version: GUIDED_TOUR_VERSION } : undefined,
    );
  }, [isMobileViewport, reset, resetSessionPath, bumpGraphEpoch, setSelectedNode, showActionStatus, endTourSampleExploration]);

  const graphToolbarButtons = (
    <>
      <ContactDeveloperButton
        compact
        tourId="contact"
        onActivate={() => showActionStatus('Opening email to contact developer…')}
      />

      {showAddRootLevelButton && (
        <button
          type="button"
          onClick={handleAddRootLevel}
          disabled={isExploring || isAddingRootLevel || !!expandingNodeId}
          title={`Add more topics on the map (${rootLevelChildCount}/${maxRootLevelChildren})`}
          data-toolbar-tour="add-root-level"
          className="rh-toolbar-icon rh-toolbar-cyan max-sm:justify-self-center"
          aria-label="Add more topics to map"
        >
          {isAddingRootLevel ? (
            <div className="w-4 h-4 rounded-full border-2 border-cyan-200/30 border-t-cyan-50 animate-spin" />
          ) : (
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={handlePreloadToggle}
        disabled={isExploring || graphData.nodes.length === 0 || isPreloadingRing}
        data-toolbar-tour="preload-ring"
        title={preloadToolbarTitle}
        aria-label={preloadToolbarTitle}
        aria-pressed={preloadRingEnabled}
        className={`rh-toolbar-icon rh-toolbar-amber disabled:opacity-35 ${
          preloadRingEnabled ? 'rh-toolbar-preload-active' : ''
        }`}
      >
        {isPreloadingRing ? (
          <div className="w-4 h-4 rounded-full border-2 border-amber-400/30 border-t-amber-200 animate-spin" />
        ) : (
          <svg
            className="w-4 h-4 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden
          >
            <circle cx="12" cy="12" r="2.5" strokeWidth={2} />
            <circle cx="6" cy="8" r="2" strokeWidth={2} />
            <circle cx="18" cy="8" r="2" strokeWidth={2} />
            <circle cx="6" cy="16" r="2" strokeWidth={2} />
            <circle cx="18" cy="16" r="2" strokeWidth={2} />
            <path strokeLinecap="round" strokeWidth={2} d="M12 9.5V6M8.2 9.4l-1.5-2M15.8 9.4l1.5-2" />
          </svg>
        )}
      </button>

      <button
        type="button"
        onClick={handlePullLevelClick}
        disabled={pullLevelDisabled}
        data-toolbar-tour="pull-level"
        title={pullLevelTitle}
        className="rh-toolbar-icon rh-toolbar-emerald"
        aria-label={pullLevelTitle}
      >
        {isPullingLevel ? (
          <div className="w-4 h-4 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
        ) : (
          <svg
            className="w-4 h-4 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden
          >
            <path strokeLinecap="round" strokeWidth={2} d="M4 7.5h16" />
            <path strokeLinecap="round" strokeWidth={2} d="M7 7.5V10M12 7.5V10M17 7.5V10" />
            <circle cx="7" cy="15.5" r="2.5" strokeWidth={2} />
            <circle cx="12" cy="15.5" r="2.5" strokeWidth={2} />
            <circle cx="17" cy="15.5" r="2.5" strokeWidth={2} />
          </svg>
        )}
      </button>

      <button
        type="button"
        onClick={handleExportHtml}
        disabled={graphData.nodes.length === 0 || isExploring}
        data-toolbar-tour="export"
        title="Download explored content as HTML"
        className="rh-toolbar-icon rh-toolbar-yellow"
        aria-label="Export HTML"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </button>

      <button
        type="button"
        onClick={openSessionRecap}
        disabled={!canSessionRecap || isExploring || graphData.nodes.length === 0}
        data-toolbar-tour="session-recap"
        title={
          canSessionRecap
            ? 'Summarize what you learned on your path — copy for sharing'
            : 'Visit topics and load explanations to unlock recap'
        }
        className="rh-toolbar-icon rh-toolbar-sky disabled:opacity-35"
        aria-label="What I learned recap"
      >
        <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
      </button>

      {comparisonSubjects?.length >= 2 && (
        <button
          type="button"
          onClick={handleOpenCompare}
          disabled={isExploring || graphData.nodes.length === 0}
          data-toolbar-tour="compare"
          title="Side-by-side comparison across aligned topics"
          className="rh-toolbar-icon rh-toolbar-violet disabled:opacity-35"
          aria-label="Compare topics"
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
          </svg>
        </button>
      )}

      <button
        type="button"
        onClick={openPathReplay}
        disabled={!canReplay || isExploring || graphData.nodes.length === 0}
        data-toolbar-tour="replay"
        title={canReplay ? 'Animate the nodes you visited in order' : 'Visit at least two nodes to replay'}
        className="rh-toolbar-icon rh-toolbar-amber disabled:opacity-35"
        aria-label="Replay my path"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </button>

      {sessions.length > 0 && (
        <button
          type="button"
          onClick={handleOpenSessions}
          data-toolbar-tour="sessions"
          title="Saved sessions"
          className="rh-toolbar-icon rh-toolbar-icon--with-gap rh-toolbar-purple"
          aria-label={`Saved sessions (${sessions.length})`}
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <span className="rh-toolbar-badge">
            {sessions.length}
          </span>
        </button>
      )}

    </>
  );

  return (
    <div
      className={`w-full relative rh-page-bg ${
        phase === 'graph' ? 'h-[100dvh] max-h-[100dvh] overflow-hidden' : 'min-h-screen'
      }`}
    >
      {actionStatusMessage && (
        <ActionStatusOverlay
          message={actionStatusMessage}
          fading={actionStatusFading}
        />
      )}

      {phase === 'search' && appSurface === 'featured-archive' && (
        <FeaturedArchivePage
          onPickArchiveDate={openFeaturedArchiveByDate}
          onCopyFeaturedShareLink={handleCopyFeaturedShareLink}
          deepLinkDateKey={
            featuredPathInfo?.mode === 'day' ? featuredPathInfo.dateKey : null
          }
          colorTheme={colorTheme}
          onColorThemeToggle={handleColorThemeToggle}
        />
      )}

      {phase === 'search' && appSurface === 'library' && (
        <HomeLibraryPage
          sessions={librarySessions}
          activeSessionId={activeSessionId}
          onSwitchSession={switchToSession}
          onOpenSessions={() => setSessionsOpen(true)}
          searchHistory={searchHistory}
          onRecentSearch={handleRecentSearch}
          onOpenSharedGraph={openSharedGraph}
          onCopySessionShareLink={handleCopySessionShareLink}
          onSearch={handleSearch}
          staticPicks={staticPicks}
          explorationLocked={!guidedTourDone}
          colorTheme={colorTheme}
          onColorThemeToggle={handleColorThemeToggle}
        />
      )}

      {phase === 'search' && appSurface === 'home' && (
        <>
          <SearchBar
            onSearch={handleSearch}
            isLoading={isExploring}
            mode={mode}
            onModeChange={setMode}
            preloadRingEnabled={preloadRingEnabled}
            onPreloadRingChange={setPreloadRingEnabled}
            colorTheme={colorTheme}
            onColorThemeToggle={handleColorThemeToggle}
            savedSessionCount={librarySessions.length}
            sessions={librarySessions}
            prefillTopic={prefillTopic}
            onOpenFeaturedExploration={openFeaturedExploration}
            onCopyFeaturedShareLink={handleCopyFeaturedShareLink}
            featuredExploration={featuredHomeCard}
            featuredSnapshot={
              featuredToday?.ready ? featuredToday.snapshot : null
            }
            onOpenSession={switchToSession}
            onTakeTour={() => openSampleExploration({ userInitiated: true })}
            explorationLocked={!guidedTourDone}
            requestNotice={
              error
                ? {
                    message: error,
                    kind: errorKindFromError({ code: errorCode }),
                    title: errorTitle || undefined,
                  }
                : null
            }
            onCancelExplore={cancelExplore}
            onClearRequestNotice={clearError}
          />
          {MANDATORY_TOUR_ENABLED && !guidedTourDone && (
            <MandatoryTourGate onStart={beginMandatoryTour} />
          )}
        </>
      )}

      {phase === 'graph' && (
        <div className="flex flex-col h-full min-h-0 overflow-hidden">
          <div className="shrink-0 z-40 pt-[env(safe-area-inset-top,0px)]">
            <ExplorationHeader
              topicLabel={currentTopic || rootLabel}
              readCount={explorationReadIds.length}
              totalNodes={graphData.nodes.length}
              mode={mode}
              onModeChange={setMode}
              onBack={handleNewSearch}
              onShare={handleShare}
              shareCopied={shareCopied}
              isSharing={isSharing}
              colorTheme={colorTheme}
              onColorThemeToggle={handleColorThemeToggle}
              showSlowBurnTreeToggle={mode === 'slow'}
              slowBurnSidebarOpen={slowBurnSidebarOpen}
              onToggleSlowBurnSidebar={() => setSlowBurnSidebarOpen((v) => !v)}
              showFocusMode={isGraphViewMode(mode)}
              focusModeEnabled={graphFocusMode}
              onToggleFocusMode={() => setGraphFocusMode((v) => !v)}
              extraDesktopActions={
                <div className="hidden sm:flex items-center gap-1">{graphToolbarButtons}</div>
              }
              mobileToolsToggle={
                <button
                  type="button"
                  onClick={() => setMobileGraphToolbarOpen((v) => !v)}
                  data-toolbar-tour="mobile-tools-toggle"
                  className="sm:hidden w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600"
                  aria-expanded={mobileGraphToolbarOpen}
                  aria-label="Tools"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h10" />
                  </svg>
                </button>
              }
            />
            <div
              className={`sm:hidden overflow-hidden transition-all border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#15141F] ${
                mobileGraphToolbarOpen ? 'max-h-36 opacity-100' : 'max-h-0 opacity-0'
              }`}
            >
              <div className="grid grid-cols-5 gap-2 p-3 justify-items-center">{graphToolbarButtons}</div>
            </div>
          </div>

          <MobileExplorationShell>
          {isGraphViewMode(mode) && (
            <>
              {isMobileViewport ? (
                <MobileFocusRingGraph
                  ref={graphViewRef}
                  graphData={graphData}
                  selectedNode={selectedNode}
                  onNodeClick={handleGraphNodePress}
                  onExpand={handleExpand}
                  expandedNodes={expandedNodes}
                  readNodeIds={explorationReadIds}
                  colorTheme={colorTheme}
                  showAddRootLevel={showAddRootLevelButton}
                  onAddRootLevel={handleAddRootLevel}
                  isAddingRootLevel={isAddingRootLevel}
                />
              ) : useRadialGraphView ? (
                <GraphConstellationView
                  ref={graphViewRef}
                  graphData={graphData}
                  selectedNode={selectedNode}
                  expandedNodes={expandedNodes}
                  onNodeClick={handleGraphNodePress}
                  readNodeIds={explorationReadIds}
                  cameraFocusNodeId={graphResumeCameraNodeId}
                  onCameraFocusApplied={handleGraphResumeCameraApplied}
                  backgroundColor={graphBg}
                  colorTheme={colorTheme}
                  focusModeActive={graphFocusMode}
                  focusHighlightIds={graphFocusHighlightIds}
                  graphSessionKey={graphInteractionEpoch}
                />
              ) : (
                <Graph
                  ref={graphViewRef}
                  graphData={graphData}
                  selectedNode={selectedNode}
                  expandedNodes={expandedNodes}
                  expandingNodeId={expandingNodeId}
                  onNodeClick={handleGraphNodePress}
                  readNodeIds={explorationReadIds}
                  cameraFocusNodeId={graphResumeCameraNodeId}
                  onCameraFocusApplied={handleGraphResumeCameraApplied}
                  backgroundColor={graphBg}
                  colorTheme={colorTheme}
                  focusModeActive={graphFocusMode}
                  focusHighlightIds={graphFocusHighlightIds}
                />
              )}

              <GraphNodeQuickActions
                node={graphNodeQuickMenu}
                open={Boolean(graphNodeQuickMenu)}
                onClose={() => setGraphNodeQuickMenu(null)}
                onExplain={handleGraphNodeExplain}
                onExpand={handleGraphNodeExpand}
                isExpanded={
                  graphNodeQuickMenu ? expandedNodes.has(graphNodeQuickMenu.id) : false
                }
                isExpanding={
                  graphNodeQuickMenu ? expandingNodeId === graphNodeQuickMenu.id : false
                }
              />

              {isGraphViewMode(mode) && !isMobileViewport ? (
                <div
                  className="absolute z-30 flex flex-col gap-1.5 pointer-events-auto
                    left-3 sm:left-4 top-3 sm:top-4"
                >
                  <button
                    type="button"
                    onClick={handleGraphZoomIn}
                    disabled={graphData.nodes.length === 0 || isExploring}
                    className="rh-toolbar-zoom"
                    aria-label="Zoom in"
                    title="Zoom in"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={handleGraphZoomOut}
                    disabled={graphData.nodes.length === 0 || isExploring}
                    className="rh-toolbar-zoom"
                    aria-label="Zoom out"
                    title="Zoom out"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={handleGraphFitView}
                    disabled={graphData.nodes.length === 0 || isExploring}
                    className="rh-toolbar-zoom text-xs font-semibold"
                    aria-label="Fit graph to screen"
                    title="Fit to screen"
                  >
                    Fit
                  </button>
                </div>
              ) : null}

              {selectedNode && (
                <NodeOverlay
                  node={selectedNode}
                  rootTopic={rootLabel}
                  sessionTopic={currentTopic}
                  groundingContext={groundingContext}
                  onClose={() => setSelectedNode(null)}
                  onExpand={handleExpand}
                  onCollapse={handleCollapse}
                  onExplore={handleRelatedExplore}
                  isExpanding={expandingNodeId === selectedNode.id}
                  isExpanded={expandedNodes.has(selectedNode.id)}
                  showAddRootLevel={showAddRootLevelButton}
                  onAddRootLevel={handleAddRootLevel}
                  isAddingRootLevel={isAddingRootLevel}
                  explanationCache={explanationCache}
                  onForkHole={handleForkHole}
                  explainMode={explainMode}
                  onExplainModeChange={setExplainMode}
                  onExplanationCached={persistLive}
                  onQuizMe={openQuiz}
                  onAskFollowUp={openFollowUpPanel}
                  presentation="auto"
                />
              )}

              <div className="hidden sm:flex absolute bottom-4 left-4 z-30 items-center gap-4 px-3.5 py-2 rounded-full bg-white/92 dark:bg-[#171624]/92 backdrop-blur-sm border border-slate-200/90 dark:border-slate-800 shadow-sm text-[11px] text-slate-600 dark:text-slate-300 pointer-events-none">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full ring-2 ring-brand-600 bg-brand-100 dark:bg-brand-600/30" />
                  Active
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold flex items-center justify-center">
                    ✓
                  </span>
                  Read
                </span>
                <span className="text-slate-400">· Drag to pan · Scroll to zoom</span>
              </div>
            </>
          )}

          {mode === 'slow' && (
            <SlowBurnView
              graphData={graphData}
              expandedNodes={expandedNodes}
              expand={handleExpand}
              expandingNodeId={expandingNodeId}
              graphSessionKey={String(graphInteractionEpoch)}
              seedVisitedIds={explorationReadIds}
              rootLabel={rootLabel}
              sessionTopic={currentTopic}
              groundingContext={groundingContext}
              isExploring={isExploring}
              onExplore={handleRelatedExplore}
              explanationCache={explanationCache}
              explainMode={explainMode}
              onExplainModeChange={setExplainMode}
              onQuizMe={openQuiz}
              onAskFollowUp={openFollowUpPanel}
              onExplorationStep={recordExplorationStep}
              onCurrentNodeChange={setSlowBurnAnchor}
              resumeNodeId={sessionResumeNodeId}
              onResumeFocusConsumed={() => setSessionResumeNodeId(null)}
              pullingNodeId={isPullingLevel ? pullProgress.nodeId : null}
              sidebarOpen={slowBurnSidebarOpen}
              onSidebarOpenChange={setSlowBurnSidebarOpen}
              onRegisterTourApi={(api) => {
                slowBurnTourApiRef.current = api;
              }}
            />
          )}
          </MobileExplorationShell>

          {error && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 w-[min(100%,24rem)] px-4">
              <RequestNotice
                kind={errorKindFromError({ code: errorCode })}
                title={errorTitle || undefined}
                message={error}
                onRetry={clearError}
                retryLabel="Dismiss"
              />
            </div>
          )}

          <ToolbarFeatureTour
            open={toolbarTourOpen}
            steps={toolbarTourSteps}
            onClose={closeToolbarTour}
            onMobileTrayOpen={setMobileGraphToolbarOpen}
            onPrepareStep={handleTourPrepareStep}
            isMobile={isMobileViewport}
            allowExit={!mandatoryTourActive}
          />
        </div>
      )}

      <CompareMatrixOverlay
        open={comparePanelOpen && phase === 'graph'}
        onClose={() => setComparePanelOpen(false)}
        subjects={comparisonSubjects || []}
        alignment={comparisonAlignment}
        sessionTopic={currentTopic}
        groundingContext={groundingContext}
      />

      {/* Sessions drawer — available from any phase */}
      <SessionsDrawer
        sessions={librarySessions}
        activeSessionId={activeSessionId}
        isOpen={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
        onSwitch={switchToSession}
        onDelete={deleteSession}
        onRenameSession={renameSession}
        onClearAll={handleClearAllSessions}
        onExportHtml={handleExportSessionHtml}
        onCopyShareLink={handleCopySessionShareLink}
      />

      {followUpNode && (
        <FollowUpChatPanel
          triggerNode={followUpNode}
          graphData={graphData}
          rootLabel={rootLabel}
          sessionTopic={currentTopic}
          groundingContext={groundingContext}
          initialQuestion={followUpPrefill}
          onClose={() => {
            setFollowUpNode(null);
            setFollowUpPrefill('');
          }}
          addFollowUpNode={addFollowUpNode}
          getFollowUpThreadMessages={getFollowUpThreadMessages}
          getFollowUpLeafId={getFollowUpLeafId}
          onStartNewExploration={handleNewExplorationFromFollowUp}
          onPersist={persistLive}
        />
      )}

      {/* Quiz overlay */}
      {quizTarget && (
        <QuizOverlay
          node={quizTarget.node}
          explanation={quizTarget.explanation}
          rootTopic={quizTarget.rootTopic || ''}
          onClose={() => setQuizTarget(null)}
        />
      )}

      <SessionRecapOverlay
        open={sessionRecapOpen && phase === 'graph'}
        onClose={() => setSessionRecapOpen(false)}
        topic={currentTopic}
        rootLabel={rootLabel}
        graphData={graphData}
        pathIds={pathIds}
        explanationCache={explanationCache}
        explainMode={explainMode}
        onExploreNext={handleExploreNextFromRecap}
      />

      <PathReplayOverlay
        open={pathReplayOpen && phase === 'graph'}
        graphBackgroundColor={graphBg}
        colorTheme={colorTheme}
        graphData={graphData}
        expandedNodes={expandedNodes}
        pathIds={pathIds}
        stepIndex={
          pathIds.length >= 2
            ? Math.min(replayStepIndex, pathIds.length - 1)
            : 0
        }
        onClose={closePathReplay}
        explanationCache={explanationCache}
        explainMode={explainMode}
        onStepIndexChange={setReplayStepIndex}
      />
    </div>
  );
}
