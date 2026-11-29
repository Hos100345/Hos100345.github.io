-- S-222: ארכיון הזמנות במסך המנהל. הוספה בלבד — הזמנות קיימות נשארות כמו שהן (archived=false).
-- הוחל דרך MCP ב-29/11/2026. מחיקה: מדיניות "admin delete studio orders" + "admin delete studio order files" כבר קיימות.
alter table public.studio_orders add column if not exists archived boolean not null default false;
