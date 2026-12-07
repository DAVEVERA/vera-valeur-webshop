import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, hasSupabase } from '../env';

let client: SupabaseClient | null = null;

/** Anon client voor publieke catalogusdata (RLS: alleen lezen). */
export function supabasePublic(): SupabaseClient | null {
  if (!hasSupabase()) return null;
  client ??= createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false } });
  return client;
}
