-- W-98: קטגוריית עציצים בספרייה (עציץ קרמיקה 8519, S-297). רץ דרך MCP אחרי אישור הושעיה.
-- 1) עציצים נכנס לרשימת המוצרים — רקעים מתאימים לכל המוצרים, ולכן גם לעציץ.
create or replace function public.design_fit_products() returns text[] language sql immutable as $$
  select array['כוסות','עציצים','בקבוקים','מזוזות','תמונות','מחזיקי מפתחות','מעמדי טלפון','חולצות','סינרים','מגנטים','פאזלים ומשחקים','מתנות לבית','תיקים','ילקוטים וקלמרים','מטבח ותחתיות']
$$;
-- 2) עיצוב בקטגוריית עציצים → מתאים לעציץ, לכוס ולמתנות לבית (ניחוש; מנהל מתקן)
create or replace function public.design_autofit(cat text, title text, tags jsonb, out fits text[], out audience text)
 returns record language plpgsql immutable as $function$
declare t text := coalesce(title,''); k text; kids boolean := false; adults boolean := false;
begin
  fits := case cat
    when 'רקעים' then public.design_fit_products()
    when 'כוסות' then array['כוסות','בקבוקים','מטבח ותחתיות']
    when 'עציצים' then array['עציצים','כוסות','מתנות לבית']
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
end $function$;
-- 3) רקעים קיימים (לא ידני) — מקבלים את הרשימה החדשה (כולל עציצים)
update public.design_library set fits = public.design_fit_products() where category = 'רקעים' and not coalesce(fit_manual,false);
