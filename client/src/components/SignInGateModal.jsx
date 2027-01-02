import { useAuth } from '../hooks/useAuth.jsx';

export default function SignInGateModal() {
  const {
    signInGateOpen,
    closeSignInGate,
    signInWithGoogle,
    signInWithGitHub,
    signInWithFacebook,
    facebookSignInEnabled,
    signingIn,
    authError,
    usage,
    authConfigured,
  } = useAuth();

  if (!signInGateOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sign-in-gate-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1a1928] border border-slate-200 dark:border-slate-700 shadow-2xl p-6">
        <h2 id="sign-in-gate-title" className="text-xl font-bold text-slate-900 dark:text-white">
          Sign in to keep exploring
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          You&apos;ve used your {usage.limit} free AI actions (search, explain, expand, follow-up, quiz, and read more).
          Create a free account to continue without limits.
        </p>

        {!authConfigured ? (
          <p className="mt-4 text-sm text-amber-700 dark:text-amber-300">
            Sign-in is not available in this environment yet — Firebase Auth env vars are missing on the client build.
          </p>
        ) : (
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => signInWithGoogle()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-600 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition"
            >
              Continue with Google
            </button>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => signInWithGitHub()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#24292f] hover:bg-[#1b1f23] text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              Continue with GitHub
            </button>
            {facebookSignInEnabled ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => signInWithFacebook()}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166fe0] text-white text-sm font-semibold disabled:opacity-50 transition"
              >
                Continue with Facebook
              </button>
            ) : null}
          </div>
        )}

        {authError ? (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400" role="alert">
            {authError}
          </p>
        ) : null}

        <button
          type="button"
          onClick={closeSignInGate}
          className="mt-5 w-full py-2 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        >
          Not now
        </button>
      </div>
    </div>
  );
}