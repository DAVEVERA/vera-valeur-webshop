import type { Metadata } from 'next';
import Link from 'next/link';
import { FooterCompact } from '@/components/Footer';
import { euro } from '@/lib/format';
import { supabaseSession } from '@/lib/supabase/server';
import { LoginForm, LogoutButton } from './AccountForms';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Account', robots: { index: false } };

type Order = { id: string; created_at: string; status: string; total: number; items: { name: string; quantity: number; description: string }[]; shipping_method: string };

const statusLabel: Record<string, string> = {
  open: 'Wacht op betaling', in_afwachting: 'Betaling in behandeling', betaald: 'Betaald · in voorbereiding',
  verzonden: 'Verzonden', afgerond: 'Afgerond', mislukt: 'Betaling mislukt', verlopen: 'Verlopen', geannuleerd: 'Geannuleerd',
};

export default async function Page() {
  const sb = supabaseSession();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  let orders: Order[] = [];
  if (sb && user) {
    const { data } = await sb.from('orders').select('id,created_at,status,total,items,shipping_method').not('status', 'in', '(open,verlopen)').order('created_at', { ascending: false });
    orders = (data as Order[]) ?? [];
  }

  return (
    <>
      <section className="wrap flex flex-col gap-10 pb-24 pt-16 md:pb-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="h1">Uw <i>account</i></h1>
          {user && <div className="flex items-center gap-6 text-[14px] text-muted"><span>{user.email}</span><LogoutButton /></div>}
        </div>
        {!sb ? (
          <p className="body-lg max-w-[560px] text-fg2">Inloggen is beschikbaar zodra Supabase is gekoppeld. Vragen over een bestelling? Mail naar <a className="u-link" href="mailto:atelier@veraetvaleur.nl">atelier@veraetvaleur.nl</a>.</p>
        ) : !user ? (
          <div className="grid gap-12 border-t border-outline pt-10 md:grid-cols-2">
            <div className="flex flex-col gap-4">
              <h2 className="h4">Inloggen</h2>
              <p className="body-sm max-w-[420px] text-fg2">Bekijk uw bestellingen en afspraken. U ontvangt een inloglink per e-mail.</p>
            </div>
            <LoginForm />
          </div>
        ) : (
          <div className="flex flex-col border-t border-outline">
            <h2 className="label py-6">Bestellingen</h2>
            {orders.length === 0 && (
              <div className="flex flex-col items-start gap-6 border-t border-line py-8">
                <p className="body-lg text-fg2">U heeft nog geen bestellingen.</p>
                <Link href="/collectie" className="btn btn-primary">Ontdek de collectie</Link>
              </div>
            )}
            {orders.map((o) => (
              <div key={o.id} className="grid gap-4 border-t border-line py-8 md:grid-cols-[200px_minmax(0,1fr)_auto] md:gap-8">
                <div className="flex flex-col gap-1">
                  <span className="label">{o.id.slice(0, 8).toUpperCase()}</span>
                  <span className="caption">{new Date(o.created_at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </div>
                <div className="flex flex-col gap-1">
                  {o.items.map((it, i) => <span key={i} className="font-display text-[22px] leading-tight">{it.name}{it.quantity > 1 ? ` × ${it.quantity}` : ''}</span>)}
                  <span className="text-[14px] text-accent">{statusLabel[o.status] ?? o.status}</span>
                </div>
                <span className="text-[17px] price">{euro(o.total)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <FooterCompact />
    </>
  );
}
