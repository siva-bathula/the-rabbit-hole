import { loadColorTheme, saveColorTheme } from './persist.js';

export const COLOR_THEMES = ['dark', 'light'];

/** @param {'dark' | 'light'} theme */
export function applyColorTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', t);
    root.classList.toggle('dark', t === 'dark');
    root.style.colorScheme = t;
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