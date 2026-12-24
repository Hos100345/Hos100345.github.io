-- S-311: "מחכה להעלאה על האתר". כל משפחת מתנות מ-js/gift-catalog.js מוסתרת מלקוחות עד שיש לה שורה עם live=true.
-- הלקוחות קוראים; רק מנהלי הסטודיו (is_studio_admin) כותבים.
create table if not exists public.site_gifts (
  fam text primary key check (fam ~ '^[a-z0-9-]{1,40}$'),
  live boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.site_gifts enable row level security;
create policy site_gifts_read on public.site_gifts for select to anon, authenticated using (true);
create policy site_gifts_admin_insert on public.site_gifts for insert to authenticated with check ((select public.is_studio_admin()));
create policy site_gifts_admin_update on public.site_gifts for update to authenticated using ((select public.is_studio_admin())) with check ((select public.is_studio_admin()));
revoke all on public.site_gifts from anon, authenticated;
grant select on public.site_gifts to anon, authenticated;
grant insert, update on public.site_gifts to authenticated;
