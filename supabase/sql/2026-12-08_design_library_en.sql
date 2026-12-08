-- W-91: תאום באנגלית לעיצובים עם כיתוב עברי (משימת דוט 10). אותה שורה, קובץ נוסף ב-en/<id>.<ext> בבקט design-library.
alter table public.design_library
  add column if not exists asset_path_en text,
  add column if not exists title_en text,
  add column if not exists width_en integer,
  add column if not exists height_en integer;

-- אסימוני ייבוא זמניים לפעולה import_en (רק sha256 של 'dle:'+token, עם תפוגה). service_role בלבד — RLS בלי policies.
create table if not exists public.design_library_import_tokens (
  token_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.design_library_import_tokens enable row level security;

-- באתר בשפה אחרת: עיצובים באנגלית קודם (בקשת הושעיה 8/12), אחריהם העבריים
alter table public.design_library add column if not exists has_en boolean generated always as (asset_path_en is not null) stored;
