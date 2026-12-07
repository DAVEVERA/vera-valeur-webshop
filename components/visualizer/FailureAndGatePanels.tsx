'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';

/**
 * 1. not_a_room: vriendelijk verzoek om een interieurfoto met korte richtlijnen.
 */
export function NotARoomPanel({ onPickNewPhoto }: { onPickNewPhoto: () => void }) {
  return (
    <div role="alert" className="border border-frame bg-surface p-6">
      <span className="label text-accent">Geen ruimte herkend</span>
      <h3 className="h5 mt-2 text-fg">Kies een foto van een interieur</h3>
      <p className="body-sm mt-3 text-fg2">
        Op deze foto herkennen we geen tafel, dressoir of kamer. Voor een realistisch resultaat werkt
        een rustige foto van uw ruimte het best:
      </p>
      <ul className="mt-4 flex flex-col gap-2 text-[14px] text-fg2">
        <li className="flex items-center gap-2.5">
          <Icon name="check" size={16} className="text-accent" />
          <span>Fotografeer op ooghoogte met de tafel of het dressoir volledig in beeld</span>
        </li>
        <li className="flex items-center gap-2.5">
          <Icon name="check" size={16} className="text-accent" />
          <span>Laat voldoende ruimte boven het oppervlak voor een vaas of boeket</span>
        </li>
        <li className="flex items-center gap-2.5">
          <Icon name="check" size={16} className="text-accent" />
          <span>Gebruik bij voorkeur natuurlijk daglicht</span>
        </li>
      </ul>
      <div className="mt-6">
        <button type="button" onClick={onPickNewPhoto} className="btn btn-primary btn-md">
          Andere foto kiezen
        </button>
      </div>
    </div>
  );
}

/**
 * 2. low_light: daglichttip + knop om toch door te gaan.
 */
export function LowLightPanel({
  onProceedAnyway,
  onPickNewPhoto,
}: {
  onProceedAnyway: () => void;
  onPickNewPhoto: () => void;
}) {
  return (
    <div role="status" className="border border-frame bg-surface p-6">
      <span className="label text-accent">Weinig licht gedetecteerd</span>
      <h3 className="h5 mt-2 text-fg">Tip: fotografeer bij daglicht</h3>
      <p className="body-sm mt-3 text-fg2">
        Deze foto is vrij donker. Bij daglicht komen de zijden tinten, schaduwen en glans van glas
        en keramiek het natuurgetrouwst over. U kunt direct een lichtere foto kiezen of toch
        doorgaan met deze foto.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={onProceedAnyway} className="btn btn-primary btn-md">
          Toch doorgaan
        </button>
        <button type="button" onClick={onPickNewPhoto} className="btn btn-secondary btn-md">
          Andere foto kiezen
        </button>
      </div>
    </div>
  );
}

/**
 * 3. person: subtiele geruststelling (pixel lock beschermt gezichten), render gaat gewoon door.
 */
export function PersonReassuranceNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 border border-line bg-surface px-4 py-3 text-[13px] text-fg2"
    >
      <Icon name="lock" size={16} className="mt-0.5 text-accent" />
      <span>
        Persoon in beeld herkend: gezichten en alles buiten het plaatsingsvlak blijven onaangeroerd
        (pixel lock). Uw voorbeeld wordt gewoon gemaakt.
      </span>
    </div>
  );
}

/**
 * 4. 2e render van de dag: e-mailadres vragen vóór start van de tweede render (POST /api/visualizer/lead).
 */
export function EmailGatePanel({
  initialEmail = '',
  submitting,
  error,
  onSubmitEmail,
  onCancel,
}: {
  initialEmail?: string;
  submitting: boolean;
  error: string | null;
  onSubmitEmail: (email: string) => void;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [localErr, setLocalErr] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setLocalErr('Vul een geldig e-mailadres in.');
      return;
    }
    setLocalErr(null);
    onSubmitEmail(cleaned);
  };

  return (
    <div role="region" aria-label="E-mailadres voor tweede voorbeeld" className="border border-outline bg-surface p-6">
      <span className="label text-accent">Tweede voorbeeld vandaag</span>
      <h3 className="h5 mt-2 text-fg">Nog een stuk proberen in uw ruimte?</h3>
      <p className="body-sm mt-2 text-fg2">
        Laat uw e-mailadres achter voor uw tweede voorbeeld van vandaag. Wij sturen geen spam — u
        ontvangt alleen uw overzicht als u dat wenst.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="visualizer-gate-email" className="sr-only">
          E-mailadres
        </label>
        <input
          id="visualizer-gate-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="naam@voorbeeld.nl"
          aria-invalid={Boolean(localErr || error)}
          className="field bg-bg sm:flex-1"
        />
        <button type="submit" disabled={submitting} className="btn btn-primary btn-md shrink-0">
          {submitting ? 'Bezig…' : 'Doorgaan met voorbeeld'}
        </button>
      </form>
      {(localErr || error) && (
        <p role="alert" className="mt-2 text-[13px] text-error">
          {localErr || error}
        </p>
      )}
      <div className="mt-4">
        <button type="button" onClick={onCancel} className="text-link text-muted">
          Annuleren
        </button>
      </div>
    </div>
  );
}

/**
 * 5. 5xx / timeout: vriendelijk wachtrijbericht + e-mailveld zodat de render achteraf gemaild kan worden.
 */
export function QueueFallbackPanel({
  jobId,
  message,
  onRetry,
}: {
  jobId?: string | null;
  message?: string | null;
  onRetry: () => void;
}) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErr('Vul een geldig e-mailadres in.');
      return;
    }
    setErr(null);
    setState('sending');
    try {
      const res = await fetch('/api/visualizer/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleaned,
          context: 'queue_fallback',
          job_id: jobId ?? undefined,
        }),
      });
      if (!res.ok) throw new Error('Kon e-mailadres niet opslaan');
      setState('sent');
    } catch {
      setState('error');
      setErr('Het opslaan lukte even niet. Probeer het zo opnieuw.');
    }
  };

  return (
    <div role="alert" className="border border-frame bg-surface p-6">
      <span className="label text-accent">Even geduld</span>
      <h3 className="h5 mt-2 text-fg">Het is druk in ons digitale atelier</h3>
      <p className="body-sm mt-2 text-fg2">
        {message ||
          'Het genereren duurt iets langer dan gebruikelijk. Laat uw e-mailadres achter, dan sturen wij het voorbeeld zodra het gereed is.'}
      </p>

      {state === 'sent' ? (
        <div className="mt-5 flex items-center gap-3 border border-line bg-bg px-4 py-3 text-[14px] text-fg">
          <Icon name="check" size={18} className="text-accent" />
          <span>Genoteerd. Zodra uw voorbeeld gereed is, sturen we het naar {email}.</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="visualizer-queue-email" className="sr-only">
            E-mailadres voor nazending
          </label>
          <input
            id="visualizer-queue-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="naam@voorbeeld.nl"
            className="field bg-bg sm:flex-1"
          />
          <button
            type="submit"
            disabled={state === 'sending'}
            className="btn btn-primary btn-md shrink-0"
          >
            {state === 'sending' ? 'Opslaan…' : 'Stuur mij het voorbeeld'}
          </button>
        </form>
      )}
      {err && <p className="mt-2 text-[13px] text-error">{err}</p>}

      <div className="mt-5">
        <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm min-h-[44px]">
          Opnieuw proberen
        </button>
      </div>
    </div>
  );
}
