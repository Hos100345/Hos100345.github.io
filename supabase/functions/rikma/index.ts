// rikma — עבודות רקמה (W-119). הדף: /rikma/
// ⚠ verify_jwt=false: הרוקמת מזדהה במפתח אישי בכותרת x-rikma-key (ב-rikma_keys רק sha256 שלו).
//   המפתח: קישור ארוך ישן, או קוד משתמש של 8 ספרות (מוגבל ל-10 טעויות לכתובת רשת ב-15 דקות).
//   hold=true: הזמנה מהאתר שהושעיה עוד לא אישר. הרוקמת רואה אותה ולא יכולה לשנות.
//   הושעיה מזדהה בכניסה הרגילה של הסטודיו, והשרת בודק is_rikma_admin().
// הרוקמת: list, get, status (רק המעברים ב-WORKER), photo, dst. המנהל: כל אלה + create, edit, approve, keys, new_key, revoke_key.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-rikma-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const STATUSES = ["new", "work", "problem", "done", "delivered", "cancelled"];
const WORKER: Record<string, string[]> = { new: ["work", "problem"], work: ["done", "problem"], problem: ["work"], done: ["work"] };
const COLS = "id,num,created_at,updated_at,due_at,status,product,item_color,qty,place,wording,note,problem,threads,dst_path,dst_by,stitches,width_mm,height_mm,thumb,ref_path,photos,hold";
class Bad extends Error { constructor(m: string, public code = 400) { super(m); } }

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("rikma:" + s));
  return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
const str = (v: unknown, n: number) => { const s = String(v ?? "").trim().slice(0, n); return s || null; };
const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return v != null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
const bytes = (v: unknown, max: number) => {
  let b: Uint8Array;
  try { b = Uint8Array.from(atob(String(v || "")), (c) => c.charCodeAt(0)); } catch { throw new Bad("bad_file"); }
  if (!b.length || b.length > max) throw new Bad("file_size");
  return b;
};
const jpeg = (v: unknown, max: number) => { const b = bytes(v, max); if (b[0] !== 0xff || b[1] !== 0xd8) throw new Bad("bad_file"); return b; };
const dst = (v: unknown) => { const b = bytes(v, 3e6); if (b.length < 515 || b[0] !== 0x4c || b[1] !== 0x41) throw new Bad("bad_dst"); return b; }; // כותרת DST מתחילה ב-LA
const thumb = (v: unknown) => { const s = String(v || ""); return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 120000 ? s : null; };
const threads = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 30).map((t) => ({ hex: /^#[0-9a-f]{6}$/i.test(t?.hex) ? t.hex : "#888888", name: str(t?.name, 60) || "" }));
const dstInfo = (b: any) => ({ stitches: num(b.stitches, 0, 1e6), width_mm: num(b.width_mm, 0, 2000), height_mm: num(b.height_mm, 0, 2000), thumb: thumb(b.thumb), threads: threads(b.threads) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const ok = <T>(r: { data: T; error: any }) => { if (r.error) throw new Error(r.error.message); return r.data; };

    // ── מי פונה ──
    let who = "", admin = false;
    const key = (req.headers.get("x-rikma-key") || "").trim();
    if (key) {
      const short = /^\d{8}$/.test(key), net = "k:" + (await sha(req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown")).slice(0, 24);
      if (!short && !/^[A-Za-z0-9_-]{32,80}$/.test(key)) throw new Bad("bad_key", 401);
      if (short) {
        const n = await db.from("rikma_gate_tries").select("id", { count: "exact", head: true }).eq("who", net).gte("at", new Date(Date.now() - 9e5).toISOString());
        if (n.error) throw new Error(n.error.message); if ((n.count || 0) >= 10) throw new Bad("too_many_codes", 429);
      }
      const k: any = ok(await db.from("rikma_keys").select("id,name").eq("key_hash", await sha(key)).eq("active", true).maybeSingle());
      if (!k) { if (short) ok(await db.from("rikma_gate_tries").insert({ who: net })); throw new Bad("bad_key", 401); }
      who = k.name;
      await db.from("rikma_keys").update({ last_seen: new Date().toISOString() }).eq("id", k.id);
    } else {
      const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
      const { data, error } = await user.rpc("is_rikma_admin");
      if (error || data !== true) throw new Bad("not_admin", 401);
      admin = true; who = "הושעיה";
    }

    const b: any = await req.json().catch(() => { throw new Bad("bad_json"); });
    const action = String(b?.action || "");
    const now = new Date().toISOString();
    const bucket = db.storage.from("rikma");
    const put = async (path: string, data: Uint8Array, type: string) => { ok(await bucket.upload(path, data, { contentType: type })); return path; };
    const load = async () => {
      if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ""))) throw new Bad("bad_id");
      const j: any = ok(await db.from("rikma_jobs").select(COLS + ",log").eq("id", b.id).maybeSingle());
      if (!j || (!admin && j.status === "cancelled")) throw new Bad("not_found", 404);
      return j;
    };
    const save = async (j: any, patch: Record<string, unknown>, what: string) => {
      // עדכון מותנה בסטטוס שנקרא: שני אנשים שלוחצים יחד לא דורסים זה את זה
      const r: any = ok(await db.from("rikma_jobs").update({ ...patch, updated_at: now, log: [...j.log, { at: now, who, what }].slice(-100) }).eq("id", j.id).eq("status", j.status).eq("updated_at", j.updated_at).select(COLS).maybeSingle());
      if (!r) throw new Bad("changed", 409);
      return json({ ok: true, job: r });
    };

    if (action === "list") {
      let q = db.from("rikma_jobs").select(COLS).order("created_at", { ascending: false }).limit(200);
      if (!admin) q = q.neq("status", "cancelled");
      const g: any = ok(await db.from("rikma_gate").select("code").eq("id", 1).maybeSingle()); // כדי שדף הלקוח ייפתח לה בלי קוד נוסף
      const jobs: any[] = ok(await q) as any[], bare = jobs.filter((j) => !j.thumb && j.ref_path); // הזמנה מהאתר: התמונה שהלקוח ראה
      if (bare.length) { const s: any[] = ok(await bucket.createSignedUrls(bare.map((j) => j.ref_path), 3600)) as any[]; bare.forEach((j, i) => { j.thumb = s[i]?.signedUrl || null; }); }
      return json({ ok: true, who, admin, shop: g?.code || null, jobs });
    }
    if (action === "get") {
      const j = await load(); delete j.log;
      let file: string | null = null;
      if (j.dst_path) {
        const u = new Uint8Array(await (ok(await bucket.download(j.dst_path)) as Blob).arrayBuffer());
        let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
        file = btoa(s);
      }
      const paths = [j.ref_path, ...j.photos].filter(Boolean);
      const signed: any[] = paths.length ? ok(await bucket.createSignedUrls(paths, 3600)) as any[] : [];
      const url = (p: string) => signed.find((x) => x.path === p)?.signedUrl || null;
      return json({ ok: true, job: j, dst: file, ref: j.ref_path ? url(j.ref_path) : null, photos: j.photos.map(url).filter(Boolean) });
    }
    if (action === "status") {
      const j = await load(), to = String(b.status || "");
      if (!STATUSES.includes(to)) throw new Bad("bad_status");
      if (!admin && !(WORKER[j.status] || []).includes(to)) throw new Bad("not_allowed", 403);
      if (j.hold && !(admin && to === "cancelled")) throw new Bad("not_allowed", 403);
      const problem = to === "problem" ? str(b.problem, 1000) : null;
      if (to === "problem" && !problem) throw new Bad("no_problem_text");
      return await save(j, { status: to, problem }, to);
    }
    if (action === "photo") {
      const j = await load();
      if (j.photos.length >= 6) throw new Bad("too_many");
      const p = await put(`${j.id}/photo-${crypto.randomUUID()}.jpg`, jpeg(b.file, 4e6), "image/jpeg");
      return await save(j, { photos: [...j.photos, p] }, "photo");
    }
    if (action === "dst") { // קובץ מתוקן. הישן נשאר באחסון
      const j = await load();
      if (!admin && (j.hold || !["new", "work", "problem"].includes(j.status))) throw new Bad("not_allowed", 403);
      const p = await put(`${j.id}/${crypto.randomUUID()}.dst`, dst(b.file), "application/octet-stream");
      const back = admin && j.status === "problem" ? { status: "new", problem: null } : {};
      return await save(j, { ...dstInfo(b), dst_path: p, dst_by: who, ...back }, "dst");
    }

    if (!admin) throw new Bad("not_allowed", 403);
    const fields = () => {
      const product = str(b.product, 120); if (!product) throw new Bad("no_product");
      const due = b.due_at ? new Date(b.due_at) : null; if (due && isNaN(+due)) throw new Bad("bad_date");
      return { product, item_color: str(b.item_color, 60), qty: Math.round(num(b.qty, 1, 999) ?? 1), place: str(b.place, 120), wording: str(b.wording, 200), note: str(b.note, 1000), due_at: due?.toISOString() ?? null };
    };
    if (action === "create") {
      const f = fields(), id = crypto.randomUUID(), row: any = { id, ...f, log: [{ at: now, who, what: "create" }] };
      if (!b.file && !b.ref) throw new Bad("no_file");
      const d = b.file ? dst(b.file) : null, r = b.ref ? jpeg(b.ref, 4e6) : null;
      row.thumb = thumb(b.thumb);
      if (d) Object.assign(row, dstInfo(b), { dst_path: await put(`${id}/${crypto.randomUUID()}.dst`, d, "application/octet-stream"), dst_by: who });
      if (r) row.ref_path = await put(`${id}/ref.jpg`, r, "image/jpeg");
      return json({ ok: true, job: ok(await db.from("rikma_jobs").insert(row).select(COLS).single()) });
    }
    if (action === "approve") { // הזמנה מהאתר: מעכשיו הרוקמת יכולה להתחיל
      const j = await load(); if (!j.hold || j.status !== "new") throw new Bad("changed", 409);
      const r = await save(j, { hold: false }, "approve");
      ok(await db.from("rikma_orders").update({ status: "sent" }).eq("job_id", j.id));
      return r;
    }
    if (action === "edit") return await save(await load(), { ...fields(), ...(b.threads ? { threads: threads(b.threads) } : {}) }, "edit");
    if (action === "keys") return json({ ok: true, keys: ok(await db.from("rikma_keys").select("id,name,created_at,last_seen").eq("active", true).order("created_at")) });
    if (action === "new_key") {
      const name = str(b.name, 60); if (!name) throw new Bad("no_name");
      const raw = String(crypto.getRandomValues(new BigUint64Array(1))[0] % 90000000n + 10000000n); // קוד משתמש, 8 ספרות
      ok(await db.from("rikma_keys").insert({ name, key_hash: await sha(raw) }));
      return json({ ok: true, key: raw });
    }
    if (action === "revoke_key") { ok(await db.from("rikma_keys").update({ active: false }).eq("id", String(b.id || ""))); return json({ ok: true }); }
    throw new Bad("unknown_action");
  } catch (e) {
    if (e instanceof Bad) return json({ error: e.message }, e.code);
    console.error("rikma", String((e as Error)?.message || e));
    return json({ error: "server_error" }, 500);
  }
});
