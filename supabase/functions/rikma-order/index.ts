// rikma-order — S-368: הזמנת רקמה מלקוח, מתוך /rikma/shop/.
// ⚠ verify_jwt=false: send פתוח בלי כניסה. המכירה סגורה כל עוד אין שורה פתוחה ב-site_products (key='rikma').
//   קוד כניסה: כל עוד יש code בטבלה rikma_gate, גם open וגם send דורשים אותו. open מחזיר גם קישורים חתומים לתמונות האמיתיות (לא בריפו הציבורי).
//   פתיחה לקהל = update rikma_gate set code=null. אין קוד בריפו.
//   המחיר נקבע כאן לפי PRICES, לא לפי הדפדפן. שינוי מחיר = גם ב-rikma/products.js.
//   כל הזמנה נכנסת מיד גם לרשימה של הרוקמת (rikma_jobs, hold=true), בלי שם, טלפון, כתובת והערה של הלקוח.
//   list, status, forward: רק הושעיה (לא כל מנהלי הסטודיו), השרת בודק is_rikma_admin(). forward = אישור: hold=false.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const PRICES: Record<string, number> = { hand: 30, face: 70, body: 120, giant: 150, four: 150, robe: 300, velvet: 350, kids: 250, pillow: 130, cape: 220, couple: 750, cake: 400 };
const NAMES: Record<string, string> = {"hand":"מגבת ידיים 30 על 50 ס״מ","face":"מגבת פנים 50 על 90 ס״מ","body":"מגבת גוף 70 על 130 ס״מ","giant":"מגבת ענק 100 על 140 ס״מ","four":"4 מגבות קטנות 30 על 30 ס״מ כל אחת","robe":"חלוק מגבת למבוגרים, בלי כובע","velvet":"חלוק קטיפה למבוגרים","kids":"חלוק לילדים","pillow":"כרית שנפתחת לשמיכה","cape":"שמיכה־שכמייה עם כובע","couple":"ערכת חתן כלה 2 חלוקי קטיפה, 2 מגבות פנים ו־4 מגבות ידיים","cake":"עוגת מגבות 2 מגבות גוף, 2 מגבות פנים ו־2 מגבות ידיים"};
const TRIES = 10; // ניסיונות קוד שגויים לכתובת רשת ב-15 דקות
const PER_IP = 6, PER_DAY = 60, MAX_BODY = 20e6;
class Bad extends Error { constructor(m: string, public code = 400) { super(m); } }

const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("rikma-or:" + s)))).slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || null;
const bytes = (v: unknown, max: number) => {
  let b: Uint8Array;
  try { b = Uint8Array.from(atob(String(v || "")), (c) => c.charCodeAt(0)); } catch { throw new Bad("bad_file"); }
  if (!b.length || b.length > max) throw new Bad("file_size");
  return b;
};
const jpeg = (v: unknown) => { const b = bytes(v, 4e6); if (b[0] !== 0xff || b[1] !== 0xd8) throw new Bad("bad_file"); return b; };
const dst = (v: unknown) => { const b = bytes(v, 3e6); if (b.length < 515 || b[0] !== 0x4c || b[1] !== 0x41) throw new Bad("bad_dst"); return b; };
const phone = (v: unknown) => { let d = String(v ?? "").replace(/\D/g, ""); if (d.startsWith("972")) d = "0" + d.slice(3); return /^05\d{8}$/.test(d) ? d : null; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    if (Number(req.headers.get("content-length") || 0) > MAX_BODY) throw new Bad("file_size", 413);
    const text = await req.text(); if (text.length > MAX_BODY) throw new Bad("file_size", 413);
    let b: any; try { b = JSON.parse(text); } catch { throw new Bad("bad_json"); }
    if (!b || typeof b !== "object") throw new Bad("bad_json");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const ok = <T>(r: { data: T; error: any }) => { if (r.error) throw new Error(r.error.message); return r.data; };
    const bucket = db.storage.from("rikma");

    const who = await sha(req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown");
    const gate = async () => {
      const g: any = ok(await db.from("rikma_gate").select("code,photos").eq("id", 1).maybeSingle());
      if (!g) throw new Error("no gate row"); // בלי שורה: סגור, לא פתוח
      if (!g.code) return g;
      const c = String(b.code ?? "").trim(); if (!c) throw new Bad("code", 401);
      const n = await db.from("rikma_gate_tries").select("id", { count: "exact", head: true }).eq("who", who).gte("at", new Date(Date.now() - 9e5).toISOString());
      if (n.error) throw new Error(n.error.message); if ((n.count || 0) >= TRIES) throw new Bad("too_many_codes", 429);
      if (c !== g.code) { ok(await db.from("rikma_gate_tries").insert({ who })); throw new Bad("bad_code", 401); }
      return g;
    };

    const makeJob = async (o: any, hold: boolean) => {
      const i = o.info || {}, n = (v: unknown) => (Number.isFinite(Number(v)) && v != null ? Number(v) : null);
      const th = (Array.isArray(i.threads) ? i.threads : []).slice(0, 30).map((t: any) => ({ hex: /^#[0-9a-f]{6}$/i.test(t?.hex) ? t.hex : "#888888", name: str(t?.name, 60) || "" }));
      const j: any = ok(await db.from("rikma_jobs").insert({ product: NAMES[o.product] || o.product, item_color: o.color, qty: o.qty, wording: i.mode === "name" ? str(i.text, 200) : null, note: null, threads: th, dst_path: o.dst_path, dst_by: "האתר", stitches: n(i.stitches), width_mm: n(i.w), height_mm: n(i.h), ref_path: o.shot_path || o.sim_path, hold, log: [{ at: new Date().toISOString(), who: "האתר", what: "create" }] }).select("id,num").single());
      ok(await db.from("rikma_orders").update({ job_id: j.id }).eq("id", o.id));
      return j;
    };

    if (b.action === "open") {
      const g = await gate(), list: any[] = Array.isArray(g.photos) ? g.photos : [];
      const s: any[] = list.length ? ok(await bucket.createSignedUrls(list.map((p) => `shop/${p}.webp`), 21600)) as any[] : [];
      return json({ ok: true, locked: !!g.code, photos: list.map((id, i) => ({ id, url: s[i]?.signedUrl })).filter((p) => p.url) });
    }
    if (b.action === "send") {
      await gate();
      const open: any = ok(await db.from("site_products").select("enabled").eq("key", "rikma").maybeSingle());
      if (!open?.enabled) throw new Bad("closed", 403);
      const product = String(b.product || ""), unit = Object.hasOwn(PRICES, product) ? PRICES[product] : 0, qty = Number(b.qty);
      if (!unit) throw new Bad("bad_product");
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw new Bad("bad_qty");
      if (Number(b.price) !== unit * qty) throw new Bad("price", 409); // הדף אצל הלקוח ישן: לא מפתיעים במחיר אחר
      const name = str(b.name, 80), how = ["whatsapp", "phone", "email"].includes(b.how) ? b.how : null, delivery = ["pickup", "ship"].includes(b.delivery) ? b.delivery : null;
      if (!name) throw new Bad("no_name"); if (!how || !delivery) throw new Bad("bad_choice");
      const tel = how === "email" ? null : phone(b.phone), email = how === "email" ? str(b.email, 120) : null;
      if (how === "email" ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || "") : !tel) throw new Bad(how === "email" ? "invalid_email" : "invalid_phone");
      const a = b.address || {}, address = delivery === "ship" ? { city: str(a.city, 60), street: str(a.street, 80), house: str(a.house, 10), zip: str(a.zip, 10) } : null;
      if (address && (!address.city || !address.street || !address.house)) throw new Bad("invalid_address");
      const since = new Date(Date.now() - 864e5).toISOString(), rows: any[] = ok(await db.from("rikma_orders").select("who").gte("created_at", since).limit(PER_DAY)) as any[];
      if (rows.length >= PER_DAY || rows.filter((r) => r.who === who).length >= PER_IP) throw new Bad("too_many", 429);
      const d = dst(b.file), sim = jpeg(b.sim), shot = b.shot ? jpeg(b.shot) : null, orig = b.orig ? jpeg(b.orig) : null;
      const info = b.info && typeof b.info === "object" && !Array.isArray(b.info) && JSON.stringify(b.info).length < 8000 ? b.info : {};
      const id = crypto.randomUUID(), put = async (n: string, u: Uint8Array, t: string) => { const p = `orders/${id}/${n}`; ok(await bucket.upload(p, u, { contentType: t })); return p; };
      const [dst_path, sim_path, shot_path, orig_path] = await Promise.all([put("file.dst", d, "application/octet-stream"), put("sim.jpg", sim, "image/jpeg"), shot ? put("shot.jpg", shot, "image/jpeg") : null, orig ? put("orig.jpg", orig, "image/jpeg") : null]);
      const r: any = ok(await db.from("rikma_orders").insert({ id, who, product, qty, price_ils: unit * qty, name, phone: tel, email, how, delivery, address, color: str(b.color, 60), note: str(b.note, 500), version: str(b.version, 20), info, dst_path, sim_path, shot_path, orig_path }).select("*").single());
      try { await makeJob(r, true); } catch (e) { console.error("rikma-order job", String((e as Error)?.message || e)); } // ההזמנה כבר נשמרה; "להעביר" ייצור את העבודה
      return json({ ok: true, num: r.num, price: r.price_ils });
    }

    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
    const { data, error } = await user.rpc("is_rikma_admin");
    if (error || data !== true) throw new Bad("not_admin", 401);
    if (b.action === "list") {
      const rows: any[] = ok(await db.from("rikma_orders").select("*").order("created_at", { ascending: false }).limit(60)) as any[];
      const paths = rows.flatMap((r) => [r.dst_path, r.sim_path, r.shot_path, r.orig_path]).filter(Boolean);
      const signed: any[] = paths.length ? ok(await bucket.createSignedUrls(paths, 3600)) as any[] : [], m = new Map(signed.map((s) => [s.path, s.signedUrl])), u = (p: string) => (p && m.get(p)) || null;
      return json({ ok: true, items: rows.map((r) => ({ id: r.id, num: r.num, at: r.created_at, status: r.status, product: r.product, qty: r.qty, price: r.price_ils, name: r.name, phone: r.phone, email: r.email, how: r.how, delivery: r.delivery, address: r.address, color: r.color, note: r.note, dst: u(r.dst_path), sim: u(r.sim_path), shot: u(r.shot_path), orig: u(r.orig_path) })) });
    }
    if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ""))) throw new Bad("bad_id");
    if (b.action === "status") {
      if (!["new", "sent", "done", "closed"].includes(b.status)) throw new Bad("bad_status");
      const o: any = ok(await db.from("rikma_orders").update({ status: b.status }).eq("id", b.id).select("job_id").maybeSingle());
      // נסגרה לפני אישור: יורדת גם מהרשימה של הרוקמת. נפתחה שוב: חוזרת
      if (o?.job_id && ["closed", "new"].includes(b.status)) ok(await db.from("rikma_jobs").update({ status: b.status === "closed" ? "cancelled" : "new", updated_at: new Date().toISOString() }).eq("id", o.job_id).eq("hold", true));
      return json({ ok: true });
    }
    if (b.action === "forward") {
      const o: any = ok(await db.from("rikma_orders").select("*").eq("id", b.id).maybeSingle());
      if (!o) throw new Bad("not_found", 404);
      let j: any;
      if (!o.job_id) j = await makeJob(o, false);
      else { j = ok(await db.from("rikma_jobs").update({ hold: false, status: "new", updated_at: new Date().toISOString() }).eq("id", o.job_id).eq("hold", true).select("num").maybeSingle()); if (!j) throw new Bad("already", 409); }
      ok(await db.from("rikma_orders").update({ status: "sent" }).eq("id", o.id));
      return json({ ok: true, job: j.num });
    }
    throw new Bad("unknown_action");
  } catch (e) {
    if (e instanceof Bad) return json({ error: e.message }, e.code);
    console.error("rikma-order", String((e as Error)?.message || e));
    return json({ error: "server_error" }, 500);
  }
});
