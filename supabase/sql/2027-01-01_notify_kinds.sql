-- S-370: שלושה סוגי התראות: קלפים ומשחקים / סובלימציה / רקמה (הושעיה 1/1). הסוג בתחילת הכותרת, וערוץ ntfy לכל סוג, כדי שאפשר יהיה לקבוע צליל או שקט לכל אחד.
-- notify.settings: ntfy_topic (קלפים) / ntfy_topic_subl (גם לעובדת) / ntfy_topic_rikma. main_gets_all=1: הערוץ הראשי מקבל גם את השאר, עד שהושעיה מתחבר לערוצים החדשים; אז 0. שמות הערוצים רק במסד, לא כאן.
insert into notify.settings (k, v) select 'ntfy_topic_subl', 'itz-subl-' || replace(gen_random_uuid()::text, '-', '')
  where not exists (select 1 from notify.settings where k = 'ntfy_topic_subl');
insert into notify.settings (k, v) select 'ntfy_topic_rikma', 'itz-rikma-' || replace(gen_random_uuid()::text, '-', '')
  where not exists (select 1 from notify.settings where k = 'ntfy_topic_rikma');
insert into notify.settings (k, v) select 'main_gets_all', '1' where not exists (select 1 from notify.settings where k = 'main_gets_all');
alter table public.notify_outbox add column if not exists kind text not null default 'cards';
alter table public.notify_outbox add column if not exists channel text not null default 'ntfy_topic';

create or replace function notify.kind_of(p text) returns text language sql immutable set search_path = '' as $$
  select case when p in ('mug','tshirt','subl','keychains') then 'subl' else 'cards' end $$;
create or replace function notify.kind_of_orders(ids uuid[]) returns text language sql stable set search_path = '' as $$
  select case when exists (select 1 from public.studio_orders where id = any(ids) and notify.kind_of(product) = 'subl') then 'subl' else 'cards' end $$;

create or replace function public.notify_claim() returns table (id bigint, title text, msg text, click text, topic text)
language sql security definer set search_path = '' as $$
  update public.notify_outbox o set claimed_at = now(), tries = o.tries + 1
  where o.id in (select p.id from public.notify_outbox p where p.sent_at is null and p.created_at > now() - interval '2 days'
                 and (p.claimed_at is null or p.claimed_at < now() - interval '2 minutes') order by p.id limit 10 for update skip locked)
  returning o.id, o.title, o.msg, o.click, (select v from notify.settings where k = o.channel);
$$;

create or replace function notify.send(title text, msg text, click text, kind text) returns void language plpgsql security definer set search_path to 'notify','public' as $$
declare kd text := case when send.kind in ('subl','rikma') then send.kind else 'cards' end;
        t text := case kd when 'subl' then '👕 סובלימציה · ' when 'rikma' then '🧵 רקמה · ' else '🃏 קלפים · ' end || send.title;
        c text := case when send.click ~ '^https://www\.hoshaya\.co\.il/' then send.click else 'https://www.hoshaya.co.il/manage.html#orders' end;
begin
  if kd = 'cards' or coalesce((select v from notify.settings where k = 'main_gets_all'), '1') = '1' then
    insert into public.notify_outbox (title, msg, click, kind) values (t, send.msg, c, kd);
  end if;
  if kd <> 'cards' then -- העובדת נכנסת לסטודיו, לא ל-manage.html
    insert into public.notify_outbox (title, msg, click, kind, channel)
      values (t, send.msg, case when kd = 'subl' and c like '%/manage.html%' then 'https://www.hoshaya.co.il/studio/?admin#admin-orders' else c end, kd, 'ntfy_topic_' || kd);
  end if;
  perform net.http_post(url := 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/notify-push', body := '{}'::jsonb);
end $$;
create or replace function notify.send(title text, msg text, click text) returns void language plpgsql security definer set search_path to 'notify','public' as $$
begin perform notify.send(send.title, send.msg, send.click, 'cards'); end $$;

-- מי שקורא לשליחה מוסר את הסוג
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('notify.flush()'::regprocedure);
  n := replace(d, 'notify.contact_he(r.contact_method, r.contact_hours, r.delivery));', 'notify.contact_he(r.contact_method, r.contact_hours, r.delivery), null, notify.kind_of(r.product));');
  n := replace(n, $q$coalesce(r.amount::text,'?') || ' ₪');$q$, $q$coalesce(r.amount::text,'?') || ' ₪', null, notify.kind_of(r.product));$q$);
  if n <> d then execute n; end if;
  d := pg_get_functiondef('public.mpo_mark_paid(text,numeric,text,text,text)'::regprocedure);
  n := replace(d, ', slnk);', ', slnk, notify.kind_of_orders(s.ids));');
  if n <> d then execute n; end if;
  d := pg_get_functiondef('notify.on_rikma_order()'::regprocedure);
  n := replace(replace(d, '🧵 הזמנת רקמה חדשה', 'הזמנה חדשה'), $q$/studio/?p=rikma');$q$, $q$/studio/?p=rikma', 'rikma');$q$);
  if n <> d then execute n; end if;
  d := pg_get_functiondef('notify.on_rikma_feedback()'::regprocedure);
  n := replace(replace(replace(replace(d, '📷 הגיע צילום של רקמה', 'הגיע צילום'), '🧵 הרוקמת הורידה קובץ רקמה', 'הרוקמת הורידה קובץ'), '🧵 הגיעה תוצאה של רקמה', 'הגיעה תוצאה'), $q$/studio/?p=rikma');$q$, $q$/studio/?p=rikma', 'rikma');$q$);
  if n <> d then execute n; end if;
end $do$;
