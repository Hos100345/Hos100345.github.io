// rikma-feedback — S-367: הרוקמת שולחת קובץ DST ותמונה של מה שיצא, מתוך /rikma/dst/.
// ⚠ verify_jwt=false: send פתוח בלי כניסה (לדף אין כניסה), ולכן מוגבל בגודל, בסוג הקובץ ובכמות ליום.
//   save, mine, photo: הרוקמת עם קוד המשתמש שלה (x-rikma-key, כמו בפונקציה rikma). הורדת קובץ בדף שומרת לבד את הקובץ, התצוגה וההגדרות, והיא מוסיפה צילום לאותה עבודה.
//   list, done: רק הושעיה (לא כל מנהלי הסטודיו), השרת בודק is_rikma_admin().
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-rikma-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const PER_IP = 15, PER_DAY = 40, AUTO_DAY = 80, MAX_BODY = 22e6;
class Bad extends Error { constructor(m: string, public code = 400) { super(m); } }

const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("rikma-fb:" + s)))).slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
const hex = async (u: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", u))).map((x) => x.toString(16).padStart(2, "0")).join("");
const keySha = (s: string) => hex(new TextEncoder().encode("rikma:" + s)); // אותו גיבוב כמו בפונקציה rikma
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || null;
const bytes = (v: unknown, max: number) => {
  let b: Uint8Array;
  try { b = Uint8Array.from(atob(String(v || "")), (c) => c.charCodeAt(0)); } catch { throw new Bad("bad_file"); }
  if (!b.length || b.length > max) throw new Bad("file_size");
  return b;
};
const jpeg = (v: unknown) => { const b = bytes(v, 4e6); if (b[0] !== 0xff || b[1] !== 0xd8) throw new Bad("bad_file"); return b; };
const dst = (v: unknown) => { const b = bytes(v, 3e6); if (b.length < 515 || b[0] !== 0x4c || b[1] !== 0x41) throw new Bad("bad_dst"); return b; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    if (Number(req.headers.get("content-length") || 0) > MAX_BODY) throw new Bad("too_big", 413);
    const text = await req.text(); if (text.length > MAX_BODY) throw new Bad("too_big", 413);
    let b: any; try { b = JSON.parse(text); } catch { throw new Bad("bad_json"); }
    if (!b || typeof b !== "object") throw new Bad("bad_json");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const ok = <T>(r: { data: T; error: any }) => { if (r.error) throw new Error(r.error.message); return r.data; };
    const bucket = db.storage.from("rikma");

    const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    const put = async (id: string, n: string, u: Uint8Array, t: string) => { const p = `feedback/${id}/${n}`; ok(await bucket.upload(p, u, { contentType: t })); return p; };
    const infoOf = (v: any) => (v && typeof v === "object" && !Array.isArray(v) && JSON.stringify(v).length < 8000 ? v : {});

    if (["save", "mine", "photo"].includes(b.action)) {
      const key = (req.headers.get("x-rikma-key") || "").trim(), short = /^\d{8}$/.test(key), net = "k:" + (await keySha(ip)).slice(0, 24);
      if (!short && !/^[A-Za-z0-9_-]{32,80}$/.test(key)) throw new Bad("bad_key", 401);
      if (short) {
        const n = await db.from("rikma_gate_tries").select("id", { count: "exact", head: true }).eq("who", net).gte("at", new Date(Date.now() - 9e5).toISOString());
        if (n.error) throw new Error(n.error.message); if ((n.count || 0) >= 10) throw new Bad("too_many_codes", 429);
      }
      const k: any = ok(await db.from("rikma_keys").select("id").eq("key_hash", await keySha(key)).eq("active", true).maybeSingle());
      if (!k) { if (short) ok(await db.from("rikma_gate_tries").insert({ who: net })); throw new Bad("bad_key", 401); }

      if (b.action === "save") {
        const d = dst(b.file), sim = jpeg(b.sim), hash = await hex(d);
        const old: any = ok(await db.from("rikma_feedback").select("num").eq("key_id", k.id).eq("hash", hash).maybeSingle());
        if (old) return json({ ok: true, num: old.num, again: true }); // אותו קובץ הורד שוב
        const n = await db.from("rikma_feedback").select("id", { count: "exact", head: true }).eq("key_id", k.id).gte("created_at", new Date(Date.now() - 864e5).toISOString());
        if (n.error) throw new Error(n.error.message); if ((n.count || 0) >= AUTO_DAY) throw new Bad("too_many", 429);
        const id = crypto.randomUUID(), [dst_path, sim_path] = await Promise.all([put(id, "file.dst", d, "application/octet-stream"), put(id, "sim.jpg", sim, "image/jpeg")]);
        const r: any = ok(await db.from("rikma_feedback").insert({ id, who: net, auto: true, key_id: k.id, hash, version: str(b.version, 20), info: infoOf(b.info), dst_path, sim_path }).select("num").single());
        return json({ ok: true, num: r.num });
      }
      if (b.action === "mine") {
        const rows: any[] = ok(await db.from("rikma_feedback").select("id,num,created_at,version,note,info,sim_path,photos").eq("key_id", k.id).order("created_at", { ascending: false }).limit(30)) as any[];
        const paths = rows.flatMap((r) => [r.sim_path, ...r.photos]).filter(Boolean), signed: any[] = paths.length ? ok(await bucket.createSignedUrls(paths, 3600)) as any[] : [], m = new Map(signed.map((s) => [s.path, s.signedUrl]));
        return json({ ok: true, items: rows.map((r) => ({ id: r.id, num: r.num, at: r.created_at, version: r.version, note: r.note, name: str(r.info?.file, 80) || str(r.info?.text, 80), w: r.info?.w, h: r.info?.h, sim: m.get(r.sim_path) || null, photos: r.photos.map((p: string) => m.get(p)).filter(Boolean) })) });
      }
      if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ""))) throw new Bad("bad_id");
      const r: any = ok(await db.from("rikma_feedback").select("id,photos").eq("id", b.id).eq("key_id", k.id).maybeSingle());
      if (!r) throw new Bad("not_found", 404);
      const add = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4).map(jpeg), note = typeof b.note === "string" ? { note: str(b.note, 1500) } : {};
      if (!add.length && !("note" in note)) throw new Bad("empty");
      if (r.photos.length + add.length > 4) throw new Bad("four");
      const ph = await Promise.all(add.map((p: Uint8Array) => put(r.id, `photo-${crypto.randomUUID()}.jpg`, p, "image/jpeg")));
      ok(await db.from("rikma_feedback").update({ ...note, ...(ph.length ? { photos: [...r.photos, ...ph], photo_at: new Date().toISOString(), done_at: null } : {}) }).eq("id", r.id));
      return json({ ok: true });
    }

    if (b.action === "send") {
      const who = await sha(ip);
      const since = new Date(Date.now() - 864e5).toISOString(), rows: any[] = ok(await db.from("rikma_feedback").select("who").eq("auto", false).gte("created_at", since).limit(PER_DAY)) as any[];
      if (rows.length >= PER_DAY || rows.filter((r) => r.who === who).length >= PER_IP) throw new Bad("too_many", 429);
      const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4).map(jpeg), d = b.file ? dst(b.file) : null, sim = b.sim ? jpeg(b.sim) : null, orig = b.orig ? jpeg(b.orig) : null;
      if (!d && !photos.length) throw new Bad("empty");
      const info = infoOf(b.info), id = crypto.randomUUID();
      const [dst_path, sim_path, orig_path, ...ph] = await Promise.all([d ? put(id, "file.dst", d, "application/octet-stream") : null, sim ? put(id, "sim.jpg", sim, "image/jpeg") : null, orig ? put(id, "orig.jpg", orig, "image/jpeg") : null, ...photos.map((p: Uint8Array, i: number) => put(id, `photo-${i + 1}.jpg`, p, "image/jpeg"))]);
      const r: any = ok(await db.from("rikma_feedback").insert({ id, who, version: str(b.version, 20), note: str(b.note, 1500), info, dst_path, sim_path, orig_path, photos: ph }).select("num").single());
      return json({ ok: true, num: r.num });
    }

    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
    const { data, error } = await user.rpc("is_rikma_admin");
    if (error || data !== true) throw new Bad("not_admin", 401);
    if (b.action === "list") {
      const rows: any[] = ok(await db.from("rikma_feedback").select("id,num,created_at,version,note,info,dst_path,sim_path,orig_path,photos,done_at,auto").eq("hidden", false).order("created_at", { ascending: false }).limit(100)) as any[];
      const paths = rows.flatMap((r) => [r.dst_path, r.sim_path, r.orig_path, ...r.photos]).filter(Boolean);
      const signed: any[] = paths.length ? ok(await bucket.createSignedUrls(paths, 3600)) as any[] : [], m = new Map(signed.map((s) => [s.path, s.signedUrl])), u = (p: string) => (p && m.get(p)) || null;
      return json({ ok: true, items: rows.map((r) => ({ id: r.id, num: r.num, at: r.created_at, version: r.version, note: r.note, info: r.info, done: !!r.done_at, auto: r.auto, dst: u(r.dst_path), sim: u(r.sim_path), orig: u(r.orig_path), photos: r.photos.map(u).filter(Boolean) })) });
    }
    if (b.action === "done") {
      if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ""))) throw new Bad("bad_id");
      ok(await db.from("rikma_feedback").update({ done_at: b.done ? new Date().toISOString() : null }).eq("id", b.id));
      return json({ ok: true });
    }
    throw new Bad("unknown_action");
  } catch (e) {
    if (e instanceof Bad) return json({ error: e.message }, e.code);
    console.error("rikma-feedback", String((e as Error)?.message || e));
    return json({ error: "server_error" }, 500);
  }
});
