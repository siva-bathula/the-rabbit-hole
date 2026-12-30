import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { initFirebaseAnalytics } from './firebase.js';
import { prefetchRhTurnstileSession } from './lib/turnstileSession.js';
import App from './App.jsx';
import { AuthProvider } from './hooks/useAuth.jsx';
import { loadAndApplyColorTheme } from './lib/theme.js';
import { trackInteraction } from './lib/appAnalytics.js';
import { captureLearnTopicFromUrl } from './lib/learnTopicDeeplink.js';

loadAndApplyColorTheme();
captureLearnTopicFromUrl();

/** Server-injected featured-day copy is for crawlers; remove before paint so it never stacks on the SPA. */
document.getElementById('featured-day-landing')?.remove();

void initFirebaseAnalytics().then(() => {
  trackInteraction('app_open');
});
prefetchRhTurnstileSession();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);
