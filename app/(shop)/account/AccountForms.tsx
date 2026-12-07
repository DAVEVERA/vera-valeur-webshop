'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/browser';

export function LoginForm() {
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'err'>('idle');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim();
    const sb = supabaseBrowser();
    if (!sb || !/^\S+@\S+\.\S+$/.test(email)) { setState('err'); return; }
    setState('busy');
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/account` } });
    setState(error ? 'err' : 'sent');
  }
  if (state === 'sent') return <p className="body-lg max-w-[520px] text-fg2">Wij hebben u een e-mail gestuurd met een link om in te loggen. U kunt dit venster sluiten.</p>;
  return (
    <form onSubmit={submit} noValidate className="flex max-w-[480px] flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="field-label">E-mailadres</span>
        <input name="email" type="email" autoComplete="email" className="field" aria-invalid={state === 'err'} />
      </label>
      {state === 'err' && <span className="text-[13px] text-error">Vul een geldig e-mailadres in, of probeer het later opnieuw.</span>}
      <button disabled={state === 'busy'} className="btn btn-primary self-start">{state === 'busy' ? 'Even geduld…' : 'Stuur inloglink'}</button>
      <p className="caption">Geen wachtwoord nodig. Met hetzelfde e-mailadres ziet u al uw bestellingen.</p>
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="u-link text-[13px]"
      onClick={async () => { await supabaseBrowser()?.auth.signOut(); router.refresh(); }}
    >
      Uitloggen
    </button>
  );
}
