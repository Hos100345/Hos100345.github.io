-- W-87: ספרייה חכמה — לכל עיצוב: לאילו מוצרים הוא מתאים (fits) ולאיזה קהל (audience).
-- ברירת מחדל = ניחוש אוטומטי לפי קטגוריה, כותרת ותיוגים (design_autofit). מנהל יכול לתקן ידנית → fit_manual=true,
-- ומאז הניחוש לא דורס את התיקון. רקעים מתאימים לכל המוצרים.
alter table public.design_library add column if not exists fits text[];
alter table public.design_library add column if not exists audience text;
alter table public.design_library add column if not exists fit_manual boolean not null default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'design_library_audience_check') then
    alter table public.design_library add constraint design_library_audience_check check (audience is null or audience in ('kids','adults','all'));
  end if;
end $$;

-- כל המוצרים שאפשר להתאים אליהם (גם כאלה שאין להם קטגוריה בספרייה: תיקים, ילקוטים, מטבח)
create or replace function public.design_fit_products() returns text[] language sql immutable as $$
  select array['כוסות','בקבוקים','מזוזות','תמונות','מחזיקי מפתחות','מעמדי טלפון','חולצות','סינרים','מגנטים','פאזלים ומשחקים','מתנות לבית','תיקים','ילקוטים וקלמרים','מטבח ותחתיות']
$$;

create or replace function public.design_autofit(cat text, title text, tags jsonb, out fits text[], out audience text)
language plpgsql immutable as $$
declare t text := coalesce(title,''); k text; kids boolean := false; adults boolean := false;
begin
  fits := case cat
    when 'רקעים' then public.design_fit_products()
    when 'כוסות' then array['כוסות','בקבוקים','מטבח ותחתיות']
    when 'בקבוקים' then array['בקבוקים','כוסות','תיקים']
    when 'תמונות' then array['תמונות','מעמדי טלפון','מגנטים','פאזלים ומשחקים','מתנות לבית']
    when 'מעמדי טלפון' then array['מעמדי טלפון','תמונות','מגנטים']
    when 'מחזיקי מפתחות' then array['מחזיקי מפתחות','מגנטים']
    when 'מגנטים' then array['מגנטים','מחזיקי מפתחות','תמונות']
    when 'פאזלים ומשחקים' then array['פאזלים ומשחקים','תמונות','ילקוטים וקלמרים','חולצות']
    when 'חולצות' then array['חולצות','תיקים','ילקוטים וקלמרים','כוסות','בקבוקים']
    when 'סינרים' then array['סינרים','מטבח ותחתיות']
    when 'מזוזות' then array['מזוזות']
    when 'מתנות לבית' then array['מתנות לבית','תמונות','מטבח ותחתיות','מגנטים']
    else array['תמונות','מגנטים','מעמדי טלפון','מתנות לבית'] end;
  if cat in ('רקעים','מזוזות') then audience := 'all'; return; end if;
  kids := cat = 'פאזלים ומשחקים'
    or t ~ '(ילד|ילדה|ילדים|(^|\s)לגן|גן ילדים|דינוזאור|חלל|טיל|אסטרונאוט|נסיכ|פיה|חד.קרן|גור |גורים|דובי|ארנב|תמנון|קפיברה|פינגווינ|טירה|רכבת|צוללת|כדורגל|ג׳ונגל|עננים מחייכים|יום הולדת|בלונים)';
  adults := t ~ '(קפה|אספרסו|קפוצ|מקינטה|(^|\s)תה(\s|$|,)|יין|בירה|סבא|סבתא|אבא|אמא|בעל|אישה|דוד|דודה|בוס|עבודה|משרד|סריגה|שף|מטבח|בישול|לחם|חלות|עייפ|הבוקר|בוקר טוב|וויי.פיי|זוגיות|נישואין|חתונה|(^|\s)הרב(\s|$)|דיוקן רב|מורה|שלום בבית|ברוך הבא|הבית שלי|העסק)';
  if tags is not null then
    for k in select jsonb_object_keys(tags) loop
      if k in ('בן','בת','ילד','ילדה','נכד','נכדה','תינוק') then kids := true; end if;
      if k in ('אבא','אמא','סבא','סבתא','בעל','אישה','דוד','דודה','בוס','מורה','גננת') then adults := true; end if;
    end loop;
  end if;
  audience := case when kids and not adults then 'kids' when adults and not kids then 'adults' else 'all' end;
end $$;

create or replace function public.design_library_fit_trg() returns trigger language plpgsql as $$
declare a record;
begin
  if new.fit_manual then return new; end if;
  select * into a from public.design_autofit(new.category, new.title, new.tags);
  new.fits := a.fits; new.audience := a.audience;
  return new;
end $$;

create or replace trigger design_library_fit before insert or update of category, title, tags, fit_manual on public.design_library
  for each row execute function public.design_library_fit_trg();

-- מילוי לכל מה שכבר בספרייה
update public.design_library set fit_manual = false where not fit_manual;
create index if not exists design_library_fits_gin on public.design_library using gin (fits);
