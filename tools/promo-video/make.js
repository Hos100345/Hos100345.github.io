#!/usr/bin/env node
/* סרטון שבועי לסטטוס/רילס (1080×1920): החנות → מתנות → מוצר → העלאת תמונה → תלת־ממד → כיתוב → טופס הזמנה (בלי שליחה) → הושעיה כובש ומראה → מסך סיום.
   הרצה מתיקיית הריפו:
     node tools/promo-video/make.js --image path/to/design.jpg [--product mug] [--press path/to/press.mp4] [--out out.mp4]
   --product  : ה-p של הסטודיו כפי שמופיע בכרטיס המתנה בחנות (../studio/?p=<product>). ברירת מחדל mug.
   --press    : הסרטון של הושעיה (כבש חום + המוצר המוגמר ביד). בלעדיו נכנס מסך "כאן נכנס הצילום שלך".
   --minus N  : כמה פעמים להקטין את התמונה על המוצר (ברירת מחדל 3 — כדי שכל העיצוב ייראה מלפנים).
   --sale "…" : שורת המבצע במסך הסיום (ריק = בלי שורה).
   --text "…" : הכיתוב שמקלידים על המוצר (ברירת מחדל "לאמא באהבה"). --name : השם בטופס ההזמנה (ברירת מחדל "דנה"). ⛔ לא נשלחת הזמנה.
   דורש: Playwright (מותקן בסביבה), ffmpeg. האתר רץ מקומית מהריפו — לא מהאתר החי. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');

const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (k.startsWith('--')) A[k.slice(2)] = process.argv[++i]; }
if (!A.image) { console.error('חסר --image'); process.exit(1); }
const PRODUCT = A.product || 'mug', MINUS = A.minus != null ? +A.minus : 3;
const OUT = path.resolve(A.out || `promo-${PRODUCT}.mp4`), IMG = path.resolve(A.image), PRESS = A.press ? path.resolve(A.press) : null;
const SALE = A.sale != null ? A.sale : '', TEXT = A.text || 'לאמא באהבה', NAME = A.name || 'דנה';
const ROOT = path.resolve(__dirname, '..', '..'), WORK = fs.mkdtempSync(path.join(require('os').tmpdir(), 'promo-'));
const PORT = 8800 + Math.floor(Math.random() * 100), BASE = `http://localhost:${PORT}`;
const VW = 414, VH = 736;
const ff = (args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });

async function record(browser) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '.tapdot{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,140,60,.45);border:3px solid rgba(255,255,255,.9);pointer-events:none;z-index:2147483647;transition:transform .5s,opacity .5s}'; document.head.appendChild(s);
    window.__tap = (x, y) => { const d = document.createElement('div'); d.className = 'tapdot'; d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.appendChild(d); setTimeout(() => { d.style.transform = 'scale(1.6)'; d.style.opacity = '0'; }, 250); setTimeout(() => d.remove(), 900); };
  }); });
  // ⛔ ההקלטה לעולם לא יוצרת הזמנה אמיתית: לסופאבייס עוברות רק קריאות (GET + rpc/studio_sale למחיר המבצע); כל השאר נחסם
  await ctx.route(/supabase\.co|wa\.me|api\.whatsapp|greeninvoice/i, (r) => { const q = r.request(), u = q.url(); if (/supabase\.co/.test(u) && (q.method() === 'GET' || /rpc\/studio_sale/.test(u))) return r.continue(); return r.abort(); });
  const p = await ctx.newPage(), W = (ms) => p.waitForTimeout(ms);
  const dir = path.join(WORK, 'frames'); fs.mkdirSync(dir);
  const cdp = await ctx.newCDPSession(p), ts = [];
  cdp.on('Page.screencastFrame', async (e) => { fs.writeFileSync(path.join(dir, String(ts.length).padStart(5, '0') + '.jpg'), Buffer.from(e.data, 'base64')); ts.push(e.metadata.timestamp); try { await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }); } catch (_) {} });
  const M = {}, mark = (k) => { M[k] = ts.length ? ts[ts.length - 1] - ts[0] : 0; };
  const tapAt = async (x, y) => { await p.evaluate(([x, y]) => window.__tap && window.__tap(x, y), [x, y]); await W(350); };
  const tap = async (loc) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await tapAt(b.x + b.width / 2, b.y + b.height / 2); await loc.click(); };

  await p.goto(BASE + '/store/', { waitUntil: 'domcontentloaded' }); await W(2500);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: VW * 2, maxHeight: VH * 2 }); await W(2700);
  mark('modal');
  const sale = p.locator('.sale-modal').getByText('לבחור מתנה');
  if (await sale.isVisible().catch(() => false)) { await tap(sale); await W(1500); }
  if (await p.getAttribute('#tab-gifts', 'aria-selected') !== 'true') { await tap(p.locator('#tab-gifts')); await W(1200); }
  mark('gifts'); await W(2200);
  const card = p.locator(`a[href="../studio/?p=${PRODUCT}"]`).filter({ visible: true }).last();
  await card.scrollIntoViewIfNeeded(); await W(1200); mark('card');
  await tap(card); await W(500); mark('tapped'); await p.waitForURL(new RegExp('p=' + PRODUCT)); await p.waitForLoadState('domcontentloaded'); await W(800); mark('nav'); await W(2200); mark('page');
  const next = p.getByText(/הבא: תמונ/).filter({ visible: true }).first();
  if (await next.count()) { mark('next'); await tap(next); await W(1300); } else mark('next');
  const ub = await p.evaluate(() => { const e = [...document.querySelectorAll('button,label')].find((e) => e.offsetParent && /📷/.test(e.innerText)); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  if (ub) { await W(400); await tapAt(ub[0], ub[1]); await W(300); }
  await p.locator('input[type=file]').first().setInputFiles(IMG); await W(2500);
  const mi = p.locator('button', { hasText: /^−$/ }).filter({ visible: true }).first();
  for (let i = 0; i < MINUS && await mi.count(); i++) { await tap(mi); await W(450); }
  mark('up');
  const d3 = p.getByText('תלת־ממד').filter({ visible: true }).first();
  if (await d3.count()) { await tap(d3); await W(2500); }
  mark('3d');
  const bb = await p.evaluate(() => { let best = null, a = 0; for (const c of document.querySelectorAll('canvas')) { const r = c.getBoundingClientRect(); if (r.width * r.height > a && r.top < 400 && r.width > 0) { a = r.width * r.height; best = [r.x + r.width / 2, r.y + r.height / 2]; } } return best; });
  if (bb) { await p.mouse.move(bb[0] - 150, bb[1]); await p.mouse.down(); for (let i = 0; i <= 105; i++) { await p.mouse.move(bb[0] - 150 + i * 3, bb[1]); await W(45); } await p.mouse.up(); }
  await W(2500); mark('end');
  // כיתוב: מקלידים טקסט על המוצר ורואים אותו בתלת־ממד
  const nt = p.getByText(/הבא: כיתוב/).filter({ visible: true }).first();
  if (await nt.count()) { await tap(nt); await W(900); }
  const ti = p.locator('input[type=text]').filter({ visible: true }).first();
  if (await ti.count()) { await tap(ti); await ti.fill(''); await p.keyboard.type(TEXT, { delay: 110 }); await W(1300); }
  if (await d3.count()) { await tap(d3); await W(2200); }
  mark('txt');
  // סגירת הזמנה: עד מילוי שם וטלפון — ⛔ לא לוחצים על שליחה (וגם כל כתיבה לשרת חסומה, ראו route למעלה)
  const ns = p.getByText(/הבא: סיום/).filter({ visible: true }).first();
  if (await ns.count()) { await tap(ns); await W(1300); }
  mark('ord0');
  const so = p.getByText(/שלח הזמנה/).filter({ visible: true }).first();
  if (await so.count()) { await tap(so); await W(1800); }
  const nm = p.locator('input[type=text]').filter({ visible: true }).last(), ph = p.locator('input[type=tel]').filter({ visible: true }).first();
  if (await nm.count()) { await tap(nm); await p.keyboard.type(NAME, { delay: 110 }); await W(300); }
  if (await ph.count()) { await tap(ph); await p.keyboard.type('050-0000000', { delay: 70 }); await W(1500); }
  mark('ord1');
  await cdp.send('Page.stopScreencast'); await ctx.close();
  let list = ''; for (let i = 0; i < ts.length; i++) list += `file '${String(i).padStart(5, '0')}.jpg'\nduration ${Math.max(i + 1 < ts.length ? ts[i + 1] - ts[i] : 0.5, 0.001).toFixed(4)}\n`;
  list += `file '${String(ts.length - 1).padStart(5, '0')}.jpg'\n`; fs.writeFileSync(path.join(dir, 'list.txt'), list);
  const screen = path.join(WORK, 'screen.mp4');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=white,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '20', screen], { cwd: dir, stdio: 'inherit' });
  return { screen, M };
}

async function cards(browser) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const head = '<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@700;800&display=swap" rel="stylesheet"><style>html,body{margin:0;background:transparent;direction:rtl;font-family:Rubik,Arial,sans-serif}</style>';
  const cap = (a, b, top = 1230) => `<div style="position:absolute;left:0;right:0;top:${top}px;display:flex;justify-content:center"><div style="background:rgba(20,28,45,.88);color:#fff;border-radius:40px;padding:34px 54px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.35)"><div style="font-size:78px;font-weight:800;line-height:1.15">${a}</div><div style="font-size:60px;font-weight:700;color:#ffb380;margin-top:8px">${b}</div></div></div>`;
  const C = { c1: cap('איך תיראה המתנה?', 'לא צריך לנחש 🎁'), cb: cap('בוחרים מתנה', 'ספל, חולצה, מחזיק מפתחות…'), c2: cap('מעלים תמונה', 'בלחיצה אחת 📷'), c3: cap('רואים בדיוק איך זה ייצא', 'לפני שמשלמים 👀'), c4: cap('וככה זה יוצא', 'במציאות 👌'), c5: cap('מוסיפים כיתוב', 'בכל פונט וצבע ✏️'), c6: cap('וסוגרים הזמנה', 'בכמה שניות ✅', 150) };
  for (const [k, h] of Object.entries(C)) { await p.setContent(head + h, { waitUntil: 'networkidle' }); await p.screenshot({ path: path.join(WORK, k + '.png'), omitBackground: true }); }
  await p.setContent(head + `<div style="width:1080px;height:1920px;background:linear-gradient(160deg,#1d2a44,#3b2a5a 55%,#d9480f);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;text-align:center"><div style="font-size:120px;font-weight:800">עיצובישי</div><div style="font-size:66px;font-weight:700;line-height:1.3">מתנות ומשחקים<br>עם התמונות שלכם</div><div style="font-size:58px;font-weight:700;background:#fff;color:#1d2a44;border-radius:30px;padding:24px 44px;direction:ltr">hoshaya.co.il/store</div>${SALE ? `<div style="font-size:52px;font-weight:700;color:#ffd8a8">${SALE}</div>` : ''}</div>`, { waitUntil: 'networkidle' });
  await p.screenshot({ path: path.join(WORK, 'end.png') });
  await p.setContent(head + `<div style="width:1080px;height:1920px;background:#222;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center"><div style="font-size:80px;font-weight:800">כאן נכנס הצילום שלך</div><div style="font-size:56px;line-height:1.4">כבש החום + המוצר ביד<br>(4–6 שניות)</div></div>`, { waitUntil: 'networkidle' });
  await p.screenshot({ path: path.join(WORK, 'slot.png') });
  await p.close();
}

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try {
    const { screen, M } = await record(browser); await cards(browser);
    const seg = (a, b, sp) => `trim=${Math.max(0, a).toFixed(2)}:${b.toFixed(2)},setpts=(PTS-STARTPTS)/${sp}`;
    const rot = M.end - M['3d'] + 0.5, rotSp = Math.max(1, rot / 7).toFixed(2);
    const press = PRESS ? `[7:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p,trim=0:6,setpts=PTS-STARTPTS[pv];[pv][o5]overlay=shortest=1:enable='gte(t,0.8)'[s]` : `[7:v]scale=1080:1920,setsar=1,fps=30,format=yuv420p[s0];[s0][o5]overlay=shortest=1[s]`;
    const fc = [
      '[0:v]split=8[v1][v2][v3][v6][v4][v5][v7][v8]',
      `[v1]${seg(0.3, M.modal + 0.9, 1.5)}[a0]`, `[v2]${seg(M.gifts, M.gifts + 2, 1)}[b0]`, `[v3]${seg(M.card - 0.3, M.card + 1.2, 1)}[b1]`, `[v6]${seg(M.nav, M.page, 1)}[b3]`, '[b1][b3]concat=n=2:v=1:a=0[b2]',
      `[v4]${seg(M.next - 0.3, M.up, Math.max(1.5, (M.up - M.next) / 4.5).toFixed(2))}[c0]`, `[v5]${seg(M['3d'] - 0.5, M.end, rotSp)}[d0]`, `[v7]${seg(M.end, M.txt, Math.max(1, (M.txt - M.end) / 5).toFixed(2))}[e0]`, `[v8]${seg(M.ord0, M.ord1, Math.max(1, (M.ord1 - M.ord0) / 5).toFixed(2))}[f0]`,
      '[1:v]format=rgba[o1]', '[2:v]format=rgba,split[o2][o2b]', '[3:v]format=rgba[o3]', '[4:v]format=rgba[o4]', '[5:v]format=rgba[o5]', '[8:v]format=rgba[o6]', '[9:v]format=rgba[o7]',
      "[a0][o1]overlay=shortest=1:enable='gte(t,0.3)',fps=30,format=yuv420p,setsar=1[a]", '[b0][o2]overlay=shortest=1,fps=30,format=yuv420p,setsar=1[b]',
      '[b2][o2b]overlay=shortest=1,fps=30,format=yuv420p,setsar=1[bb]', '[c0][o3]overlay=shortest=1,fps=30,format=yuv420p,setsar=1[c]',
      "[d0][o4]overlay=shortest=1:enable='gte(t,0.4)',fps=30,format=yuv420p,setsar=1[d]", '[e0][o6]overlay=shortest=1,fps=30,format=yuv420p,setsar=1[e1]', '[f0][o7]overlay=shortest=1,fps=30,format=yuv420p,setsar=1[f1]', press,
      '[6:v]scale=1080:1920,setsar=1,fps=30,format=yuv420p,fade=t=in:st=0:d=0.3[e]', '[a][b][bb][c][d][e1][f1][s][e]concat=n=9:v=1:a=0[out]',
    ].join(';');
    const w = (f) => path.join(WORK, f);
    ff(['-i', screen, '-loop', '1', '-i', w('c1.png'), '-loop', '1', '-i', w('cb.png'), '-loop', '1', '-i', w('c2.png'), '-loop', '1', '-i', w('c3.png'),
      '-loop', '1', '-i', w('c4.png'), '-loop', '1', '-t', '3.5', '-i', w('end.png'),
      ...(PRESS ? ['-i', PRESS] : ['-loop', '1', '-t', '3', '-i', w('slot.png')]), '-loop', '1', '-i', w('c5.png'), '-loop', '1', '-i', w('c6.png'),
      '-filter_complex', fc, '-map', '[out]', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT]);
    console.log('✓', OUT, JSON.stringify(M));
  } finally { await browser.close(); srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
