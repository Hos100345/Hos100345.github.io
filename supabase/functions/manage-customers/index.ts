// ============================================================
// מחולל הדאבל — Edge Function: manage-customers
// כלי ניהול לקוחות, תשלומים וקודים — מנהל בלבד.
// שער: ADMIN_EMAILS (Secret). פריסה: MCP בלבד. verify_jwt=true.
//
// v6 (10/09/2026): נוספו code-delete ו-customers-table.
// v9 (25/09/2026): תיקון קריטי בצבירת הפעילות.
//   לקוח שנכנס עם קישור מייל (Supabase Auth) מייצר אירועים שבהם
//   code=null ו-label=המייל שלו, בעוד כניסה בקוד מייצרת code=הקוד.
//   הצבירה הישנה הצליבה לפי code בלבד, ולכן 469 אירועים — כל הפעילות
//   של לקוחות שנכנסו במייל — לא נספרו כלל, והם הוצגו כאילו לא עשו כלום.
//   עכשיו הצבירה ממופתחת גם לפי code וגם לפי מייל, והשורה מאחדת את שניהם.
// v16 (08/12/2026): מסלול 91 חוקי (הפאנל מציע אותו והשרת דחה), ו-customer-designs —
//   העיצובים של לקוח בענן לפי המייל שלו (או מייל סינתטי של מנוי ישן),
//   לכפתור "📦 PDF להדפסה" בטבלת הלקוחות.
// ============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') || 'hoshaya@gmail.com')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const SUB_DOMAIN = Deno.env.get('SUB_EMAIL_DOMAIN') || 'sub.hoshaya.co.il';

const VALID_MAX_ORDERS = [7, 13, 21, 31, 57, 91];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

const digits = (s: unknown) => String(s || '').replace(/\D/g, '');
const lc = (s: unknown) => String(s || '').trim().toLowerCase();

function badCode(code: string): string | null {
  if (code.length < 4 || code.length > 20) return 'הקוד חייב להיות באורך 4–20 תווים';
  if (/\s/.test(code)) return 'הקוד לא יכול להכיל רווחים';
  return null;
}

function addMonths(from: Date, months: number): Date {
  const d = new Date(from);
  d.setMonth(d.getMonth() + months);
  return d;
}

// מאגד שתי רשומות פעילות — אחת לפי קוד, אחת לפי מייל.
// המונים מסתכמים; imgs הוא מקסימום ולא סכום; last הוא המאוחר מביניהם.
function mergeAct(a: any, b: any) {
  const x = a || {}, y = b || {};
  return {
    logins: (x.logins || 0) + (y.logins || 0),
    games: (x.games || 0) + (y.games || 0),
    pdf: (x.pdf || 0) + (y.pdf || 0),
    backup: (x.backup || 0) + (y.backup || 0),
    imgs: Math.max(x.imgs || 0, y.imgs || 0),
    prints: (x.prints || 0) + (y.prints || 0),
    stuck: (x.stuck || 0) + (y.stuck || 0),
    last: (!x.last) ? (y.last || null) : (!y.last ? x.last : (x.last > y.last ? x.last : y.last)),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user }, error: uErr } = await admin.auth.getUser(token);
    if (uErr || !user || !ADMIN_EMAILS.includes((user.email || '').toLowerCase())) {
      return json({ error: 'not authorized' }, 403);
    }
    const adminEmail = (user.email || '').toLowerCase();

    async function logAudit(event: string, code: string | null, detail: Record<string, unknown>) {
      try {
        const { error } = await admin.from('events').insert({
          event, code: code || null, label: null, actor: adminEmail, detail: JSON.stringify(detail),
        });
        if (error) console.error('audit insert failed:', error.message);
      } catch (e) {
        console.error('audit insert threw:', String(e));
      }
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action;

    // ── טבלת לקוחות מלאה — שורה לכל קוד, בקריאה אחת ──
    if (action === 'customers-table') {
      const [{ data: codes, error: cErr }, { data: txs }, { data: evs }] = await Promise.all([
        admin.from('dobble_access_codes')
          .select('id,code,type,max_order,expires_at,created_for,is_active,created_at')
          .order('created_at', { ascending: false }).limit(500),
        admin.from('dobble_transactions')
          .select('customer_email,customer_phone,amount,tier,status,created_at,claimed_code,raw_payload')
          .eq('status', 'paid').limit(500),
        admin.from('events')
          .select('code,label,event,detail,created_at')
          .in('event', ['unlock', 'game', 'export', 'print-order', 'stuck-help'])
          .is('actor', null)
          .order('created_at', { ascending: false }).limit(8000),
      ]);
      if (cErr) return json({ error: 'שליפת קודים נכשלה: ' + cErr.message }, 500);

      // צבירת פעילות — שתי מפות נפרדות.
      // לקוח אחד מייצר אירועים תחת שתי זהויות לפי אופן הכניסה.
      const byCode: Record<string, any> = {};
      const byMail: Record<string, any> = {};
      const bump = (m: Record<string, any>, k: string, e: any) => {
        const a = m[k] || (m[k] = { logins: 0, games: 0, pdf: 0, backup: 0, imgs: 0, prints: 0, stuck: 0, last: null });
        const d = String(e.detail || '');
        if (e.event === 'unlock') a.logins++;
        else if (e.event === 'game') a.games++;
        else if (e.event === 'export') {
          d.startsWith('designfile') ? a.backup++ : a.pdf++;
          const mm = d.match(/(\d+)\s*תמונות/);
          if (mm) a.imgs = Math.max(a.imgs, parseInt(mm[1], 10) || 0);
        }
        else if (e.event === 'print-order') a.prints++;
        else if (e.event === 'stuck-help') a.stuck++;
        if (!a.last || e.created_at > a.last) a.last = e.created_at;
      };
      for (const e of (evs || [])) {
        if (e.code) bump(byCode, e.code, e);
        else if (e.label && String(e.label).includes('@')) bump(byMail, lc(e.label), e);
      }

      // תשלומים לפי מייל — סכום הכל, כדי שיוצגו גם רכישות חוזרות
      const pay: Record<string, any> = {};
      for (const t of (txs || [])) {
        const k = lc(t.customer_email); if (!k) continue;
        const p = pay[k] || (pay[k] = { total: 0, count: 0, name: null, phone: null, last: null });
        p.total += Number(t.amount) || 0; p.count++;
        if (!p.name) p.name = t.raw_payload?.payer?.name || null;
        if (!p.phone) p.phone = t.customer_phone || digits(t.raw_payload?.payer?.phone) || null;
        if (!p.last || t.created_at > p.last) p.last = t.created_at;
      }

      const usedMails = new Set<string>();
      const rows = (codes || []).map((c: any) => {
        const mail = lc(c.created_for);
        if (mail) usedMails.add(mail);
        const a = mergeAct(byCode[c.code], mail ? byMail[mail] : null);
        const p = pay[mail] || {};
        const exp = c.expires_at ? new Date(c.expires_at) : null;
        const daysLeft = exp ? Math.round((exp.getTime() - Date.now()) / 86400000) : null;
        const paid = (p.total || 0) > 0;
        return {
          code: c.code, tier: c.max_order || 7, active: c.is_active,
          email: c.created_for || null, name: p.name || null, phone: p.phone || null,
          created: c.created_at, expires: c.expires_at, daysLeft,
          paidTotal: p.total || 0, paidCount: p.count || 0,
          logins: a.logins, games: a.games, pdf: a.pdf,
          backup: a.backup, imgs: a.imgs,
          prints: a.prints, stuck: a.stuck,
          lastSeen: a.last,
          safeDelete: !paid && !a.games && !a.pdf,
        };
      });

      // לקוחות שקיימים רק כחשבון Auth ואין להם קוד כלל — עד היום לא הופיעו
      // בפאנל בשום צורה. מסומנים ב-code=null כדי שהפאנל ידע שאין עליהם
      // פעולות קוד (מסלול, הארכה, מחיקה).
      for (const mail of Object.keys(byMail)) {
        if (usedMails.has(mail)) continue;
        const a = byMail[mail];
        const p = pay[mail] || {};
        rows.push({
          code: null, tier: 0, active: true,
          email: mail, name: p.name || null, phone: p.phone || null,
          created: null, expires: null, daysLeft: null,
          paidTotal: p.total || 0, paidCount: p.count || 0,
          logins: a.logins, games: a.games, pdf: a.pdf,
          backup: a.backup, imgs: a.imgs,
          prints: a.prints, stuck: a.stuck,
          lastSeen: a.last,
          safeDelete: false,
          accountOnly: true,
        } as any);
      }

      await logAudit('admin_customers_table', null, { rows: rows.length });
      return json({ rows });
    }

    // ── העיצובים של לקוח בענן — לכפתור "📦 PDF להדפסה" ──
    // הלקוח מזוהה לפי המייל (created_for / חשבון מייל), ואם אין — לפי מייל סינתטי של מנוי ישן (<code>@sub).
    // מחזיר את 8 העיצובים האחרונים עם קישורים חתומים לשעה (אותו מבנה כמו subscriber-designs).
    if (action === 'customer-designs') {
      const code = String(body.code || '').trim();
      const email = lc(body.email);
      const wanted = new Set<string>();
      if (email) wanted.add(email);
      if (code) wanted.add(code.toLowerCase() + '@' + SUB_DOMAIN);
      if (!wanted.size) return json({ error: 'חסר מייל או קוד' }, 400);
      const ids: string[] = [];
      for (let page = 1; page <= 10; page++) {
        const { data: list, error: lErr } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (lErr) return json({ error: 'שליפת משתמשים נכשלה: ' + lErr.message }, 500);
        const users = list?.users || [];
        for (const u of users) if (wanted.has(lc(u.email))) ids.push(u.id);
        if (users.length < 1000) break;
      }
      if (!ids.length) {
        await logAudit('admin_view_designs', code || null, { email, designCount: 0 });
        return json({ designs: [] });
      }
      const { data: designs, error } = await admin.from('designs')
        .select('id,name,game_data,created_at').in('user_id', ids)
        .order('created_at', { ascending: false }).limit(8);
      if (error) return json({ error: error.message }, 400);
      const out = [];
      for (const dz of (designs || [])) {
        const gd: any = dz.game_data || {};
        const imgs: any[] = gd.images || [];
        const paths = imgs.map((im) => im.path).filter(Boolean);
        let byPath = new Map<string, string>();
        if (paths.length) {
          const { data: su } = await admin.storage.from('symbols').createSignedUrls(paths, 3600);
          byPath = new Map((su || []).map((s: any) => [s.path, s.signedUrl || s.signedURL]));
        }
        out.push({
          id: dz.id, name: dz.name, created_at: dz.created_at, settings: gd.settings || {},
          images: imgs.map((im) => ({
            id: im.id, name: im.name, type: im.type,
            srcAssetId: im.srcAssetId || null, isCropSource: im.isCropSource || false,
            selected: im.selected, label: im.label,
            url: byPath.get(im.path) || null,
          })),
        });
      }
      await logAudit('admin_view_designs', code || null, { email, designCount: out.length });
      return json({ designs: out });
    }

    if (action === 'code-delete') {
      const code = String(body.code || '').trim();
      const confirmCode = String(body.confirmCode || '').trim();
      if (!code) return json({ error: 'חסר קוד' }, 400);
      if (confirmCode !== code) {
        return json({ error: 'אישור המחיקה לא תואם לקוד שנבחר' }, 400);
      }
      const { data: row } = await admin.from('dobble_access_codes')
        .select('id,code,max_order,created_for,expires_at').eq('code', code).maybeSingle();
      if (!row) return json({ error: 'הקוד לא נמצא' }, 404);

      const { error } = await admin.from('dobble_access_codes').delete().eq('id', row.id);
      if (error) return json({ error: 'המחיקה נכשלה: ' + error.message }, 500);
      await logAudit('admin_code_delete', code, {
        tier: row.max_order, email: row.created_for, expires: row.expires_at,
      });
      return json({ ok: true, code });
    }

    if (action === 'customer-lookup') {
      const q = String(body.q || '').trim();
      const qd = digits(q);
      const qLike = '%' + q.replace(/[%_]/g, '') + '%';

      const TX_COLS = 'id,customer_email,customer_phone,amount,tier,status,created_at,claimed_at,claimed_code,raw_payload';
      const CD_COLS = 'id,code,type,max_order,expires_at,usage_limit,current_usage,created_for,is_active,created_at';
      const txBase = () => admin.from('dobble_transactions').select(TX_COLS)
        .order('created_at', { ascending: false }).limit(50);

      let txQ = txBase();
      let cdQ = admin.from('dobble_access_codes').select(CD_COLS)
        .order('created_at', { ascending: false }).limit(50);
      let nameQ: any = null;

      if (q) {
        const txOr = [`customer_email.ilike.${qLike}`];
        if (qd) txOr.push(`customer_phone.ilike.%${qd}%`);
        txQ = txQ.or(txOr.join(','));
        nameQ = txBase().filter('raw_payload->payer->>name', 'ilike', qLike);
        cdQ = cdQ.or([`code.ilike.${qLike}`, `created_for.ilike.${qLike}`].join(','));
      } else {
        txQ = txQ.eq('status', 'paid').is('claimed_at', null);
        const tierFilter = Number(body.tier);
        if (VALID_MAX_ORDERS.includes(tierFilter)) cdQ = cdQ.eq('max_order', tierFilter);
      }

      const [{ data: txs, error: tErr }, { data: codes, error: cErr }] = await Promise.all([txQ, cdQ]);
      if (tErr) return json({ error: 'חיפוש תשלומים נכשל: ' + tErr.message }, 500);
      if (cErr) return json({ error: 'חיפוש קודים נכשל: ' + cErr.message }, 500);

      const merged: any[] = [...(txs || [])];
      if (nameQ) {
        const { data: byName } = await nameQ;
        const seen = new Set(merged.map((t: any) => t.id));
        for (const t of (byName || [])) if (!seen.has(t.id)) { seen.add(t.id); merged.push(t); }
      }

      const transactions = merged.map((t: any) => ({
        id: t.id,
        email: t.customer_email,
        phone: t.customer_phone || digits(t.raw_payload?.payer?.phone) || null,
        name: t.raw_payload?.payer?.name || null,
        amount: t.amount, tier: t.tier, status: t.status,
        created_at: t.created_at, claimed_at: t.claimed_at, claimed_code: t.claimed_code,
      }));

      if (q) {
        await logAudit('admin_customer_lookup', null, { q, txCount: transactions.length, codeCount: (codes || []).length });
      }
      return json({ transactions, codes: codes || [] });
    }

    if (action === 'code-issue') {
      const code = String(body.code || '').trim();
      const email = lc(body.email);
      const months = Math.max(1, Math.min(24, Number(body.months) || 1));
      const maxOrder = Number(body.maxOrder);
      const bad = badCode(code);
      if (bad) return json({ error: bad }, 400);
      if (!email) return json({ error: 'חסר מייל לקוח' }, 400);
      if (!VALID_MAX_ORDERS.includes(maxOrder)) {
        return json({ error: 'maxOrder לא תקין — ערכים חוקיים: ' + VALID_MAX_ORDERS.join('/') }, 400);
      }

      const { data: existing } = await admin.from('dobble_access_codes')
        .select('*').eq('code', code).maybeSingle();

      const now = new Date();
      if (existing) {
        if (lc(existing.created_for) !== email) {
          return json({ error: 'הקוד הזה כבר תפוס על ידי לקוח אחר (' + (existing.created_for || 'לא ידוע') + ')' }, 409);
        }
        const from = existing.expires_at && new Date(existing.expires_at) > now ? new Date(existing.expires_at) : now;
        const exp = addMonths(from, months);
        const { error } = await admin.from('dobble_access_codes').update({
          expires_at: exp.toISOString(), is_active: true,
          max_order: Math.max(Number(existing.max_order) || 7, maxOrder),
        }).eq('id', existing.id);
        if (error) return json({ error: 'הארכת הקוד נכשלה: ' + error.message }, 500);
        await logAudit('admin_code_issue_renew', code, { email, months, maxOrder });
        return json({ ok: true, code, renewed: true, expires_at: exp.toISOString() });
      }

      const { data: owned } = await admin.from('dobble_access_codes')
        .select('code,max_order,expires_at')
        .eq('is_active', true)
        .ilike('created_for', email)
        .order('created_at', { ascending: true })
        .limit(1).maybeSingle();

      if (owned && !body.force) {
        return json({
          error: `ללקוח הזה כבר יש קוד פעיל: “${owned.code}” (מסלול ${owned.max_order || 7}). ` +
                 `יצירת קוד שני תשאיר אותו על הקוד הישן והשדרוג לא יגיע אליו. ` +
                 `הקלידו “${owned.code}” במקום קוד חדש, או השתמשו ב“שינוי מסלול” על הקוד הקיים.`,
          existingCode: owned.code, existingTier: owned.max_order || 7,
        }, 409);
      }

      const exp = addMonths(now, months);
      const { error } = await admin.from('dobble_access_codes').insert({
        code, type: 'pass', max_order: maxOrder,
        expires_at: exp.toISOString(), created_for: email, is_active: true,
      });
      if (error) return json({ error: 'יצירת הקוד נכשלה: ' + error.message }, 500);
      await logAudit('admin_code_issue', code, { email, months, maxOrder, forced: !!body.force });
      return json({ ok: true, code, renewed: false, expires_at: exp.toISOString() });
    }

    if (action === 'code-extend') {
      const code = String(body.code || '').trim();
      const months = Math.max(1, Math.min(24, Number(body.months) || 1));
      const { data: row } = await admin.from('dobble_access_codes').select('*').eq('code', code).maybeSingle();
      if (!row) return json({ error: 'הקוד לא נמצא' }, 404);
      const now = new Date();
      const from = row.expires_at && new Date(row.expires_at) > now ? new Date(row.expires_at) : now;
      const exp = addMonths(from, months);
      const { error } = await admin.from('dobble_access_codes')
        .update({ expires_at: exp.toISOString(), is_active: true }).eq('id', row.id);
      if (error) return json({ error: error.message }, 500);
      await logAudit('admin_code_extend', code, { months, newExpiry: exp.toISOString() });
      return json({ ok: true, expires_at: exp.toISOString() });
    }

    if (action === 'code-set-tier') {
      const code = String(body.code || '').trim();
      const maxOrder = Number(body.maxOrder);
      if (!VALID_MAX_ORDERS.includes(maxOrder)) {
        return json({ error: 'maxOrder לא תקין — ערכים חוקיים: ' + VALID_MAX_ORDERS.join('/') }, 400);
      }
      const { data: row } = await admin.from('dobble_access_codes').select('id').eq('code', code).maybeSingle();
      if (!row) return json({ error: 'הקוד לא נמצא' }, 404);
      const { error } = await admin.from('dobble_access_codes').update({ max_order: maxOrder }).eq('id', row.id);
      if (error) return json({ error: error.message }, 500);
      await logAudit('admin_code_set_tier', code, { maxOrder });
      return json({ ok: true, maxOrder });
    }

    if (action === 'code-toggle') {
      const code = String(body.code || '').trim();
      const active = !!body.active;
      const { data: row } = await admin.from('dobble_access_codes').select('id').eq('code', code).maybeSingle();
      if (!row) return json({ error: 'הקוד לא נמצא' }, 404);
      const { error } = await admin.from('dobble_access_codes').update({ is_active: active }).eq('id', row.id);
      if (error) return json({ error: error.message }, 500);
      await logAudit('admin_code_toggle', code, { active });
      return json({ ok: true, active });
    }

    if (action === 'tx-set-email') {
      const txId = String(body.txId || '').trim();
      const email = lc(body.email);
      if (!txId) return json({ error: 'חסר מזהה עסקה' }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'כתובת מייל לא תקינה' }, 400);
      const { data: row } = await admin.from('dobble_transactions')
        .select('id,customer_email,claimed_at').eq('id', txId).maybeSingle();
      if (!row) return json({ error: 'העסקה לא נמצאה' }, 404);
      if (row.claimed_at) return json({ error: 'העסקה כבר נוצלה — שינוי מייל לא ישנה כלום' }, 409);
      const { error } = await admin.from('dobble_transactions')
        .update({ customer_email: email, updated_at: new Date().toISOString() }).eq('id', txId);
      if (error) return json({ error: error.message }, 500);
      await logAudit('admin_tx_set_email', null, { txId, from: row.customer_email, to: email });
      return json({ ok: true, email });
    }

    if (action === 'tx-mark-paid') {
      const txId = String(body.txId || '').trim();
      const tier = Number(body.tier);
      if (!txId) return json({ error: 'חסר מזהה עסקה' }, 400);
      if (!VALID_MAX_ORDERS.includes(tier)) {
        return json({ error: 'tier לא תקין — ערכים חוקיים: ' + VALID_MAX_ORDERS.join('/') }, 400);
      }
      const { data: row } = await admin.from('dobble_transactions').select('id,status').eq('id', txId).maybeSingle();
      if (!row) return json({ error: 'העסקה לא נמצאה' }, 404);
      const { error } = await admin.from('dobble_transactions')
        .update({ status: 'paid', tier, updated_at: new Date().toISOString() }).eq('id', txId);
      if (error) return json({ error: error.message }, 500);
      await logAudit('admin_tx_mark_paid', null, { txId, from: row.status, tier });
      return json({ ok: true, tier });
    }

    return json({ error: 'unknown action' }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
