import React, { useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { KeyRound, LogIn, MailQuestion, ShieldCheck, UserPlus, X } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Mode = 'signin' | 'signup' | 'forgot' | 'mfa';

/** Email/password auth with TOTP step-up and password-reset entry point. */
export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    configured,
    loading,
    error,
    notice,
    awaitingEmailConfirmation,
    signIn,
    signUp,
    completeMfa,
    cancelMfa,
    resetPassword,
    clearError,
  } = useAuthStore();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  if (!isOpen) return null;

  const close = () => {
    if (mode === 'mfa') void cancelMfa();
    clearError();
    setMode('signin');
    setCode('');
    onClose();
  };

  const switchMode = (next: Mode) => {
    clearError();
    setCode('');
    setMode(next);
  };

  const submit = async () => {
    if (mode === 'forgot') {
      await resetPassword(email);
      return;
    }
    if (mode === 'mfa') {
      if (await completeMfa(code)) {
        setMode('signin');
        setCode('');
        onClose();
      }
      return;
    }
    if (mode === 'signin') {
      const result = await signIn(email, password);
      if (result === 'ok') close();
      else if (result === 'mfa') switchMode('mfa');
      return;
    }
    // signup: with confirmations disabled a session arrives immediately.
    const ok = await signUp(email, password);
    const awaiting = useAuthStore.getState().awaitingEmailConfirmation;
    if (ok && !awaiting) close();
  };

  const fieldClass =
    'w-full bg-surface-dim border border-outline-variant rounded px-sm py-[8px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary';
  const labelClass =
    'flex flex-col gap-1 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] font-bold';

  const titles: Record<Mode, string> = {
    signin: 'Sign in to Parallax',
    signup: 'Create your account',
    forgot: 'Reset your password',
    mfa: 'Two-factor authentication',
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={close}>
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-sm p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
            {titles[mode]}
          </h3>
          <button onClick={close} aria-label="Close" className="text-on-surface-variant hover:text-on-surface">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!configured ? (
          <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
            Cloud sync isn't configured for this build. Set{' '}
            <code className="font-mono text-on-surface">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono text-on-surface">VITE_SUPABASE_ANON_KEY</code>, rebuild,
            and accounts light up.
          </p>
        ) : awaitingEmailConfirmation ? (
          <p className="font-body-sm text-body-sm text-on-surface leading-relaxed">
            Almost there — check <span className="font-bold">{email}</span> for a confirmation
            link, then sign in here.
          </p>
        ) : mode === 'mfa' ? (
          <>
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              Enter the 6-digit code from your authenticator app.
            </p>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className={`${fieldClass} text-center tracking-[0.5em] font-bold text-base`}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && code.length === 6) void submit();
              }}
              placeholder="••••••"
              autoFocus
              aria-label="Authenticator code"
            />
            {error && (
              <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
                {error}
              </div>
            )}
            <button
              onClick={() => void submit()}
              disabled={loading || code.length !== 6}
              className="w-full py-2 rounded bg-primary text-on-primary font-bold font-label-md text-label-md hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              {loading ? 'Verifying…' : 'Verify'}
            </button>
            <button
              onClick={close}
              className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface"
            >
              Cancel and sign out
            </button>
          </>
        ) : (
          <>
            <label className={labelClass}>
              <span>Email</span>
              <input
                type="email"
                className={fieldClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoFocus
              />
            </label>

            {mode !== 'forgot' && (
              <label className={labelClass}>
                <span>Password</span>
                <input
                  type="password"
                  className={fieldClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : '••••••••'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void submit();
                  }}
                />
              </label>
            )}

            {error && (
              <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
                {error}
              </div>
            )}
            {notice && (
              <div className="font-body-sm text-body-sm text-primary bg-primary/10 border border-primary/30 p-2.5 rounded">
                {notice}
              </div>
            )}

            <button
              onClick={() => void submit()}
              disabled={loading || !email.trim() || (mode !== 'forgot' && !password)}
              className="w-full py-2 rounded bg-primary text-on-primary font-bold font-label-md text-label-md hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {mode === 'signin' ? (
                <LogIn className="w-4 h-4" />
              ) : mode === 'signup' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <MailQuestion className="w-4 h-4" />
              )}
              {loading
                ? 'Working…'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Email'}
            </button>

            <div className="flex flex-col gap-1 items-start">
              <button
                onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                className="font-label-md text-label-md text-primary hover:underline"
              >
                {mode === 'signin'
                  ? 'No account yet? Create one'
                  : 'Already have an account? Sign in'}
              </button>
              {mode === 'signin' && (
                <button
                  onClick={() => switchMode('forgot')}
                  className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" /> Forgot password?
                </button>
              )}
              {mode === 'forgot' && (
                <button
                  onClick={() => switchMode('signin')}
                  className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface"
                >
                  Back to sign in
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
