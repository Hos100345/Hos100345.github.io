-- W-?: כיבוי מוצר באתר. מוצר כבוי (enabled=false) נעלם ללקוחות מהחנות, מעמודי המשחקים ומהסטודיו.
-- המנהל רואה ומדליק חזרה ב-manage.html ← לשונית "מוצרים". key = ה-id של המוצר בסטודיו (studio/?p=<key>).
create table if not exists public.site_products (
  key text primary key,
  label text not null,
  enabled boolean not null default true,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.site_products enable row level security;
drop policy if exists site_products_read on public.site_products;
create policy site_products_read on public.site_products for select to anon, authenticated using (true);
drop policy if exists site_products_admin_update on public.site_products;
create policy site_products_admin_update on public.site_products for update to authenticated
  using (lower(coalesce((select auth.jwt()) ->> 'email','')) = 'hoshaya@gmail.com')
  with check (lower(coalesce((select auth.jwt()) ->> 'email','')) = 'hoshaya@gmail.com');
insert into public.site_products(key,label,sort) values
 ('cards','🃏 קלפים',10),('memory','🧠 משחק זיכרון',20),('quartets','👨‍👩‍👧‍👦 רביעיות',30),('bingo','🎯 בינגו',40),
 ('domino','🁫 דומינו',50),('dice','🎲 קוביות',60),('puzzle','🧩 פאזל',70),('tangram','🔷 טנגרם',80),('ludo','🎲 לודו',90),
 ('snakes','🪜 סולמות וחבלים',100),('tshirt','👕 חולצה',110),('mug','☕ ספל',120),('keychains','🔑 מחזיקי מפתחות',130),
 ('subl','🎁 מתנות מוכנות (סובלימציה)',140),('stickers','🏷️ מדבקות שם',150),('blessing','🌄 מדבקת ברכה',160),
 ('photo','✨ עריכת תמונות',170),('ocr','📝 מחלץ טקסט',180),('ad','📣 פרסומת',190)
on conflict (key) do nothing;
