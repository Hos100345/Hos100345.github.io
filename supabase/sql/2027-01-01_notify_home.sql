-- S-372: הקלפים מתחלקים לשני ערוצים (הושעיה 1/1): 🃏 בית דפוס (ntfy_topic) · 🏠 הדפסה בבית: מנוי מאצ׳טו וקובץ להורדה (ntfy_topic_home).
-- main_gets_all: סוגים שמגיעים בינתיים גם לערוץ הראשי, עד שמתחברים לערוץ החדש. '0' = אף אחד.
insert into notify.settings (k, v) select 'ntfy_topic_home', 'itz-home-' || replace(gen_random_uuid()::text, '-', '')
  where not exists (select 1 from notify.settings where k = 'ntfy_topic_home');
update notify.settings set v = 'home' where k = 'main_gets_all';
create or replace function notify.send(title text, msg text, click text, kind text) returns void language plpgsql security definer set search_path to 'notify','public' as $$
declare kd text := case when send.kind in ('subl','rikma','home') then send.kind else 'cards' end;
        t text := case kd when 'subl' then '👕 סובלימציה · ' when 'rikma' then '🧵 רקמה · ' when 'home' then '🏠 הדפסה בבית · ' else '🃏 בית דפוס · ' end || send.title;
        c text := case when send.click ~ '^https://www\.hoshaya\.co\.il/' then send.click else 'https://www.hoshaya.co.il/manage.html#orders' end;
begin
  if kd = 'cards' or kd = (select v from notify.settings where k = 'main_gets_all') then
    insert into public.notify_outbox (title, msg, click, kind) values (t, send.msg, c, kd);
  end if;
  if kd <> 'cards' then -- העובדת בסובלימציה נכנסת לסטודיו, לא ל-manage.html
    insert into public.notify_outbox (title, msg, click, kind, channel)
      values (t, send.msg, case when kd = 'subl' and c like '%/manage.html%' then 'https://www.hoshaya.co.il/studio/?admin#admin-orders' else c end, kd, 'ntfy_topic_' || kd);
  end if;
  perform net.http_post(url := 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/notify-push', body := '{}'::jsonb);
end $$;
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('notify.flush()'::regprocedure);
  n := replace(d, $q$coalesce(r.amount::text,'?') || ' ₪', null, notify.kind_of(r.product));$q$, $q$coalesce(r.amount::text,'?') || ' ₪', null, 'home');$q$);
  if n <> d then execute n; end if;
  d := pg_get_functiondef('notify.on_matchito_paid()'::regprocedure);
  n := replace(d, $q$matchito.html?admin', 'cards');$q$, $q$matchito.html?admin', 'home');$q$);
  if n <> d then execute n; end if;
end $do$;
