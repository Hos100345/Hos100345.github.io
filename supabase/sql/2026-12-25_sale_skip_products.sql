-- ============================================================
-- S-327 (25/12/2026, הושעיה, יריד): 20% הנחה עד 16:00, "חוץ מהקלפים".
--   • studio_sales.skip_products = מוצרים שלא במבצע (שמות כמו ב-studio_orders.product).
--   • studio_sale() מחזיר גם skip (הרשימה) ו-now (שעון השרת), כדי שהדף יסיים את המבצע לבד גם אם נפתח קודם.
--   • create_studio_order: לא נותן הנחת מבצע למוצר שברשימה (גם בסל, מוצר-מוצר), ונותן 5 דקות אחרי הסיום
--     להזמנה שנשלחה בזמן והקבצים שלה עוד בהכנה.
-- הפונקציה מתעדכנת בהחלפת השורה האחת של המבצע, כדי לא לדרוס שינוי אחר בה. בלי השורה הצפויה = עוצר בשגיאה.
-- ============================================================
alter table public.studio_sales add column if not exists skip_products text[] not null default '{}';

create or replace function public.studio_sale()
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select coalesce((select jsonb_build_object('ok', true, 'id', s.id, 'title', s.title, 'percent', s.percent, 'ends_at', s.ends_at,
                                             'skip', to_jsonb(s.skip_products), 'now', now())
    from public.studio_sales s where s.active and now() >= s.starts_at and now() <= s.ends_at
    order by s.percent desc limit 1), jsonb_build_object('ok', false));
$function$;

do $do$
declare d text := pg_get_functiondef('public.create_studio_order(jsonb)'::regprocedure);
  a text := 'from studio_sales where active and now() >= starts_at and now() <= ends_at order by';
  b text := 'from studio_sales where active and now() >= starts_at and now() <= ends_at + interval ''5 minutes'' and not (v_product = any(skip_products)) order by';
begin
  if position(b in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'create_studio_order: sale line not found'; end if;
  execute replace(d, a, b);
end $do$;

-- המבצע עצמו (מופעל אחרי שהדפים עלו). 16:00 שעון ישראל:
-- insert into public.studio_sales (title, percent, ends_at, skip_products)
-- values ('הנחת יריד עד 16:00', 20, '2026-12-25 16:00:00 Asia/Jerusalem', '{cards,memory,quartets}');
