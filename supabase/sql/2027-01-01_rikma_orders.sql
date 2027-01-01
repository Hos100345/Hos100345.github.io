-- S-368: הזמנות רקמה מלקוחות (/rikma/shop/, Edge Function rikma-order).
-- RLS דלוק בלי policies: רק הפונקציה (service_role) ניגשת. הקבצים: bucket rikma, תיקיית orders/.
-- המכירה דורשת שורה פתוחה ב-site_products (key='rikma'), ובזמן הניסיון גם קוד כניסה (rikma_gate, למטה).
create table if not exists public.rikma_orders (
  id uuid primary key,
  num int generated always as identity (start with 501) unique,
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','sent','done','closed')),
  product text not null, qty int not null check (qty between 1 and 20), price_ils int not null,
  name text not null, phone text, email text, how text not null, delivery text not null, address jsonb,
  color text, note text, version text, info jsonb not null default '{}',
  dst_path text not null, sim_path text not null, shot_path text, orig_path text,
  job_id uuid references public.rikma_jobs(id) on delete set null,
  who text not null                      -- גיבוב של כתובת הרשת, רק להגבלת כמות
);
alter table public.rikma_orders enable row level security;
revoke all on public.rikma_orders from anon, authenticated;
grant select, insert, update on public.rikma_orders to service_role;
create index if not exists rikma_orders_time on public.rikma_orders (created_at desc);
create index if not exists rikma_orders_job on public.rikma_orders (job_id);

create or replace function notify.on_rikma_order() returns trigger language plpgsql security definer set search_path to 'notify','public' as $$
begin
  begin
    if not notify.is_rest_now() then
      perform notify.send('🧵 הזמנת רקמה חדשה', 'הזמנה ' || new.num || ' · ' || new.price_ils || ' ₪', 'https://www.hoshaya.co.il/studio/?p=rikma');
    end if;
  exception when others then raise warning 'rikma order notify: %', sqlerrm; end;
  return null;
end $$;
revoke all on function notify.on_rikma_order() from public, anon, authenticated;
create or replace trigger rikma_order_notify after insert on public.rikma_orders for each row execute function notify.on_rikma_order();

-- קוד כניסה לדף המכירה בזמן הניסיון. הקוד עצמו רק במסד, לא כאן (הריפו ציבורי). photos = מזהי התמונות האמיתיות ב-bucket rikma, תיקיית shop/.
create table if not exists public.rikma_gate (id int primary key default 1 check (id=1), code text, photos jsonb not null default '[]');
alter table public.rikma_gate enable row level security;
revoke all on public.rikma_gate from anon, authenticated;
grant select on public.rikma_gate to service_role;
create table if not exists public.rikma_gate_tries (id bigint generated always as identity primary key, at timestamptz not null default now(), who text not null);
alter table public.rikma_gate_tries enable row level security;
revoke all on public.rikma_gate_tries from anon, authenticated;
grant select, insert, delete on public.rikma_gate_tries to service_role;
create index if not exists rikma_gate_tries_at on public.rikma_gate_tries (at desc);
insert into public.rikma_gate(id,code) values (1, lpad((floor(random()*900000)+100000)::int::text,6,'0')) on conflict (id) do nothing;

-- המתג של המכירה (מופיע ב-manage.html ← מוצרים). בזמן הניסיון הוא פתוח, והקוד שומר:
insert into public.site_products(key,label,enabled,sort) values ('rikma','🧵 רקמה',true,145) on conflict (key) do nothing;
-- פתיחה לקהל: update public.rikma_gate set code=null where id=1;

-- הרקמה רק להושעיה, לא לשאר מנהלי הסטודיו (הושעיה 1/1: "שרק אני והיא נראה את זה ולא כל העובדים").
-- מי שנוסף: insert into public.rikma_viewers(email) values ('...'); המייל רק במסד, לא כאן.
create table if not exists public.rikma_viewers (email text primary key);
alter table public.rikma_viewers enable row level security;
revoke all on public.rikma_viewers from anon, authenticated;
create or replace function public.is_rikma_admin() returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce(lower(auth.jwt()->>'email'),'') = 'hoshaya@gmail.com'
      or exists(select 1 from public.rikma_viewers v where v.email = lower(auth.jwt()->>'email'))
$f$;
revoke all on function public.is_rikma_admin() from public, anon;
grant execute on function public.is_rikma_admin() to authenticated;

-- הזמנה מהאתר נכנסת מיד לרשימה של הרוקמת, ומחכה לאישור של הושעיה:
alter table public.rikma_jobs add column if not exists hold boolean not null default false;
