import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, hasSupabaseAdmin } from '../env';

let client: SupabaseClient | null = null;

/** Service-role client — uitsluitend server-side (orders, afspraken, aanvragen). */
export function supabaseAdmin(): SupabaseClient | null {
  if (!hasSupabaseAdmin()) return null;
  client ??= createClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false } });
  return client;
}
