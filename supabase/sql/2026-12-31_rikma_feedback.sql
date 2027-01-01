-- S-367: הרוקמת שולחת להושעיה את קובץ ה-DST ותמונה של מה שיצא, כדי לתקן את התוכנה (/rikma/dst/, Edge Function rikma-feedback).
-- RLS דלוק בלי policies: רק הפונקציה (service_role) ניגשת. הקבצים: bucket rikma, תיקיית feedback/.
create table if not exists public.rikma_feedback (
  id uuid primary key,
  num int generated always as identity unique,
  created_at timestamptz not null default now(),
  version text, note text,
  info jsonb not null default '{}',       -- גודל, תפרים, חוטים והגדרות, כדי לשחזר
  dst_path text, sim_path text, orig_path text,
  photos jsonb not null default '[]',
  who text not null,                      -- גיבוב של כתובת הרשת, רק להגבלת כמות
  done_at timestamptz
);
alter table public.rikma_feedback enable row level security;
revoke all on public.rikma_feedback from anon, authenticated;
grant select, insert, update on public.rikma_feedback to service_role;
create index if not exists rikma_feedback_time on public.rikma_feedback (created_at desc);

create or replace function notify.on_rikma_feedback() returns trigger language plpgsql security definer set search_path to 'notify','public' as $$
begin
  begin
    if not notify.is_rest_now() then
      perform notify.send('🧵 הגיעה תוצאה של רקמה', 'שליחה ' || new.num || coalesce(' · גרסה ' || new.version, ''), 'https://www.hoshaya.co.il/studio/?p=rikma');
    end if;
  exception when others then raise warning 'rikma feedback notify: %', sqlerrm; end;
  return null;
end $$;
revoke all on function notify.on_rikma_feedback() from public, anon, authenticated;
create or replace trigger rikma_feedback_notify after insert on public.rikma_feedback for each row execute function notify.on_rikma_feedback();

-- S-369: שמירה אוטומטית. הורדת קובץ בדף של הרוקמת (עם קוד משתמש) נשמרת לבד, והצילום נוסף לאותה שורה.
alter table public.rikma_feedback add column if not exists auto boolean not null default false;
alter table public.rikma_feedback add column if not exists key_id uuid references public.rikma_keys(id) on delete set null;
alter table public.rikma_feedback add column if not exists hash text;
alter table public.rikma_feedback add column if not exists photo_at timestamptz;
alter table public.rikma_feedback add column if not exists hidden boolean not null default false; -- שורת בדיקה: לא ברשימה של הושעיה ובלי התראה
create unique index if not exists rikma_feedback_key_hash on public.rikma_feedback (key_id, hash) where hash is not null;
-- פונקציית ההתראה העדכנית: 2027-01-01_notify_outbox.sql
create or replace trigger rikma_feedback_photo after update of photo_at on public.rikma_feedback for each row execute function notify.on_rikma_feedback();
