# Vera & Valeur — webshop

Next.js 14 (App Router) · TypeScript · Tailwind · Supabase · Stripe. Gebouwd naar het Claude Design-moodboard (licht: Poudre & Prune, donker: Aubergine & Champagne).

## Starten

```bash
npm install
cp .env.example .env.local   # sleutels invullen (zie hieronder)
npm run dev                  # http://localhost:3000
```

Zonder sleutels draait de site al volledig op de startcatalogus in `lib/seed.ts`. Alleen betalen is dan uitgeschakeld en formulieren schrijven nog niets weg.

## Supabase

1. Maak een project aan en vul `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` en `SUPABASE_SERVICE_ROLE_KEY` in.
2. Draai `supabase/migrations/20261017000000_webshop.sql`, daarna `supabase/seed.sql` (SQL-editor of `supabase db push`).
3. Productfoto's: upload ze naar de bucket `products` en zet de publieke URL's in `products.images`. Zonder foto toont de site de gestreepte placeholders uit het ontwerp.
4. Auth → URL Configuration: zet `<site-url>/auth/callback` bij de Redirect URLs (voor inloggen via magic link).

Tabellen: `categories`, `products`, `journal_posts`, `orders`, `appointments`, `quote_requests`, `newsletter_subscribers`. Beheer gaat via het Supabase-dashboard. Je kunt de catalogus aanpassen in `lib/seed.ts` en daarna `npm run seed:sql` draaien.

## Stripe

1. Vul `STRIPE_SECRET_KEY` in en zet iDEAL, Bancontact, Klarna en kaarten aan in het dashboard (Payment methods).
2. Webhook: `<site-url>/api/stripe/webhook` met de events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` en `checkout.session.expired`. Zet het signing secret in `STRIPE_WEBHOOK_SECRET`.
   Lokaal: `stripe listen --forward-to localhost:3000/api/stripe/webhook`
3. Kortingscodes en cadeaukaarten maak je in Stripe aan als Promotion codes. Klanten vullen ze in bij het afrekenen.

Prijzen worden altijd op de server opnieuw berekend. Na betaling zet de webhook de bestelling op `betaald` en boekt de voorraad eenmalig af (`decrement_stock_for_order`).

## Pagina's

| Route | Ontwerp |
|---|---|
| `/` | 3c Homepage |
| `/collectie`, `/collectie/[categorie]` | 3e Productoverzicht (filters, sortering, meer laden) |
| `/product/[slug]` | 3i Productpagina (kleur, stelen, vaas, aantal) |
| `/winkelmand` | 3k Winkelmand (geschenkverpakking, boodschap) |
| `/afrekenen` → Stripe → `/bestelling/bedankt` | 3m Afrekenen (3 stappen) |
| `/over-ons` | 3g Over ons |
| `/atelier` | 3u Atelier op afspraak (kalender, bezette tijdsloten) |
| `/zakelijk` | 3o Zakelijk (offerteaanvraag) |
| `/journal`, `/journal/[slug]` | 3q / 3s Journal |
| `/verlanglijst`, `/zoeken`, `/account`, `/service/*` | aanvullend |

Het thema volgt het systeem en is te wisselen via de knop "Donkere modus" in de footer. Alle kleuren staan als tokens in `app/globals.css`.

## Nog doen vóór livegang

- Echte foto's uploaden, adres en telefoonnummer invullen (nu `Keizersgracht 000`, `+31 20 000 00 00`).
- Voorwaarden en privacy (`/service/voorwaarden`, `/service/privacy`) laten controleren. Deze pagina's zijn gemarkeerd als concept.
- Transactionele e-mails (orderbevestiging, afspraakbevestiging): Stripe-ontvangstbewijzen aanzetten, of Supabase Edge Function / Resend koppelen.
- Deploy: Vercel, met de env-variabelen uit `.env.example`.
