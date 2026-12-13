-- D-115 (13/12/2026, בקשת הושעיה): הזמנת הדפסה מהמחולל (מאצ׳טו) נשמרת בטבלה ומקפיצה התראה מיידית בטלפון,
-- בדיוק כמו הזמנה מהסטודיו (עיצובישי): טריגר → notify.on_order() → notify.flush() → ntfy.
-- הלקוח ממלא בחלון: שם, טלפון, עותקים, ובוחר: איסוף עצמי / דואר רשום / משלוח מהיר עד הדלת (יישוב, רחוב, מספר, דירה, מיקוד).
-- ⛔ אין כאן חישוב תשלום: price_per_game ו-shipping_ils הם המחירים שהלקוח ראה במחולל, לתצוגה בלבד.
-- אידמפוטנטי. הושעיה מריץ אחרי אישור (או דרך MCP apply_migration).

create table if not exists public.matchito_print_orders (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  customer_name  text not null check (char_length(btrim(customer_name)) between 2 and 80),
  phone          text not null check (phone ~ '^[0-9+() -]{9,20}$'),
  email          text check (email is null or char_length(email) <= 120),
  copies         int  not null default 1 check (copies between 1 and 50),
  delivery       text not null default 'pickup' check (delivery in ('pickup','registered','express')),
  shipping_ils   int  check (shipping_ils is null or shipping_ils between 0 and 500),
  city           text check (city is null or char_length(city) <= 60),
  street         text check (street is null or char_length(street) <= 120),
  house_no       text check (house_no is null or char_length(house_no) <= 20),
  apartment      text check (apartment is null or char_length(apartment) <= 60),
  zip            text check (zip is null or zip ~ '^[0-9]{7}$'),
  notes          text check (notes is null or char_length(notes) <= 500),
  account_code   text check (account_code is null or char_length(account_code) <= 60),
  account_label  text check (account_label is null or char_length(account_label) <= 120),
  cards          int  check (cards is null or cards between 1 and 200),
  symbols        int  check (symbols is null or symbols between 1 and 20),
  size_mm        int  check (size_mm is null or size_mm between 10 and 400),
  shape          text check (shape is null or char_length(shape) <= 20),
  price_per_game int  check (price_per_game is null or price_per_game between 0 and 1000),
  status         text not null default 'new' check (status in ('new','sent_to_print','shipped','done','cancelled')),
  notified       boolean not null default false,
  -- כל משלוח (רשום או מהיר) = חייבים יישוב, רחוב ומספר בית
  constraint mpo_home_needs_address check (
    delivery = 'pickup' or (char_length(btrim(coalesce(city,''))) >= 2
                            and char_length(btrim(coalesce(street,''))) >= 2
                            and char_length(btrim(coalesce(house_no,''))) >= 1))
);
create index if not exists mpo_created_idx on public.matchito_print_orders (created_at desc);
create index if not exists mpo_unnotified_idx on public.matchito_print_orders (created_at) where not notified;

alter table public.matchito_print_orders enable row level security;

-- כל אחד (גם לא מחובר) יכול לשלוח הזמנה — רק חדשה ולא מסומנת כנשלחה בהתראה. קריאה/עדכון/מחיקה — רק המייל של הושעיה.
drop policy if exists "anyone insert matchito print orders" on public.matchito_print_orders;
create policy "anyone insert matchito print orders" on public.matchito_print_orders
  for insert to anon, authenticated with check (status = 'new' and notified = false);
drop policy if exists "admin read matchito print orders" on public.matchito_print_orders;
create policy "admin read matchito print orders" on public.matchito_print_orders
  for select using (lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com');
drop policy if exists "admin update matchito print orders" on public.matchito_print_orders;
create policy "admin update matchito print orders" on public.matchito_print_orders
  for update using (lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com');
drop policy if exists "admin delete matchito print orders" on public.matchito_print_orders;
create policy "admin delete matchito print orders" on public.matchito_print_orders
  for delete using (lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com');

-- הרשאות Data API (כלל הושעיה: כל טבלה חדשה עם grants באותה מיגרציה). RLS עדיין קובע מי רואה מה.
grant select, insert on public.matchito_print_orders to anon;
grant select, insert, update, delete on public.matchito_print_orders to authenticated;
grant select, insert, update, delete on public.matchito_print_orders to service_role;

-- הגנה מהצפה (טופס ציבורי): עד 3 הזמנות לאותו טלפון ב-10 דקות, ועד 30 לכולם בשעה.
create or replace function public.mpo_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.matchito_print_orders
       where phone = new.phone and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from public.matchito_print_orders
       where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_many_orders' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists mpo_rate_limit on public.matchito_print_orders;
create trigger mpo_rate_limit before insert on public.matchito_print_orders
  for each row execute function public.mpo_rate_limit();

-- ההתראה: אותו מנגנון של עיצובישי
drop trigger if exists notify_matchito_print_orders on public.matchito_print_orders;
create trigger notify_matchito_print_orders after insert on public.matchito_print_orders
  for each row execute function notify.on_order();

-- notify.flush — זהה לגרסה החיה (נקראה 13/12 מהמסד), ונוספה רק הלולאה של מאצ׳טו בסוף.
create or replace function notify.flush()
 returns integer
 language plpgsql
 security definer
 set search_path to 'notify', 'public'
as $function$
declare r record; n int := 0;
begin
  if notify.is_rest_now() then return 0; end if;
  for r in select id, code, product, sheets, price_ils from public.studio_orders
             where not notified and status <> 'uploading' for update skip locked loop
    perform notify.send('🎈 הזמנה חדשה — ' || notify.product_he(r.product),
      coalesce(r.sheets::text,'?') || ' דפים · ' || coalesce(r.price_ils::text,'?') || ' ₪ · הזמנה ' || coalesce(r.code,''));
    update public.studio_orders set notified = true where id = r.id; n := n + 1;
  end loop;
  for r in select id, code, sheets, price_ils from public.sticker_orders
             where not notified and status is distinct from 'uploading' for update skip locked loop
    perform notify.send('🎈 הזמנה חדשה — מדבקות',
      coalesce(r.sheets::text,'?') || ' דפים · ' || coalesce(r.price_ils::text,'?') || ' ₪ · הזמנה ' || coalesce(r.code,''));
    update public.sticker_orders set notified = true where id = r.id; n := n + 1;
  end loop;
  for r in select external_id, product, amount from public.studio_downloads
             where not notified for update skip locked loop
    perform notify.send('💰 הורדה בתשלום — ' || notify.product_he(r.product),
      coalesce(r.amount::text,'?') || ' ₪');
    update public.studio_downloads set notified = true where external_id = r.external_id; n := n + 1;
  end loop;
  -- D-115: הזמנת הדפסה ממאצ׳טו
  for r in select id, customer_name, phone, copies, delivery, city, cards, price_per_game, shipping_ils
             from public.matchito_print_orders
             where not notified for update skip locked loop
    perform notify.send('🖨️ הזמנת הדפסה — מאצ׳טו',
      r.customer_name || ' · ' || r.phone || ' · ' || coalesce(r.cards::text,'?') || ' קלפים · '
      || r.copies || (case when r.copies = 1 then ' עותק' else ' עותקים' end)
      || coalesce(' · ' || r.price_per_game || ' ₪ למשחק', '')
      || ' · ' || (case r.delivery when 'express' then '⚡ משלוח מהיר ל' || coalesce(r.city,'?')
                        when 'registered' then 'דואר רשום ל' || coalesce(r.city,'?')
                        else 'איסוף עצמי' end)
      || coalesce(' (' || nullif(r.shipping_ils,0) || ' ₪)', ''));
    update public.matchito_print_orders set notified = true where id = r.id; n := n + 1;
  end loop;
  return n;
end $function$;
