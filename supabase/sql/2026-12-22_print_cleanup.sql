-- S-306: מחיקה אוטומטית של קבצי הדפסה (studio-orders/batch/) שבועיים אחרי שהעבודה הסתיימה.
-- ⛔ לא נמחקים לעולם: batch/hold/ (לפעם הבאה), עבודות בתור/בהורדה/ממתינות/שנכשלו, וקבצי ההזמנות עצמן ({order_id}/...).
-- הבחירה כאן (service_role בלבד); המחיקה עצמה דרך Storage API ב-Edge Function print-cleanup (מחיקה ב-SQL משאירה את הקובץ באחסון).
alter table public.print_jobs add column if not exists file_deleted_at timestamptz;

create or replace function public.print_cleanup_claim(p_limit int default 100)
returns table (id uuid, file text) language sql security definer set search_path = public as $$
  update public.print_jobs j set file_deleted_at = now()
   where j.id in (
     select x.id from public.print_jobs x
      where x.file_deleted_at is null
        and x.order_id is null
        and x.file like 'batch/%' and x.file not like 'batch/hold/%'
        and x.status in ('printed','downloaded','cancelled')
        and greatest(x.created_at, x.claimed_at, x.done_at) < now() - interval '14 days'
        -- אותו קובץ בעבודה אחרת שעוד לא הסתיימה מזמן = לא נוגעים
        and not exists (select 1 from public.print_jobs y where y.file = x.file and y.id <> x.id
              and (y.status not in ('printed','downloaded','cancelled') or greatest(y.created_at, y.claimed_at, y.done_at) >= now() - interval '14 days'))
      order by x.created_at limit least(greatest(p_limit,1),200) for update skip locked)
  returning j.id, j.file;
$$;
revoke all on function public.print_cleanup_claim(int) from public, anon, authenticated;
grant execute on function public.print_cleanup_claim(int) to service_role;

-- פעם ביום, 01:30 UTC. המפתח הוא ה-anon הציבורי; קריאה מבחוץ לא מזיקה — הפונקציה מוחקת רק מה שהכלל למעלה מתיר.
create extension if not exists pg_cron;
select cron.schedule('print-cleanup-daily', '30 1 * * *', $cron$
  select net.http_post(
    url := 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/print-cleanup',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer <ANON_KEY>"}'::jsonb,
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$cron$);
