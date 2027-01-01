// notify-push — S-369: שולח לטלפון של הושעיה את ההתראות שמחכות ב-public.notify_outbox, דרך ntfy.
// למה לא ישר ממסד הנתונים: ntfy מגביל 250 הודעות ביום לכתובת, והכתובת של מסד הנתונים משותפת ומלאה כל יום. מכאן יוצאים מכתובת אחרת.
// ⚠ verify_jwt=false: הקריאה רק מרוקנת את מה שכבר מחכה. אין קלט, והתשובה לא מגלה תוכן. מה שלא נשלח נשאר, ו-cron מנסה שוב כל 5 דקות.
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("notify_claim");
  if (error) { console.error("claim", error.message); return Response.json({ ok: false }, { status: 500 }); }
  let sent = 0;
  for (const r of data || []) {
    let st = 0;
    try {
      const x = await fetch("https://ntfy.sh", { method: "POST", signal: AbortSignal.timeout(10000), body: JSON.stringify({ topic: r.topic, title: r.title, message: r.msg, priority: 4, click: r.click }) });
      st = x.status; await x.body?.cancel();
    } catch (e) { console.error("ntfy", String(e)); }
    const { error: e2 } = await db.from("notify_outbox").update(st === 200 ? { sent_at: new Date().toISOString(), last_status: st } : { last_status: st }).eq("id", r.id);
    if (e2) console.error("mark", e2.message);
    if (st === 200) sent++; else if (st === 429) break;
  }
  return Response.json({ ok: true, sent });
});
