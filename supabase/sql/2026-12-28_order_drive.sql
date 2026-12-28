-- S-351: הקבצים הגדולים של הזמנות שהודפסו עוברים לדרייב של הושעיה (Edge Function order-drive). preview.jpg נשאר כאן.
-- drive = { state:'busy'|'archived'|'restored', at, folder, files:[{name,id,size,md5,mime}] } · null = עוד לא עברה.
alter table public.studio_orders add column if not exists drive jsonb;

-- בחירת ההזמנות להעברה (service_role בלבד). הכלל: הודפסה, עברו 7 ימים מההזמנה, מהדפסה אחרונה שלה ומהחזרה אחרונה מהדרייב.
create or replace function public.order_drive_claim(p_limit int default 1)
returns table (id uuid, code text, customer_name text, files jsonb, drive jsonb) language sql security definer set search_path = public as $$
  update public.studio_orders s
     set drive = jsonb_build_object('files', '[]'::jsonb) || coalesce(s.drive, '{}'::jsonb) || jsonb_build_object('state', 'busy', 'at', now())
   where s.id in (
     select x.id from public.studio_orders x
      where x.status = 'done'
        and x.created_at < now() - interval '7 days'
        and (x.drive is null
             or (x.drive->>'state' = 'restored' and (x.drive->>'at')::timestamptz < now() - interval '7 days')
             or (x.drive->>'state' = 'busy' and (x.drive->>'at')::timestamptz < now() - interval '1 hour')) -- ריצה שנקטעה
        and not exists (select 1 from public.print_jobs j where (j.order_id = x.id or x.id = any(j.order_ids))
              and (j.status not in ('printed','downloaded','cancelled') or greatest(j.created_at, j.claimed_at, j.done_at) > now() - interval '7 days'))
      order by x.created_at limit least(greatest(p_limit,1),20) for update skip locked)
  returning s.id, s.code, s.customer_name, s.files, s.drive;
$$;
revoke all on function public.order_drive_claim(int) from public, anon, authenticated;
grant execute on function public.order_drive_claim(int) to service_role;

-- פעם ביום, 01:45 UTC. המפתח הוא ה-anon הציבורי; קריאה מבחוץ לא מזיקה — מה עובר נקבע רק בכלל שלמעלה.
select cron.schedule('order-drive-daily', '45 1 * * *', $cron$
  select net.http_post(
    url := 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/order-drive',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer <ANON_KEY>"}'::jsonb,
    body := '{"action":"run"}'::jsonb, timeout_milliseconds := 150000);
$cron$);
