-- S-368: הזמנות רקמה מלקוחות (/rikma/shop/, Edge Function rikma-order).
-- RLS דלוק בלי policies: רק הפונקציה (service_role) ניגשת. הקבצים: bucket rikma, תיקיית orders/.
-- ⛔ המכירה סגורה עד שיש שורה פתוחה ב-site_products עם key='rikma'. השורה נוספת רק כשמעלים לאתר (למטה, בהערה).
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

-- ביום ההעלאה לאתר, ורק אז (פותח את המכירה, ומוסיף מתג ב-manage.html ← מוצרים):
-- insert into public.site_products(key,label,enabled,sort) values ('rikma','🧵 רקמה',true,145) on conflict (key) do update set enabled=true;
