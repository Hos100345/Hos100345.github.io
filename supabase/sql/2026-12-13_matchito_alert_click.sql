-- D-118 (13/12/2026, הושעיה): לחיצה על התראת תשלום הדפסה בטלפון פותחת את לוח הבקרה של מאצ׳טו על ההזמנות.
-- notify.send(title,msg) נשאר כמו שהוא (לחיצה = manage.html#orders, לסטודיו ולמדבקות).
-- גרסה עם כתובת לחיצה משלה, ו-mpo_mark_paid משתמש בה.

create or replace function notify.send(title text, msg text, click text)
 returns void language plpgsql security definer set search_path to 'notify', 'public' as $function$
begin
  perform net.http_post(
    url := 'https://ntfy.sh',
    body := jsonb_build_object(
      'topic', (select v from notify.settings where k='ntfy_topic'),
      'title', title, 'message', msg, 'priority', 4,
      'click', case when click ~ '^https://www\.hoshaya\.co\.il/' then click
                    else 'https://www.hoshaya.co.il/manage.html#orders' end));
end $function$;
revoke all on function notify.send(text,text,text) from public, anon, authenticated;

create or replace function public.mpo_mark_paid(p_product text, p_amount numeric, p_phone text, p_email text, p_ext text)
returns jsonb language plpgsql security definer set search_path = public, notify as $$
declare o record; ph text := right(regexp_replace(coalesce(p_phone,''),'\D','','g'), 9);
        amt text := coalesce(trim(to_char(p_amount,'FM999990.##')),'?');
        lnk constant text := 'https://www.hoshaya.co.il/matchito.html?admin#admin-orders';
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
    perform notify.send('💳 תשלום הדפסה ' || amt || ' ₪ — לא נמצאה הזמנה', 'לחצו לפתיחת לוח הבקרה, "תשלומים שלא שויכו"', lnk);
    return jsonb_build_object('ok',false,'reason','no_order');
  end if;
  if p_amount is null or o.total <> p_amount then
    update public.matchito_print_orders
       set paid_amount = p_amount::int, payment_ext_id = p_ext,
           pay_issue = 'שולם ' || amt || ' ₪ במקום ' || o.total || ' ₪'
     where id = o.id;
    perform notify.send('⚠️ תשלום הדפסה לא תואם', 'שולם ' || amt || ' ₪, ההזמנה ' || o.total || ' ₪ · לחצו לפתיחת לוח הבקרה', lnk);
    return jsonb_build_object('ok',false,'reason','amount_mismatch','order',o.id);
  end if;
  update public.matchito_print_orders
     set paid = true, paid_at = now(), paid_amount = p_amount::int, payment_ext_id = p_ext, pay_issue = null
   where id = o.id;
  perform notify.send('💳 שולם ' || amt || ' ₪ — הזמנת הדפסה מאצ׳טו', 'לחצו לפתיחת לוח הבקרה — הפרטים והקובץ שם', lnk);
  return jsonb_build_object('ok',true,'order',o.id);
end $$;
revoke all on function public.mpo_mark_paid(text,numeric,text,text,text) from public, anon, authenticated;
grant execute on function public.mpo_mark_paid(text,numeric,text,text,text) to service_role;
