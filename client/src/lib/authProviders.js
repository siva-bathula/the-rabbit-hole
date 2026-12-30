/** Env-driven provider toggles (rebuild client after changing). */
function envEnabled(name, defaultOn = false) {
  const raw = import.meta.env[name];
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultOn;
  const v = String(raw).trim().toLowerCase();
  return v !== '0' && v !== 'false' && v !== 'no';
}

/** Set `VITE_AUTH_FACEBOOK_ENABLED=1` to show Facebook sign-in again. */
export const facebookSignInEnabled = envEnabled('VITE_AUTH_FACEBOOK_ENABLED', false);