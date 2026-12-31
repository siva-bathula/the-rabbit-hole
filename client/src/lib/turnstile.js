/** Cloudflare Turnstile — serialized token minting for AI POST bodies (widget type: Invisible in dashboard). */

import { captureRhTurnstileSessionFromResponse, ensureRhTurnstileSession } from './turnstileSession.js';
import { getServerTurnstilePolicy } from './turnstileServerPolicy.js';
import {
  applyGuestUsageFromApiPayload,
  assertGuestMayUseAi,
  blockGuestAiFetchIfNeeded,
  bumpLocalGuestUsageIfNeeded,
  captureGuestUsageFromResponse,
  notifySignInRequiredFromServer,
  rhApiHeaders,
  SIGN_IN_REQUIRED_CODE,
} from './apiAuth.js';

// API revision stays `v0`; do not proxy/cache this script (Turnstile requirement).
// https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
const TURNSTILE_API_REVISION = 'v0';
const SCRIPT_SRC = `https://challenges.cloudflare.com/turnstile/${TURNSTILE_API_REVISION}/api.js?render=explicit`;

/** Turnstile never returning a token (broken render, network, etc.). */
export const TURNSTILE_TOKEN_TIMEOUT_MS = 25_000;

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

let scriptPromise = null;

function loadTurnstileScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile requires a browser'));
  }
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      // Dynamically inserted scripts default to async=true; Turnstile rejects that combination with turnstile.ready(). We use onload instead of ready(), but keep async=false to match explicit-render expectations.
      s.async = false;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed to load Turnstile'));
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

function ensureHostEl() {
  let el = document.getElementById('rh-turnstile-host');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rh-turnstile-host';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  // Always refresh styles (older builds used 0×0 which breaks the iframe).
  Object.assign(el.style, {
    position: 'fixed',
    width: '320px',
    height: '90px',
    overflow: 'hidden',
    opacity: '0',
    pointerEvents: 'none',
    left: '-320px',
    top: '0',
    zIndex: '-1',
  });
  return el;
}

/** Wait two frames so Turnstile can attach its iframe before execute(). */
function afterNextPaint(fn) {
  requestAnimationFrame(() => {
    requestAnimationFrame(fn);
  });
}

let widgetId = null;
/** @type {{ resolve: (t: string) => void, reject: (e: Error) => void } | null} */
let pending = null;

function abortPendingTurnstile(message) {
  const p = pending;
  pending = null;
  if (p) p.reject(new Error(message));
  try {
    if (widgetId != null && window.turnstile) window.turnstile.reset(widgetId);
  } catch {
    /* ignore */
  }
}

/** Serialize Turnstile runs so one invisible widget is safe under concurrent API calls. */
let chain = Promise.resolve();

function runTurnstileOnce(siteKey) {
  return loadTurnstileScript()
    .then(
      () =>
        new Promise((resolve, reject) => {
          pending = { resolve, reject };
          const el = ensureHostEl();

          const onErr = (errorCode) => {
            const p = pending;
            pending = null;
            const host =
              typeof window !== 'undefined' ? window.location.hostname : '';
            console.warn('[turnstile] widget error', { errorCode, host });

            /** Turnstile may pass numeric strings (e.g. `"300031"`); normalize for reliable matching. */
            const codeNorm =
              errorCode == null || errorCode === ''
                ? NaN
                : typeof errorCode === 'number'
                  ? errorCode
                  : Number.parseInt(String(errorCode), 10);
            const codeFamily =
              Number.isFinite(codeNorm) ? Math.floor(codeNorm / 1000) : NaN;

            let detail = '';
            if (codeNorm === 110200) {
              detail = ` Domain not allowed for this site key (browser reports hostname "${host}"). In Turnstile → Hostname Management add this exact hostname — often you must add \`::1\` separately from \`localhost\`. Or use http://127.0.0.1:${window.location.port || 'PORT'} in the address bar.`;
            } else if (codeNorm === 200500) {
              detail =
                ' Challenge iframe failed to load — disable ad blockers for this page, allow challenges.cloudflare.com, or try another browser. A broken integration can also cause this (try rebuilding the client after updating turnstile.js).';
            } else if (
              codeNorm === 110100 ||
              codeNorm === 110110 ||
              codeNorm === 400020
            ) {
              detail =
                ' Check that VITE_TURNSTILE_SITE_KEY matches the site key shown in the Cloudflare Turnstile dashboard for this widget.';
            } else if (codeNorm === 400070) {
              detail = ' This site key is disabled in the Cloudflare Turnstile dashboard.';
            } else if (codeFamily === 300 || codeFamily === 600) {
              // 300031, 600010, … — trailing digits are internal per Cloudflare; means "generic challenge failure".
              detail =
                ' Cloudflare flagged this session during the invisible check (often VPN/browser extensions/private mode/network). Retry or refresh; try another browser, disable extensions, avoid VPN/proxy, or switch networks.';
            } else if (errorCode != null && errorCode !== '') {
              detail = ` See Cloudflare Turnstile client-side error codes (code ${errorCode}).`;
            }

            const looksLocal =
              typeof window !== 'undefined' &&
              /^(localhost|127\.0\.0\.1|::1)$/i.test(host);
            const genericLocalHint = looksLocal
              ? ' When creating the Turnstile widget, choose type Invisible (a Managed-widget site key may not work with invisible rendering in code). Or use dummy invisible site key 1x00000000000000000000BB + secret 1x0000000000000000000000000000000AA for dev — see Cloudflare Turnstile testing docs.'
              : '';

            const codePart =
              errorCode != null && errorCode !== ''
                ? ` (error code ${errorCode})`
                : ' (token expired or challenge error)';
            p?.reject(new Error(`Turnstile verification failed${codePart}.${detail}${genericLocalHint}`));
          };

          try {
            const runExecute = () => {
              try {
                window.turnstile.execute(widgetId);
              } catch (e) {
                const p = pending;
                pending = null;
                reject(e instanceof Error ? e : new Error(String(e)));
              }
            };

            if (widgetId == null) {
              // Widget mode (Invisible / Managed) is set in the Cloudflare dashboard — not via size.
              widgetId = window.turnstile.render(el, {
                sitekey: siteKey,
                execution: 'execute',
                callback: (token) => {
                  const p = pending;
                  pending = null;
                  p?.resolve(token);
                },
                'error-callback': onErr,
                'expired-callback': onErr,
                'timeout-callback': () => onErr('timeout'),
              });
              afterNextPaint(runExecute);
            } else {
              window.turnstile.reset(widgetId);
              afterNextPaint(runExecute);
            }
          } catch (e) {
            const p = pending;
            pending = null;
            reject(e instanceof Error ? e : new Error(String(e)));
          }
        }),
    );
}

function turnstileTimeoutMessage() {
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const sandboxHint =
    host && /sandbox\.web\.app$/i.test(host)
      ? ` Add hostname “${host}” in Cloudflare Turnstile → your widget → Hostname Management (sandbox uses a different host than production). Or set DISABLE_TURNSTILE=1 on the sandbox Cloud Run service and rebuild with VITE_DISABLE_TURNSTILE=1.`
      : host
        ? ` In Turnstile → Hostname Management add “${host}”. Use an Invisible widget site key; allow challenges.cloudflare.com if an ad blocker is enabled.`
        : '';
  return `Verification timed out — please try again.${sandboxHint}`;
}

export async function getTurnstileToken(siteKey) {
  const attempt = () =>
    withTimeout(runTurnstileOnce(siteKey), TURNSTILE_TOKEN_TIMEOUT_MS, turnstileTimeoutMessage());

  const done = chain.then(async () => {
    try {
      return await attempt();
    } catch (first) {
      const msg = first instanceof Error ? first.message : '';
      if (!/timed out/i.test(msg)) throw first;
      abortPendingTurnstile(msg);
      widgetId = null;
      return attempt();
    }
  });
  chain = done.catch(() => {});
  try {
    return await done;
  } catch (e) {
    abortPendingTurnstile(e instanceof Error ? e.message : turnstileTimeoutMessage());
    throw e;
  }
}

const GATEWAY_TIMEOUT_STATUSES = new Set([502, 503, 504]);

/** Wrap fetch so sliding Turnstile session headers update sessionStorage after AI calls. */
export async function fetchWithTurnstile(url, init, { retries = 1 } = {}) {
  const blocked = await blockGuestAiFetchIfNeeded(url);
  if (blocked) return blocked;

  const authHeaders = await rhApiHeaders(
    init?.headers instanceof Headers
      ? Object.fromEntries(init.headers.entries())
      : { ...(init?.headers || {}) },
  );
  const mergedInit = { ...init, headers: authHeaders };

  let res;
  for (let attempt = 0; attempt <= retries; attempt++) {
    res = await fetch(url, mergedInit);
    captureRhTurnstileSessionFromResponse(res);
    await captureGuestUsageFromResponse(res);
    await bumpLocalGuestUsageIfNeeded(url, res);
    if (res.status === 403) {
      try {
        const clone = res.clone();
        const data = await clone.json();
        if (data?.code === SIGN_IN_REQUIRED_CODE) {
          await notifySignInRequiredFromServer({ used: data.used, limit: data.limit });
        }
      } catch {
        /* ignore */
      }
    }
    if (!GATEWAY_TIMEOUT_STATUSES.has(res.status) || attempt >= retries) break;
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  return res;
}

/** Parse JSON API bodies; gateway timeouts often return HTML instead of JSON. */
export async function readApiJson(res) {
  const text = await res.text();
  try {
    const data = JSON.parse(text);
    applyGuestUsageFromApiPayload(data);
    return data;
  } catch {
    if (GATEWAY_TIMEOUT_STATUSES.has(res.status)) {
      return { error: 'Server timed out — try again or switch to Normal explain mode.' };
    }
    return { error: 'Request failed.' };
  }
}

function turnstileClientEnabled() {
  if (import.meta.env.VITE_DISABLE_TURNSTILE === '1') return false;
  return Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim());
}

/** Adds `turnstileSession` when Turnstile + session exchange are configured (amortizes widget latency). */
export async function withTurnstilePayload(payload) {
  await assertGuestMayUseAi();
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
  if (!turnstileClientEnabled()) return payload;
  const policy = await getServerTurnstilePolicy();
  if (policy?.verificationDisabled) return payload;
  const session = await ensureRhTurnstileSession(siteKey);
  return { ...payload, turnstileSession: session };
}
