import React, { useState } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { KeyRound } from 'lucide-react';

/**
 * Password-setting dialog for two email-link arrivals:
 * - recovery link (PASSWORD_RECOVERY): must set a new password, no skip;
 * - magic-link / invite sign-in: the account is passwordless, offer to set
 *   one now — skippable, they can always use "Forgot password?" later.
 */
export const ResetPasswordModal: React.FC = () => {
  const recoveryMode = useAuthStore((s) => s.recoveryMode);
  const passwordSetupSuggested = useAuthStore((s) => s.passwordSetupSuggested);
  const dismissPasswordSetup = useAuthStore((s) => s.dismissPasswordSetup);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const updatePassword = useAuthStore((s) => s.updatePassword);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [mismatch, setMismatch] = useState(false);

  const welcome = !recoveryMode && passwordSetupSuggested;
  if (!recoveryMode && !welcome) return null;

  const submit = async () => {
    if (password !== confirm) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    await updatePassword(password);
  };

  const fieldClass =
    'w-full bg-surface-dim border border-outline-variant rounded px-sm py-[8px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary';

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-sm p-5 flex flex-col gap-4 shadow-2xl">
        <h3 className="font-headline-md text-headline-md font-bold text-on-surface flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-primary" />
          {welcome ? 'Set a password' : 'Set a new password'}
        </h3>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {welcome
            ? "You signed in through an email link, so your account has no password yet. Set one now to sign in normally next time — or skip and use email links."
            : 'You followed a password-reset link — choose a new password to finish.'}
        </p>

        <input
          type="password"
          className={fieldClass}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password (min 6 characters)"
          autoFocus
          aria-label="New password"
        />
        <input
          type="password"
          className={fieldClass}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat new password"
          aria-label="Repeat new password"
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit();
          }}
        />

        {(mismatch || error) && (
          <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
            {mismatch ? 'Passwords do not match.' : error}
          </div>
        )}

        <button
          onClick={() => void submit()}
          disabled={loading || password.length < 6}
          className="w-full py-2 rounded bg-primary text-on-primary font-bold font-label-md text-label-md hover:brightness-110 transition-all disabled:opacity-50"
        >
          {loading ? 'Saving…' : welcome ? 'Set Password' : 'Save New Password'}
        </button>

        {welcome && (
          <button
            onClick={dismissPasswordSetup}
            className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface"
          >
            Skip for now
          </button>
        )}
      </div>
    </div>
  );
};
