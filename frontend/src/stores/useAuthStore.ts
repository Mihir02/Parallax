import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { cloudConfigured, emailLinkArrival, supabase } from '../lib/supabase';

export interface TotpFactor {
  id: string;
  status: 'verified' | 'unverified';
  friendly_name?: string;
}

export interface TotpEnrollment {
  factorId: string;
  qrSvg: string;
  secret: string;
}

interface AuthState {
  /** Env vars present — account features are available at all. */
  configured: boolean;
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: string | null;
  /** Sign-up succeeded but Supabase wants email confirmation first. */
  awaitingEmailConfirmation: boolean;
  /** Password accepted, TOTP code still required. */
  mfaPending: boolean;
  /** The user arrived via a password-recovery email link. */
  recoveryMode: boolean;
  /** Info notice (e.g. "reset email sent"). */
  notice: string | null;
  /** Error carried in the URL hash by a failed email link (expired OTP etc). */
  linkError: string | null;
  clearLinkError: () => void;
  /** Arrived passwordless via an email link — offer to set a password once. */
  passwordSetupSuggested: boolean;
  dismissPasswordSetup: () => void;
  /** Verified TOTP factors on the account. */
  factors: TotpFactor[];
  init: () => void;
  signIn: (email: string, password: string) => Promise<'ok' | 'mfa' | 'error'>;
  completeMfa: (code: string) => Promise<boolean>;
  cancelMfa: () => Promise<void>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<boolean>;
  updatePassword: (newPassword: string) => Promise<boolean>;
  loadFactors: () => Promise<void>;
  enrollTotp: () => Promise<TotpEnrollment | null>;
  verifyTotpEnrollment: (factorId: string, code: string) => Promise<boolean>;
  unenrollTotp: (factorId: string, quiet?: boolean) => Promise<boolean>;
  clearError: () => void;
}

let initialized = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  configured: cloudConfigured,
  session: null,
  user: null,
  loading: false,
  error: null,
  awaitingEmailConfirmation: false,
  mfaPending: false,
  recoveryMode: false,
  notice: null,
  linkError: null,
  passwordSetupSuggested: false,
  factors: [],

  clearLinkError: () => set({ linkError: null }),
  dismissPasswordSetup: () => set({ passwordSetupSuggested: false }),

  init: () => {
    if (initialized || !supabase) return;
    initialized = true;

    // A failed email link (expired/used magic link, bad recovery link) lands
    // with the error in the URL hash. Surface it instead of ignoring it.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const description = hash.get('error_description');
    if (description) {
      const friendly =
        hash.get('error_code') === 'otp_expired'
          ? 'That sign-in link is no longer valid — links are single-use and expire quickly ' +
            '(email scanners can also consume them). Sign in with your password, or sign up ' +
            'with the invited email; any team invitation will be waiting for you.'
          : description.replace(/\+/g, ' ');
      set({ linkError: friendly });
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    void supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, user: data.session?.user ?? null });
      if (data.session) {
        void get().loadFactors();
        // A magic-link/signup/invite arrival is passwordless; offer to set one.
        if (emailLinkArrival) set({ passwordSetupSuggested: true });
      }
    });
    supabase.auth.onAuthStateChange((event, session) => {
      set({ session, user: session?.user ?? null });
      // Arriving through a reset-password email link.
      if (event === 'PASSWORD_RECOVERY') set({ recoveryMode: true });
      if (event === 'SIGNED_IN') {
        void get().loadFactors();
        // A magic-link/signup arrival is passwordless; offer to set one.
        if (emailLinkArrival) set({ passwordSetupSuggested: true });
      }
      if (event === 'SIGNED_OUT') set({ factors: [], mfaPending: false });
    });
  },

  signIn: async (email, password) => {
    if (!supabase) return 'error';
    set({ loading: true, error: null, notice: null });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      set({ loading: false, error: error.message });
      return 'error';
    }
    // With a verified TOTP factor the password session is aal1 — step up.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.nextLevel !== aal.currentLevel) {
      set({ loading: false, mfaPending: true });
      return 'mfa';
    }
    set({ loading: false });
    return 'ok';
  },

  completeMfa: async (code) => {
    if (!supabase) return false;
    set({ loading: true, error: null });
    try {
      const { data: factorData, error: listErr } = await supabase.auth.mfa.listFactors();
      if (listErr) throw listErr;
      const totp = factorData.totp.find((f) => f.status === 'verified');
      if (!totp) throw new Error('No authenticator is enrolled on this account.');
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: totp.id,
        code,
      });
      if (error) throw error;
      set({ loading: false, mfaPending: false });
      return true;
    } catch (err: any) {
      set({ loading: false, error: String(err?.message ?? err) });
      return false;
    }
  },

  // Abandoning the code prompt must not leave a half-authenticated session.
  cancelMfa: async () => {
    set({ mfaPending: false });
    await get().signOut();
  },

  signUp: async (email, password) => {
    if (!supabase) return false;
    set({ loading: true, error: null, awaitingEmailConfirmation: false, notice: null });
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      set({ loading: false, error: error.message });
      return false;
    }
    set({ loading: false, awaitingEmailConfirmation: !data.session });
    return true;
  },

  signOut: async () => {
    if (!supabase) return;
    // Local scope: sign out THIS browser only, not every device the account
    // is signed in on.
    await supabase.auth.signOut({ scope: 'local' });
    set({ session: null, user: null, factors: [], mfaPending: false });
  },

  resetPassword: async (email) => {
    if (!supabase) return false;
    set({ loading: true, error: null, notice: null });
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) {
      set({ loading: false, error: error.message });
      return false;
    }
    set({
      loading: false,
      notice: `Password reset email sent to ${email}. Open the link, then set a new password here.`,
    });
    return true;
  },

  updatePassword: async (newPassword) => {
    if (!supabase) return false;
    set({ loading: true, error: null });
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      set({ loading: false, error: error.message });
      return false;
    }
    set({
      loading: false,
      recoveryMode: false,
      passwordSetupSuggested: false,
      notice: 'Password updated.',
    });
    return true;
  },

  loadFactors: async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.mfa.listFactors();
    set({
      factors: (data?.totp ?? []).map((f) => ({
        id: f.id,
        status: f.status,
        friendly_name: f.friendly_name ?? undefined,
      })),
    });
  },

  enrollTotp: async () => {
    if (!supabase) return null;
    set({ error: null });
    // An abandoned enrollment (page closed before verifying) leaves an
    // unverified factor behind, and a later enroll with the same friendly
    // name is rejected — sweep those out first. Unverified factors only
    // appear in `all` (`totp` lists verified ones).
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const f of existing?.all ?? []) {
      if (f.factor_type === 'totp' && f.status !== 'verified') {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Authenticator ${new Date().toISOString().replace(/[:.]/g, '-')}`,
    });
    if (error || !data) {
      set({ error: error?.message ?? 'Could not start enrollment.' });
      return null;
    }
    return { factorId: data.id, qrSvg: data.totp.qr_code, secret: data.totp.secret };
  },

  verifyTotpEnrollment: async (factorId, code) => {
    if (!supabase) return false;
    set({ loading: true, error: null });
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) {
      set({ loading: false, error: error.message });
      return false;
    }
    await get().loadFactors();
    set({ loading: false, notice: 'Two-factor authentication is on.' });
    return true;
  },

  unenrollTotp: async (factorId, quiet = false) => {
    if (!supabase) return false;
    set({ error: null });
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) {
      if (!quiet) set({ error: error.message });
      return false;
    }
    await get().loadFactors();
    if (!quiet) set({ notice: 'Two-factor authentication is off.' });
    return true;
  },

  clearError: () => set({ error: null, awaitingEmailConfirmation: false, notice: null }),
}));
