'use client';

import { useState } from 'react';

/** Onderlijnveld "E-mailadres · Inschrijven →" (5c-04) — voor band, footer en journal. */
export function Newsletter({ tone = 'band', source = 'footer' }: { tone?: 'band' | 'page'; source?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'err'>('idle');
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setState('err'); setMsg('Vul een geldig e-mailadres in'); return; }
    setState('busy');
    const res = await fetch('/api/newsletter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, source }) });
    if (res.ok) { setState('ok'); setMsg('Dank u. U ontvangt het volgende Seizoensbericht.'); }
    else { setState('err'); setMsg('Inschrijven lukte niet. Probeer het later opnieuw.'); }
  }

  const band = tone === 'band';
  if (state === 'ok') return <p className={`body-sm ${band ? 'text-band-muted' : 'text-fg2'}`}>{msg}</p>;

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <div className={`flex h-[52px] items-center gap-3 border-b ${band ? 'border-band-fg' : 'border-fg h-14'}`}>
        <label htmlFor={`nl-${source}`} className="sr-only">E-mailadres</label>
        <input
          id={`nl-${source}`}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="E-mailadres"
          aria-invalid={state === 'err'}
          className={`h-full flex-1 bg-transparent text-[16px] outline-none ${band ? 'placeholder:text-band-muted' : 'placeholder:text-muted'}`}
        />
        <button type="submit" disabled={state === 'busy'} className={`label whitespace-nowrap ${band ? 'text-band-accent' : ''} hover:opacity-70`}>
          {state === 'busy' ? 'Even geduld…' : 'Inschrijven →'}
        </button>
      </div>
      {state === 'err' && <p className="mt-2 text-[13px] text-error">{msg}</p>}
    </form>
  );
}
