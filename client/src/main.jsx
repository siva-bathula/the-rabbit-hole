import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { initFirebaseAnalytics } from './firebase.js';
import { prefetchRhTurnstileSession } from './lib/turnstileSession.js';
import App from './App.jsx';
import { loadAndApplyColorTheme } from './lib/theme.js';
import { trackInteraction } from './lib/appAnalytics.js';

loadAndApplyColorTheme();
void initFirebaseAnalytics().then(() => {
  trackInteraction('app_open');
});
prefetchRhTurnstileSession();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
