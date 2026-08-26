import React, { useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { LogIn, UserPlus, X } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Email + password sign-in / sign-up against Supabase Auth. */
export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { configured, loading, error, awaitingEmailConfirmation, signIn, signUp, clearError } =
    useAuthStore();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const close = () => {
    clearError();
    onClose();
  };

  const submit = async () => {
    const ok = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
    // Sign-up with confirmations disabled yields a session immediately —
    // close just like a sign-in; otherwise stay open to show the email notice.
    const awaiting = useAuthStore.getState().awaitingEmailConfirmation;
    if (ok && (mode === 'signin' || !awaiting)) close();
  };

  const fieldClass =
    'w-full bg-surface-dim border border-outline-variant rounded px-sm py-[8px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary';

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={close}>
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-sm p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
            {mode === 'signin' ? 'Sign in to Parallax' : 'Create your account'}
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
        ) : (
          <>
            <label className="flex flex-col gap-1 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] font-bold">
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
            <label className="flex flex-col gap-1 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] font-bold">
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

            {error && (
              <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
                {error}
              </div>
            )}

            <button
              onClick={() => void submit()}
              disabled={loading || !email.trim() || !password}
              className="w-full py-2 rounded bg-primary text-on-primary font-bold font-label-md text-label-md hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {mode === 'signin' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {loading ? 'Working…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>

            <button
              onClick={() => {
                clearError();
                setMode(mode === 'signin' ? 'signup' : 'signin');
              }}
              className="font-label-md text-label-md text-primary hover:underline"
            >
              {mode === 'signin'
                ? "No account yet? Create one"
                : 'Already have an account? Sign in'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
