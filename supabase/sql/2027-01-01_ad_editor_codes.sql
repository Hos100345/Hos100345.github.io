-- S-370: קוד לעורך הפרסומות בלי AI (הושעיה 1/1: "קוד גישה שהוא יכול להשתמש בעורך הפרסומות בלי להשתמש במנועי ai").
-- editor=true = הקוד פתוח לעורך, ורק דרך Edge Function ad-access (כניסה + עיצובים בענן).
-- ⛔ active נשאר false בכוונה: ai-image, ads-drive ו-gift-ideas מקבלים רק קוד active, ולכן הם דוחים אותו בשרת.
-- לסגור קוד כזה = editor=false. לעולם לא להפוך אותו ל-active.
alter table public.studio_ai_codes add column if not exists editor boolean not null default false;
alter table public.studio_ai_codes add constraint studio_ai_codes_editor_no_ai check (not editor or (not active and usage_limit = 0));

-- המנהל פותח, סוגר ומפעיל קודים כאלה מהסטודיו. רק שורות בלי AI — קוד עם AI עדיין נוצר רק ב-SQL.
create policy studio_ai_codes_editor_insert on public.studio_ai_codes for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'hoshaya@gmail.com' and editor and not active and usage_limit = 0);
create policy studio_ai_codes_editor_update on public.studio_ai_codes for update to authenticated
  using ((auth.jwt() ->> 'email') = 'hoshaya@gmail.com' and not active and usage_limit = 0)
  with check ((auth.jwt() ->> 'email') = 'hoshaya@gmail.com' and not active and usage_limit = 0);
