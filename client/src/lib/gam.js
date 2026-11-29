/** Google Ad Manager (GPT) — explain overlay slot; refresh on each node. */

const GPT_SRC = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
export const GAM_EXPLAIN_SLOT_DIV_ID = 'rh-gam-explain';

let gptLoadPromise = null;
let explainSlot = null;
let lastRenderedNodeId = '';
let gptServicesEnabled = false;

function gamAdUnitPath() {
  return String(import.meta.env.VITE_GAM_AD_UNIT ?? '').trim();
}

/** True when VITE_GAM_AD_UNIT is set (full path, e.g. /12345678/rh_explain_bottom). */
export function isGamEnabled() {
  return gamAdUnitPath().length > 0;
}

function minRefreshMs() {
  const n = Number(import.meta.env.VITE_GAM_MIN_REFRESH_MS);
  return Number.isFinite(n) && n >= 0 ? n : 2000;
}

function safeTargetingValue(value, max = 40) {
  const s = String(value ?? '')
    .replace(/[^\w\s.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
  return s || 'na';
}

function loadGptScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.googletag?.apiReady) return Promise.resolve(true);
  if (gptLoadPromise) return gptLoadPromise;

  gptLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${GPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const s = document.createElement('script');
    s.async = true;
    s.src = GPT_SRC;
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve(true);
    s.onerror = () => {
      console.warn('[gam] failed to load GPT');
      resolve(false);
    };
    document.head.appendChild(s);
  });
  return gptLoadPromise;
}

function runGpt(fn) {
  window.googletag = window.googletag || { cmd: [] };
  window.googletag.cmd.push(fn);
}

let refreshChain = Promise.resolve();
let lastRefreshAt = 0;

export function destroyExplainGamSlot() {
  runGpt(() => {
    if (window.googletag.pubadsReady) {
      window.googletag.destroySlots();
    }
    explainSlot = null;
    gptServicesEnabled = false;
  });
  resetExplainGamAdSession();
}

/**
 * Request a new impression for the explain-panel slot when the user opens another node.
 * @param {{ nodeId: string, nodeLabel: string, rootTopic?: string, sessionTopic?: string }} ctx
 */
export function refreshExplainGamAd(ctx) {
  if (!isGamEnabled() || !ctx?.nodeId) return Promise.resolve();

  if (ctx.nodeId === lastRenderedNodeId) return Promise.resolve();

  const now = Date.now();
  if (now - lastRefreshAt < minRefreshMs()) return Promise.resolve();

  lastRenderedNodeId = ctx.nodeId;
  lastRefreshAt = now;

  const adUnit = gamAdUnitPath();
  const divId = GAM_EXPLAIN_SLOT_DIV_ID;
  const sizes = [
    [300, 250],
    [320, 50],
    [320, 100],
    'fluid',
  ];

  refreshChain = refreshChain.then(async () => {
    const ok = await loadGptScript();
    if (!ok) return;

    return new Promise((resolve) => {
      runGpt(() => {
        try {
          const pubads = window.googletag.pubads();
          pubads.clearTargeting();
          pubads.setTargeting('rh_node', safeTargetingValue(ctx.nodeId, 64));
          pubads.setTargeting('rh_topic', safeTargetingValue(ctx.nodeLabel));
          pubads.setTargeting('rh_root', safeTargetingValue(ctx.rootTopic));
          pubads.setTargeting('rh_session', safeTargetingValue(ctx.sessionTopic));

          if (!explainSlot) {
            pubads.collapseEmptyDivs();
            explainSlot = window.googletag.defineSlot(adUnit, sizes, divId)?.addService(pubads);
            if (!explainSlot) {
              console.warn('[gam] defineSlot failed — check VITE_GAM_AD_UNIT');
              resolve();
              return;
            }
            if (!gptServicesEnabled) {
              window.googletag.enableServices();
              gptServicesEnabled = true;
            }
            window.googletag.display(divId);
          } else {
            pubads.refresh([explainSlot]);
          }
        } catch (e) {
          console.warn('[gam] display error', e);
        }
        resolve();
      });
    });
  });

  return refreshChain;
}

export function resetExplainGamAdSession() {
  lastRenderedNodeId = '';
  lastRefreshAt = 0;
}