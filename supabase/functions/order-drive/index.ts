// order-drive (S-351): הקבצים הגדולים של הזמנות שהודפסו ← תיקייה פרטית בדרייב של הושעיה, ובחזרה.
//   run {max?}       פעם ביום מ-pg_cron. מה עובר נקבע רק ב-SQL (order_drive_claim); max רק מקטין (ריצת ניסיון).
//   restore {id}     מנהל: מחזיר את קבצי ההזמנה ל-studio-orders (פתיחה / הדפסה מחדש). חוזרים לדרייב לבד אחרי שבוע.
//   drop {id}        מנהל: תיקיית ההזמנה בדרייב לפח (לפני מחיקה לתמיד).
// ⛔ מוחקים מ-Supabase רק אחרי ש-Code.gs קרא את הקובץ בחזרה מהדרייב והחזיר אותו גודל ואותו md5, ואחרי שהמזהים נשמרו ב-DB.
// הקבצים לא עוברים דרך כאן: Apps Script מוריד/מעלה בקישור חתום. סודות: DRIVE_ADS_URL, DRIVE_ADS_TOKEN (כמו ads-drive).
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const BUCKET = "studio-orders", KEEP = "preview.jpg", RUN_MS = 90000;
type F = { name: string; id: string; size: number; md5: string; mime: string };
type Stored = { name: string; size: number; md5: string; mime: string };

const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function drive(payload: Record<string, unknown>, ms = 60000) {
  const url = Deno.env.get("DRIVE_ADS_URL")?.trim(), token = Deno.env.get("DRIVE_ADS_TOKEN")?.trim();
  if (!url || !token) throw new Error("drive_not_configured");
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, admin: true, by: "admin", ...payload }), redirect: "follow", signal: AbortSignal.timeout(ms) });
  const d = await r.json().catch(() => null);
  if (!d) throw new Error("drive_http_" + r.status);
  if (!d.ok) throw new Error("drive_" + String(d.error).slice(0, 120));
  return d;
}
async function stored(id: string): Promise<Stored[]> {
  const { data, error } = await db.storage.from(BUCKET).list(id, { limit: 100 });
  if (error) throw new Error("list: " + error.message);
  return (data || []).filter((f) => f.id).map((f) => ({ name: f.name, size: Number(f.metadata?.size), md5: String(f.metadata?.eTag || "").replace(/"/g, ""), mime: String(f.metadata?.mimetype || "application/octet-stream") }));
}
async function setDrive(id: string, d: unknown) {
  const { error } = await db.from("studio_orders").update({ drive: d }).eq("id", id);
  if (error) throw new Error("db: " + error.message);
}

// deno-lint-ignore no-explicit-any
async function archive(o: any) {
  const prev: F[] = o.drive?.files || [], files = (await stored(o.id)).filter((f) => f.name !== KEEP);
  let folder = o.drive?.folder || null;
  const done: F[] = [];
  // תקלה כאן = כלום לא נמחק. ההזמנה נשארת busy (הקבצים בשרת, הסטודיו עובד רגיל), ואחרי שעה אפשר לנסות אותה שוב
  for (const f of files) {
    if (!/^[0-9a-f]{32}$/.test(f.md5) || !f.size) throw new Error("no_md5 " + f.name);
    const { data: s, error } = await db.storage.from(BUCKET).createSignedUrl(o.id + "/" + f.name, 600);
    if (error || !s) throw new Error("sign " + f.name);
    const r = await drive({ action: "order_put", folder: `${o.code} ${o.customer_name || ""}`.trim(), name: f.name, mime: f.mime, size: f.size, md5: f.md5, url: s.signedUrl });
    if (r.md5 !== f.md5 || r.size !== f.size || !r.id) throw new Error("verify " + f.name);
    folder = r.folderId; done.push({ name: f.name, id: r.id, size: f.size, md5: f.md5, mime: f.mime });
  }
  const names = new Set(done.map((f) => f.name));
  await setDrive(o.id, { state: "archived", at: new Date().toISOString(), folder, files: [...done, ...prev.filter((f) => !names.has(f.name))] });
  if (done.length) { // נכשל? הקבצים פשוט נשארים בשני המקומות
    const { error } = await db.storage.from(BUCKET).remove(done.map((f) => o.id + "/" + f.name));
    if (error) console.error("remove", o.code, error.message);
  }
  return done.reduce((a, f) => a + f.size, 0);
}

async function restore(id: string) {
  const { data: o, error } = await db.from("studio_orders").select("id,code,drive").eq("id", id).maybeSingle();
  if (error || !o) return json({ error: "ההזמנה לא נמצאה" }, 404);
  const d = o.drive;
  if (!d || d.state !== "archived" || !d.files?.length) return json({ ok: true, restored: 0 }); // busy / restored = הקבצים כאן
  const have = new Map((await stored(id)).map((f) => [f.name, f]));
  const need = (d.files as F[]).filter((f) => have.get(f.name)?.md5 !== f.md5);
  await Promise.all(need.map(async (f) => {
    const { data: s, error: e } = await db.storage.from(BUCKET).createSignedUploadUrl(id + "/" + f.name, { upsert: true });
    if (e || !s) throw new Error("sign " + f.name);
    await drive({ action: "order_send", id: f.id, mime: f.mime, url: s.signedUrl }, 90000);
  }));
  const now = new Map((await stored(id)).map((f) => [f.name, f]));
  const bad = (d.files as F[]).filter((f) => now.get(f.name)?.md5 !== f.md5).map((f) => f.name);
  if (bad.length) { console.error("restore verify", o.code, bad); return json({ error: "הקובץ מהדרייב לא הגיע שלם. נסו שוב" }, 502); }
  await setDrive(id, { ...d, state: "restored", at: new Date().toISOString() });
  return json({ ok: true, restored: need.length });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const body = await req.json().catch(() => ({})), action = String(body.action || "");
    if (action === "run") {
      const t0 = Date.now(), max = Number(body.max) || Infinity, out: string[] = [], failed: string[] = []; let bytes = 0;
      while (Date.now() - t0 < RUN_MS && failed.length < 3 && out.length + failed.length < max) {
        const { data, error } = await db.rpc("order_drive_claim", { p_limit: 1 });
        if (error) throw new Error("claim: " + error.message);
        const o = data?.[0]; if (!o) break;
        try { bytes += await archive(o); out.push(o.code); }
        catch (e) { console.error("archive", o.code, String(e)); failed.push(o.code + ": " + String((e as Error).message)); }
      }
      return json({ moved: out.length, bytes, failed });
    }
    // ── מכאן מנהל בלבד ──
    const auth = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
    const { data: adm } = await auth.rpc("is_studio_admin");
    if (adm !== true) return json({ error: "צריך כניסת מנהל" }, 401);
    const id = String(body.id || "");
    if (!/^[0-9a-f-]{36}$/.test(id)) return json({ error: "חסר מזהה" }, 400);
    if (action === "restore") return await restore(id);
    if (action === "drop") {
      const { data: o } = await db.from("studio_orders").select("drive").eq("id", id).maybeSingle();
      if (o?.drive?.folder) await drive({ action: "order_drop", folderId: o.drive.folder }).catch((e) => { if (!/not_found|No item/.test(String(e))) throw e; });
      return json({ ok: true });
    }
    return json({ error: "פעולה לא מוכרת" }, 400);
  } catch (e) {
    const m = String((e as Error)?.message || e); console.error("order-drive", m);
    return json({ error: /timed? ?out|abort/i.test(m) ? "הדרייב לא ענה בזמן. נסו שוב" : "הדרייב לא הצליח. נסו שוב", reason: m }, 502);
  }
});
