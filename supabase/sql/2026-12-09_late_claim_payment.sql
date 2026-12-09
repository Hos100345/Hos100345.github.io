-- D-114 (9/12/2026) — תשלום ששולם לפני שהיה ללקוחה קוד לא נקלט לעולם.
--
-- מה קרה: לקוחה שילמה 25 ₪ ב-24/11 (מדרגה 91). באותו רגע עוד לא היה לה קוד,
-- ולכן morning-webhook דילג על המימוש האוטומטי (AUTOCLAIM_SKIP). היא לא לחצה
-- "שילמתי — בחר קוד", וב-28/11 נרשמה בחינם עם אותו מייל וקיבלה קוד במדרגה 7.
-- register_free_code ו-redeem_access_code לא בדקו אם מחכה למייל הזה תשלום,
-- כך שהתשלום נשאר "paid" בלי מימוש והיא ראתה "שדרג" למרות ששילמה.
--
-- התיקון: claim_pending_payment_for(email) — אם למייל יש תשלום paid שלא מומש
-- וגם קוד פעיל, מממש את התשלום על הקוד הזה (דרך claim_access_code הקיימת).
-- נקרא מ-register_free_code (הרשמה/קוד קיים) ומ-redeem_access_code (כל כניסה עם קוד).
-- כך כל לקוחה ששילמה ונכנסת עם הקוד שלה מקבלת את המדרגה ששילמה עליה.

create or replace function public.claim_pending_payment_for(p_email text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_code text;
  r jsonb;
begin
  p_email := lower(trim(coalesce(p_email,'')));
  if p_email = '' then return null; end if;

  if not exists (
    select 1 from public.dobble_transactions
     where lower(coalesce(customer_email,'')) = p_email
       and status = 'paid' and claimed_at is null
  ) then
    return null;
  end if;

  select code into v_code
    from public.dobble_access_codes
   where lower(coalesce(created_for,'')) = p_email
     and is_active
     and (expires_at is null or expires_at > now())
   order by created_at asc
   limit 1;
  if v_code is null then return null; end if;

  r := public.claim_access_code(p_email, v_code);

  insert into public.events (event, code, label, actor, detail)
  values ('auto-claim', v_code, p_email, 'late-claim', r::text);

  return r;
end;
$function$;

revoke all on function public.claim_pending_payment_for(text) from public, anon, authenticated;

create or replace function public.register_free_code(p_email text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  existing public.dobble_access_codes%rowtype;
  owned    public.dobble_access_codes%rowtype;
  v_max    int;
begin
  p_email := lower(trim(coalesce(p_email,'')));
  p_code  := trim(coalesce(p_code,''));

  if p_email = '' or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('ok', false, 'reason', 'bad_email');
  end if;
  if length(p_code) < 4 or length(p_code) > 20 or p_code ~ '\s' then
    return jsonb_build_object('ok', false, 'reason', 'bad_code_format');
  end if;

  -- v2 (23/08/2026): סימטרי ל-claim_access_code. אם למייל כבר יש קוד פעיל ותקף —
  -- מחזירים אותו במקום ליצור שני.
  select * into owned
  from public.dobble_access_codes
  where lower(coalesce(created_for,'')) = p_email
    and is_active
    and (expires_at is null or expires_at > now())
  order by created_at asc
  limit 1;

  if found then
    -- v3 (9/12/2026): תשלום שמחכה למייל הזה — לממש עכשיו.
    perform public.claim_pending_payment_for(p_email);
    select coalesce(max_order,7) into v_max from public.dobble_access_codes where id = owned.id;
    if owned.code = p_code then
      return jsonb_build_object('ok', true, 'code', owned.code,
                                'max_order', v_max, 'existing', true);
    end if;
    return jsonb_build_object('ok', false, 'reason', 'already_registered',
                              'code', owned.code, 'max_order', v_max);
  end if;

  select * into existing from public.dobble_access_codes where code = p_code for update;
  if found then
    return jsonb_build_object('ok', false, 'reason', 'code_taken');
  end if;

  insert into public.dobble_access_codes (code, type, max_order, created_for, is_active)
  values (p_code, 'pass', 7, p_email, true);

  -- v3 (9/12/2026): מי ששילמה לפני שבחרה קוד ונרשמה בחינם — מקבלת את מה ששילמה.
  perform public.claim_pending_payment_for(p_email);
  select coalesce(max_order,7) into v_max from public.dobble_access_codes where code = p_code;

  return jsonb_build_object('ok', true, 'code', p_code, 'max_order', v_max, 'existing', false);
end;
$function$;

create or replace function public.redeem_access_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  rec public.dobble_access_codes%rowtype;
begin
  select * into rec from public.dobble_access_codes where code = p_code for update;

  if not found then
    return jsonb_build_object('valid', false, 'reason', 'not_found');
  end if;
  if rec.is_active = false then
    return jsonb_build_object('valid', false, 'reason', 'inactive');
  end if;
  if rec.expires_at is not null and rec.expires_at < now() then
    return jsonb_build_object('valid', false, 'reason', 'expired');
  end if;
  if rec.usage_limit is not null and rec.current_usage >= rec.usage_limit then
    return jsonb_build_object('valid', false, 'reason', 'exhausted');
  end if;

  -- v2 (9/12/2026): תשלום שמחכה למייל של הקוד — לממש לפני שמחזירים מדרגה.
  if coalesce(rec.created_for,'') <> '' then
    perform public.claim_pending_payment_for(rec.created_for);
    select * into rec from public.dobble_access_codes where id = rec.id;
  end if;

  update public.dobble_access_codes
     set current_usage = current_usage + 1
   where id = rec.id;

  return jsonb_build_object(
    'valid', true,
    'type', rec.type,
    'max_order', coalesce(rec.max_order, 7),
    'uses_remaining',
      case when rec.usage_limit is null then null
           else rec.usage_limit - (rec.current_usage + 1) end,
    'expires_at', rec.expires_at
  );
end;
$function$;
