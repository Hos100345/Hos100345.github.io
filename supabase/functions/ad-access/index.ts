// ad-access — S-370: כניסה לעורך הפרסומות (studio ?p=ad) עם קוד שאין בו AI ואין בו דרייב.
// הקודים: studio_ai_codes עם editor=true. הם active=false בכוונה, ולכן ai-image / ads-drive / gift-ideas דוחים אותם בשרת.
// פעולות: check · design_img {img_id,data} · design_save {id?,title,state,status} · design_list · design_load {id}
//   אותם עיצובים בענן כמו ב-ai-image (studio_ad_designs + bucket studio-ad), תמיד רק של הקוד עצמו. אין כאן שום קריאה למודל.
// קוד רגיל (שותף עם AI): check מחזיר {other:true} והדפדפן ממשיך ל-ai-image.
// ⚠ פריסה עם verify_jwt=false — ההרשאה היא הקוד.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const norm = (c: unknown) => String(c || '').trim().toUpperCase().replace(/\s+/g, '');
const BK = 'studio-ad', MAX_IMG = 11_000_000, MAX_FOLDER = 60 * 1024 * 1024, MAX_DESIGNS = 60;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body: any = {};
  try { const raw = await req.text(); if (raw.length > MAX_IMG + 5000) return json({ error: 'התמונה גדולה מדי' }, 413); body = JSON.parse(raw); } catch { return json({ error: 'בקשה לא תקינה' }, 400); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const action = String(body.action || ''), code = norm(body.code).slice(0, 40);
  if (!code) return json({ error: 'צריך קוד גישה' }, 401);

  // ניסיונות שגויים נספרים יחד עם ai-image / ads-drive: יותר מ-20 ברבע שעה → 429
  const since = new Date(Date.now() - 15 * 60000).toISOString();
  const { count } = await db.from('studio_ai_log').select('id', { count: 'exact', head: true }).eq('error', 'bad_code').gte('created_at', since);
  if ((count || 0) > 20) return json({ error: 'יותר מדי ניסיונות — נסו שוב בעוד רבע שעה' }, 429);
  const { data: c, error: ce } = await db.from('studio_ai_codes').select('code,label,active,editor,expires_at').eq('code', code).maybeSingle();
  if (ce) return json({ error: 'השרת לא ענה — נסו שוב' }, 500);
  if (!c) { await db.from('studio_ai_log').insert({ who: code, ok: false, error: 'bad_code' }); return json({ error: 'הקוד לא נמצא' }, 403); }
  if (c.active) return action === 'check' ? json({ other: true }) : json({ error: 'פעולה לא מוכרת' }, 400);
  if (!c.editor) return json({ error: 'הקוד הושבת' }, 403);
  if (c.expires_at && new Date(c.expires_at) < new Date()) return json({ error: 'תוקף הקוד הסתיים' }, 403);

  if (action === 'check') return json({ ok: true, editor: true, label: c.label || '' });
  if (action === 'design_img') {
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(body.data || ''));
    const iid = String(body.img_id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
    if (!m || !iid) return json({ error: 'תמונה לא תקינה' }, 400);
    const { data: files } = await db.storage.from(BK).list(code + '/img', { limit: 1000 });
    const used = (files || []).reduce((s: number, f: any) => s + Number(f.metadata?.size || 0), 0);
    if (used + m[2].length * 0.75 > MAX_FOLDER) return json({ error: 'נגמר המקום לשמירה בענן. אפשר להוריד את הפרסומת למכשיר' }, 413);
    const path = `${code}/img/${iid}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    let bin: Uint8Array;
    try { bin = Uint8Array.from(atob(m[2]), (x) => x.charCodeAt(0)); } catch { return json({ error: 'תמונה לא תקינה' }, 400); }
    const { error } = await db.storage.from(BK).upload(path, bin, { contentType: 'image/' + m[1], upsert: true });
    return error ? json({ error: 'העלאת התמונה נכשלה: ' + error.message }, 500) : json({ ok: true, path });
  }
  if (action === 'design_save') {
    const state = body.state && typeof body.state === 'object' ? body.state : null;
    if (!state || JSON.stringify(state).length > 200000) return json({ error: 'עיצוב לא תקין' }, 400);
    (Array.isArray(state.imgs) ? state.imgs : (state.imgs = [])).forEach((g: any) => { if (!String(g.path || '').startsWith(code + '/')) g.path = ''; });
    const row = { code, title: String(body.title || 'עיצוב').slice(0, 80), state, status: body.status === 'sent' ? 'sent' : 'saved', last_by: 'partner', updated_at: new Date().toISOString() };
    if (body.id) {
      const { data, error } = await db.from('studio_ad_designs').update(row).eq('id', body.id).eq('code', code).select('id').maybeSingle();
      return error || !data ? json({ error: 'העיצוב לא נמצא בחשבון הזה' }, 404) : json({ id: data.id });
    }
    const { count: n } = await db.from('studio_ad_designs').select('id', { count: 'exact', head: true }).eq('code', code);
    if ((n || 0) >= MAX_DESIGNS) return json({ error: 'יש כבר ' + MAX_DESIGNS + ' עיצובים בענן — פתחו אחד מהם ושמרו במקומו' }, 413);
    const { data, error } = await db.from('studio_ad_designs').insert(row).select('id').single();
    return error ? json({ error: 'השמירה נכשלה — נסו שוב' }, 500) : json({ id: data.id });
  }
  if (action === 'design_list') {
    const { data } = await db.from('studio_ad_designs').select('id,code,title,status,last_by,updated_at').eq('code', code).order('updated_at', { ascending: false }).limit(60);
    return json({ designs: data || [] });
  }
  if (action === 'design_load') {
    const { data: d } = await db.from('studio_ad_designs').select('id,code,title,state,status,last_by,updated_at').eq('id', body.id).eq('code', code).maybeSingle();
    if (!d) return json({ error: 'העיצוב לא נמצא' }, 404);
    for (const g of d.state?.imgs || []) if (String(g.path || '').startsWith(code + '/')) { const { data: s } = await db.storage.from(BK).createSignedUrl(g.path, 3600); g.url = s?.signedUrl || ''; }
    return json({ design: d });
  }
  return json({ error: 'בקוד הזה אין AI ואין דרייב' }, 403);
});
