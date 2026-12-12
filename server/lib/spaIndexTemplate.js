import fs from 'fs';
import path from 'path';

/** HTML embeds hashed /assets/* URLs — must not be cached long at CDN (stale shell → 404 JS). */
export const SPA_HTML_CACHE_CONTROL = 'no-cache, must-revalidate';

let template = '';
let templatePath = '';
let templateMtime = 0;
/** Bumped when index.html on disk changes (new deploy / local build). */
let templateGeneration = 0;

export function getSpaIndexTemplateGeneration() {
  return templateGeneration;
}

export function resetSpaIndexTemplateCache() {
  template = '';
  templatePath = '';
  templateMtime = 0;
  templateGeneration += 1;
}

/** Current hashed bundle filenames on disk (for /api/build-info). */
export function getSpaAssetManifest(publicIndexPath) {
  const publicDir = path.dirname(publicIndexPath);
  const assetsDir = path.join(publicDir, 'assets');
  return {
    js: pickHashedAsset(assetsDir, 'index-', '.js'),
    css: pickHashedAsset(assetsDir, 'index-', '.css'),
  };
}

/** Patch index.html on disk when it references missing hashed bundles. */
export function repairSpaIndexFileIfNeeded(publicIndexPath) {
  if (!fs.existsSync(publicIndexPath)) return false;
  const raw = fs.readFileSync(publicIndexPath, 'utf8');
  const fixed = reconcileSpaIndexAssetRefs(raw, publicIndexPath);
  if (fixed === raw) return false;
  fs.writeFileSync(publicIndexPath, fixed, 'utf8');
  resetSpaIndexTemplateCache();
  return true;
}

function pickHashedAsset(assetsDir, prefix, ext) {
  if (!fs.existsSync(assetsDir)) return null;
  const files = fs.readdirSync(assetsDir).filter((f) => f.startsWith(prefix) && f.endsWith(ext));
  if (!files.length) return null;
  if (files.length === 1) return files[0];
  files.sort((a, b) => {
    const am = fs.statSync(path.join(assetsDir, a)).mtimeMs;
    const bm = fs.statSync(path.join(assetsDir, b)).mtimeMs;
    return bm - am;
  });
  return files[0];
}

/**
 * If index.html references a missing hashed bundle (stale shell / bad deploy),
 * point script and stylesheet at the bundles that actually exist on disk.
 */
export function reconcileSpaIndexAssetRefs(html, publicIndexPath) {
  const publicDir = path.dirname(publicIndexPath);
  const assetsDir = path.join(publicDir, 'assets');
  let out = html;
  let changed = false;

  const js = pickHashedAsset(assetsDir, 'index-', '.js');
  if (js) {
    const jsPath = path.join(assetsDir, js);
    const m = out.match(/\/assets\/(index-[A-Za-z0-9_-]+\.js)/);
    if (m && m[1] !== js && !fs.existsSync(path.join(assetsDir, m[1]))) {
      console.warn(
        '[spa] index.html references missing %s — using %s',
        m[1],
        js,
      );
      out = out.replace(/\/assets\/index-[A-Za-z0-9_-]+\.js/g, `/assets/${js}`);
      changed = true;
    }
  }

  const css = pickHashedAsset(assetsDir, 'index-', '.css');
  if (css) {
    const m = out.match(/\/assets\/(index-[A-Za-z0-9_-]+\.css)/);
    if (m && m[1] !== css && !fs.existsSync(path.join(assetsDir, m[1]))) {
      console.warn(
        '[spa] index.html references missing %s — using %s',
        m[1],
        css,
      );
      out = out.replace(/\/assets\/index-[A-Za-z0-9_-]+\.css/g, `/assets/${css}`);
      changed = true;
    }
  }

  if (changed) {
    console.warn('[spa] Reconciled index.html asset URLs with server/public/assets');
  }
  return out;
}

export function readSpaIndexTemplate(publicIndexPath) {
  const stat = fs.statSync(publicIndexPath);
  if (
    template &&
    templatePath === publicIndexPath &&
    templateMtime === stat.mtimeMs
  ) {
    return template;
  }
  let html = fs.readFileSync(publicIndexPath, 'utf8');
  html = reconcileSpaIndexAssetRefs(html, publicIndexPath);
  template = html;
  templatePath = publicIndexPath;
  templateMtime = stat.mtimeMs;
  templateGeneration += 1;
  return template;
}