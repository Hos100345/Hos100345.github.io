// photo-style — S-330: "✨ סגנון AI" בסטודיו (studio/ai-style.js). הלקוח מעלה תמונה, בוחר סגנון, ו-Gemini מצייר פעם אחת רק את האנשים, על ירוק אחיד.
// הדפדפן מסיר את הירוק; רקע, קישוטים והזזה הם קוד בדפדפן, בלי עלות נוספת.
// פעולות: info {} → {open, left, styles} (בלי עלות) · draw {style, image, aspect} → {image, left}
// ⚠ פריסה עם verify_jwt=false — ההרשאה נבדקת כאן. הפרומפטים בשרת בלבד: הדפדפן שולח רק מזהה סגנון, אי אפשר לצייר דרך זה דברים אחרים.
// הכול ב-ai_tasks.photo_style.params — שינוי שורה, לא קוד ולא פריסה (supabase/sql/2026-12-25_photo_style.sql):
//   styles [{id, he, prompt}] = הסגנונות (סגנון חדש = עוד איבר) · cut = ההוראה "רק האנשים, על ירוק", מצורפת לכל סגנון
// הגבלות (S-333): free_total ציורים חינם לכל מכשיר, לתמיד (hash של מזהה אקראי מהדפדפן) · ip_day לכתובת אינטרנט ביום · global_day לכל הלקוחות יחד.
//   per_day = דף ישן מהמטמון שלא שולח מזהה מכשיר: לפי כתובת אינטרנט. מנהל — בלי הגבלה.
//   code = קוד מהושעיה (טבלה photo_style_codes): מצייר עד שהקוד נגמר, בלי ההגבלות האחרות.
// פעולות מנהל: code_new {note, count} · code_list {} · code_set {code, active}
//   active=false בשורה הזאת = הכלי כבוי מיד לכולם, גם למנהל.
//   כל ציור תופס מקום ביומן (error='pending') לפני הקריאה למודל, כדי ששתי בקשות יחד לא יעברו את ההגבלה.
// פרטיות: התמונה והתוצאה לא נשמרות ולא נרשמות. ביומן studio_ai_log (task 'photo_style'): סגנון, זמן ועלות בלבד.
//   provider.data_collection='deny' — רק ספקים שלא שומרים ולא לומדים מהתמונות.
// Secrets: OPENROUTER_API_KEY, ADMIN_EMAILS (ברירת מחדל hoshaya@gmail.com).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') || 'hoshaya@gmail.com').toLowerCase().split(',').map((s) => s.trim());
const OR_KEY = Deno.env.get('OPENROUTER_API_KEY') || '';
const USD_ILS = 3.11; // כמו ב-ai-image וב-gift-ideas
const TASK = 'photo_style';
const ASPECTS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9'];
const MAX_IMG = 4_000_000; // תווי dataURL. הדפדפן שולח עד 1536 פיקסלים — הרבה פחות מזה

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
async function sha(s: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24); }
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const DAY = 86400000, PENDING_MS = 4 * 60000;

async function draw(model: string, params: any, prompt: string, image: string, aspect: string): Promise<{ image: string; cost: number | null }> {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 120000);
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: ac.signal,
      headers: { Authorization: `Bearer ${OR_KEY}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://www.hoshaya.co.il', 'X-Title': 'Hoshaya Studio' },
      body: JSON.stringify({ model, modalities: ['image', 'text'], stream: false, provider: { data_collection: 'deny' },
        image_config: { aspect_ratio: aspect, ...(params?.image_config || {}) },
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image } }] }] }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('model: ' + (j?.error?.message || `OpenRouter ${r.status}`));
    const img = j?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!img) throw Object.assign(new Error('no_image'), { cost: j?.usage?.cost ?? null });
    return { image: img, cost: j?.usage?.cost ?? null };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('timeout');
    throw e;
  } finally { clearTimeout(t); }
}

// ── קודים (מנהל). בלי אותיות שמתבלבלות: 0/O, 1/I/L
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const cleanCode = (v: unknown) => { const c = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length >= 4 && c.length <= 20 ? c : ''; };
async function codes(db: any, action: string, body: any) {
  if (action === 'code_new') {
    const count = Math.round(Number(body.count)), note = String(body.note || '').trim().slice(0, 60);
    if (!(count >= 1 && count <= 100)) return json({ error: 'כמה ציורים? בין 1 ל-100' }, 400);
    const code = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => ABC[x % ABC.length]).join('');
    const { error } = await db.from('photo_style_codes').insert({ code, note, usage_limit: count });
    if (error) throw new Error(error.message);
    return json({ code, note, count });
  }
  if (action === 'code_set') {
    const { data, error } = await db.from('photo_style_codes').update({ active: !!body.active }).eq('code', cleanCode(body.code)).select('code');
    if (error) throw new Error(error.message);
    if (!data?.length) return json({ error: 'הקוד לא נמצא' }, 404);
  }
  const { data, error } = await db.from('photo_style_codes').select('code,note,usage_limit,used,active,created_at').order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return json({ codes: data });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (Number(req.headers.get('content-length') || 0) > MAX_IMG + 10000) return json({ error: 'התמונה גדולה מדי' }, 413);
  let body: any = {};
  try { body = await req.json(); } catch { return json({ error: 'בקשה לא תקינה' }, 400); }
  const action = String(body?.action || '');
  if (!['info', 'draw', 'code_new', 'code_list', 'code_set'].includes(action)) return json({ error: 'פעולה לא מוכרת' }, 400);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const { data: task } = await db.from('ai_tasks').select('model,params,active').eq('id', TASK).maybeSingle();
  if (!task || !task.active || !OR_KEY) return json({ open: false, error: 'הציור סגור כרגע. נסו שוב מאוחר יותר' }, action === 'info' ? 200 : 503);
  const styles: { id: string; he: string; prompt: string }[] = Array.isArray(task.params?.styles) ? task.params.styles : [];
  const PER_DAY = Number(task.params?.per_day ?? 3), GLOBAL = Number(task.params?.global_day ?? 100);

  let isAdmin = false;
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (token.split('.').length === 3) {
    const { data: { user } } = await db.auth.getUser(token).catch(() => ({ data: { user: null } })) as any;
    isAdmin = !!user && ADMIN_EMAILS.includes(String(user.email || '').toLowerCase());
  }
  if (action.startsWith('code_')) {
    if (!isAdmin) return json({ error: 'רק למנהל' }, 403);
    try { return await codes(db, action, body); } catch (e) { console.error('photo-style codes', e); return json({ error: 'משהו השתבש. נסו שוב בעוד רגע' }, 500); }
  }
  // cf-connecting-ip נקבע ב-Cloudflare ולא בדפדפן; x-forwarded-for רק כגיבוי
  const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const code = isAdmin ? '' : cleanCode(body.code);
  const dev = /^[\w-]{16,64}$/.test(String(body.device || '')) ? await sha('photo-style-dev|' + body.device) : '';
  const who = isAdmin ? 'admin' : code ? 'stylecode:' + code : 'style:' + await sha('photo-style|' + ip);
  const FREE = Number(task.params?.free_total ?? 3), IP_DAY = Number(task.params?.ip_day ?? 6);

  // כמה ציורים חינם נספרים: הצליחו, או רצים עכשיו. upTo = רק שורות שנרשמו עד השורה שלי (כולל)
  const used = async (by: 'ip' | 'device' | 'all', upTo?: number) => {
    let q = db.from('studio_ai_log').select('id', { count: 'exact', head: true }).eq('task', TASK)
      .or(`ok.eq.true,and(error.eq.pending,created_at.gte.${ago(PENDING_MS)})`);
    q = by === 'ip' ? q.eq('who', who) : by === 'device' ? q.like('note', '%|' + dev) : q.like('who', 'style:%');
    if (by !== 'device') q = q.gte('created_at', ago(DAY));
    if (upTo) q = q.lte('id', upTo);
    const { count, error } = await q;
    if (error) throw new Error('count: ' + error.message); // בלי ספירה אין הגנה על העלות — לא מציירים
    return count || 0;
  };
  // כמה נשארו, ולמה נגמר: free = סיים את החינם · busy = נגמר להיום
  const quota = async (upTo?: number) => {
    const [i, a, d] = await Promise.all([used('ip', upTo), used('all', upTo), dev ? used('device', upTo) : 0]);
    const free = dev ? FREE - d : PER_DAY - i, day = Math.min(dev ? IP_DAY - i : PER_DAY - i, GLOBAL - a);
    return { left: Math.min(free, day), why: free <= day ? 'free' : 'busy' };
  };

  try {
    if (action === 'info') {
      const base = { open: true, per_day: PER_DAY, free: FREE, styles: styles.map((x) => ({ id: x.id, he: x.he })) };
      if (isAdmin) return json({ ...base, left: null });
      if (code) {
        const { data: c, error } = await db.from('photo_style_codes').select('usage_limit,used,active').eq('code', code).maybeSingle();
        if (error) throw new Error('code: ' + error.message);
        const n = c?.active ? c.usage_limit - c.used : 0;
        return json({ ...base, left: Math.max(0, n), why: n > 0 ? '' : c?.active ? 'code_end' : 'code_bad', code: true });
      }
      const q = await quota();
      return json({ ...base, left: Math.max(0, q.left), why: q.left > 0 ? '' : q.why });
    }

    const st = styles.find((x) => x.id === body.style);
    if (!st?.prompt) return json({ error: 'בחרו סגנון' }, 400);
    const image = body.image;
    if (typeof image !== 'string' || image.length > MAX_IMG || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return json({ error: 'התמונה חסרה או גדולה מדי' }, 400);
    const aspect = ASPECTS.includes(body.aspect) ? body.aspect : '1:1';

    const { data: row, error: re } = await db.from('studio_ai_log').insert({ who, task: TASK, model: task.model, ok: false, error: 'pending', note: st.id + (dev && !code && !isAdmin ? '|' + dev : '') }).select('id').single();
    if (re || !row) throw new Error('log: ' + (re?.message || 'no row'));
    const done = (p: Record<string, unknown>) => db.from('studio_ai_log').update(p).eq('id', row.id);
    let left: number | null = null;
    if (!isAdmin) {
      // גם ניסיונות שנכשלו עולים לפעמים כסף — יש להם תקרה יומית
      const { count: tries, error: te } = await db.from('studio_ai_log').select('id', { count: 'exact', head: true }).eq('task', TASK).eq('who', who).eq('ok', false).not('error', 'in', '(limit,pending)').gte('created_at', ago(DAY));
      if (te) throw new Error('tries: ' + te.message);
      const stop = async (error: string, why: string) => { await done({ error: 'limit' }); return json({ error, why, left: 0 }, 429); };
      if ((tries || 0) >= 12) return await stop('נגמרו הציורים להיום. נסו שוב מחר', 'busy');
      if (code) {
        const { data: n, error: ce } = await db.rpc('photo_style_take', { p_code: code });
        if (ce) throw new Error('take: ' + ce.message);
        if (n == null) return await stop('הקוד נגמר או לא תקין', 'code_end');
        left = Number(n);
      } else {
        const q = await quota(row.id);
        if (q.left < 0) return await stop(q.why === 'free' ? 'סיימתם את הציורים החינמיים' : 'נגמרו הציורים להיום. נסו שוב מחר', q.why);
        left = q.left;
      }
    }
    const t0 = Date.now();
    try {
      const out = await draw(task.model, task.params, st.prompt + '\n\n' + (task.params?.cut || ''), image, aspect);
      await done({ ok: true, error: null, ms: Date.now() - t0, cost_usd: out.cost, cost_ils: out.cost == null ? null : Math.round(out.cost * USD_ILS * 1000) / 1000 });
      return json({ image: out.image, left });
    } catch (e) {
      const msg = String((e as Error)?.message || e).slice(0, 300), cost = (e as any)?.cost ?? null;
      if (code) await db.rpc('photo_style_give', { p_code: code });
      await done({ error: msg, ms: Date.now() - t0, cost_usd: cost, cost_ils: cost == null ? null : Math.round(cost * USD_ILS * 1000) / 1000 });
      return json({ error: msg === 'no_image' ? 'המנוע לא הצליח לצייר את התמונה הזאת. נסו תמונה אחרת' : msg === 'timeout' ? 'הציור לקח יותר מדי זמן. נסו שוב' : 'הציור לא הצליח. נסו שוב בעוד רגע', left: left == null ? null : left + 1 }, 502);
    }
  } catch (e) {
    console.error('photo-style', e);
    return json({ error: 'משהו השתבש. נסו שוב בעוד רגע' }, 500);
  }
});
