'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import { APPOINTMENT_TYPES, type AppointmentType, isOpenDay, SLOTS } from '@/lib/appointments';
import { dateLong, isoDate, monthName } from '@/lib/format';

const WEEKDAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

export function Booking() {
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [type, setType] = useState<AppointmentType>('atelier');
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [taken, setTaken] = useState<Record<string, string[]>>({});
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'err'>('idle');
  const [msg, setMsg] = useState('');
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const from = isoDate(month);
    const to = isoDate(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    fetch(`/api/appointments?van=${from}&tot=${to}`).then((r) => r.json()).then((j) => setTaken((t) => ({ ...t, ...j.taken }))).catch(() => {});
  }, [month]);

  const bookable = (d: Date) => d > today && isOpenDay(d);

  // eerste beschikbare dag voorselecteren
  useEffect(() => {
    if (date) return;
    const d = new Date(today);
    for (let i = 0; i < 30; i++) { d.setDate(d.getDate() + 1); if (bookable(d)) { setDate(new Date(d)); break; } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cells = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first); start.setDate(1 - offset);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const n = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: n }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [month]);

  const takenToday = date ? taken[isoDate(date)] ?? [] : [];
  const canPrev = month > new Date(today.getFullYear(), today.getMonth(), 1);
  const t = APPOINTMENT_TYPES.find((x) => x.id === type)!;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    const email = String(fd.get('email') ?? '').trim();
    const er = { name: !name, email: !/^\S+@\S+\.\S+$/.test(email), date: !date, time: !time };
    setErrors(er);
    if (Object.values(er).some(Boolean)) { setState('err'); setMsg('Vul de gemarkeerde velden in en kies een datum en tijd.'); return; }
    setState('busy');
    const r = await fetch('/api/appointments', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type, date: isoDate(date!), time, name, email, message: String(fd.get('message') ?? '') }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setState('ok'); return; }
    setState('err'); setMsg(j.message ?? 'De afspraak kon niet worden vastgelegd.');
    if (r.status === 409 && date && time) setTaken((x) => ({ ...x, [isoDate(date)]: [...(x[isoDate(date)] ?? []), time] }));
  }

  if (state === 'ok') {
    return (
      <div className="flex flex-col gap-6 bg-surface p-8 md:p-12">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--btn-bg)] text-[var(--btn-fg)]"><Icon name="check" /></span>
        <h2 className="h4">Uw afspraak staat <i>genoteerd</i></h2>
        <p className="body-lg text-fg2">{date && dateLong(date)} · {time} · {t.label}. U ontvangt een bevestiging per e-mail. Tot dan in het atelier.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-9 bg-surface p-6 sm:p-8 md:p-12">
      <fieldset className="flex flex-col gap-[14px]">
        <legend className="label mb-[14px]">1 · Soort afspraak</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {APPOINTMENT_TYPES.map((a) => (
            <button key={a.id} type="button" aria-pressed={type === a.id} onClick={() => setType(a.id)}
              className={`flex flex-col gap-[6px] border p-[18px] text-left transition-colors ${type === a.id ? 'border-outline bg-bg' : 'border-line hover:border-outline'}`}>
              <span className="font-display text-[22px] leading-tight">{a.name}</span>
              <span className="text-[13px] text-muted">{a.note}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <fieldset className="flex flex-col gap-[14px]">
          <div className="flex items-center justify-between">
            <legend className={`label ${errors.date ? 'text-error' : ''}`}>2 · Datum</legend>
            <span className="flex items-center gap-3 text-[14px]">
              <button type="button" aria-label="Vorige maand" disabled={!canPrev} className="disabled:opacity-30" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="prev" size={16} /></button>
              <span className="min-w-[80px] text-center capitalize">{monthName(month.getMonth())}</span>
              <button type="button" aria-label="Volgende maand" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="next" size={16} /></button>
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[13px]" role="grid">
            {WEEKDAYS.map((w) => <span key={w} className="py-[6px] text-muted">{w}</span>)}
            {cells.map((d) => {
              const inMonth = d.getMonth() === month.getMonth();
              const ok = inMonth && bookable(d);
              const full = ok && (taken[isoDate(d)]?.length ?? 0) >= SLOTS.length;
              const on = date && isoDate(d) === isoDate(date);
              return (
                <button key={d.toISOString()} type="button" disabled={!ok || full}
                  onClick={() => { setDate(d); setTime(null); }}
                  aria-pressed={Boolean(on)}
                  aria-label={dateLong(d)}
                  className={`py-[10px] ${!inMonth ? 'invisible' : ''} ${on ? 'bg-[var(--btn-bg)] text-[var(--btn-fg)]' : ok && !full ? 'border border-line hover:border-outline' : 'text-muted'} ${full ? 'line-through' : ''}`}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-[14px]">
          <legend className={`label mb-[14px] ${errors.time ? 'text-error' : ''}`}>3 · Tijd</legend>
          <div className="grid grid-cols-2 gap-2 text-[14px]">
            {SLOTS.map((s) => {
              const busy = takenToday.includes(s);
              return (
                <button key={s} type="button" disabled={busy || !date} aria-pressed={time === s} onClick={() => setTime(s)}
                  className={`h-11 ${time === s ? 'bg-[var(--btn-bg)] text-[var(--btn-fg)]' : 'border border-line hover:border-outline'} ${busy ? 'text-muted line-through hover:border-line' : ''} disabled:cursor-default`}>
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sr-only" htmlFor="b-name">Naam</label>
        <input id="b-name" name="name" className="field" placeholder="Naam" autoComplete="name" aria-invalid={errors.name} />
        <label className="sr-only" htmlFor="b-email">E-mailadres</label>
        <input id="b-email" name="email" type="email" className="field" placeholder="E-mailadres" autoComplete="email" aria-invalid={errors.email} />
        <label className="sr-only" htmlFor="b-msg">Waar kunnen wij u mee helpen?</label>
        <textarea id="b-msg" name="message" className="field sm:col-span-2" placeholder="Waar kunnen wij u mee helpen?" />
      </div>

      {state === 'err' && <p role="alert" className="-mt-4 text-[14px] text-error">{msg}</p>}

      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <span className="text-[14px] text-fg2">{date ? dateLong(date) : 'Kies een datum'}{time ? ` · ${time}` : ''} · {t.label}</span>
        <button type="submit" disabled={state === 'busy'} className="btn btn-primary">{state === 'busy' ? 'Even geduld…' : 'Bevestig afspraak'}</button>
      </div>
    </form>
  );
}
