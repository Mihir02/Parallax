import React, { useState } from 'react';
import { TotpEnrollment, useAuthStore } from '../../stores/useAuthStore';
import { Copy, ShieldCheck, ShieldOff } from 'lucide-react';

/**
 * Account security: enable/disable TOTP two-factor auth. Enrollment shows the
 * QR (from Supabase) plus the raw secret, then verifies a first code.
 */
export const SecurityCard: React.FC = () => {
  const factors = useAuthStore((s) => s.factors);
  const error = useAuthStore((s) => s.error);
  const loading = useAuthStore((s) => s.loading);
  const enrollTotp = useAuthStore((s) => s.enrollTotp);
  const verifyTotpEnrollment = useAuthStore((s) => s.verifyTotpEnrollment);
  const unenrollTotp = useAuthStore((s) => s.unenrollTotp);

  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);

  const active = factors.find((f) => f.status === 'verified') ?? null;

  const begin = async () => {
    const e = await enrollTotp();
    if (e) setEnrollment(e);
  };

  const verify = async () => {
    if (!enrollment) return;
    if (await verifyTotpEnrollment(enrollment.factorId, code)) {
      setEnrollment(null);
      setCode('');
    }
  };

  return (
    <section className="flex flex-col gap-sm">
      <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
        Account security
      </h2>
      <div className="border border-outline-variant rounded-lg bg-surface-container p-md flex flex-col gap-sm">
        <div className="flex items-center gap-sm">
          {active ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <ShieldOff className="w-4 h-4 text-on-surface-variant shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <span className="font-label-md text-label-md font-bold text-on-surface block">
              Two-factor authentication (TOTP)
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {active
                ? 'On — sign-ins require a code from your authenticator app.'
                : 'Off — add an authenticator app for a second sign-in step.'}
            </span>
          </div>
          {active ? (
            <button
              onClick={() => {
                if (window.confirm('Turn off two-factor authentication?')) {
                  void unenrollTotp(active.id);
                }
              }}
              className="px-md py-[6px] rounded border border-outline-variant text-on-surface-variant hover:text-error hover:border-error/50 font-label-md text-label-md transition-colors"
            >
              Turn Off
            </button>
          ) : (
            !enrollment && (
              <button
                onClick={() => void begin()}
                className="px-md py-[6px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md font-bold transition-colors"
              >
                Enable 2FA
              </button>
            )
          )}
        </div>

        {enrollment && (
          <div className="flex flex-col sm:flex-row gap-md pt-sm border-t border-outline-variant items-start">
            {/* Supabase returns the QR as a data URI — render it as an image. */}
            <img
              src={enrollment.qrSvg}
              alt="Scan this QR with your authenticator app"
              className="w-36 h-36 shrink-0 bg-white rounded p-1 object-contain"
            />
            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Scan the QR with Google Authenticator, 1Password, Authy, etc — or enter the
                secret manually:
              </p>
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(enrollment.secret);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1200);
                }}
                title="Copy secret"
                className="font-mono text-[11px] text-on-surface bg-surface-dim border border-outline-variant rounded px-2 py-1 text-left break-all hover:border-primary flex items-center gap-2"
              >
                <Copy className="w-3 h-3 shrink-0 text-on-surface-variant" />
                {copied ? 'Copied!' : enrollment.secret}
              </button>
              <div className="flex items-center gap-sm flex-wrap">
                <input
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit code"
                  aria-label="First authenticator code"
                  className="w-36 bg-surface-dim border border-outline-variant rounded px-sm py-[6px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary text-center tracking-[0.3em] placeholder:tracking-normal"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && code.length === 6) void verify();
                  }}
                />
                <button
                  onClick={() => void verify()}
                  disabled={loading || code.length !== 6}
                  className="px-md py-[6px] rounded bg-primary text-on-primary font-bold font-label-md text-label-md hover:brightness-110 transition-all disabled:opacity-50"
                >
                  Verify & Enable
                </button>
                <button
                  onClick={() => {
                    // Discard the half-created factor so it doesn't linger.
                    void unenrollTotp(enrollment.factorId, true);
                    setEnrollment(null);
                    setCode('');
                  }}
                  className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Card-level so a failed enroll (before the QR exists) is visible too. */}
        {error && (
          <span className="font-mono text-xs text-error select-text">{error}</span>
        )}
      </div>
    </section>
  );
};
