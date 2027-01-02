import './lib/loadServerEnv.js';
import express from 'express';
import cors from 'cors';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import exploreRouter from './routes/explore.js';
import authRouter from './routes/auth.js';
import { createRequireGuestQuota } from './middleware/requireGuestQuota.js';
import expandRouter from './routes/expand.js';
import explainRouter from './routes/explain.js';
import wikipediaRouter from './routes/wikipedia.js';
import { isWikiDebug } from './lib/wikiDebugLog.js';
import deepenRouter from './routes/deepen.js';
import trendingRouter from './routes/trending.js';
import quizRouter from './routes/quiz.js';
import recapRouter from './routes/recap.js';
import shareRouter from './routes/share.js';
import searchLogRouter from './routes/searchLog.js';
import clientEventRouter from './routes/clientEvent.js';
import compareRouter from './routes/compare.js';
import featuredRouter from './routes/featured.js';
import { luckyExplorationHandler } from './routes/lucky.js';
import { loadLuckyExplorationFromDisk } from './lib/luckyExplorationCache.js';
import { followupPostHandler } from './routes/followup.js';
import { affiliateOffersHandler } from './routes/affiliateOffers.js';
import { startTrendingRefresh } from './services/trending.js';
import {
  startFeaturedLifecycle,
  proactiveFeaturedEnsureForToday,
} from './services/featuredDaily.js';
import { probeGeminiFlashGraphOnStartup } from './services/deepseek.js';
import { startLlmMetrics } from './lib/llmMetrics.js';
import { isEndpointMetricsEnabled } from './lib/endpointMetrics.js';
import { isMisuseLogEnabled } from './lib/misuseLog.js';
import { isSearchLogEnabled } from './lib/searchLog.js';
import { sendFeaturedArchivePage } from './lib/featuredPageHtml.js';
import {
  isValidFeaturedDayDateKey,
  sendFeaturedDayPage,
} from './lib/featuredDayPageHtml.js';
import { sendSitemapXml } from './lib/sitemapXml.js';
import { sendHomePage } from './lib/homePageHtml.js';
import { sendLibraryPage } from './lib/libraryPageHtml.js';
import { sendLearnGuidePage, sendLearnIndexPage } from './lib/learnPageHtml.js';
import {
  getSpaAssetManifest,
  repairSpaIndexFileIfNeeded,
  SPA_HTML_CACHE_CONTROL,
} from './lib/spaIndexTemplate.js';
import { resolveClientIp } from './lib/clientIp.js';
import { createRecordIpUsageMiddleware, isIpUsageLogEnabled } from './lib/ipUsageLog.js';
import { FirestoreRateLimitStore } from './lib/rateLimitFirestoreStore.js';
import { startRateLimitFirestoreCleanup } from './lib/rateLimitFirestoreCleanup.js';
import { resolveTurnstileSessionSignerSecret } from './lib/rhTurnstileSession.js';
import { createRequireTurnstile } from './middleware/requireTurnstile.js';
import { createRequireTrustedIngress } from './middleware/requireTrustedIngress.js';
import { createRequireBrowserApiOrigin } from './middleware/requireBrowserApiOrigin.js';
import {
  buildProductionAllowedOrigins,
  createBrowserOriginPolicy,
  hostsFromOrigins,
} from './lib/browserOrigin.js';
import { createTurnstileSessionPostHandler } from './routes/turnstileSession.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.disable('x-powered-by');

// Help diagnose surprise exits (listen failures, stray async throws, etc.)
process.on('unhandledRejection', (reason, p) => {
  console.error('[process] unhandledRejection:', reason, p);
});
process.on('uncaughtException', (err) => {
  console.error('[process] uncaughtException:', err);
});

// Trust the first proxy hop (GCP Cloud Run / any load balancer)
// so express-rate-limit can read the real client IP from X-Forwarded-For
app.set('trust proxy', 1);
const nodeEnv = String(process.env.NODE_ENV ?? '').trim();
const IS_DEV = nodeEnv !== 'production';

// ── Security headers (every response) ────────────────────────────────────────
const SCRIPT_SOURCES = [
  "'self'",
  'https://challenges.cloudflare.com',
  'https://www.googletagmanager.com',
  'https://static.cloudflareinsights.com',
  'https://securepubads.g.doubleclick.net',
  'https://www.googletagservices.com',
  'https://pagead2.googlesyndication.com',
  // Firebase Auth (Google / GitHub popups; optional Facebook)
  'https://apis.google.com',
  'https://www.gstatic.com',
  'https://connect.facebook.net',
].join(' ');

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  // Firebase GA4 (gtag) + Cloudflare Web Analytics beacon (injected at the edge).
  `script-src ${SCRIPT_SOURCES}`,
  `script-src-elem ${SCRIPT_SOURCES}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com https://*.cloudflareinsights.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com https://www.google-analytics.com https://www.googleapis.com https://region1.google-analytics.com https://region1.analytics.google.com https://securepubads.g.doubleclick.net https://*.googlesyndication.com https://*.doubleclick.net https://*.googleadservices.com https://*.g.doubleclick.net https://graph.facebook.com https://github.com https://api.github.com",
  "frame-src 'self' https://challenges.cloudflare.com https://accounts.google.com https://*.google.com https://*.firebaseapp.com https://*.web.app https://github.com https://www.facebook.com https://web.facebook.com https://facebook.com https://securepubads.g.doubleclick.net https://*.googlesyndication.com https://*.doubleclick.net https://tpc.googlesyndication.com",
  ...(IS_DEV ? [] : ['upgrade-insecure-requests']),
].join('; ');

app.use((_, res, next) => {
  res.set('X-Frame-Options', 'DENY');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  next();
});

// ── CORS / browser origin ────────────────────────────────────────────────────
// Dev: allow the Vite dev server.
// Production: allow our domain(s) via ALLOWED_ORIGINS (comma-separated), plus
// Firebase Hosting defaults (*.web.app / *.firebaseapp.com from GCLOUD_PROJECT).
// Same-origin requests must match scheme + host + port, and the request host
// must be on the allowlist.
const allowedOrigins = IS_DEV ? new Set(['http://localhost:3000']) : buildProductionAllowedOrigins();
const allowedHosts = hostsFromOrigins(allowedOrigins);
if (!IS_DEV && !String(process.env.GCLOUD_PROJECT ?? '').trim()) {
  console.warn(
    '[origin] GCLOUD_PROJECT is unset — Firebase Hosting default hosts are not allowlisted for /api.',
  );
}
const { isAllowedApiHost, isAllowedBrowserOrigin } = createBrowserOriginPolicy({
  isDev: IS_DEV,
  allowedOrigins,
  allowedHosts,
});

/** Custom-domain hostnames (not Firebase defaults) that must arrive via Cloudflare edge secret. */
const customDomainHosts = IS_DEV ? new Set() : new Set(allowedHosts);

const rhEdgeSecret = String(process.env.RH_EDGE_SECRET ?? '').trim();
if (!IS_DEV && !rhEdgeSecret) {
  console.warn(
    '[ingress] RH_EDGE_SECRET is not set — custom-domain /api requests are not edge-gated. See README edge hardening.',
  );
} else if (!IS_DEV) {
  console.log('[ingress] RH_EDGE_SECRET set — custom-domain /api requires X-RH-Edge-Secret from Cloudflare');
}

// Pass req into origin callback (cors package does not provide it by default).
app.use((req, res, next) => {
  cors({
    origin(origin, cb) {
      // No Origin header → same-origin browser nav or non-browser client → allow.
      if (!origin) return cb(null, true);
      if (isAllowedBrowserOrigin(origin, req)) return cb(null, true);
      // Return a plain false (not an Error) so cors sends a 403 quietly
      // without bubbling an unhandled error through Express.
      cb(null, false);
    },
    credentials: false,
    exposedHeaders: [
      'X-RH-Turnstile-Session',
      'X-RH-Guest-Usage',
      'X-RH-Guest-Limit',
      'X-RH-Guest-Quota-Basis',
    ],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-RH-Guest-Id',
      'X-RH-Turnstile-Session',
      'X-Turnstile-Token',
    ],
  })(req, res, next);
});

// Block direct Cloud Run URLs; custom domains must include Cloudflare-injected edge secret on /api.
app.use(
  createRequireTrustedIngress({
    edgeSecret: rhEdgeSecret,
    customDomainHosts,
  }),
);

// Browser / origin gate for /api: allowlisted Host, full Origin match, Fetch Metadata.
// POST still requires an allowed Origin in production. Forged Origin is possible;
// Turnstile on LLM + share routes is the stronger check.
app.use(
  createRequireBrowserApiOrigin({
    isDev: IS_DEV,
    isAllowedApiHost,
    isAllowedBrowserOrigin,
  }),
);

const useFirestoreRateLimitFlag = String(process.env.USE_FIRESTORE_RATE_LIMIT ?? '').trim();
const useFirestoreRateLimit =
  useFirestoreRateLimitFlag === '1' ||
  (nodeEnv === 'production' && useFirestoreRateLimitFlag !== '0');

console.log(
  '[rate-limit] NODE_ENV=%s USE_FIRESTORE_RATE_LIMIT=%s → store=%s',
  nodeEnv || '(unset)',
  useFirestoreRateLimitFlag || '(unset)',
  useFirestoreRateLimit ? 'firestore (collection api_rate_limits)' : 'memory',
);

const parsedRateMax = parseInt(String(process.env.API_RATE_LIMIT_MAX ?? ''), 10);
const apiRateLimitMax =
  Number.isFinite(parsedRateMax) && parsedRateMax > 0 ? parsedRateMax : IS_DEV ? 80 : 40;

function clientRateLimitKey(req, bucket) {
  const ip = resolveClientIp(req) || req.ip;
  if (!ip || ip === 'unknown') return `${bucket}:unknown`;
  return `${bucket}:${ipKeyGenerator(ip)}`;
}

function createApiRateLimiter({ max, bucket }) {
  return rateLimit({
    windowMs: 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests — please wait a minute before trying again.' },
    keyGenerator: (req) => clientRateLimitKey(req, bucket),
    ...(useFirestoreRateLimit
      ? { store: new FirestoreRateLimitStore(), passOnStoreError: true }
      : {}),
  });
}

const apiLimiter = createApiRateLimiter({ max: apiRateLimitMax, bucket: 'llm' });

const parsedShareRateMax = parseInt(String(process.env.SHARE_RATE_LIMIT_MAX ?? ''), 10);
const shareRateLimitMax =
  Number.isFinite(parsedShareRateMax) && parsedShareRateMax > 0
    ? parsedShareRateMax
    : IS_DEV
      ? 30
      : 15;
const shareWriteLimiter = createApiRateLimiter({ max: shareRateLimitMax, bucket: 'share' });

const parsedWriteRateMax = parseInt(String(process.env.WRITE_RATE_LIMIT_MAX ?? ''), 10);
const writeRateLimitMax =
  Number.isFinite(parsedWriteRateMax) && parsedWriteRateMax > 0
    ? parsedWriteRateMax
    : IS_DEV
      ? 120
      : 60;
const writeApiLimiter = createApiRateLimiter({ max: writeRateLimitMax, bucket: 'write' });

const parsedClientEventRateMax = parseInt(String(process.env.CLIENT_EVENT_RATE_LIMIT_MAX ?? ''), 10);
const clientEventRateLimitMax =
  Number.isFinite(parsedClientEventRateMax) && parsedClientEventRateMax > 0
    ? parsedClientEventRateMax
    : 100;
const clientEventLimiter = createApiRateLimiter({
  max: clientEventRateLimitMax,
  bucket: 'client-event',
});

console.log(
  '[rate-limit] AI routes max %s/min; share POST max %s/min; search-log max %s/min; client-event max %s/min (CF-Connecting-IP key)',
  apiRateLimitMax,
  shareRateLimitMax,
  writeRateLimitMax,
  clientEventRateLimitMax,
);

/** LLM-backed routes only — reads (featured, trending, analytics) do not share this bucket. */
const RATE_LIMITED_API_PREFIXES = [
  '/api/explore',
  '/api/expand',
  '/api/explain',
  '/api/deepen',
  '/api/quiz',
  '/api/recap',
  '/api/compare',
  '/api/followup',
];

function isRateLimitedApiPath(path) {
  return RATE_LIMITED_API_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

const disableTurnstile = String(process.env.DISABLE_TURNSTILE ?? '').trim() === '1';
const turnstileSecret = String(process.env.TURNSTILE_SECRET_KEY ?? '').trim();

/** Skip verification only when explicitly disabled or in local dev without a secret. */
let requireTurnstile;
if (disableTurnstile) {
  console.log('[turnstile] DISABLE_TURNSTILE=1 — AI route verification skipped');
  requireTurnstile = (_req, _res, next) => next();
} else if (!turnstileSecret) {
  if (IS_DEV) {
    console.log('[turnstile] No TURNSTILE_SECRET_KEY — verification skipped (development)');
    requireTurnstile = (_req, _res, next) => next();
  } else {
    console.error(
      '[turnstile] Production requires TURNSTILE_SECRET_KEY or DISABLE_TURNSTILE=1 — AI routes will fail until configured.',
    );
    requireTurnstile = (_req, res) =>
      res.status(503).json({ error: 'Server misconfiguration: Turnstile secret is not set.' });
  }
} else {
  const sessionSignerSecret = resolveTurnstileSessionSignerSecret(turnstileSecret, {
    disableTurnstile,
    isDev: IS_DEV,
  });
  requireTurnstile = createRequireTurnstile({
    secretKey: turnstileSecret,
    sessionSignerSecret,
  });
}

const requireGuestQuota = createRequireGuestQuota();

app.use(express.json());

app.post(
  '/api/turnstile/session',
  createTurnstileSessionPostHandler({
    turnstileSecret,
    disableTurnstile,
    isDev: IS_DEV,
  }),
);

app.use(createRecordIpUsageMiddleware());

app.use((req, res, next) => {
  if (!isRateLimitedApiPath(req.path)) return next();
  return apiLimiter(req, res, next);
});

app.use('/api/explore', requireTurnstile, requireGuestQuota, exploreRouter);
app.use('/api/expand', requireTurnstile, requireGuestQuota, expandRouter);
app.use('/api/explain', requireTurnstile, requireGuestQuota, explainRouter);
app.use('/api/auth', authRouter);
app.use('/api/wikipedia', requireTurnstile, wikipediaRouter);
app.use('/api/deepen', requireTurnstile, requireGuestQuota, deepenRouter);
app.use('/api/trending', trendingRouter);
app.use('/api/quiz', requireTurnstile, requireGuestQuota, quizRouter);
app.use('/api/recap', requireTurnstile, requireGuestQuota, recapRouter);
app.use(
  '/api/share',
  (req, res, next) => {
    if (req.method !== 'POST') return next();
    return shareWriteLimiter(req, res, next);
  },
  (req, res, next) => {
    if (req.method !== 'POST') return next();
    return requireTurnstile(req, res, next);
  },
  shareRouter,
);
app.use('/api/search-log', writeApiLimiter, searchLogRouter);
app.use('/api/client-event', clientEventLimiter, clientEventRouter);
app.use('/api/compare', requireTurnstile, requireGuestQuota, compareRouter);
app.post('/api/followup', requireTurnstile, requireGuestQuota, followupPostHandler);
app.get('/api/affiliate-offers', affiliateOffersHandler);
app.use('/api/featured', featuredRouter);
app.get('/api/lucky', luckyExplorationHandler);
app.get('/api/health', (req, res) => {
  if (req.query.featuredEnsure === '1') {
    void proactiveFeaturedEnsureForToday();
  }
  res.json({ status: 'ok' });
});

/** Deploy smoke test — confirms Cloud Run revision + SPA asset filenames match. */
app.get('/api/build-info', (_req, res) => {
  const publicIndex = path.join(__dirname, 'public', 'index.html');
  const hasIndex = fs.existsSync(publicIndex);
  let indexHtmlScript = null;
  if (hasIndex) {
    const html = fs.readFileSync(publicIndex, 'utf8');
    indexHtmlScript = html.match(/\/assets\/(index-[^"']+\.js)/)?.[1] ?? null;
  }
  const skipTurnstileVerify =
    disableTurnstile || (IS_DEV && !turnstileSecret);
  res.json({
    buildId: process.env.RH_BUILD_ID || process.env.K_REVISION || 'local',
    spaIndexPresent: hasIndex,
    assetsOnDisk: hasIndex ? getSpaAssetManifest(publicIndex) : null,
    indexHtmlScript,
    htmlCacheControl: SPA_HTML_CACHE_CONTROL,
    turnstile: {
      verificationDisabled: Boolean(skipTurnstileVerify),
      widgetProofRequired: !skipTurnstileVerify,
    },
  });
});

// Block well-known vulnerability scanner paths before they hit the SPA fallback.
const SCANNER_RE =
  /\.(php|asp|aspx|jsp|cgi|env|git|sql|bak|log|cfg|ini|yaml|yml|sh|bash)$|\/wp-|\/wordpress|\/phpinfo|\/xmlrpc|\/\.env|\/admin\/|\/phpmyadmin|\/cgi-bin/i;

/** Public root files — must not match SCANNER_RE (e.g. sitemap.xml ends in .xml). */
const PUBLIC_ROOT_FILES = new Set([
  '/ads.txt',
  '/BingSiteAuth.xml',
  '/robots.txt',
  '/sitemap.xml',
  '/favicon.svg',
  '/icons.svg',
  '/og-image.jpg',
  '/404.html',
]);

app.use((req, res, next) => {
  if (PUBLIC_ROOT_FILES.has(req.path)) return next();
  if (SCANNER_RE.test(req.path)) return res.status(404).end();
  // Random .xml probes (not sitemap)
  if (/\.xml$/i.test(req.path)) return res.status(404).end();
  next();
});

// Serve the Vite build when present — even in dev, so http://localhost:4000/ works after `npm run build`.
// (Without a build, only /api/* is available unless you use the Vite dev server on :3000.)
const staticPath = path.join(__dirname, 'public');
const publicIndex = path.join(staticPath, 'index.html');
const hasSpaBuild = fs.existsSync(publicIndex);

if (hasSpaBuild) {
  if (repairSpaIndexFileIfNeeded(publicIndex)) {
    console.log('[spa] Repaired server/public/index.html to match hashed assets');
  }
  const notFoundPage = path.join(staticPath, '404.html');
  const send404 = (res) => {
    if (fs.existsSync(notFoundPage)) res.status(404).sendFile(notFoundPage);
    else res.status(404).type('text/plain').send('Not Found');
  };

  app.get('/sitemap.xml', (_req, res) => {
    sendSitemapXml(res);
  });

  const learnIndex = path.join(staticPath, 'learn', 'index.html');
  app.get(['/learn', '/learn/'], (_req, res) => {
    if (fs.existsSync(learnIndex)) return sendLearnIndexPage(res, learnIndex);
    return send404(res);
  });

  app.get(/^\/learn\/[a-z0-9-]+\.html$/i, (req, res, next) => {
    const base = path.basename(req.path);
    const filePath = path.join(staticPath, 'learn', base);
    if (!fs.existsSync(filePath)) return next();
    return sendLearnGuidePage(res, filePath, req.path);
  });

  app.get(['/featured', '/featured/'], (_req, res) => {
    sendFeaturedArchivePage(res, publicIndex);
  });

  app.get(/^\/featured\/(\d{4}-\d{2}-\d{2})\/?$/i, (req, res) => {
    const dateKey = req.params[0];
    if (!isValidFeaturedDayDateKey(dateKey)) return send404(res);
    if (!sendFeaturedDayPage(res, publicIndex, dateKey)) return send404(res);
  });

  // Immutable cache only on real hashed files (setHeaders runs only when the file exists),
  // so a missing /assets/* 404 is never cached by the CDN for a year.
  app.use(
    express.static(staticPath, {
      index: false,
      fallthrough: true,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.set('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.use('/assets', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/', (_req, res) => {
    sendHomePage(res, publicIndex);
  });

  app.get(['/library', '/library/'], (_req, res) => {
    sendLibraryPage(res, publicIndex);
  });

  app.get('/{*path}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return send404(res);
  });

  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return send404(res);
  });
} else if (!IS_DEV) {
  console.warn(
    '[server] No React build at server/public/index.html — run `npm run build` from the repo root before production start.',
  );
}

// Omit host so Node binds dual-stack where supported (fixes some Windows setups where "localhost" uses IPv6).
const server = app.listen(PORT, () => {
  console.log(`Rabbit Hole server running on http://127.0.0.1:${PORT} (and your LAN interface)`);
  // Warm the cache immediately, then refresh every 30 minutes
  startTrendingRefresh();
  startFeaturedLifecycle();
  try {
    loadLuckyExplorationFromDisk();
  } catch {
    /* logged in loader */
  }
  if (useFirestoreRateLimit) startRateLimitFirestoreCleanup();
  startLlmMetrics();
  console.log(
    '[search-log] %s — Firestore collection search_logs (SEARCH_LOG_ENABLED=0 to disable)',
    isSearchLogEnabled() ? 'enabled' : 'disabled',
  );
  console.log(
    '[ip-usage] %s — Firestore collection client_ip_usage (IP_USAGE_LOG_ENABLED=0 to disable)',
    isIpUsageLogEnabled() ? 'enabled' : 'disabled',
  );
  console.log(
    '[endpoint-metrics] %s — app_metrics: api_explain_calls, api_expand_calls, api_recap_calls, search_starts, client_event_* (immediate; ENDPOINT_METRICS_ENABLED=0 to disable)',
    isEndpointMetricsEnabled() ? 'enabled' : 'disabled',
  );
  console.log(
    '[misuse-log] %s — Firestore collection misuse_attempts (MISUSE_LOG_ENABLED=0 to disable)',
    isMisuseLogEnabled() ? 'enabled' : 'disabled',
  );
  console.log(
    '[wiki-debug] %s — set DEBUG_WIKI=1 or run NODE_ENV≠production; DEBUG_WIKI=0 to silence',
    isWikiDebug() ? 'enabled' : 'disabled',
  );
  probeGeminiFlashGraphOnStartup().catch((e) =>
    console.error('[gemini] startup probe unexpected error:', e?.message || e),
  );
});

server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE') {
    console.error(
      `[server] Port ${PORT} is already in use — another process is bound there. Stop it or set PORT in .env.`,
    );
  } else {
    console.error('[server] HTTP server error:', err);
  }
  process.exit(1);
});
