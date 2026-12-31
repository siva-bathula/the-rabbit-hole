import { requestHost } from '../middleware/requireTrustedIngress.js';

function firstHeaderValue(raw) {
  return String(raw || '')
    .split(',')[0]
    .trim();
}

/** Public host header, including a non-default port when present. */
export function requestHostHeader(req) {
  const forwarded = firstHeaderValue(req?.get?.('X-Forwarded-Host'));
  const host = firstHeaderValue(req?.get?.('Host'));
  return (forwarded || host).toLowerCase();
}

export function parseBrowserOrigin(origin) {
  if (!origin || typeof origin !== 'string' || origin === 'null') return null;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return { origin: url.origin, hostname: url.hostname.toLowerCase(), protocol: url.protocol };
  } catch {
    return null;
  }
}

export function normalizeOrigin(origin) {
  return parseBrowserOrigin(origin)?.origin ?? '';
}

/** Reconstruct the browser-facing origin for this request (scheme + host + port). */
export function requestPublicOrigin(req) {
  const proto = String(req?.protocol || 'http')
    .replace(/:$/, '')
    .toLowerCase();
  const hostHeader = requestHostHeader(req);
  if (!hostHeader) return '';
  try {
    return new URL(`${proto}://${hostHeader}`).origin;
  } catch {
    return '';
  }
}

export function isLocalhostOrigin(origin) {
  const parsed = parseBrowserOrigin(origin);
  if (!parsed) return false;
  return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
}

export function isLocalhostHostname(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1';
}

export function isLoopbackRequest(req) {
  const raw = String(req?.socket?.remoteAddress || req?.ip || '');
  return raw === '127.0.0.1' || raw === '::1' || raw === '::ffff:127.0.0.1';
}

/**
 * @param {{
 *   isDev: boolean,
 *   allowedOrigins: Set<string>,
 *   allowedHosts: Set<string>,
 * }} opts
 */
export function createBrowserOriginPolicy({ isDev, allowedOrigins, allowedHosts }) {
  const origins = new Set(
    [...allowedOrigins].map((origin) => normalizeOrigin(origin)).filter(Boolean),
  );
  const hosts = new Set([...allowedHosts].map((host) => String(host || '').toLowerCase()).filter(Boolean));

  function isAllowedApiHost(hostname, req) {
    const host = String(hostname || '').toLowerCase();
    if (!host) return false;
    if (isLocalhostHostname(host) && (isDev || isLoopbackRequest(req))) return true;
    if (hosts.has(host)) return true;
    return false;
  }

  function isAllowedBrowserOrigin(origin, req) {
    const parsed = parseBrowserOrigin(origin);
    if (!parsed) return false;
    if (isLocalhostOrigin(origin) && (isDev || isLoopbackRequest(req))) return true;
    if (origins.has(parsed.origin)) return true;

    const reqHost = requestHost(req);
    if (!isAllowedApiHost(reqHost, req) || parsed.hostname !== reqHost) return false;
    return parsed.origin === requestPublicOrigin(req);
  }

  return {
    allowedOrigins: origins,
    allowedHosts: hosts,
    isAllowedApiHost,
    isAllowedBrowserOrigin,
  };
}

export function buildProductionAllowedOrigins() {
  const fromEnv = (process.env.ALLOWED_ORIGINS || 'https://rabbitholeorg.org,https://www.rabbitholeorg.org')
    .split(',')
    .map((origin) => normalizeOrigin(origin.trim()))
    .filter(Boolean);
  const projectId = String(process.env.GCLOUD_PROJECT ?? '').trim();
  if (projectId) {
    fromEnv.push(`https://${projectId}.web.app`, `https://${projectId}.firebaseapp.com`);
  }
  // Dedicated Firebase Hosting sandbox (docs/sandbox-deploy.md) — not PROJECT_ID.web.app.
  fromEnv.push(
    'https://therabbithole-sandbox.web.app',
    'https://therabbithole-sandbox.firebaseapp.com',
  );
  const extra = String(process.env.EXTRA_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => normalizeOrigin(origin.trim()))
    .filter(Boolean);
  for (const origin of extra) fromEnv.push(origin);
  return new Set(fromEnv);
}

export function hostsFromOrigins(origins) {
  const hosts = new Set();
  for (const origin of origins) {
    const parsed = parseBrowserOrigin(origin);
    if (parsed) hosts.add(parsed.hostname);
  }
  return hosts;
}
