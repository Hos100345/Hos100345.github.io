-- D-116 (13/12/2026, הושעיה "כן, לבנות כך"): תשלום כבר בזמן הזמנת הדפסה במאצ׳טו.
-- Morning לא מאפשרת לינק לסכום משתנה (errorCode 2600, ראו CLAUDE.md), לכן 9 לינקים קבועים:
-- מחיר הדפסה (70/80/110) × משלוח (איסוף 0 / רשום 30 / מהיר 70), לעותק אחד. 2+ עותקים = תשלום ידני כמו היום.
-- הלינקים נשמרים בטבלה matchito_pay_links: המחולל קורא משם את הלינק, ו-morning-webhook מזהה לפיה את התשלום.
-- כל עוד הטבלה ריקה — אין שום שינוי ללקוח (אין כפתור תשלום).
-- ⛔ תשלום הדפסה לעולם לא נרשם כ-'paid' ב-dobble_transactions (זה מעניק גישה למחולל) — הסטטוס שם הוא 'matchito_print'.
-- אידמפוטנטי. לא הופעל — מחכה לאישור הושעיה.

create table if not exists public.matchito_pay_links (
  product_id  text primary key check (product_id ~ '^[0-9a-f-]{36}$'),
  url         text not null check (url ~ '^https://(mrng\.to|pages\.greeninvoice\.co\.il)/'),
  print_price int  not null check (print_price in (70,80,110)),
  delivery    text not null check (delivery in ('pickup','registered','express')),
  amount      int  not null check (amount between 1 and 1000),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (print_price, delivery)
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

-- נקרא רק מ-morning-webhook (service_role). מתאים תשלום להזמנה: אותו לינק (מחיר+משלוח), עותק אחד,
-- לא שולמה, 7 ימים אחרונים, ו-9 הספרות האחרונות של הטלפון תואמות (או אימייל). תמיד שולח התראה.
create or replace function public.mpo_mark_paid(p_product text, p_amount numeric, p_phone text, p_email text, p_ext text)
returns jsonb language plpgsql security definer set search_path = public, notify as $$
declare l record; o record; ph text := right(regexp_replace(coalesce(p_phone,''),'\D','','g'), 9);
begin
  select * into l from public.matchito_pay_links where product_id = p_product;
  if not found then return jsonb_build_object('ok',false,'reason','unknown_link'); end if;
  if p_ext is not null and exists (select 1 from public.matchito_print_orders where payment_ext_id = p_ext) then
    return jsonb_build_object('ok',true,'reason','duplicate');
  end if;
  if p_amount is null or p_amount <> l.amount then
    perform notify.send('⚠️ תשלום הדפסה בסכום לא צפוי', coalesce(p_amount::text,'?') || ' ₪ במקום ' || l.amount || ' ₪ · טלפון ' || coalesce(nullif(ph,''),'?'));
    return jsonb_build_object('ok',false,'reason','amount_mismatch');
  end if;
  select * into o from public.matchito_print_orders
   where not paid and copies = 1 and price_per_game = l.print_price and delivery = l.delivery
     and created_at > now() - interval '7 days'
     and ((length(ph) = 9 and right(regexp_replace(phone,'\D','','g'), 9) = ph)
          or (p_email is not null and lower(email) = lower(p_email)))
   order by created_at desc limit 1 for update;
  if not found then
    perform notify.send('💳 תשלום הדפסה התקבל — לא נמצאה הזמנה תואמת',
      l.amount || ' ₪ · טלפון ' || coalesce(nullif(ph,''),'?') || ' · לבדוק בדף הניהול');
    return jsonb_build_object('ok',false,'reason','no_order');
  end if;
  update public.matchito_print_orders
     set paid = true, paid_at = now(), paid_amount = l.amount, payment_ext_id = p_ext
   where id = o.id;
  perform notify.send('💳 שולם — הזמנת הדפסה מאצ׳טו',
    o.customer_name || ' · ' || o.phone || ' · ' || l.amount || ' ₪');
  return jsonb_build_object('ok',true,'order',o.id);
end $$;
revoke all on function public.mpo_mark_paid(text,numeric,text,text,text) from public, anon, authenticated;
grant execute on function public.mpo_mark_paid(text,numeric,text,text,text) to service_role;
