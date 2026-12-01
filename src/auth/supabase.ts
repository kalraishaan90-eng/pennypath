import type { SupabaseClient } from '@supabase/supabase-js';
import { BACKEND_MODE } from '../storage/config';

const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
const supabaseUrl = meta.env?.VITE_SUPABASE_URL || '';
const supabaseAnonKey = meta.env?.VITE_SUPABASE_ANON_KEY || '';

/**
 * Local-first is the default. Even if Supabase keys happen to be present, no
 * client is created unless BACKEND_MODE === 'supabase', so a local-first build
 * cannot make an accidental auth or data request.
 *
 * Only the anon/public key is ever read here. The service-role key must never
 * reach client code.
 */
export const isSupabaseConfigured =
  BACKEND_MODE === 'supabase' && Boolean(supabaseUrl && supabaseAnonKey);

let clientPromise: Promise<SupabaseClient | null> | null = null;

/**
 * The Supabase SDK is ~60 kB of JavaScript. It is imported dynamically so a
 * local-first build never downloads or parses it on the critical path.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return Promise.resolve(null);

  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    );
  }

  return clientPromise;
}
