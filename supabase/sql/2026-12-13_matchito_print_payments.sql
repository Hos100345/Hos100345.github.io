-- D-116 (13/12/2026): תשלום כבר בזמן הזמנת הדפסה במאצ׳טו.
-- הושעיה בחר 13/12 "כן, לינק אחד": לינק Morning אחד בסכום פתוח ("רכישת הדפסת קלפים").
-- האתר מראה ללקוח בדיוק כמה להקליד (מחיר הדפסה × עותקים + משלוח), ו-morning-webhook מזהה את הלינק
-- לפי הטבלה matchito_pay_links ומתאים את התשלום להזמנה לפי טלפון/מייל וסכום.
-- כל עוד הטבלה ריקה — אין שום שינוי ללקוח (אין כפתור תשלום).
-- ⛔ תשלום הדפסה לעולם לא נרשם כ-'paid' ב-dobble_transactions (זה מעניק גישה למחולל) — הסטטוס שם הוא 'matchito_print'.
-- אידמפוטנטי. לא הופעל — מחכה לאישור הושעיה.
-- הלינק עצמו (נכנס בהפעלה):
--   insert into public.matchito_pay_links(product_id,url) values
--   ('55433c0e-68dc-48bb-bb6b-c99b41425393','https://mrng.to/TgAqnUmOJR') on conflict do nothing;

create table if not exists public.matchito_pay_links (
  product_id  text primary key check (product_id ~ '^[0-9a-f-]{36}$'),
  url         text not null check (url ~ '^https://(mrng\.to|pages\.greeninvoice\.co\.il)/'),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.matchito_pay_links enable row level security;
drop policy if exists "anyone read active matchito pay links" on public.matchito_pay_links;
create policy "anyone read active matchito pay links" on public.matchito_pay_links
  for select using (is_active);
drop policy if exists "admin all matchito pay links" on public.matchito_pay_links;
create policy "admin all matchito pay links" on public.matchito_pay_links
  for all using (lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com');
grant select on public.matchito_pay_links to anon;
grant select, insert, update, delete on public.matchito_pay_links to authenticated;
grant select, insert, update, delete on public.matchito_pay_links to service_role;

-- עמודות תשלום בהזמנה
alter table public.matchito_print_orders add column if not exists paid boolean not null default false;
alter table public.matchito_print_orders add column if not exists paid_at timestamptz;
alter table public.matchito_print_orders add column if not exists paid_amount int;
alter table public.matchito_print_orders add column if not exists payment_ext_id text;

-- לקוח לא יכול לשלוח הזמנה שכבר "שולמה"
drop policy if exists "anyone insert matchito print orders" on public.matchito_print_orders;
create policy "anyone insert matchito print orders" on public.matchito_print_orders
  for insert to anon, authenticated
  with check (status = 'new' and notified = false and paid = false and paid_at is null
              and paid_amount is null and payment_ext_id is null);

-- נקרא רק מ-morning-webhook (service_role). מתאים תשלום להזמנה: לא שולמה, 7 ימים אחרונים,
-- 9 הספרות האחרונות של הטלפון תואמות (או אימייל). עדיפות להזמנה שהסכום שלה שווה לתשלום.
-- סכום ההזמנה = מחיר הדפסה × עותקים + משלוח. תמיד שולח התראה.
create or replace function public.mpo_mark_paid(p_product text, p_amount numeric, p_phone text, p_email text, p_ext text)
returns jsonb language plpgsql security definer set search_path = public, notify as $$
declare o record; ph text := right(regexp_replace(coalesce(p_phone,''),'\D','','g'), 9);
        amt text := coalesce(trim(to_char(p_amount,'FM999990.##')),'?');
begin
  if not exists (select 1 from public.matchito_pay_links where product_id = p_product) then
    return jsonb_build_object('ok',false,'reason','unknown_link');
  end if;
  if p_ext is not null and exists (select 1 from public.matchito_print_orders where payment_ext_id = p_ext) then
    return jsonb_build_object('ok',true,'reason','duplicate');
  end if;
  select *, coalesce(price_per_game,0)*copies + coalesce(shipping_ils,0) as total into o
    from public.matchito_print_orders
   where not paid and created_at > now() - interval '7 days'
     and ((length(ph) = 9 and right(regexp_replace(phone,'\D','','g'), 9) = ph)
          or (p_email is not null and lower(email) = lower(p_email)))
   order by (coalesce(price_per_game,0)*copies + coalesce(shipping_ils,0) = p_amount) desc, created_at desc
   limit 1 for update;
  if not found then
    perform notify.send('💳 תשלום הדפסה התקבל — לא נמצאה הזמנה תואמת',
      amt || ' ₪ · טלפון ' || coalesce(nullif(ph,''),'לא נכתב') || ' · לבדוק בדף הניהול');
    return jsonb_build_object('ok',false,'reason','no_order');
  end if;
  if p_amount is null or o.total <> p_amount then
    perform notify.send('⚠️ תשלום הדפסה בסכום לא תואם',
      o.customer_name || ' · ' || o.phone || ' · שולם ' || amt || ' ₪, ההזמנה ' || o.total || ' ₪');
    return jsonb_build_object('ok',false,'reason','amount_mismatch','order',o.id);
  end if;
  update public.matchito_print_orders
     set paid = true, paid_at = now(), paid_amount = p_amount::int, payment_ext_id = p_ext
   where id = o.id;
  perform notify.send('💳 שולם — הזמנת הדפסה מאצ׳טו',
    o.customer_name || ' · ' || o.phone || ' · ' || amt || ' ₪');
  return jsonb_build_object('ok',true,'order',o.id);
end $$;
revoke all on function public.mpo_mark_paid(text,numeric,text,text,text) from public, anon, authenticated;
grant execute on function public.mpo_mark_paid(text,numeric,text,text,text) to service_role;
