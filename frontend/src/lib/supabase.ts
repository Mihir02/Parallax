import { SupabaseClient, createClient } from '@supabase/supabase-js';

/**
 * Cloud sync is opt-in via build-time env vars. Without them the app runs in
 * local mode exactly as before (Rust + SQLite), and all account/team UI shows
 * a "not configured" notice instead.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cloudConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = cloudConfigured
  ? createClient(url!, anonKey!)
  : null;

/** Narrowing helper: throws when cloud APIs are called unconfigured. */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Cloud sync is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    );
  }
  return supabase;
}
