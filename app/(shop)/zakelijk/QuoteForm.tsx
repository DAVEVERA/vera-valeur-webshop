'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';

const types = ['Botanische wand', 'Lobby & receptie', 'Hospitality', 'Seizoensabonnement', 'Etalage', 'Anders'];

function Line({ name, label, type = 'text', error, autoComplete, inputMode }: { name: string; label: string; type?: string; error?: boolean; autoComplete?: string; inputMode?: 'decimal' }) {
  return (
    <label className="flex flex-col">
      <span className="sr-only">{label}</span>
      <input name={name} type={type} placeholder={label} autoComplete={autoComplete} inputMode={inputMode} aria-invalid={error}
        className={`h-[52px] border-b bg-transparent text-[15px] outline-none placeholder:text-band-muted focus:border-band-fg ${error ? 'border-error' : 'border-band-muted'}`} />
    </label>
  );
}

export function QuoteForm() {
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'err'>('idle');
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const er = { company: !data.company?.trim(), name: !data.name?.trim(), email: !/^\S+@\S+\.\S+$/.test(data.email ?? ''), project_type: !data.project_type };
    setErrors(er);
    if (Object.values(er).some(Boolean)) { setState('err'); return; }
    setState('busy');
    const r = await fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    setState(r.ok ? 'ok' : 'err');
  }

  if (state === 'ok') {
    return (
      <div className="flex flex-col justify-center gap-4">
        <Icon name="check" size={28} />
        <p className="font-display text-[32px] leading-[1.1]">Dank u. Wij nemen binnen twee werkdagen persoonlijk contact op.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Line name="company" label="Bedrijfsnaam" autoComplete="organization" error={errors.company} />
      <Line name="name" label="Naam" autoComplete="name" error={errors.name} />
      <Line name="email" label="E-mailadres" type="email" autoComplete="email" error={errors.email} />
      <Line name="phone" label="Telefoon" type="tel" autoComplete="tel" />
      <label className="relative flex flex-col">
        <span className="sr-only">Type project</span>
        <select name="project_type" defaultValue="" aria-invalid={errors.project_type}
          className={`h-[52px] appearance-none border-b bg-transparent pr-8 text-[15px] outline-none invalid:text-band-muted ${errors.project_type ? 'border-error' : 'border-band-muted'}`} required>
          <option value="" disabled>Type project</option>
          {types.map((t) => <option key={t} value={t} className="text-black">{t}</option>)}
        </select>
        <Icon name="chevron" className="pointer-events-none absolute right-0 top-4 text-band-muted" />
      </label>
      <Line name="area_m2" label="Oppervlakte (m²)" inputMode="decimal" />
      <label className="sm:col-span-2">
        <span className="sr-only">Uw wensen</span>
        <textarea name="message" placeholder="Uw wensen" className="h-24 w-full resize-y border-b border-band-muted bg-transparent pt-4 text-[15px] outline-none placeholder:text-band-muted focus:border-band-fg" />
      </label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="flex flex-col items-start justify-between gap-4 pt-2 sm:col-span-2 sm:flex-row sm:items-center">
        <span className="text-[13px] text-error">{state === 'err' ? 'Vul de gemarkeerde velden in, of probeer het later opnieuw.' : ''}</span>
        <button type="submit" disabled={state === 'busy'} className="btn btn-band">{state === 'busy' ? 'Even geduld…' : 'Verstuur aanvraag'}</button>
      </div>
    </form>
  );
}
