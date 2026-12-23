// print-cleanup (S-308): מוחק קבצי הדפסה מ-studio-orders/batch/ שבועיים אחרי שהעבודה הסתיימה. רץ פעם ביום מ-pg_cron.
// מה מותר למחוק נקבע רק ב-SQL (print_cleanup_claim) — אין כאן שום קלט מהקורא.
import { createClient } from "jsr:@supabase/supabase-js@2";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("print_cleanup_claim", { p_limit: 100 });
  if (error) { console.error("print-cleanup claim", error.message); return json({ error: "claim_failed" }, 500); }
  const rows = (data || []) as { id: string; file: string }[];
  if (!rows.length) return json({ deleted: 0 });
  const { error: re } = await db.storage.from("studio-orders").remove([...new Set(rows.map((r) => r.file))]);
  if (re) {
    // המחיקה נכשלה — מבטלים את הסימון, והריצה הבאה תנסה שוב
    await db.from("print_jobs").update({ file_deleted_at: null }).in("id", rows.map((r) => r.id));
    console.error("print-cleanup remove", re.message);
    return json({ error: "remove_failed" }, 500);
  }
  return json({ deleted: rows.length });
});
