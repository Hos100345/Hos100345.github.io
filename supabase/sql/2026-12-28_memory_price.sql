-- S-350: משחק זיכרון שמודפס אצלנו — מחיר לפי מספר ניירות A4.
-- ⛔ אותו חישוב כמו memPrice ב-studio/index.html (MEM_MIN / MEM_BASE / MEM_PER). משנים בשני המקומות.
create or replace function public.studio_memory_price(p_sheets integer)
 returns integer language sql immutable set search_path = ''
as $$ select greatest(70, 50 + 10 * greatest(p_sheets, 1)) $$;

-- create_studio_order קורא לה במקום studio_deck_price כשהמוצר הוא memory. מחליפים שורה אחת בפונקציה החיה, ונכשלים בקול אם היא השתנתה.
do $do$
declare d text := pg_get_functiondef('public.create_studio_order(jsonb)'::regprocedure);
  a text := 'then v_price := studio_deck_price(v_n); end if;';
  b text := 'then v_price := case when v_product = ''memory'' then studio_memory_price(v_sheets) else studio_deck_price(v_n) end; end if;';
begin
  if position(b in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'create_studio_order changed'; end if;
  execute replace(d, a, b);
end $do$;
