import { requestHost } from './requireTrustedIngress.js';

const SAFE_GET_EXEMPT_PATHS = new Set(['/api/health']);

function isApiPath(path) {
  return typeof path === 'string' && path.startsWith('/api');
}

/**
 * Production/browser gate for `/api/*`:
 * - Host must be allowlisted
 * - Present Origin must be an allowed full origin
 * - POST must send an allowed Origin
 * - Sec-Fetch-Site: cross-site is rejected; same-site requires an allowed Origin
 *
 * `/api/health` stays open for probes. Missing Origin on GET is allowed so
 * uptime checks and curl can still read public endpoints.
 *
 * @param {{
 *   isDev: boolean,
 *   isAllowedApiHost: (hostname: string, req: import('express').Request) => boolean,
 *   isAllowedBrowserOrigin: (origin: string, req: import('express').Request) => boolean,
 * }} opts
 */
export function createRequireBrowserApiOrigin({
  isDev,
  isAllowedApiHost,
  isAllowedBrowserOrigin,
}) {
  return function requireBrowserApiOrigin(req, res, next) {
    if (!isApiPath(req.path) || SAFE_GET_EXEMPT_PATHS.has(req.path)) return next();
    if (req.method === 'OPTIONS') return next();

    const host = requestHost(req);
    if (!isDev && !isAllowedApiHost(host, req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const origin = req.get('Origin');
    if (origin && !isAllowedBrowserOrigin(origin, req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const fetchSite = String(req.get('Sec-Fetch-Site') || '')
      .trim()
      .toLowerCase();
    if (fetchSite === 'cross-site') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (fetchSite === 'same-site' && origin && !isAllowedBrowserOrigin(origin, req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (fetchSite === 'same-site' && !origin && req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (!isDev && req.method === 'POST') {
      if (!isAllowedBrowserOrigin(origin, req)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    }

    if (!isDev && fetchSite === 'none' && req.method === 'POST') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    next();
  };
}
