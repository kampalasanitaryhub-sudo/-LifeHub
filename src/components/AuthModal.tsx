import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { LifeHubLogo } from './LifeHubLogo';
import { useWorkspace } from '../context/WorkspaceContext';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  authBusy: boolean;
  authError: string | null;
  authCanRetryRedirect: boolean;
  onClearError: () => void;
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithRedirect: () => Promise<void>;
  onSignInWithEmail: (email: string, password: string) => Promise<boolean>;
  onSignUpWithEmail: (email: string, password: string, displayName?: string) => Promise<boolean>;
  onSendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  authBusy,
  authError,
  authCanRetryRedirect,
  onClearError,
  onSignInWithGoogle,
  onSignInWithRedirect,
  onSignInWithEmail,
  onSignUpWithEmail,
  onSendPasswordReset,
  onClose,
}) => {
  const { t } = useWorkspace();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setLocalError(null);
      setResetNotice(null);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    }
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const displayedError = localError || authError;

  const handleTabChange = (next: 'login' | 'register') => {
    setMode(next);
    setLocalError(null);
    setResetNotice(null);
    onClearError();
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetNotice(null);
    onClearError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      const res = await onSendPasswordReset(trimmedEmail);
      if (res.ok) {
        setResetNotice(res.message);
      }
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      const ok = await onSignUpWithEmail(trimmedEmail, password, displayName);
      if (ok) onClose();
      return;
    }

    const ok = await onSignInWithEmail(trimmedEmail, password);
    if (ok) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-blue-900/60 bg-white dark:bg-[#081426] shadow-2xl"
      >
        {/* Branded Midnight Navy Wordmark Header */}
        <div className="relative bg-[#081426] px-6 pt-6 pb-5 text-white overflow-hidden border-b border-blue-900/50">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -end-12 h-44 w-44 rounded-full bg-[#2878FF]/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -start-12 h-44 w-44 rounded-full bg-[#7654E8]/25 blur-3xl"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="absolute end-4 top-4 z-20 rounded-xl p-2 text-[#AFC4E8] hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative z-10 space-y-3 pe-10">
            <LifeHubLogo variant="main" surface="dark" showTagline />
            <div>
              <h2 id="auth-modal-heading" className="font-display text-lg font-bold text-white">
                {mode === 'reset' ? 'Reset Password' : t.authWelcomeTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#AFC4E8]">
                {mode === 'reset'
                  ? 'Enter your account email and we will send you a password reset link.'
                  : t.authWelcomeSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Mode Tabs & Auth Actions */}
        <div className="p-5 sm:p-6 space-y-4">
          {mode !== 'reset' ? (
            <div
              role="tablist"
              aria-label={t.signIn}
              className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0D1E3A] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => handleTabChange('login')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#081426] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.signIn}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => handleTabChange('register')}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#081426] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.commonCreate}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleTabChange('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>Back to {t.signIn}</span>
            </button>
          )}

          {displayedError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200 space-y-2"
            >
              <p>{displayedError}</p>
              {authCanRetryRedirect && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignInWithRedirect}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
                >
                  {t.commonContinue}
                </button>
              )}
            </div>
          )}

          {resetNotice && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/35 p-3 text-xs text-emerald-800 dark:text-emerald-200"
            >
              {resetNotice}
            </div>
          )}

          {/* Email / Password / Reset Form */}
          <form onSubmit={(e) => void handleSubmitForm(e)} className="space-y-3" noValidate>
            {mode === 'register' && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-display-name"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8]"
                >
                  {t.profileEditName}
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-display-name"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name (optional)"
                    maxLength={80}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#0D1E3A] ps-9 pe-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2878FF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="auth-email-input"
                className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8]"
              >
                {t.helpFeedbackEmail}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="auth-email-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#0D1E3A] ps-9 pe-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2878FF] focus:outline-none"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password-input"
                    className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8]"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setLocalError(null);
                        setResetNotice(null);
                        onClearError();
                      }}
                      className="text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#0D1E3A] ps-9 pe-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2878FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8]"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#0D1E3A] ps-9 pe-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2878FF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/25 disabled:opacity-60 transition"
            >
              <span>
                {authBusy
                  ? t.commonLoading
                  : mode === 'reset'
                  ? 'Send Reset Link'
                  : mode === 'register'
                  ? t.commonCreate
                  : t.signIn}
              </span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </form>

          {mode !== 'reset' && (
            <>
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-blue-900/60" />
                <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  or
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-blue-900/60" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    await onSignInWithGoogle();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-[#2878FF]/40 bg-white dark:bg-[#102442] hover:border-[#2878FF] px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-white disabled:opacity-60 transition"
                >
                  <span>{authBusy ? t.commonLoading : t.authContinueGoogle}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl border border-slate-200 dark:border-blue-900/60 bg-slate-50 dark:bg-[#0D1E3A]/60 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] transition"
                >
                  {t.guestModeLabel}
                </button>
              </div>
            </>
          )}

          <div className="space-y-1.5 pt-1 text-[11px] text-slate-600 dark:text-[#AFC4E8] border-t border-slate-100 dark:border-blue-900/40">
            <div className="flex items-start gap-2">
              <Cloud className="h-3.5 w-3.5 text-[#2878FF] shrink-0 mt-0.5" />
              <span>{t.wsSyncStatusSynced}</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[#7654E8] shrink-0 mt-0.5" />
              <span>{t.toolPrivacyNote}</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span>{t.authGuestNote}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
