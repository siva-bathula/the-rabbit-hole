import fs from 'fs';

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

export function readSpaIndexTemplate(publicIndexPath) {
  const stat = fs.statSync(publicIndexPath);
  if (
    template &&
    templatePath === publicIndexPath &&
    templateMtime === stat.mtimeMs
  ) {
    return template;
  }
  template = fs.readFileSync(publicIndexPath, 'utf8');
  templatePath = publicIndexPath;
  templateMtime = stat.mtimeMs;
  templateGeneration += 1;
  return template;
}