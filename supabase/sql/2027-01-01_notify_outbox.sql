-- S-369: התראות לטלפון שלא הולכות לאיבוד. notify.send רושם בתור, הפונקציה notify-push שולחת, ומה שנכשל נשלח שוב כל 5 דקות (עד יומיים).
create table if not exists public.notify_outbox (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  title text not null, msg text not null, click text not null,
  tries int not null default 0, claimed_at timestamptz, last_status int, sent_at timestamptz
);
alter table public.notify_outbox enable row level security; -- בלי policy: רק service_role
revoke all on public.notify_outbox from anon, authenticated;
create index if not exists notify_outbox_pending on public.notify_outbox (created_at) where sent_at is null;

create or replace function public.notify_claim() returns table (id bigint, title text, msg text, click text, topic text)
language sql security definer set search_path = '' as $$
  update public.notify_outbox o set claimed_at = now(), tries = o.tries + 1
  where o.id in (select p.id from public.notify_outbox p where p.sent_at is null and p.created_at > now() - interval '2 days'
                 and (p.claimed_at is null or p.claimed_at < now() - interval '2 minutes') order by p.id limit 10 for update skip locked)
  returning o.id, o.title, o.msg, o.click, (select v from notify.settings where k = 'ntfy_topic');
$$;
revoke all on function public.notify_claim() from public, anon, authenticated;
grant execute on function public.notify_claim() to service_role;

create or replace function notify.send(title text, msg text, click text) returns void language plpgsql security definer set search_path to 'notify','public' as $$
begin
  insert into public.notify_outbox (title, msg, click) values (send.title, send.msg,
    case when send.click ~ '^https://www\.hoshaya\.co\.il/' then send.click else 'https://www.hoshaya.co.il/manage.html#orders' end);
  perform net.http_post(url := 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/notify-push', body := '{}'::jsonb);
end $$;
create or replace function notify.send(title text, msg text) returns void language plpgsql security definer set search_path to 'notify','public' as $$
begin perform notify.send(send.title, send.msg, 'https://www.hoshaya.co.il/manage.html#orders'); end $$;

select cron.schedule('notify-retry', '*/5 * * * *', $c$
  select net.http_post(url := 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/notify-push', body := '{}'::jsonb)
  where exists (select 1 from public.notify_outbox where sent_at is null and created_at > now() - interval '2 days') $c$);

-- הרקמה: התראה על כל קובץ שנשמר או נשלח, ועל כל צילום שנוסף (הושעיה 1/1)
create or replace function notify.on_rikma_feedback() returns trigger language plpgsql security definer set search_path to 'notify','public' as $$
begin
  begin
    if (tg_op='INSERT' or new.photo_at is distinct from old.photo_at) and not new.hidden and not notify.is_rest_now() then
      perform notify.send(case when tg_op='UPDATE' then '📷 הגיע צילום של רקמה' when new.auto then '🧵 הרוקמת הורידה קובץ רקמה' else '🧵 הגיעה תוצאה של רקמה' end,
        'עבודה ' || new.num || coalesce(' · ' || left(new.info->>'text', 40), ''), 'https://www.hoshaya.co.il/studio/?p=rikma');
    end if;
  exception when others then raise warning 'rikma feedback notify: %', sqlerrm; end;
  return null;
end $$;
