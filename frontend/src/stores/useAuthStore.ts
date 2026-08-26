import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { cloudConfigured, supabase } from '../lib/supabase';

interface AuthState {
  /** Env vars present — account features are available at all. */
  configured: boolean;
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: string | null;
  /** Sign-up succeeded but Supabase wants email confirmation first. */
  awaitingEmailConfirmation: boolean;
  init: () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

let initialized = false;

export const useAuthStore = create<AuthState>((set) => ({
  configured: cloudConfigured,
  session: null,
  user: null,
  loading: false,
  error: null,
  awaitingEmailConfirmation: false,

  init: () => {
    if (initialized || !supabase) return;
    initialized = true;
    void supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, user: data.session?.user ?? null });
    });
    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, user: session?.user ?? null });
    });
  },

  signIn: async (email, password) => {
    if (!supabase) return false;
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    set({ loading: false, error: error?.message ?? null });
    return !error;
  },

  signUp: async (email, password) => {
    if (!supabase) return false;
    set({ loading: true, error: null, awaitingEmailConfirmation: false });
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      set({ loading: false, error: error.message });
      return false;
    }
    // Without a session, the project requires email confirmation.
    set({ loading: false, awaitingEmailConfirmation: !data.session });
    return true;
  },

  signOut: async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    set({ session: null, user: null });
  },

  clearError: () => set({ error: null, awaitingEmailConfirmation: false }),
}));
