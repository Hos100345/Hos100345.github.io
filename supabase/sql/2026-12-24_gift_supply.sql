-- S-312: מחיר הספק לכל מוצר מ-js/gift-catalog.js. רק מנהלי הסטודיו (is_studio_admin) קוראים; אין כתיבה מהאתר.
-- ⛔ המחירים והספקים עצמם נמצאים רק ב-DB. לא מעלים אותם לריפו, כי הוא ציבורי.
create table if not exists public.gift_supply (
  item text primary key,    -- מזהה המוצר ב-GIFTS.items
  supplier text not null,
  price numeric(8,2),       -- מחיר ליחידה, לפני מע"מ
  sale numeric(8,2),        -- מחיר מבצע בקטלוג, לפני מע"מ
  note text
);
alter table public.gift_supply enable row level security;
revoke all on public.gift_supply from anon, authenticated;
grant select on public.gift_supply to authenticated;
create policy gift_supply_admin_read on public.gift_supply for select to authenticated using ((select public.is_studio_admin()));
