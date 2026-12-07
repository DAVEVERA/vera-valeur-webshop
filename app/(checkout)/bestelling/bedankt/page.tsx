import type { Metadata } from 'next';
import Link from 'next/link';
import { euro } from '@/lib/format';
import { stripe } from '@/lib/stripe';
import { ClearCart } from './ClearCart';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dank u', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: { session_id?: string } }) {
  const s = stripe();
  let session = null;
  if (s && searchParams.session_id?.startsWith('cs_')) {
    session = await s.checkout.sessions.retrieve(searchParams.session_id, { expand: ['line_items'] }).catch(() => null);
  }
  const paid = session?.payment_status === 'paid';
  const ref = session?.metadata?.order_id?.slice(0, 8).toUpperCase();

  return (
    <div className="wrap flex flex-col items-center gap-8 py-24 text-center md:py-32">
      {session && <ClearCart />}
      <div className="brandline">{paid ? 'Bestelling ontvangen' : 'Bestelling in behandeling'}</div>
      <h1 className="display max-w-[900px]">Dank u{session?.customer_details?.name ? `, ${session.customer_details.name.split(' ')[0]}` : ''}. <i>Bloei die blijft</i>.</h1>
      <p className="body-lg max-w-[560px] text-fg2 text-pretty">
        {paid
          ? `Wij bevestigen uw bestelling${ref ? ` ${ref}` : ''} per e-mail${session?.customer_details?.email ? ` aan ${session.customer_details.email}` : ''}. Uw stukken worden in het atelier met zorg verpakt in onze signatuurdoos.`
          : 'Zodra uw betaling is bevestigd, ontvangt u van ons een e-mail. Dit duurt meestal enkele minuten.'}
      </p>
      {session?.line_items?.data.length ? (
        <div className="mt-4 w-full max-w-[560px] bg-surface p-8 text-left">
          <div className="label mb-5">Uw bestelling</div>
          <div className="flex flex-col gap-3 text-[15px]">
            {session.line_items.data.map((li) => (
              <div key={li.id} className="flex justify-between gap-6"><span>{li.description}{(li.quantity ?? 1) > 1 ? ` × ${li.quantity}` : ''}</span><span className="price">{euro(li.amount_total)}</span></div>
            ))}
            {session.shipping_cost && <div className="flex justify-between"><span>Bezorging</span><span>{session.shipping_cost.amount_total ? euro(session.shipping_cost.amount_total) : 'Kosteloos'}</span></div>}
          </div>
          <div className="mt-5 flex items-baseline justify-between border-t border-outline pt-5">
            <span className="font-display text-[28px]">Totaal</span><span className="text-[22px] price">{euro(session.amount_total ?? 0)}</span>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3 pt-4">
        <Link href="/collectie" className="btn btn-primary">Verder winkelen</Link>
        <Link href="/atelier" className="btn btn-secondary">Atelier op afspraak</Link>
      </div>
    </div>
  );
}
