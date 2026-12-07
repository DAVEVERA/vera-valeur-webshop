-- Vera & Valeur webshop — schema
-- Draai via `supabase db push` of plak in de SQL-editor.

create extension if not exists pgcrypto;

-- ───────── Catalogus ─────────
create table if not exists public.categories (
  slug text primary key,
  name text not null,
  tile text not null default 'stripe' check (tile in ('stripe','a','b')),
  image_caption text not null default '',
  image_url text,
  sort int not null default 0
);

create table if not exists public.products (
  id text primary key,
  slug text not null unique,
  name text not null,
  category text not null references public.categories(slug),
  material_label text not null,
  material_type text not null check (material_type in ('Zijde','Botanical','Glas','Keramiek','Travertin','Messing')),
  price int not null check (price >= 0),                 -- centen, incl. btw
  description text not null default '',
  details jsonb not null default '{}'::jsonb,            -- { materiaal, verzorging }
  height_cm int not null default 0,
  badge text check (badge in ('nieuw','gelimiteerd')),
  edition_size int,
  stock int not null default 0 check (stock >= 0),
  colors jsonb not null default '[]'::jsonb,             -- [{ name, hex }]
  stem_options jsonb,                                    -- [{ label, price, available }]
  pairs_with text[] not null default '{}',               -- slugs van vazen voor "Compleet met vaas"
  collection text,
  featured int not null default 0,
  image_caption text not null default '',
  images text[] not null default '{}',                   -- publieke URL's (Supabase Storage bucket "products")
  craft_title text,
  craft_body text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_category_idx on public.products(category);

create table if not exists public.journal_posts (
  slug text primary key,
  title text not null,                                   -- *cursief* toegestaan
  category text not null,
  read_minutes int,
  excerpt text not null default '',
  intro text not null default '',
  author text not null default 'Het atelier',
  cover_caption text not null default '',
  cover_url text,
  published_at date not null default current_date,
  featured boolean not null default false,
  body jsonb not null default '[]'::jsonb,               -- blokken: p | h | quote | images
  shop_slugs text[] not null default '{}',
  published boolean not null default true
);

-- ───────── Bestellingen ─────────
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'open'
    check (status in ('open','in_afwachting','betaald','verzonden','afgerond','mislukt','verlopen','geannuleerd')),
  email text not null,
  phone text,
  customer jsonb not null,                               -- naam + adres
  shipping_method text not null,
  items jsonb not null,
  subtotal int not null,
  shipping int not null,
  discount int not null default 0,
  total int not null,
  gift_wrap boolean not null default false,
  gift_message text,
  newsletter boolean not null default false,
  stripe_session_id text unique,
  stripe_payment_intent text,
  paid_at timestamptz,
  stock_decremented boolean not null default false
);
create index if not exists orders_email_idx on public.orders(lower(email));

-- ───────── Afspraken, aanvragen, nieuwsbrief ─────────
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  type text not null check (type in ('atelier','video','aan-huis')),
  date date not null,
  time text not null,
  name text not null,
  email text not null,
  message text,
  status text not null default 'bevestigd' check (status in ('bevestigd','geannuleerd','afgerond'))
);
-- één afspraak per tijdslot (geannuleerde tellen niet mee)
create unique index if not exists appointments_slot_uniq on public.appointments(date, time) where status <> 'geannuleerd';

create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  company text not null,
  name text not null,
  email text not null,
  phone text,
  project_type text not null,
  area_m2 numeric,
  message text,
  status text not null default 'nieuw' check (status in ('nieuw','in_behandeling','offerte','gewonnen','verloren'))
);

create table if not exists public.newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now(),
  source text
);

-- ───────── Voorraad afboeken na betaling (webhook) ─────────
create or replace function public.decrement_stock_for_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  it jsonb;
  done boolean;
begin
  select stock_decremented into done from orders where id = p_order_id for update;
  if done is null or done then return; end if;

  for it in select * from jsonb_array_elements((select items from orders where id = p_order_id)) loop
    update products set stock = greatest(stock - (it->>'quantity')::int, 0), updated_at = now()
      where slug = it->>'slug';
    if it->>'vase' is not null then
      update products set stock = greatest(stock - (it->>'quantity')::int, 0), updated_at = now()
        where slug = it->>'vase';
    end if;
  end loop;

  update orders set stock_decremented = true where id = p_order_id;
end;
$$;
revoke all on function public.decrement_stock_for_order(uuid) from public, anon, authenticated;

-- ───────── Row Level Security ─────────
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.journal_posts enable row level security;
alter table public.orders enable row level security;
alter table public.appointments enable row level security;
alter table public.quote_requests enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- Catalogus en journal: publiek leesbaar
drop policy if exists "categories leesbaar" on public.categories;
create policy "categories leesbaar" on public.categories for select using (true);
drop policy if exists "products leesbaar" on public.products;
create policy "products leesbaar" on public.products for select using (active);
drop policy if exists "journal leesbaar" on public.journal_posts;
create policy "journal leesbaar" on public.journal_posts for select using (published);

-- Klanten zien alleen hun eigen bestellingen (op e-mailadres van de ingelogde gebruiker)
drop policy if exists "eigen bestellingen" on public.orders;
create policy "eigen bestellingen" on public.orders for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

-- Schrijven gebeurt uitsluitend server-side met de service-role key (omzeilt RLS).

-- ───────── Opslag voor productfoto's ─────────
insert into storage.buckets (id, name, public) values ('products', 'products', true)
  on conflict (id) do nothing;
