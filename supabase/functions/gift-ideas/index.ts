// gift-ideas — S-229: יועץ מתנות בחלון "💡 רעיונות מוכנים" בסטודיו (studio/ideas.js, לשונית "💬 ספרו לנו").
// הלקוח כותב במילים למי המתנה → המודל בוחר עיצובים מתאימים מהספרייה (design_library, רק מאושרים),
// ממציא כיתובים חדשים ורעיונות לתמונות חדשות. את התמונות עצמן יוצרים דרך ai-image (generate) הרגיל.
// פעולה אחת: suggest {text, history?: string[], product?}. ⚠ פריסה עם verify_jwt=false — ההרשאה נבדקת כאן.
// הרשאה (בינתיים, לפי ההמלצה 1/12): מנהל (JWT + ADMIN_EMAILS) או קוד פעיל מ-studio_ai_codes (100 בקשות ביום). פתיחה ללקוחות = כאן + הגבלה לפי IP.
// המודל מ-ai_tasks.gift_suggest (אם אין/כבוי — edit_command). כל בקשה נרשמת ב-studio_ai_requests (route 'gift').
// Secrets: OPENROUTER_API_KEY, ADMIN_EMAILS (ברירת מחדל hoshaya@gmail.com).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') || 'hoshaya@gmail.com').toLowerCase().split(',').map((s) => s.trim());
const OR_KEY = Deno.env.get('OPENROUTER_API_KEY') || '';
const OR = 'https://openrouter.ai/api/v1';
const USD_ILS = 3.11;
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  let body: any = {};
  try { body = await req.json(); } catch { return json({ error: 'בקשה לא תקינה' }, 400); }
  if (body.action !== 'suggest') return json({ error: 'פעולה לא מוכרת' }, 400);

  // ── מי שואל: בינתיים מנהל, או קוד פעיל של עורך הפרסומת (studio_ai_codes — שותפים שכבר משתמשים ב-ai-image) ──
  let who = '';
  const code = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 40);
  if (code) {
    const { data: c } = await db.from('studio_ai_codes').select('code,active,expires_at').eq('code', code).maybeSingle();
    if (c && c.active && !(c.expires_at && new Date(c.expires_at) < new Date())) who = code;
  } else {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await db.auth.getUser(token).catch(() => ({ data: { user: null } })) as any;
    if (user && ADMIN_EMAILS.includes(String(user.email || '').toLowerCase())) who = 'admin';
  }
  if (!who) return json({ error: 'היועץ עוד בבדיקה — בקרוב לכולם' }, 403);
  if (who !== 'admin') {
    const { count } = await db.from('studio_ai_requests').select('id', { count: 'exact', head: true }).eq('who', who).eq('route', 'gift').gte('created_at', new Date(Date.now() - 86400000).toISOString());
    if ((count || 0) >= 100) return json({ error: 'הגעתם ל-100 בקשות היום — נסו מחר' }, 429);
  }
  if (!OR_KEY) return json({ error: 'חסר מפתח OpenRouter בשרת' }, 500);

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
    await db.from('studio_ai_requests').insert({ who, text: (history.length ? history.join(' ⏎ ') + ' ⏎ ' : '') + text, route: 'gift', ops: { ids, captions, images }, say: say || ask, model: task.model, ms: Date.now() - t0, cost_ils: ils(cost) });
    return json({ say, ask, ids, captions, images });
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    await db.from('studio_ai_requests').insert({ who, text, route: 'error', say: msg, model: task.model, ms: Date.now() - t0 });
    return json({ error: 'היועץ לא הצליח לענות: ' + msg }, 502);
  }
});
