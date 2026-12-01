-- W-84: מנהלי ספרייה בלבד — אישור/דחייה/מחיקה/קוד שותף בספריית העיצובים, בלי שום הרשאה אחרת באתר.
-- design-library בודקת: ADMIN_EMAILS (מנהל האתר) או שורה כאן. service_role בלבד (אין policy) — המיילים לא בריפו הציבורי.
-- הוספה:  insert into public.design_library_admins (email, note) values (lower('name@example.com'), 'שם');
-- הסרה:   delete from public.design_library_admins where email = lower('name@example.com');
create table if not exists public.design_library_admins (
  email text primary key check (email = lower(email)),
  note text,
  created_at timestamptz not null default now()
);
alter table public.design_library_admins enable row level security;
revoke all on public.design_library_admins from anon, authenticated;
