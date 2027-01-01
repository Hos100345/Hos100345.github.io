// rikma-feedback — S-367: הרוקמת שולחת קובץ DST ותמונה של מה שיצא, מתוך /rikma/dst/.
// ⚠ verify_jwt=false: send פתוח בלי כניסה (לדף אין כניסה), ולכן מוגבל בגודל, בסוג הקובץ ובכמות ליום.
//   list, done: רק הושעיה (לא כל מנהלי הסטודיו), השרת בודק is_rikma_admin().
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const PER_IP = 15, PER_DAY = 40, MAX_BODY = 22e6;
class Bad extends Error { constructor(m: string, public code = 400) { super(m); } }

const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("rikma-fb:" + s)))).slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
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

    if (b.action === "send") {
      const who = await sha(req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown");
      const since = new Date(Date.now() - 864e5).toISOString(), rows: any[] = ok(await db.from("rikma_feedback").select("who").gte("created_at", since).limit(PER_DAY)) as any[];
      if (rows.length >= PER_DAY || rows.filter((r) => r.who === who).length >= PER_IP) throw new Bad("too_many", 429);
      const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4).map(jpeg), d = b.file ? dst(b.file) : null, sim = b.sim ? jpeg(b.sim) : null, orig = b.orig ? jpeg(b.orig) : null;
      if (!d && !photos.length) throw new Bad("empty");
      const info = b.info && typeof b.info === "object" && !Array.isArray(b.info) && JSON.stringify(b.info).length < 8000 ? b.info : {};
      const id = crypto.randomUUID(), put = async (n: string, u: Uint8Array, t: string) => { const p = `feedback/${id}/${n}`; ok(await bucket.upload(p, u, { contentType: t })); return p; };
      const [dst_path, sim_path, orig_path, ...ph] = await Promise.all([d ? put("file.dst", d, "application/octet-stream") : null, sim ? put("sim.jpg", sim, "image/jpeg") : null, orig ? put("orig.jpg", orig, "image/jpeg") : null, ...photos.map((p: Uint8Array, i: number) => put(`photo-${i + 1}.jpg`, p, "image/jpeg"))]);
      const r: any = ok(await db.from("rikma_feedback").insert({ id, who, version: str(b.version, 20), note: str(b.note, 1500), info, dst_path, sim_path, orig_path, photos: ph }).select("num").single());
      return json({ ok: true, num: r.num });
    }

    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
    const { data, error } = await user.rpc("is_rikma_admin");
    if (error || data !== true) throw new Bad("not_admin", 401);
    if (b.action === "list") {
      const rows: any[] = ok(await db.from("rikma_feedback").select("id,num,created_at,version,note,info,dst_path,sim_path,orig_path,photos,done_at").order("created_at", { ascending: false }).limit(40)) as any[];
      const paths = rows.flatMap((r) => [r.dst_path, r.sim_path, r.orig_path, ...r.photos]).filter(Boolean);
      const signed: any[] = paths.length ? ok(await bucket.createSignedUrls(paths, 3600)) as any[] : [], m = new Map(signed.map((s) => [s.path, s.signedUrl])), u = (p: string) => (p && m.get(p)) || null;
      return json({ ok: true, items: rows.map((r) => ({ id: r.id, num: r.num, at: r.created_at, version: r.version, note: r.note, info: r.info, done: !!r.done_at, dst: u(r.dst_path), sim: u(r.sim_path), orig: u(r.orig_path), photos: r.photos.map(u).filter(Boolean) })) });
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
