-- ============================================================
-- S-323 / D-120 (25/12/2026, הושעיה): דף אחרון בכל הזמנה — איך לדבר עם הלקוח ואיך הוא מקבל את המוצר.
--   • וואטסאפ / טלפון (עם שעות שנוח לו) / מייל. מי שבחר מייל לא חייב לכתוב טלפון (customer_phone='-', כמו הזמנה פנימית).
--   • איסוף עצמי / דואר ישראל עם מעקב / שליח — לכל המוצרים, גם בסל. בקלפים (הזמנה בודדת) המחיר והתשלום כמו קודם.
--     בשאר המוצרים shipping_ils=0: את מחיר המשלוח סוגרים עם הלקוח.
--   • איסוף עצמי = אפשר (לא חובה) לשלם באתר, באותו לינק Morning. pay_flow='pickup' (בקלפים נשאר 'link').
--     ההתראה על ההזמנה יוצאת מיד כמו קודם, ועוד התראה כשהתשלום נכנס. סל = תשלום אחד על כל הסל.
-- הפרטים מגיעים ב-p.contact (studio-order v22). בלי contact = דף ישן במטמון, והכול עובד כמו קודם.
-- סדר הפעלה: הקובץ הזה ← studio-order ← הדף. ⛔ בלי פרטי לקוח בהתראות (ntfy פתוח).
-- ============================================================

alter table public.studio_orders
  add column if not exists contact_method text check (contact_method in ('whatsapp','phone','email')),
  add column if not exists contact_hours  text[] check (contact_hours <@ array['morning','noon','afternoon','evening']),
  add column if not exists customer_email text check (char_length(customer_email) <= 120);

alter table public.matchito_print_orders
  add column if not exists contact_method text check (contact_method in ('whatsapp','phone','email')),
  add column if not exists contact_hours  text[] check (contact_hours <@ array['morning','noon','afternoon','evening']);
alter table public.matchito_print_orders alter column phone drop not null;
do $$ begin
  alter table public.matchito_print_orders add constraint mpo_phone_or_email
    check (phone is not null or (contact_method = 'email' and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') is true);
exception when duplicate_object then null; end $$;

-- כתובת למשלוח: מנקה ובודקת. חסר יישוב / רחוב / מספר = invalid_address
create or replace function public.studio_ship_address(a jsonb)
returns jsonb language plpgsql immutable set search_path to 'public' as $function$
declare v jsonb := jsonb_build_object(
    'city', left(trim(coalesce(a->>'city','')),60),
    'street', left(trim(coalesce(a->>'street','')),80),
    'house_no', left(trim(coalesce(a->>'house_no','')),10),
    'apartment', nullif(left(trim(coalesce(a->>'apartment','')),20),''),
    'zip', nullif(left(regexp_replace(coalesce(a->>'zip',''),'\D','','g'),7),''));
begin
  if length(v->>'city') < 2 or length(v->>'street') < 2 or v->>'house_no' = '' then
    raise exception 'invalid_address' using errcode='P0001';
  end if;
  return v;
end $function$;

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
  -- S-323: איך לדבר עם הלקוח ואיך הוא מקבל את ההזמנה
  v_c jsonb := case when jsonb_typeof(p->'contact') = 'object' then p->'contact' end;
  v_method text := v_c->>'method'; v_email text := nullif(lower(trim(coalesce(v_c->>'email',''))),''); v_hours text[]; v_who text;
begin
  if v_c is not null and coalesce(v_method,'') not in ('whatsapp','phone','email') then raise exception 'invalid_contact' using errcode='P0001'; end if;
  if v_method = 'email' then
    if v_email is null or length(v_email) > 120 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'invalid_email' using errcode='P0001'; end if;
    v_phone := coalesce(nullif(v_phone,''),'-');
  else v_email := null; end if;
  if v_phone is null or v_phone = '' then raise exception 'invalid_phone' using errcode='P0001'; end if;
  v_who := case when v_phone = '-' then v_email else v_phone end;
  if v_method = 'phone' and jsonb_typeof(v_c->'hours') = 'array' then
    select array_agg(h) into v_hours from unnest(array['morning','noon','afternoon','evening']) h where v_c->'hours' ? h;
  end if;
  -- S-188: בתוך סל ההגבלה כבר נבדקה פעם אחת לכל הסל (create_studio_cart). יחידה = הזמנה בודדת או סל שלם
  if v_cart is null then
    perform pg_advisory_xact_lock(hashtext(v_who), 818);
    select count(distinct coalesce(cart_code, id::text)) into v_count from studio_orders where (case when v_phone = '-' then customer_email = v_email else customer_phone = v_phone end) and created_at > now() - interval '24 hours';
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
    if v_del <> 'pickup' then v_addr := studio_ship_address(v_pay->'address'); end if;
  elsif v_c is not null then
    -- S-323: כל שאר המוצרים, וכל סל. מחיר המשלוח נסגר עם הלקוח. באיסוף אפשר גם לשלם באתר
    v_del := v_c->>'delivery';
    if studio_ship_price(v_del) is null then raise exception 'invalid_delivery' using errcode='P0001'; end if;
    if v_del <> 'pickup' then v_addr := studio_ship_address(v_c->'address');
    elsif v_price > 0 then v_flow := 'pickup'; end if;
  end if;
  insert into studio_orders (product, customer_name, customer_phone, customer_note, sheets, price_ils, design, summary, coupon, price_before, cart_code,
                             pay_flow, delivery, shipping_ils, ship_address, preview_ok, contact_method, contact_hours, customer_email)
  values (v_product, nullif(p->>'customer_name',''), v_phone, nullif(p->>'customer_note',''), v_sheets,
          v_price, v_design, nullif(p->>'summary',''), nullif(v_cp,''), v_before, v_cart,
          v_flow, v_del, coalesce(v_ship,0), v_addr, v_pv, v_method, v_hours, v_email)
  returning id, code into v_id, v_code;
  return jsonb_build_object('id', v_id, 'code', v_code, 'price', v_price, 'price_before', v_before, 'coupon', nullif(v_cp,''), 'sale', v_sale_title,
                            'pay_flow', v_flow, 'shipping', coalesce(v_ship,0), 'total', v_price + coalesce(v_ship,0));
end $function$;

create or replace function public.create_studio_cart(p jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_phone text := p->>'customer_phone'; v_items jsonb := p->'items'; v_count int; v_cart text; it jsonb; v_r jsonb;
  v_out jsonb := '[]'::jsonb; v_total int := 0; v_cp_used text; v_quote boolean := false;
  v_email text := case when p->'contact'->>'method' = 'email' then nullif(lower(trim(coalesce(p->'contact'->>'email',''))),'') end; -- S-323
begin
  if v_email is not null then v_phone := coalesce(nullif(v_phone,''),'-'); end if;
  if v_phone is null or v_phone = '' then raise exception 'invalid_phone' using errcode='P0001'; end if;
  if jsonb_typeof(v_items) is distinct from 'array' or jsonb_array_length(v_items) < 1 or jsonb_array_length(v_items) > 10 then
    raise exception 'invalid_items' using errcode='P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(case when v_phone = '-' then v_email else v_phone end), 818);
  select count(distinct coalesce(cart_code, id::text)) into v_count from studio_orders
   where (case when v_phone = '-' then customer_email = v_email else customer_phone = v_phone end) and created_at > now() - interval '24 hours';
  if v_count >= 5 then raise exception 'rate_limited' using errcode='P0001'; end if;
  v_cart := 'CART-' || lpad(nextval('studio_cart_seq')::text, 4, '0');
  for it in select value from jsonb_array_elements(v_items) loop
    v_r := create_studio_order(jsonb_build_object(
      'product', it->>'product', 'sheets', (it->>'sheets')::int, 'design', it->'design', 'summary', it->>'summary',
      'customer_phone', v_phone, 'customer_name', p->>'customer_name', 'customer_note', p->>'customer_note',
      'coupon', p->>'coupon', 'cart_code', v_cart, 'contact', p->'contact'));
    v_out := v_out || jsonb_build_array(v_r);
    v_total := v_total + coalesce((v_r->>'price')::int, 0);
    if coalesce((v_r->>'price')::int, 0) = 0 then v_quote := true; end if;
    if v_r->>'coupon' is not null then v_cp_used := v_r->>'coupon'; end if;
  end loop;
  -- S-323: יש בסל מוצר בלי מחיר = אין סכום סופי, ולכן אין תשלום באתר
  if v_quote then update studio_orders set pay_flow = null where cart_code = v_cart; end if;
  if v_cp_used is not null then update studio_coupons set uses = uses + 1 where code = v_cp_used; end if;
  return jsonb_build_object('cart_code', v_cart, 'total', v_total, 'items', v_out);
end $function$;

-- ── התראות ──
create or replace function notify.product_he(p text)
 returns text language sql immutable as $function$
  select case p when 'cards' then 'קלפים' when 'memory' then 'זיכרון' when 'quartets' then 'רביעיות' when 'bingo' then 'בינגו'
    when 'domino' then 'דומינו' when 'dice' then 'קוביות' when 'puzzle' then 'פאזל' when 'stickers' then 'מדבקות'
    when 'tangram' then 'טנגרם' when 'ludo' then 'לודו' when 'mug' then 'ספל' when 'tshirt' then 'חולצה' when 'subl' then 'מתנה'
    when 'snakes' then 'סולמות וחבלים' when 'keychains' then 'מחזיקי מפתחות' else coalesce(p,'') end; $function$;

-- S-323: " · טלפון (בוקר, ערב) · איסוף עצמי". בלי שם, מספר או כתובת
create or replace function notify.contact_he(p_method text, p_hours text[], p_delivery text)
 returns text language sql immutable as $function$
  select coalesce(' · ' || case p_method when 'whatsapp' then 'לדבר בוואטסאפ' when 'phone' then 'לדבר בטלפון' when 'email' then 'לכתוב במייל' end, '')
    || coalesce(' (' || (select string_agg(case h when 'morning' then 'בוקר' when 'noon' then 'צהריים' when 'afternoon' then 'אחר הצהריים' when 'evening' then 'ערב' end, ', ' order by i)
                           from unnest(p_hours) with ordinality u(h,i)) || ')', '')
    || coalesce(' · ' || case p_delivery when 'pickup' then 'איסוף עצמי' when 'registered' then 'דואר ישראל / תיבת חלוקה' when 'express' then 'שליח עד הבית' end, '')
$function$;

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
  for r in select id, code, product, sheets, price_ils, contact_method, contact_hours, delivery from public.studio_orders
             where not notified and status <> 'uploading' for update skip locked loop
    perform notify.send('🎈 הזמנה חדשה — ' || notify.product_he(r.product),
      coalesce(r.sheets::text,'?') || ' דפים · ' || coalesce(r.price_ils::text,'?') || ' ₪ · הזמנה ' || coalesce(r.code,'')
        || notify.contact_he(r.contact_method, r.contact_hours, r.delivery));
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

-- ── התשלום: גם איסוף עצמי וגם סל ──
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
  perform pg_advisory_xact_lock(hashtext(coalesce(p_ext,'')), 819); -- S-323: אותה הודעת תשלום פעמיים במקביל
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
  -- S-290 + S-323: הזמנה מהסטודיו — קלפים (link) או איסוף עצמי ששולם באתר (pickup). סל = יחידה אחת. לפי טלפון או מייל
  select array_agg(so.id) as ids, min(so.code) as code, min(so.product) as product, count(*) as n, min(so.cart_code) as cart,
         bool_or(so.pay_flow = 'link') as cards, sum(coalesce(so.price_ils,0) + coalesce(so.shipping_ils,0))::int as total,
         notify.contact_he(min(so.contact_method), min(so.contact_hours), min(so.delivery)) as how into s
    from public.studio_orders so
   where so.pay_flow in ('link','pickup') and not so.paid and so.status <> 'cancelled' and so.created_at > now() - interval '7 days'
     and ((length(ph) = 9 and right(regexp_replace(so.customer_phone,'\D','','g'), 9) = ph)
          or (p_email is not null and lower(so.customer_email) = lower(trim(p_email))))
   group by coalesce(so.cart_code, so.id::text)
   order by (sum(coalesce(so.price_ils,0) + coalesce(so.shipping_ils,0)) = p_amount) desc, max(so.created_at) desc
   limit 1;

  -- הזמנת הסטודיו גוברת רק אם הסכום שלה מדויק ושל מאצ׳טו לא, או שאין הזמנת מאצ׳טו בכלל
  if s.ids is not null and (o.id is null or (s.total = p_amount and o.total is distinct from p_amount)) then
    slnk := 'https://www.hoshaya.co.il/studio/?admin&order=' || s.code || '#admin-orders';
    if p_amount is null or s.total <> p_amount then
      update public.studio_orders
         set paid_amount = case when s.n = 1 then p_amount::int end, payment_ref = p_ext,
             pay_issue = 'שולם ' || amt || ' ₪ במקום ' || s.total || ' ₪'
       where id = any(s.ids);
      perform notify.send(case when s.cards then '⚠️ תשלום קלפים לא תואם' else '⚠️ תשלום לא תואם' end, 'שולם ' || amt || ' ₪, ההזמנה ' || s.total || ' ₪ · לחצו לפתיחת ההזמנות בסטודיו', slnk);
      return jsonb_build_object('ok',false,'reason','amount_mismatch','studio_order',s.ids[1]);
    end if;
    update public.studio_orders
       set paid = true, paid_at = now(), paid_amount = coalesce(price_ils,0) + coalesce(shipping_ils,0), payment_ref = p_ext, pay_issue = null
     where id = any(s.ids);
    perform notify.send('💳 שולם ' || amt || ' ₪ — ' || case when s.n > 1 then 'סל של ' || s.n || ' מוצרים' else 'הזמנת ' || notify.product_he(s.product) end || ' מהסטודיו',
                        'הזמנה ' || coalesce(s.cart, s.code) || s.how || ' · לחצו לפתיחת ההזמנה בסטודיו', slnk);
    return jsonb_build_object('ok',true,'studio_order',s.ids[1]);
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

-- מאצ'טו: הגבלת הצפה גם למי שכתב מייל בלי טלפון
create or replace function public.mpo_rate_limit() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if (select count(*) from public.matchito_print_orders
       where (case when new.phone is null then lower(email) = lower(new.email) else phone = new.phone end)
         and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from public.matchito_print_orders
       where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_many_orders' using errcode = 'P0001';
  end if;
  return new;
end $function$;
