/** SPA route for device-local saved maps, recents, and shared links. */
export const LIBRARY_PATH = '/library';

export function isLibraryPath(pathname = '') {
  return /^\/library\/?$/.test(pathname);
}

export function resolveAppSurface(pathname = '') {
  if (/^\/featured\/?$/.test(pathname) || /^\/featured\/\d{4}-\d{2}-\d{2}\/?$/i.test(pathname)) {
    return 'featured-archive';
  }
  if (isLibraryPath(pathname)) return 'library';
  return 'home';
}