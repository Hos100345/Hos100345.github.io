-- D-117 (13/12/2026, הושעיה): הזמנת הדפסה במאצ׳טו — (1) התראות בלי פרטי הלקוח, (2) קובץ ההדפסה של הלקוח
-- נשמר אצלנו ומוריד אותו מפאנל הניהול, (3) הלקוח מאשר תצוגה מקדימה סופית לפני ההזמנה.
-- ערוץ ההתראות (ntfy) אינו פרטי — לכן בהתראה רק מה שקרה + קישור לפאנל (manage.html#orders, מאחורי כניסת מנהל).
-- שם, טלפון, כתובת וקובץ — רק בפאנל.
-- אידמפוטנטי. לא הופעל — מחכה לאישור הושעיה.

-- ── עמודות חדשות בהזמנה ──
alter table public.matchito_print_orders add column if not exists preview_ok boolean not null default false;
alter table public.matchito_print_orders add column if not exists pay_issue text;

-- ── קובץ ההדפסה: bucket פרטי. הלקוח רק מעלה (לא קורא), רק לשם <id של הזמנה שנוצרה בשעתיים האחרונות>.pdf ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('matchito-print', 'matchito-print', false, 83886080, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.mpo_can_upload(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
     and exists (select 1 from public.matchito_print_orders
                  where id = substring(p_name from 1 for 36)::uuid
                    and created_at > now() - interval '2 hours');
$$;
revoke all on function public.mpo_can_upload(text) from public;
grant execute on function public.mpo_can_upload(text) to anon, authenticated;

drop policy if exists "customers upload matchito print file" on storage.objects;
create policy "customers upload matchito print file" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'matchito-print' and public.mpo_can_upload(name));
drop policy if exists "admin read matchito print files" on storage.objects;
create policy "admin read matchito print files" on storage.objects
  for select using (bucket_id = 'matchito-print'
    and lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com');
drop policy if exists "admin delete matchito print files" on storage.objects;
create policy "admin delete matchito print files" on storage.objects
  for delete using (bucket_id = 'matchito-print'
    and lower(coalesce(auth.jwt() ->> 'email','')) = 'hoshaya@gmail.com');

-- ── התראת הזמנה חדשה: בלי שם/טלפון/עיר ──
create or replace function notify.flush()
 returns integer language plpgsql security definer set search_path to 'notify', 'public' as $function$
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
  -- D-115 + D-117: הזמנת הדפסה ממאצ׳טו — בלי פרטי הלקוח (הם בפאנל)
  for r in select id, cards, copies, price_per_game, shipping_ils from public.matchito_print_orders
             where not notified for update skip locked loop
    perform notify.send('🖨️ הזמנת הדפסה חדשה — מאצ׳טו',
      coalesce(r.cards::text,'?') || ' קלפים · ' || r.copies || (case when r.copies = 1 then ' עותק' else ' עותקים' end)
      || coalesce(' · ' || (coalesce(r.price_per_game,0)*r.copies + coalesce(r.shipping_ils,0)) || ' ₪', '')
      || ' · עוד לא שולם · הפרטים בפאנל');
    update public.matchito_print_orders set notified = true where id = r.id; n := n + 1;
  end loop;
  return n;
end $function$;

-- ── התאמת תשלום (D-116) — אותו היגיון, התראות בלי פרטי הלקוח; סכום לא תואם נרשם בהזמנה ──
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
    perform notify.send('💳 תשלום הדפסה ' || amt || ' ₪ — לא נמצאה הזמנה', 'לבדוק בפאנל, תחת "תשלומים שלא שויכו"');
    return jsonb_build_object('ok',false,'reason','no_order');
  end if;
  if p_amount is null or o.total <> p_amount then
    update public.matchito_print_orders
       set paid_amount = p_amount::int, payment_ext_id = p_ext,
           pay_issue = 'שולם ' || amt || ' ₪ במקום ' || o.total || ' ₪'
     where id = o.id;
    perform notify.send('⚠️ תשלום הדפסה לא תואם', 'שולם ' || amt || ' ₪, ההזמנה ' || o.total || ' ₪ · לבדוק בפאנל');
    return jsonb_build_object('ok',false,'reason','amount_mismatch','order',o.id);
  end if;
  update public.matchito_print_orders
     set paid = true, paid_at = now(), paid_amount = p_amount::int, payment_ext_id = p_ext, pay_issue = null
   where id = o.id;
  perform notify.send('💳 שולם ' || amt || ' ₪ — הזמנת הדפסה מאצ׳טו', 'הפרטים והקובץ בפאנל');
  return jsonb_build_object('ok',true,'order',o.id);
end $$;
revoke all on function public.mpo_mark_paid(text,numeric,text,text,text) from public, anon, authenticated;
grant execute on function public.mpo_mark_paid(text,numeric,text,text,text) to service_role;

-- ── תשלומים מהלינק שלא שויכו להזמנה (לפאנל, מנהל בלבד) ──
create or replace function public.mpo_unmatched_payments()
returns table (created_at timestamptz, amount numeric, phone text, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email','')) <> 'hoshaya@gmail.com' then return; end if;
  return query
    select t.created_at, t.amount::numeric, t.customer_phone, t.customer_email
      from public.dobble_transactions t
     where t.status = 'matchito_print' and t.created_at > now() - interval '30 days'
       and not exists (select 1 from public.matchito_print_orders o where o.payment_ext_id = t.external_id)
     order by t.created_at desc limit 20;
end $$;
revoke all on function public.mpo_unmatched_payments() from public, anon;
grant execute on function public.mpo_unmatched_payments() to authenticated;
