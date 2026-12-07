import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { env, hasSupabase } from '../env';

/** Client met de sessie van de bezoeker (account, eigen bestellingen). */
export function supabaseSession() {
  if (!hasSupabase()) return null;
  const store = cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* vanuit een Server Component — middleware ververst de sessie */
        }
      },
    },
  });
}
