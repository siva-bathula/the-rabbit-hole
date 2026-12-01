import { loadColorTheme, saveColorTheme } from './persist.js';

export const COLOR_THEMES = ['dark', 'light'];

/** @param {'dark' | 'light'} theme */
export function applyColorTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.style.colorScheme = t;
  }
  return t;
}

export function loadAndApplyColorTheme() {
  return applyColorTheme(loadColorTheme());
}

export function toggleColorTheme(current) {
  const next = current === 'light' ? 'dark' : 'light';
  saveColorTheme(next);
  applyColorTheme(next);
  return next;
}