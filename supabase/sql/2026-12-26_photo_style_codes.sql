-- S-333: קודים לציורים נוספים בסגנון AI (הושעיה 26/12: "לתת ללקוח שלוש פעמים ואם הוא רוצה יותר שיקבל קוד ממני").
-- טבלה נפרדת מ-studio_ai_codes בכוונה: קוד שם פותח גם את עורך הפרסומות ואת קבצי הדרייב. קוד מכאן מצייר בלבד.
-- גישה רק דרך Edge Function photo-style (service_role). בלי policies = אף דפדפן לא קורא ולא כותב.
create table if not exists public.photo_style_codes (
  code text primary key,
  note text not null default '',
  usage_limit integer not null check (usage_limit between 1 and 100),
  used integer not null default 0 check (used >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.photo_style_codes enable row level security;

-- תופס ציור אחד מהקוד לפני הקריאה למודל. מחזיר כמה נשארו, או null אם הקוד לא קיים / בוטל / נגמר
create or replace function public.photo_style_take(p_code text) returns integer
language sql security definer set search_path = '' as $$
  update public.photo_style_codes set used = used + 1
  where code = p_code and active and used < usage_limit
  returning usage_limit - used;
$$;
-- הציור נכשל — מחזיר את הציור לקוד
create or replace function public.photo_style_give(p_code text) returns void
language sql security definer set search_path = '' as $$
  update public.photo_style_codes set used = greatest(used - 1, 0) where code = p_code;
$$;
revoke all on function public.photo_style_take(text) from public, anon, authenticated;
revoke all on function public.photo_style_give(text) from public, anon, authenticated;
grant execute on function public.photo_style_take(text) to service_role;
grant execute on function public.photo_style_give(text) to service_role;

-- free_total = ציורים חינם ללקוח (למכשיר), לתמיד · ip_day = לכל היותר ביום מאותה כתובת אינטרנט, כדי שמחיקת הדפדפן לא תיתן עוד ועוד
update public.ai_tasks set params = params || '{"free_total":3,"ip_day":6}'::jsonb, updated_at = now() where id = 'photo_style';
