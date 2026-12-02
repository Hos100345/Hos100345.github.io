-- S-233: מנהלים נוספים לסטודיו (הזמנות, שרשרת הדפסה, מחירים, קופונים, מכירות, קודים) — החלטת הושעיה 1/12/2026 "מנהלת מלאה בסטודיו".
-- המיילים בטבלה בלבד (הריפו ציבורי). service_role בלבד — אין policy.
-- המדיניות הקיימת (hoshaya@gmail.com) לא נגעה: נוספה לצדה מדיניות מקבילה ל-is_studio_admin() (policies מתחברות ב-OR).
-- הוספה:  insert into public.studio_admins (email, note) values (lower('name@example.com'), 'שם');
-- הסרה:   delete from public.studio_admins where email = lower('name@example.com');
-- ביטול מלא: drop policy ... "studio admins: ..." על כל טבלה + drop function public.is_studio_admin().
create table if not exists public.studio_admins (
  email text primary key check (email = lower(email)),
  note text,
  created_at timestamptz not null default now()
);
alter table public.studio_admins enable row level security;
revoke all on public.studio_admins from anon, authenticated;

-- הסטודיו קורא לה (rpc) כדי לדעת אם להציג מצב מנהל; ה-RLS משתמש בה כהרשאה האמיתית.
create or replace function public.is_studio_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt()->>'email'),'') = 'hoshaya@gmail.com'
      or exists (select 1 from public.studio_admins a where a.email = lower(coalesce(auth.jwt()->>'email','')));
$$;
revoke all on function public.is_studio_admin() from public, anon;
grant execute on function public.is_studio_admin() to authenticated;

do $$
declare r record;
begin
  for r in select * from (values
    ('studio_orders','SELECT'),('studio_orders','UPDATE'),('studio_orders','DELETE'),
    ('print_agents','ALL'),('print_jobs','ALL'),
    ('studio_ad_designs','SELECT'),('studio_ai_codes','SELECT'),('studio_ai_log','SELECT'),('studio_ai_requests','SELECT'),
    ('studio_blank_prices','UPDATE'),('studio_prices','UPDATE'),
    ('studio_coupons','ALL'),('studio_sales','ALL'),('studio_grants','ALL'),
    ('studio_downloads','SELECT'),('studio_ocr_codes','ALL'),('studio_ocr_log','SELECT')
  ) v(t, c) loop
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=r.t and policyname='studio admins: '||lower(r.c)) then
      execute format('create policy %I on public.%I for %s to authenticated using (public.is_studio_admin())%s',
        'studio admins: '||lower(r.c), r.t, r.c,
        case when r.c in ('ALL','UPDATE') then ' with check (public.is_studio_admin())' else '' end);
    end if;
  end loop;
end $$;

-- קבצי ההזמנות (bucket studio-orders): קריאה, מחיקה, העלאת גליל להדפסה
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and policyname='studio admins: read order files') then
    create policy "studio admins: read order files" on storage.objects for select to authenticated
      using (bucket_id='studio-orders' and public.is_studio_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and policyname='studio admins: delete order files') then
    create policy "studio admins: delete order files" on storage.objects for delete to authenticated
      using (bucket_id='studio-orders' and public.is_studio_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and policyname='studio admins: upload print batches') then
    create policy "studio admins: upload print batches" on storage.objects for insert to authenticated
      with check (bucket_id='studio-orders' and name like 'batch/%' and public.is_studio_admin());
  end if;
end $$;
