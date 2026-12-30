import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';

function initialsForUser(user) {
  const name = String(user?.displayName || '').trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  const email = String(user?.email || '').trim();
  if (email) return email.slice(0, 2).toUpperCase();
  return '?';
}

export default function AuthHeaderControl({ compact = false }) {
  const {
    user,
    authReady,
    guestRemaining,
    guestQuotaExhausted,
    openSignInGate,
    signOut,
  } = useAuth();

  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  if (!authReady) return null;

  if (user) {
    const displayName = user.displayName || user.email?.split('@')[0] || 'Signed in';
    const email = user.email || '';
    const initials = initialsForUser(user);
    const photo = user.photoURL?.trim() || '';

    return (
      <div className="relative shrink-0" ref={wrapRef}>
        <button
          type="button"
          id={`${menuId}-trigger`}
          aria-label="Account menu"
          aria-expanded={open}
          aria-haspopup="menu"
          aria-controls={open ? `${menuId}-panel` : undefined}
          onClick={() => setOpen((v) => !v)}
          className={`flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition overflow-hidden shrink-0 ${
            compact ? 'w-8 h-8' : 'w-9 h-9'
          } ${open ? 'ring-2 ring-brand-500/35 ring-offset-1 ring-offset-white dark:ring-offset-[#15141F]' : ''}`}
          title={displayName}
        >
          {photo ? (
            <img src={photo} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="text-[11px] font-bold text-brand-700 dark:text-brand-300">{initials}</span>
          )}
        </button>

        {open ? (
          <div
            id={`${menuId}-panel`}
            role="menu"
            aria-labelledby={`${menuId}-trigger`}
            className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#171624] border border-slate-200/90 dark:border-slate-700/90 shadow-2xl py-2 z-50 text-left"
          >
            <div className="px-3.5 py-2.5 flex items-center gap-3 border-b border-slate-200/80 dark:border-slate-800/80">
              <div
                className={`w-10 h-10 rounded-full border border-slate-200 dark:border-slate-600 bg-brand-50 dark:bg-brand-600/20 flex items-center justify-center overflow-hidden shrink-0`}
              >
                {photo ? (
                  <img src={photo} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="text-sm font-bold text-brand-700 dark:text-brand-300">{initials}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{displayName}</p>
                {email ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{email}</p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void signOut();
              }}
              className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition"
            >
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <motionWrapper compact={compact}>
      {!guestQuotaExhausted && guestRemaining < 99 ? (
        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {guestRemaining} free left
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => openSignInGate()}
        className={`rounded-lg font-semibold text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/40 transition ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs border border-brand-200/80 dark:border-brand-700/50'
        }`}
      >
        Sign in
      </button>
    </motionWrapper>
  );
}

function motionWrapper({ compact, children }) {
  return (
    <div
      className={`flex items-center gap-2 shrink-0 ${compact ? '' : 'px-1'}`}
    >
      {children}
    </div>
  );
}