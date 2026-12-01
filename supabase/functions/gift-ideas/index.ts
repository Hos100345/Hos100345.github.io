// gift-ideas — S-229: יועץ מתנות בחלון "💡 רעיונות מוכנים" בסטודיו (studio/ideas.js, לשונית "💬 ספרו לנו").
// הלקוח כותב במילים למי המתנה → המודל בוחר עיצובים מתאימים מהספרייה (design_library, רק מאושרים),
// ממציא כיתובים חדשים ורעיונות לתמונות חדשות, ומצייר אותן (action image, אותו מודל של ai-image.image_from_text).
// פעולות: suggest {text, history?: string[], product?} → {req_id, say, ask, ids, captions, images}
//          image {req_id, idx} → {image, left} — מצייר רק רעיון שהשרת עצמו הציע (הפרומפט נלקח מ-studio_ai_requests, לא מהדפדפן).
// ⚠ פריסה עם verify_jwt=false — ההרשאה נבדקת כאן. פתוח לכל הלקוחות (החלטת הושעיה 1/12, "מיד לכל הלקוחות"):
//   לקוח (לפי hash של IP): 30 בקשות רעיונות ביום, 3 תמונות ביום. כל הלקוחות יחד: עד GLOBAL_IMG תמונות ביום (הגנה על העלות).
//   מנהל (JWT + ADMIN_EMAILS) — בלי הגבלה. קוד פעיל מ-studio_ai_codes — 100 רעיונות ו-20 תמונות ביום.
//   התמונות נרשמות ב-studio_ai_log (task 'gift_image', who = מי ששאל) — עם העלות, כמו ai-image.
// המודל מ-ai_tasks.gift_suggest (אם אין/כבוי — edit_command). כל בקשה נרשמת ב-studio_ai_requests (route 'gift').
// Secrets: OPENROUTER_API_KEY, ADMIN_EMAILS (ברירת מחדל hoshaya@gmail.com).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') || 'hoshaya@gmail.com').toLowerCase().split(',').map((s) => s.trim());
const OR_KEY = Deno.env.get('OPENROUTER_API_KEY') || '';
const OR = 'https://openrouter.ai/api/v1';
const USD_ILS = 3.11;
const LIM = { pub: { suggest: 30, image: 3 }, code: { suggest: 100, image: 20 } };
const GLOBAL_IMG = 150; // כל הלקוחות יחד ביום — מעבר לזה: "נגמרו הציורים להיום"
const ils = (usd: number | null) => usd == null ? null : Math.round(usd * USD_ILS * 1000) / 1000;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const clip = (v: unknown, n: number) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);

const SYS = `You are a warm gift advisor for an Israeli shop that prints personal designs on mugs and gifts (sublimation). All customer-facing text is Hebrew.
The customer describes who the gift is for (often short, sometimes dictated by voice). You get the catalog of ready designs, one per line: "n|category|title|tags".
Titles are often "כיתוב: <the text printed on the design> | תמונה: <what the picture shows>". Tags are "who it fits" votes.
Return ONLY a JSON object:
{"say":"one short friendly Hebrew sentence","designs":[n,...],"captions":["..."],"images":[{"he":"...","prompt":"..."}],"ask":""}
designs — up to 12 catalog numbers that fit THIS person best, best first. Prefer designs whose caption or picture matches the person, relationship, hobby or occasion. Never include designs that clearly don't fit (e.g. "mom" designs for a grandfather). Empty array if nothing fits.
captions — 6 NEW short Hebrew captions (2–7 words, max 40 characters) for this person: warm, personal, a bit funny where fitting, natural Israeli Hebrew, correct gender. Use details the customer gave (name, hobby, age). No brand names, no song quotes.
images — 3 ideas for a NEW picture to print, fitting the person. "he" = short Hebrew description for the customer (max 12 words). "prompt" = English prompt for an image model: a cute, clean illustration for printing on a mug, centered subject, plain white background, bright colors, no frame, absolutely NO text, letters or words in the image.
ask — if the description is too vague to personalize (e.g. only "a gift"), one short Hebrew question that would help (e.g. "מה הוא אוהב לעשות?"). Otherwise "".
Keep "say" under 15 words. Output must be strictly valid JSON.`;

async function callLLM(model: string, user: string, retry = false): Promise<{ out: any; cost: number | null }> {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 45000);
  try {
    const r = await fetch(`${OR}/chat/completions`, { method: 'POST', signal: ac.signal,
      headers: { Authorization: `Bearer ${OR_KEY}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://www.hoshaya.co.il', 'X-Title': 'Hoshaya Studio' },
      body: JSON.stringify({ model, temperature: 0.7, max_tokens: 1400, response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: SYS + (retry ? '\nYour previous answer was not valid JSON. Return strictly valid JSON this time.' : '') }, { role: 'user', content: user }] }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j?.error?.message || `OpenRouter ${r.status}`);
    const s = String(j?.choices?.[0]?.message?.content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    return { out: JSON.parse(a >= 0 ? s.slice(a, b + 1) : s), cost: j?.usage?.cost ?? null };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('היועץ לא ענה בזמן — נסו שוב');
    if (!retry && e instanceof SyntaxError) return callLLM(model, user, true);
    throw e;
  } finally { clearTimeout(tm); }
}

// ציור תמונה — כמו callModel של ai-image (Image API ל-gpt-image, אחרת chat עם modalities)
async function drawImage(model: string, params: any, prompt: string): Promise<{ image: string; cost: number | null }> {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 120000);
  const h = { Authorization: `Bearer ${OR_KEY}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://www.hoshaya.co.il', 'X-Title': 'Hoshaya Studio' };
  try {
    if (params?.api === 'images' || /^openai\/gpt-image/.test(model)) {
      const r = await fetch(`${OR}/images`, { method: 'POST', headers: h, signal: ac.signal, body: JSON.stringify({ model, prompt, n: 1, aspect_ratio: '1:1', ...(params?.extra || {}) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error?.message || `OpenRouter ${r.status}`);
      const d = j?.data?.[0], img = d?.b64_json ? `data:image/png;base64,${d.b64_json}` : d?.url;
      if (!img) throw new Error('המודל לא החזיר תמונה');
      return { image: img, cost: j?.usage?.cost ?? null };
    }
    const r = await fetch(`${OR}/chat/completions`, { method: 'POST', headers: h, signal: ac.signal, body: JSON.stringify({
      model, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }], modalities: ['image', 'text'], image_config: { aspect_ratio: '1:1', ...(params?.image_config || {}) }, stream: false }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j?.error?.message || `OpenRouter ${r.status}`);
    const img = j?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!img) throw new Error('המודל לא החזיר תמונה');
    return { image: img, cost: j?.usage?.cost ?? null };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('הציור לקח יותר מדי זמן — נסו שוב');
    throw e;
  } finally { clearTimeout(t); }
}
async function sha(s: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24); }
const dayAgo = () => new Date(Date.now() - 86400000).toISOString();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let body: any = {};
  try { body = await req.json(); } catch { return json({ error: 'בקשה לא תקינה' }, 400); }
  const action = String(body.action || '');
  if (action !== 'suggest' && action !== 'image') return json({ error: 'פעולה לא מוכרת' }, 400);

  // ── מי שואל: מנהל / קוד של עורך הפרסומת / כל לקוח (לפי hash של IP) ──
  let who = '', kind: 'admin' | 'code' | 'pub' = 'pub';
  const code = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 40);
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (code) {
    const { data: c } = await db.from('studio_ai_codes').select('code,active,expires_at').eq('code', code).maybeSingle();
    if (c && c.active && !(c.expires_at && new Date(c.expires_at) < new Date())) { who = code; kind = 'code'; }
  } else if (token && token.split('.').length === 3) {
    const { data: { user } } = await db.auth.getUser(token).catch(() => ({ data: { user: null } })) as any;
    if (user && ADMIN_EMAILS.includes(String(user.email || '').toLowerCase())) { who = 'admin'; kind = 'admin'; }
  }
  if (!who) {
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
    who = 'gift:' + await sha('gift-ideas|' + ip);
  }
  if (!OR_KEY) return json({ error: 'חסר מפתח OpenRouter בשרת' }, 500);

  // ── image: מצייר רעיון שהשרת הציע ──
  if (action === 'image') {
    const id = parseInt(body.req_id) || 0, idx = parseInt(body.idx);
    const { data: rq } = await db.from('studio_ai_requests').select('id,who,route,ops').eq('id', id).maybeSingle();
    const g = rq && rq.route === 'gift' && rq.who === who && Array.isArray(rq.ops?.images) ? rq.ops.images[idx] : null;
    if (!g || !g.prompt) return json({ error: 'הרעיון לא נמצא — בקשו רעיונות מחדש' }, 404);
    let left: number | null = null;
    if (kind !== 'admin') {
      const { count: mine } = await db.from('studio_ai_log').select('id', { count: 'exact', head: true }).eq('who', who).eq('task', 'gift_image').eq('ok', true).gte('created_at', dayAgo());
      const lim = LIM[kind].image;
      if ((mine || 0) >= lim) return json({ error: 'ציירנו לכם היום ' + lim + ' תמונות — אפשר לחזור מחר, או לבחור עיצוב מוכן', left: 0 }, 429);
      const { count: all } = await db.from('studio_ai_log').select('id', { count: 'exact', head: true }).eq('task', 'gift_image').eq('ok', true).gte('created_at', dayAgo());
      if ((all || 0) >= GLOBAL_IMG) return json({ error: 'נגמרו הציורים להיום — נסו מחר, או בחרו עיצוב מוכן', left: 0 }, 429);
      left = lim - (mine || 0) - 1;
    }
    const { data: task } = await db.from('ai_tasks').select('model,params,active').eq('id', 'image_from_text').maybeSingle();
    if (!task || !task.active) return json({ error: 'הציור לא זמין כרגע' }, 500);
    const t0 = Date.now();
    try {
      const out = await drawImage(task.model, task.params || {}, g.prompt);
      await db.from('studio_ai_log').insert({ who, task: 'gift_image', model: task.model, ok: true, ms: Date.now() - t0, cost_usd: out.cost, cost_ils: ils(out.cost), note: clip(g.he, 120) });
      return json({ image: out.image, left });
    } catch (e) {
      const msg = String((e as Error)?.message || e).slice(0, 300);
      await db.from('studio_ai_log').insert({ who, task: 'gift_image', model: task.model, ok: false, ms: Date.now() - t0, error: msg });
      return json({ error: 'הציור נכשל: ' + msg }, 502);
    }
  }

  // ── suggest ──
  if (kind !== 'admin') {
    const { count } = await db.from('studio_ai_requests').select('id', { count: 'exact', head: true }).eq('who', who).eq('route', 'gift').gte('created_at', dayAgo());
    if ((count || 0) >= LIM[kind].suggest) return json({ error: 'ביקשתם הרבה רעיונות היום — נסו שוב מחר' }, 429);
  }
  const text = clip(body.text, 500);
  if (!text) return json({ error: 'כתבו למי המתנה' }, 400);
  const history = (Array.isArray(body.history) ? body.history : []).map((h: unknown) => clip(h, 300)).filter(Boolean).slice(-4);
  let { data: task } = await db.from('ai_tasks').select('model,active').eq('id', 'gift_suggest').maybeSingle();
  if (!task || !task.active) ({ data: task } = await db.from('ai_tasks').select('model,active').eq('id', 'edit_command').maybeSingle());
  if (!task || !task.active) return json({ error: 'המשימה gift_suggest לא פעילה' }, 500);
  const { data: lib, error: le } = await db.from('design_library').select('id,title,category,tags').eq('status', 'approved').order('created_at', { ascending: false }).limit(400);
  if (le) return json({ error: 'הספרייה לא נטענה: ' + le.message }, 500);
  const rows = (lib || []) as any[];
  const catalog = rows.map((r, i) => (i + 1) + '|' + r.category + '|' + clip(r.title, 160) + '|' + Object.keys(r.tags || {}).join(',')).join('\n');
  const conv = history.length ? 'EARLIER MESSAGES FROM THE CUSTOMER:\n' + history.map((h: string) => '- ' + h).join('\n') + '\n\n' : '';
  const prompt = 'CATALOG:\n' + catalog + '\n\nPRODUCT: ' + (clip(body.product, 80) || 'מוצר') + '\n\n' + conv + 'CUSTOMER NOW:\n' + text;
  const t0 = Date.now();
  try {
    const { out, cost } = await callLLM(task.model, prompt);
    const ids: string[] = [];
    (Array.isArray(out.designs) ? out.designs : []).forEach((n: unknown) => { const r = rows[(parseInt(String(n)) || 0) - 1]; if (r && !ids.includes(r.id) && ids.length < 12) ids.push(r.id); });
    const captions = (Array.isArray(out.captions) ? out.captions : []).map((c: unknown) => clip(c, 60)).filter(Boolean).slice(0, 8);
    const images = (Array.isArray(out.images) ? out.images : []).map((g: any) => ({ he: clip(g?.he, 120), prompt: clip(g?.prompt, 600) })).filter((g: any) => g.he && g.prompt).slice(0, 4);
    const say = clip(out.say, 200), ask = clip(out.ask, 200);
    const { data: ins } = await db.from('studio_ai_requests').insert({ who, text: (history.length ? history.join(' ⏎ ') + ' ⏎ ' : '') + text, route: 'gift', ops: { ids, captions, images }, say: say || ask, model: task.model, ms: Date.now() - t0, cost_ils: ils(cost) }).select('id').single();
    return json({ req_id: ins?.id, say, ask, ids, captions, images: images.map((g: any) => ({ he: g.he })) });
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    await db.from('studio_ai_requests').insert({ who, text, route: 'error', say: msg, model: task.model, ms: Date.now() - t0 });
    return json({ error: 'היועץ לא הצליח לענות: ' + msg }, 502);
  }
});
