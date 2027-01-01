-- S-371: שתי התראות נוספות (הושעיה 1/1): מנוי מאצ׳טו נקנה (קלפים), והדפסה נכשלה או נתקעה (סובלימציה).
create or replace function notify.on_matchito_paid() returns trigger language plpgsql security definer set search_path to 'notify','public' as $$
begin
  begin -- לעולם לא מפיל את רישום התשלום. הודעת תשלום כפולה = upsert על שורה שכבר paid, בלי התראה שנייה
    if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') and not notify.is_rest_now() then
      perform notify.send('💳 נקנה מנוי למאצ׳טו', coalesce(trim(to_char(new.amount, 'FM999990.##')), '?') || ' ₪' || coalesce(' · עד ' || new.tier || ' קלפים', ''),
        'https://www.hoshaya.co.il/matchito.html?admin', 'cards');
    end if;
  exception when others then raise warning 'matchito paid notify: %', sqlerrm; end;
  return null;
end $$;
revoke all on function notify.on_matchito_paid() from public, anon, authenticated;
create or replace trigger dobble_tx_notify after insert or update of status on public.dobble_transactions for each row execute function notify.on_matchito_paid();

alter table public.print_jobs add column if not exists stuck_alert_at timestamptz;
create or replace function notify.on_print_failed() returns trigger language plpgsql security definer set search_path to 'notify','public' as $$
begin
  begin
    if new.status = 'failed' and old.status is distinct from 'failed' and not notify.is_rest_now() then
      perform notify.send('⚠️ הדפסה נכשלה', coalesce(left(new.code, 60) || ' · ', '') || left(coalesce(new.error, 'שגיאה'), 120), 'https://www.hoshaya.co.il/studio/?admin#admin-orders', 'subl');
    end if;
  exception when others then raise warning 'print failed notify: %', sqlerrm; end;
  return null;
end $$;
revoke all on function notify.on_print_failed() from public, anon, authenticated;
create or replace trigger print_job_failed_notify after update of status on public.print_jobs for each row execute function notify.on_print_failed();

-- נתקעה = 15 דקות בתור או אצל המחשב ולא הודפסה (הדפסה רגילה מדווחת תוך 4 דקות). התראה אחת לכל העבודות יחד, פעם אחת לכל עבודה.
-- המערכת לא יודעת על נייר שנתקע בתוך המדפסת: מבחינתה הקובץ כבר נשלח.
create or replace function notify.print_stuck() returns int language plpgsql security definer set search_path to 'notify','public' as $$
declare n int; cs text; off boolean;
begin
  if notify.is_rest_now() then return 0; end if;
  with u as (update public.print_jobs set stuck_alert_at = now()
    where stuck_alert_at is null and created_at > now() - interval '3 days'
      and ((status = 'queued' and created_at < now() - interval '15 minutes') or (status = 'claimed' and claimed_at < now() - interval '15 minutes'))
    returning code)
  select count(*), left(string_agg(code, ', '), 80) into n, cs from u;
  if n = 0 then return 0; end if;
  select not exists (select 1 from public.print_agents where active and last_seen > now() - interval '5 minutes') into off;
  perform notify.send('⚠️ הדפסה נתקעה', case when off then 'המחשב של המדפסת לא מחובר' else 'מחכה יותר מ-15 דקות' end || coalesce(' · ' || cs, ''), 'https://www.hoshaya.co.il/studio/?admin#admin-orders', 'subl');
  return n;
end $$;
revoke all on function notify.print_stuck() from public, anon, authenticated;
select cron.schedule('notify-print-stuck', '*/5 * * * *', 'select notify.print_stuck()');
