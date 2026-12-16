-- ============================================================
-- S-290 (13/12/2026, הושעיה): הזמנת קלפים בסטודיו משולמת כמו מאצ׳טו.
--   קלפים (מלחמה / עגולים / מלבניים), זיכרון ורביעיות — הזמנה בודדת (לא סל):
--   • הלקוח בוחר איסוף / רשום / מהיר (כמו במאצ׳טו) ומאשר שבדק את כל הדפים בתצוגה.
--   • אחרי השמירה: לינק התשלום הפתוח של מאצ׳טו (matchito_pay_links, "רכישת הדפסת קלפים"),
--     הלקוח מקליד את הסכום ואת אותו טלפון.
--   • morning-webhook לא משתנה: mpo_mark_paid מחפש גם ב-studio_orders.
--   • התראה רק אחרי תשלום, בלי שם/טלפון/עיר, ולחיצה פותחת את לשונית המנהל בסטודיו.
-- הפרטים מגיעים בתוך design.pay (כך studio-order v21 לא צריך פריסה); הפונקציה מוציאה אותם מ-design.
-- ============================================================

alter table public.studio_orders
  add column if not exists pay_flow     text,          -- 'link' = משלמים בלינק מיד בהזמנה
  add column if not exists delivery     text,          -- pickup / registered / express
  add column if not exists shipping_ils integer not null default 0,
  add column if not exists ship_address jsonb,         -- {city,street,house_no,apartment,zip}
  add column if not exists preview_ok   boolean not null default false,
  add column if not exists paid_at      timestamptz,
  add column if not exists paid_amount  integer,
  add column if not exists pay_issue    text;

do $$ begin
  alter table public.studio_orders add constraint studio_orders_delivery_chk
    check (delivery is null or delivery in ('pickup','registered','express'));
exception when duplicate_object then null; end $$;

-- מחירי משלוח — זהים ל-SHIP_PRICES במאצ׳טו ובסטודיו (STUDIO_SHIP). שינוי מחיר = כאן ובשני הקבצים.
create or replace function public.studio_ship_price(p_delivery text)
returns integer language sql immutable as $$
  select case p_delivery when 'pickup' then 0 when 'registered' then 30 when 'express' then 70 end
$$;

-- S-290 (הושעיה 13/12: "שיהיו זהים למחירים של מצ'טו"): קלפים, זיכרון ורביעיות — מחיר לחפיסה לפי מספר הקלפים,
-- בדיוק כמו printOrderPrice במאצ'טו: עד 31 קלפים 70 ₪, 32–57 קלפים 80 ₪, 58 ומעלה 110 ₪.
create or replace function public.studio_deck_price(p_cards integer)
returns integer language sql immutable as $$
  select case when p_cards > 57 then 110 when p_cards > 31 then 80 else 70 end
$$;

create or replace function public.create_studio_order(p jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_phone text := p->>'customer_phone'; v_count int; v_id uuid; v_code text; v_sheets int := (p->>'sheets')::int; v_product text := p->>'product'; v_units int; v_price int; v_key text;
  v_cp text := upper(trim(coalesce(p->>'coupon',''))); v_pct int; v_before int; v_qty int; v_st jsonb := p->'design'->'state';
  v_sale int; v_sale_title text;
  v_cart text := nullif(trim(coalesce(p->>'cart_code','')),''); -- S-188: נקבע רק ב-create_studio_cart (הפונקציה הזו פתוחה ל-service_role בלבד)
  -- S-290: תשלום בלינק לקלפים
  v_pay jsonb := case when jsonb_typeof(p->'design'->'pay') = 'object' then p->'design'->'pay' end;
  v_design jsonb := case when jsonb_typeof(p->'design') = 'object' then (p->'design') - 'pay' else p->'design' end;
  v_flow text; v_del text; v_ship int := 0; v_addr jsonb; v_pv boolean := false; v_n int;
begin
  if v_phone is null or v_phone = '' then raise exception 'invalid_phone' using errcode='P0001'; end if;
  -- S-188: בתוך סל ההגבלה כבר נבדקה פעם אחת לכל הסל (create_studio_cart). יחידה = הזמנה בודדת או סל שלם
  if v_cart is null then
    perform pg_advisory_xact_lock(hashtext(v_phone), 818);
    select count(distinct coalesce(cart_code, id::text)) into v_count from studio_orders where customer_phone = v_phone and created_at > now() - interval '24 hours';
    if v_count >= 5 then raise exception 'rate_limited' using errcode='P0001'; end if;
  end if;
  if v_product = 'tshirt' then
    select coalesce(sum(least(greatest(coalesce((r->>'qty')::int,0),0),99)),0) into v_qty from jsonb_array_elements(case when jsonb_typeof(v_st->'order')='array' then v_st->'order' else '[]'::jsonb end) r;
    if v_qty < 1 or v_qty > 300 then raise exception 'invalid_qty' using errcode='P0001'; end if;
    select price * v_qty into v_price from studio_blank_prices where key = case when coalesce(v_st->>'backUsed','false')='true' then 'tshirt-both' else 'tshirt-front' end;
  elsif v_product = 'mug' then
    v_qty := least(greatest(coalesce(nullif(v_st->>'qty','')::int,1),1),99);
    select price * v_qty into v_price from studio_blank_prices where key = 'mug-' || case when v_st->>'type' = '8517' then '8517' else '8501' end;
  elsif v_product = 'subl' then
    v_qty := least(greatest(coalesce(nullif(v_st->>'qty','')::int,1),1),200);
    select price * v_qty into v_price from studio_blank_prices where key = 'subl-' || coalesce(v_st->>'item','');
  elsif v_product = 'keychains' then
    -- S-154: מחזיקי מפתחות — 15 ₪ ליחיד, 10 ₪ למחזיק בדף שבלונה מלא (studio_keychain_price). הכמות והצורה מהעיצוב, המחיר מהשרת
    v_qty := least(greatest(coalesce(nullif(v_st->>'qty','')::int,1),1),200);
    v_price := studio_keychain_price(coalesce(v_st->>'shape',''), v_qty);
  else
    v_key := studio_blank_key(v_product, v_st);
    if v_key is not null then select price into v_price from studio_blank_prices where key = v_key; end if;
    if v_price is null then
      v_units := case when v_product = 'puzzle' then 1 else v_sheets end;
      v_price := coalesce(studio_price(v_product, v_units),0);
    end if;
  end if;
  -- S-290: מספר הקלפים מגיע מהדף (design.cards). בלי מספר (גרסה ישנה / פריט ישן בסל) — המחיר הישן לפי דפים
  if v_product in ('cards','memory','quartets') and jsonb_typeof(p->'design'->'cards') = 'number' then
    v_n := floor((p->'design'->>'cards')::numeric)::int;
    if v_n between 1 and coalesce(v_sheets,0) * 60 then v_price := studio_deck_price(v_n); end if;
  end if;
  v_price := coalesce(v_price,0);
  select percent, title into v_sale, v_sale_title from studio_sales where active and now() >= starts_at and now() <= ends_at order by percent desc limit 1;
  if v_cp <> '' and v_price > 0 then
    select percent into v_pct from studio_coupons where code = v_cp and active
      and (starts_at is null or now() >= starts_at) and (ends_at is null or now() <= ends_at)
      and (max_uses is null or uses < max_uses) for update;
  end if;
  if v_pct is not null and v_pct > coalesce(v_sale,0) then
    -- S-188: בסל — השימוש נספר פעם אחת לכל הסל, ב-create_studio_cart
    if v_cart is null then update studio_coupons set uses = uses + 1 where code = v_cp; end if;
    v_sale_title := null;
  else
    v_cp := ''; v_pct := v_sale;
  end if;
  if v_pct is not null and v_price > 0 then
    v_before := v_price; v_price := round(v_price * (100 - v_pct) / 100.0);
  else
    v_sale_title := null;
  end if;
  -- S-290: קלפים / זיכרון / רביעיות, הזמנה בודדת עם מחיר — משלוח מהשרת, כתובת חובה במשלוח. לא נוגע במחיר המוצר
  if v_pay is not null and v_cart is null and v_price > 0 and v_product in ('cards','memory','quartets')
     and v_pay->>'flow' = 'link' then
    v_flow := 'link';
    v_del := coalesce(v_pay->>'delivery','pickup');
    v_ship := studio_ship_price(v_del);
    if v_ship is null then raise exception 'invalid_delivery' using errcode='P0001'; end if;
    v_pv := coalesce(v_pay->>'preview_ok','false') = 'true';
    if v_del <> 'pickup' then
      v_addr := jsonb_build_object(
        'city', left(trim(coalesce(v_pay->'address'->>'city','')),60),
        'street', left(trim(coalesce(v_pay->'address'->>'street','')),80),
        'house_no', left(trim(coalesce(v_pay->'address'->>'house_no','')),10),
        'apartment', nullif(left(trim(coalesce(v_pay->'address'->>'apartment','')),20),''),
        'zip', nullif(left(regexp_replace(coalesce(v_pay->'address'->>'zip',''),'\D','','g'),7),''));
      if length(v_addr->>'city') < 2 or length(v_addr->>'street') < 2 or coalesce(v_addr->>'house_no','') = '' then
        raise exception 'invalid_address' using errcode='P0001';
      end if;
    end if;
  end if;
  insert into studio_orders (product, customer_name, customer_phone, customer_note, sheets, price_ils, design, summary, coupon, price_before, cart_code,
                             pay_flow, delivery, shipping_ils, ship_address, preview_ok)
  values (v_product, nullif(p->>'customer_name',''), v_phone, nullif(p->>'customer_note',''), v_sheets,
          v_price, v_design, nullif(p->>'summary',''), nullif(v_cp,''), v_before, v_cart,
          v_flow, v_del, coalesce(v_ship,0), v_addr, v_pv)
  returning id, code into v_id, v_code;
  return jsonb_build_object('id', v_id, 'code', v_code, 'price', v_price, 'price_before', v_before, 'coupon', nullif(v_cp,''), 'sale', v_sale_title,
                            'pay_flow', v_flow, 'shipping', coalesce(v_ship,0), 'total', v_price + coalesce(v_ship,0));
end $function$;

-- ── התראות: הזמנת קלפים בתשלום בלינק — בלי התראה כשנכנסת, רק אחרי תשלום (mpo_mark_paid) ──
create or replace function notify.flush()
 returns integer
 language plpgsql
 security definer
 set search_path to 'notify', 'public'
as $function$
declare r record; n int := 0;
begin
  if notify.is_rest_now() then return 0; end if;
  -- S-290: קלפים עם תשלום בלינק — ההתראה רק אחרי תשלום
  update public.studio_orders set notified = true where not notified and pay_flow = 'link';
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
  -- D-115 + D-117: no alert when a Matchito print order comes in (owner 13/12: only after payment).
  update public.matchito_print_orders set notified = true where not notified;
  return n;
end $function$;

-- ── תשלום בלינק ההדפסה: מאצ׳טו או הזמנת קלפים מהסטודיו ──
-- סדר: הזמנה בסכום המדויק (מאצ׳טו ואז סטודיו), אחר כך הזמנה עם אותו טלפון בסכום אחר (לא מסומנת שולם).
create or replace function public.mpo_mark_paid(p_product text, p_amount numeric, p_phone text, p_email text, p_ext text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'notify'
as $function$
declare o record; s record; ph text := right(regexp_replace(coalesce(p_phone,''),'\D','','g'), 9);
        amt text := coalesce(trim(to_char(p_amount,'FM999990.##')),'?');
        lnk constant text := 'https://www.hoshaya.co.il/matchito.html?admin#admin-orders';
        slnk text;
begin
  if not exists (select 1 from public.matchito_pay_links where product_id = p_product) then
    return jsonb_build_object('ok',false,'reason','unknown_link');
  end if;
  if p_ext is not null and (exists (select 1 from public.matchito_print_orders where payment_ext_id = p_ext)
                            or exists (select 1 from public.studio_orders where payment_ref = p_ext)) then
    return jsonb_build_object('ok',true,'reason','duplicate');
  end if;
  select *, coalesce(price_per_game,0)*copies + coalesce(shipping_ils,0) as total into o
    from public.matchito_print_orders
   where not paid and created_at > now() - interval '7 days'
     and ((length(ph) = 9 and right(regexp_replace(phone,'\D','','g'), 9) = ph)
          or (p_email is not null and lower(email) = lower(p_email)))
   order by (coalesce(price_per_game,0)*copies + coalesce(shipping_ils,0) = p_amount) desc, created_at desc
   limit 1 for update;
  -- S-290: הזמנת קלפים מהסטודיו (רק בטלפון — אין שם מייל)
  select id, code, product, coalesce(price_ils,0) + coalesce(shipping_ils,0) as total into s
    from public.studio_orders
   where pay_flow = 'link' and not paid and status <> 'cancelled' and created_at > now() - interval '7 days'
     and length(ph) = 9 and right(regexp_replace(customer_phone,'\D','','g'), 9) = ph
   order by (coalesce(price_ils,0) + coalesce(shipping_ils,0) = p_amount) desc, created_at desc
   limit 1 for update;

  -- הזמנת הסטודיו גוברת רק אם הסכום שלה מדויק ושל מאצ׳טו לא, או שאין הזמנת מאצ׳טו בכלל
  if s.id is not null and (o.id is null or (s.total = p_amount and o.total is distinct from p_amount)) then
    slnk := 'https://www.hoshaya.co.il/studio/?admin&order=' || s.code || '#admin-orders';
    if p_amount is null or s.total <> p_amount then
      update public.studio_orders
         set paid_amount = p_amount::int, payment_ref = p_ext,
             pay_issue = 'שולם ' || amt || ' ₪ במקום ' || s.total || ' ₪'
       where id = s.id;
      perform notify.send('⚠️ תשלום קלפים לא תואם', 'שולם ' || amt || ' ₪, ההזמנה ' || s.total || ' ₪ · לחצו לפתיחת ההזמנות בסטודיו', slnk);
      return jsonb_build_object('ok',false,'reason','amount_mismatch','studio_order',s.id);
    end if;
    update public.studio_orders
       set paid = true, paid_at = now(), paid_amount = p_amount::int, payment_ref = p_ext, pay_issue = null
     where id = s.id;
    perform notify.send('💳 שולם ' || amt || ' ₪ — הזמנת ' || notify.product_he(s.product) || ' מהסטודיו',
                        'לחצו לפתיחת ההזמנה בסטודיו — הפרטים והקבצים שם', slnk);
    return jsonb_build_object('ok',true,'studio_order',s.id);
  end if;

  if o.id is null then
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
end $function$;

-- תשלומים שלא שויכו — בלי אלה ששויכו להזמנת קלפים מהסטודיו
create or replace function public.mpo_unmatched_payments()
 returns table(created_at timestamp with time zone, amount numeric, phone text, email text)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if lower(coalesce(auth.jwt() ->> 'email','')) <> 'hoshaya@gmail.com' then return; end if;
  return query
    select t.created_at, t.amount::numeric, t.customer_phone, t.customer_email
      from public.dobble_transactions t
     where t.status = 'matchito_print' and t.created_at > now() - interval '30 days'
       and not exists (select 1 from public.matchito_print_orders o where o.payment_ext_id = t.external_id)
       and not exists (select 1 from public.studio_orders so where so.payment_ref = t.external_id)
     order by t.created_at desc limit 20;
end $function$;
