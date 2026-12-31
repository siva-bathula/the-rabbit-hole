import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  GoogleAuthProvider,
  GithubAuthProvider,
  FacebookAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { facebookSignInEnabled } from '../lib/authProviders.js';
import {
  fetchAuthUsage,
  loadPersistedGuestUsage,
  onGuestUsageChange,
  onSignInRequired,
  registerGuestQuotaGuards,
  registerIdTokenProvider,
} from '../lib/apiAuth.js';
import { getFirebaseAuth, isFirebaseAuthConfigured } from '../firebase.js';
import { trackInteraction } from '../lib/appAnalytics.js';

const DEFAULT_LIMIT = 10;

const AuthContext = createContext(null);

function friendlyAuthError(err, providerLabel) {
  const code = err?.code || '';
  if (code === 'auth/unauthorized-domain') {
    const host =
      typeof window !== 'undefined' ? window.location.hostname || 'this host' : 'this host';
    return `Firebase Auth does not allow “${host}”. In Firebase Console → Authentication → Settings → Authorized domains, add exactly that hostname (no https:// or port). For http://127.0.0.1:4000 add 127.0.0.1; for http://localhost:4000 add localhost — they are separate. Also add your production domain (e.g. rabbitholeorg.org).`;
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return `${providerLabel} sign-in is not set up for this Firebase project. Open Firebase Console → Authentication (click Get started if needed) → Sign-in method → enable ${providerLabel}, set the support email, and Save. Then add this site under Settings → Authorized domains.`;
  }
  if (code === 'auth/internal-error') {
    return `${providerLabel} sign-in was blocked (often Content-Security-Policy or a disabled provider). Check the browser console, enable ${providerLabel} in Firebase Auth, and add this host to Authorized domains.`;
  }
  if (code === 'auth/permission-denied-on-the-service') {
    return `${providerLabel} sign-in is blocked by your Firebase browser API key settings. In Google Cloud → Credentials, open the key that matches VITE_FIREBASE_API_KEY: allow Identity Toolkit API (and Firebase Installations API), and add HTTP referrers for this site plus https://therabbithole-491011.firebaseapp.com/* (auth popup). Or set API restrictions to “Don’t restrict key”.`;
  }
  if (code === 'auth/account-exists-with-different-credential') {
    const email = err?.customData?.email;
    const emailHint = email ? ` (${email})` : '';
    return `This email${emailHint} is already registered with a different sign-in method (for example Google or GitHub). Sign in with that method instead, or in Firebase Console → Authentication → Users delete the test user and try ${providerLabel} again. Linking Facebook to an existing account is not set up in this app yet.`;
  }
  return err?.message || `${providerLabel} sign-in failed.`;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isFirebaseAuthConfigured());
  const [usage, setUsage] = useState(() => {
    const persisted = loadPersistedGuestUsage();
    return {
      used: persisted?.used ?? 0,
      limit: persisted?.limit ?? DEFAULT_LIMIT,
      signedIn: false,
    };
  });
  const [signInGateOpen, setSignInGateOpen] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const usageRef = useRef(usage);
  const userRef = useRef(user);
  const authReadyRef = useRef(authReady);
  usageRef.current = usage;
  userRef.current = user;
  authReadyRef.current = authReady;

  useEffect(() => {
    registerGuestQuotaGuards({
      isAuthPending: () => isFirebaseAuthConfigured() && !authReadyRef.current,
      isExhausted: () => {
        if (userRef.current) return false;
        const live = usageRef.current;
        const persisted = loadPersistedGuestUsage();
        const used = Math.max(live.used, persisted?.used ?? 0);
        const limit = live.limit ?? persisted?.limit ?? DEFAULT_LIMIT;
        return used >= limit;
      },
    });
  }, []);

  useEffect(() => {
    registerIdTokenProvider(async () => {
      if (!isFirebaseAuthConfigured()) return null;
      const u = getFirebaseAuth().currentUser;
      if (!u) return null;
      try {
        return await u.getIdToken();
      } catch {
        return null;
      }
    });
  }, []);

  useEffect(() => {
    return onGuestUsageChange((snap) => {
      setUsage((prev) => ({
        used: snap.used,
        limit: snap.limit ?? prev.limit,
        signedIn: userRef.current ? true : Boolean(snap.signedIn),
      }));
    });
  }, []);

  useEffect(() => {
    return onSignInRequired(() => {
      if (isFirebaseAuthConfigured() && !authReadyRef.current) return;
      if (userRef.current) return;
      setSignInGateOpen(true);
    });
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      setSignInGateOpen(false);
      return;
    }
    if (usage.used >= usage.limit) setSignInGateOpen(true);
  }, [authReady, user, usage.used, usage.limit]);

  useEffect(() => {
    if (isFirebaseAuthConfigured() && !authReady) return;
    void fetchAuthUsage();
  }, [authReady]);

  useEffect(() => {
    if (!isFirebaseAuthConfigured()) return undefined;
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (next) => {
      setUser(next);
      setAuthReady(true);
      if (next) {
        setSignInGateOpen(false);
        setAuthError(null);
        setUsage((u) => ({ ...u, signedIn: true, used: 0 }));
        void fetchAuthUsage().then((data) => {
          if (data?.signedIn) return;
          setAuthError(
            'Signed in in the browser, but this API server did not accept your token. For local preview: run `gcloud auth application-default login`, set GCLOUD_PROJECT=therabbithole-491011 in server/.env, restart the server, then sign out and sign in again.',
          );
        });
      } else {
        const persisted = loadPersistedGuestUsage();
        setUsage((u) => ({
          used: persisted?.used ?? u.used,
          limit: persisted?.limit ?? u.limit,
          signedIn: false,
        }));
        void fetchAuthUsage({ guestOnly: true });
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseAuthConfigured()) {
      setAuthError('Sign-in is not configured on this build.');
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
      trackInteraction('sign_in', { provider: 'google' });
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      setAuthError(friendlyAuthError(err, 'Google'));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signInWithGitHub = useCallback(async () => {
    if (!isFirebaseAuthConfigured()) {
      setAuthError('Sign-in is not configured on this build.');
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    try {
      const provider = new GithubAuthProvider();
      provider.addScope('user:email');
      await signInWithPopup(getFirebaseAuth(), provider);
      trackInteraction('sign_in', { provider: 'github' });
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      setAuthError(friendlyAuthError(err, 'GitHub'));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signInWithFacebook = useCallback(async () => {
    if (!facebookSignInEnabled) {
      setAuthError('Facebook sign-in is disabled in this build.');
      return;
    }
    if (!isFirebaseAuthConfigured()) {
      setAuthError('Sign-in is not configured on this build.');
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(getFirebaseAuth(), new FacebookAuthProvider());
      trackInteraction('sign_in', { provider: 'facebook' });
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      setAuthError(friendlyAuthError(err, 'Facebook'));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!isFirebaseAuthConfigured()) return;
    await firebaseSignOut(getFirebaseAuth());
    void fetchAuthUsage({ guestOnly: true });
  }, []);

  const guestQuotaExhausted = (() => {
    if (user || usage.signedIn) return false;
    if (isFirebaseAuthConfigured() && getFirebaseAuth().currentUser) return false;
    const persisted = loadPersistedGuestUsage();
    const used = Math.max(usage.used, persisted?.used ?? 0);
    const limit = usage.limit ?? persisted?.limit ?? DEFAULT_LIMIT;
    return used >= limit;
  })();
  const guestRemaining = Math.max(0, usage.limit - usage.used);

  const openSignInGate = useCallback(() => setSignInGateOpen(true), []);
  const closeSignInGate = useCallback(() => setSignInGateOpen(false), []);

  const value = useMemo(
    () => ({
      user,
      authReady,
      usage,
      guestQuotaExhausted,
      guestRemaining,
      signInGateOpen,
      openSignInGate,
      closeSignInGate,
      signInWithGoogle,
      signInWithGitHub,
      signInWithFacebook,
      facebookSignInEnabled,
      signOut,
      authError,
      signingIn,
      authConfigured: isFirebaseAuthConfigured(),
      refreshUsage: fetchAuthUsage,
    }),
    [
      user,
      authReady,
      usage,
      guestQuotaExhausted,
      guestRemaining,
      signInGateOpen,
      openSignInGate,
      closeSignInGate,
      signInWithGoogle,
      signInWithGitHub,
      signInWithFacebook,
      signOut,
      authError,
      signingIn,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}