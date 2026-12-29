-- W-119: עבודות רקמה לרוקמת חיצונית (/rikma/, Edge Function rikma).
-- RLS דלוק בלי policies: הדפדפן לא ניגש ישירות, רק הפונקציה (service_role). אין כאן פרטי לקוח.
create table if not exists public.rikma_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,        -- sha256; המפתח עצמו מוצג פעם אחת בלבד
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table if not exists public.rikma_jobs (
  id uuid primary key default gen_random_uuid(),
  num int generated always as identity (start with 1001) unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  due_at timestamptz,
  status text not null default 'new' check (status in ('new','work','problem','done','delivered','cancelled')),
  product text not null, item_color text, qty int not null default 1 check (qty between 1 and 999),
  place text, wording text, note text, problem text,
  threads jsonb not null default '[]',  -- [{hex,name}] לפי סדר הרקמה
  dst_path text, dst_by text, stitches int, width_mm numeric, height_mm numeric,
  thumb text,                           -- תמונה קטנה (data:image/jpeg) לרשימה
  ref_path text, photos jsonb not null default '[]',
  log jsonb not null default '[]'
);
alter table public.rikma_keys enable row level security;
alter table public.rikma_jobs enable row level security;
revoke all on public.rikma_keys, public.rikma_jobs from anon, authenticated;
grant select, insert, update on public.rikma_keys, public.rikma_jobs to service_role;
create index if not exists rikma_jobs_status on public.rikma_jobs (status, created_at desc);
insert into storage.buckets (id, name, public, file_size_limit) values ('rikma', 'rikma', false, 6291456) on conflict (id) do nothing;
