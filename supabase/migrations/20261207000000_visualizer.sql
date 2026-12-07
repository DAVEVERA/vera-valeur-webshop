-- Vera & Valeur Interieur Visualizer — schema, atomic monthly cap, RLS & private storage
-- Run via `supabase db push` or in the Supabase SQL Editor.

create extension if not exists pgcrypto;

-- ───────── 1. Uploaded room photos (24h TTL, EXIF stripped before upload) ─────────
create table if not exists public.visualizer_photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  width int not null check (width > 0 and width <= 4096),
  height int not null check (height > 0 and height <= 4096),
  content_type text not null check (content_type in ('image/jpeg', 'image/png')),
  byte_size int not null check (byte_size > 0 and byte_size <= 12582912),
  visitor_id text,
  ip_hash text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  deleted_at timestamptz
);

create index if not exists visualizer_photos_expires_idx
  on public.visualizer_photos (expires_at)
  where deleted_at is null;

create index if not exists visualizer_photos_visitor_idx
  on public.visualizer_photos (visitor_id, created_at desc)
  where visitor_id is not null;

-- ───────── 2. Visualizer jobs (idempotency, 24h cache, 30d opt-in share) ─────────
create table if not exists public.visualizer_jobs (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.visualizer_photos(id) on delete cascade,
  idempotency_key text unique,
  cache_key text,
  skus text[] not null check (cardinality(skus) >= 1 and cardinality(skus) <= 4),
  quality text not null default '1K' check (quality in ('1K', '2K')),
  state text not null default 'queued'
    check (state in ('queued', 'analysing', 'awaiting_choice', 'detecting', 'rendering', 'done', 'failed')),
  progress int not null default 0 check (progress >= 0 and progress <= 100),
  status_label text not null default 'In wachtrij',
  surface_id text,
  anchor jsonb,
  scene_json jsonb,
  masks_json jsonb,
  trace_json jsonb not null default '[]'::jsonb,
  result_storage_path text,
  error_code text,
  error_message text,
  visitor_id text,
  ip_hash text,
  email text,
  share_opt_in boolean not null default false,
  share_expires_at timestamptz,
  delete_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint visualizer_jobs_share_consistency
    check ((not share_opt_in) or (share_expires_at is not null and delete_token is not null))
);

create index if not exists visualizer_jobs_photo_id_idx
  on public.visualizer_jobs (photo_id);

create index if not exists visualizer_jobs_cache_lookup_idx
  on public.visualizer_jobs (cache_key, created_at desc)
  where state = 'done' and cache_key is not null;

create index if not exists visualizer_jobs_visitor_day_idx
  on public.visualizer_jobs (visitor_id, created_at desc)
  where visitor_id is not null;

create index if not exists visualizer_jobs_ip_day_idx
  on public.visualizer_jobs (ip_hash, created_at desc)
  where ip_hash is not null;

create index if not exists visualizer_jobs_expires_idx
  on public.visualizer_jobs (expires_at)
  where share_opt_in = false;

create index if not exists visualizer_jobs_share_expires_idx
  on public.visualizer_jobs (share_expires_at)
  where share_opt_in = true;

-- ───────── 3. Monthly render budget counter (hard cap at 160 renders/month) ─────────
create table if not exists public.visualizer_monthly_usage (
  month_key text primary key check (month_key ~ '^[0-9]{4}-[0-9]{2}$'),
  render_count int not null default 0 check (render_count >= 0),
  monthly_limit int not null default 160 check (monthly_limit > 0),
  updated_at timestamptz not null default now()
);

create or replace function public.increment_visualizer_monthly_usage(
  p_month_key text,
  p_limit int default 160
)
returns table (
  allowed boolean,
  monthly_count int,
  monthly_limit int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_limit int;
begin
  -- Ensure row exists for this month
  insert into public.visualizer_monthly_usage (month_key, render_count, monthly_limit)
  values (p_month_key, 0, p_limit)
  on conflict (month_key) do nothing;

  -- Lock row for atomic check-and-increment
  select u.render_count, u.monthly_limit
    into v_count, v_limit
  from public.visualizer_monthly_usage u
  where u.month_key = p_month_key
  for update;

  if v_count >= v_limit then
    return query select false, v_count, v_limit;
    return;
  end if;

  update public.visualizer_monthly_usage
     set render_count = render_count + 1,
         updated_at = now()
   where month_key = p_month_key
  returning render_count, visualizer_monthly_usage.monthly_limit
       into v_count, v_limit;

  return query select true, v_count, v_limit;
end;
$$;

revoke all on function public.increment_visualizer_monthly_usage(text, int)
  from public, anon, authenticated;

-- ───────── 4. Email leads (2nd render gate & 5xx fallback queue) ─────────
create table if not exists public.visualizer_email_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  visitor_id text,
  job_id uuid references public.visualizer_jobs(id) on delete set null,
  reason text not null default 'second_render'
    check (reason in ('second_render', 'fallback_queue', 'share', 'marketing')),
  created_at timestamptz not null default now()
);

create index if not exists visualizer_email_leads_email_idx
  on public.visualizer_email_leads (lower(email));

create index if not exists visualizer_email_leads_job_id_idx
  on public.visualizer_email_leads (job_id)
  where job_id is not null;

-- ───────── 5. Auto-update updated_at trigger ─────────
create or replace function public.visualizer_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_visualizer_jobs_updated_at on public.visualizer_jobs;
create trigger trg_visualizer_jobs_updated_at
  before update on public.visualizer_jobs
  for each row
  execute function public.visualizer_set_updated_at();

-- ───────── 6. Row Level Security (strict server-side service_role only) ─────────
-- No public, anon, or authenticated policies are granted: all room photos, masks,
-- renders, delete tokens, and email leads are accessed exclusively by the backend
-- microservice and Next.js BFF using the service_role key (which bypasses RLS).
alter table public.visualizer_photos enable row level security;
alter table public.visualizer_jobs enable row level security;
alter table public.visualizer_monthly_usage enable row level security;
alter table public.visualizer_email_leads enable row level security;

-- ───────── 7. Private Storage bucket & policy notes ─────────
-- Policy notes for `visualizer-private`:
--   1. `public = false` — bucket is strictly private; no anonymous or public reads.
--   2. Browser never uploads directly to Storage; uploads go through POST /v1/upload
--      which strips all EXIF metadata and resizes to max 1536px before storing.
--   3. Read access is granted only via short-lived (1 hour) signed URLs minted server-side.
--   4. Default retention: 24 hours (`expires_at`). Opt-in shared renders: 30 days
--      (`share_expires_at`), immediately revocable via DELETE /v1/jobs/{id}/share/{token}.
--   5. Schedule a daily cleanup job (pg_cron / Edge Function / worker) to delete expired
--      objects from `visualizer-private` and mark `deleted_at = now()`.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'visualizer-private',
  'visualizer-private',
  false,
  12582912,
  array['image/jpeg', 'image/png']
)
on conflict (id) do nothing;
