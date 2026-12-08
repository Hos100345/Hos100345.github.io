#!/usr/bin/env node
// W-91: תאומים באנגלית לעיצובי הספרייה (משימת דוט 10) — כל קובץ <8 תווים של המזהה>-en.(jpg|png|webp) נכנס לשורה הקיימת
// דרך הפעולה import_en של design-library (קובץ ב-en/<id>, הכיתוב באנגלית מ-en-titles.csv). קבצי stand-* מדולגים (הם בריפו).
// ⛔ האסימון עובר רק במשתנה סביבה — לא בקובץ ולא בגיט.
//   DL_CODE=<קוד השותף> node tools/library-import/import-en.mjs <תיקייה>   (רק תאום חדש; עיצוב שכבר יש לו אנגלית → 409)
//   או DL_EN_TOKEN=<אסימון> node tools/library-import/import-en.mjs <תיקייה> [--dry-run]
//   או: DL_ADMIN_JWT=<access_token של מנהל> node …
// אפשר להריץ שוב — מחליף את הקובץ באנגלית (upsert). node 18+ (fetch מובנה). לא דורש את הריפו: הכיתובים נקראים מאותה תיקייה של הסקריפט או מ-GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SB_URL = 'https://sccivxenkyzxolpraexf.supabase.co';
const ANON = 'sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz'; // ציבורי (js/supabase-config.js)
const ENDPOINT = process.env.DL_ENDPOINT || SB_URL + '/functions/v1/design-library';
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const DRY = process.argv.includes('--dry-run');
const CODE = (process.env.DL_CODE || '').trim(), TOKEN = (process.env.DL_EN_TOKEN || '').trim(), JWT = (process.env.DL_ADMIN_JWT || '').trim();
if (!args[0]) { console.error('שימוש: DL_EN_TOKEN=… node import-en.mjs <תיקייה> [--dry-run]'); process.exit(2); }
if (!DRY && !CODE && !TOKEN && !JWT) { console.error('חסר DL_CODE (קוד השותף), DL_EN_TOKEN או DL_ADMIN_JWT'); process.exit(2); }

async function titles() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const local = path.join(here, 'en-titles.csv');
  const text = fs.existsSync(local) ? fs.readFileSync(local, 'utf8')
    : await (await fetch('https://raw.githubusercontent.com/Hos100345/Hos100345.github.io/main/tools/library-import/en-titles.csv')).text();
  const m = new Map();
  for (const line of text.split(/\r?\n/).slice(1)) {
    const r = /^([0-9a-f]{8}),(?:"((?:[^"]|"")*)"|(.*))$/.exec(line.trim());
    if (r) m.set(r[1], (r[2] ?? r[3] ?? '').replace(/""/g, '"'));
  }
  return m;
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const T = await titles();
const files = walk(args[0]).map((f) => ({ f, m: /^([0-9a-f]{8})-en\.(jpe?g|png|webp)$/i.exec(path.basename(f)) })).filter((x) => x.m);
console.log(`נמצאו ${files.length} קבצים · ${T.size} כיתובים`);
let ok = 0, bad = 0;
for (const { f, m } of files) {
  const id8 = m[1].toLowerCase(), ext = m[2].toLowerCase();
  const buf = fs.readFileSync(f);
  if (buf.length > 10 * 1024 * 1024) { console.log(`✗ ${id8} — מעל 10MB`); bad++; continue; }
  if (DRY) { console.log(`· ${id8} ${(buf.length / 1024 | 0)}KB "${T.get(id8) || ''}"`); continue; }
  const body = { action: 'import_en', id: id8, token: TOKEN || undefined, code: CODE || undefined, title_en: T.get(id8) || undefined, image: `data:${MIME[ext]};base64,${buf.toString('base64')}` };
  let j = {}, st = 0;
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, ...(JWT ? { Authorization: 'Bearer ' + JWT } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
      st = r.status; j = await r.json().catch(() => ({}));
      if (st < 500 && st !== 429) break;
      if (st === 429) await new Promise((z) => setTimeout(z, 60000));
    } catch (e) { j = { error: String(e.message || e) }; }
    await new Promise((z) => setTimeout(z, 3000));
  }
  if (st === 200 && j.ok) { ok++; console.log(`✓ ${id8} → ${j.path} ${j.w}×${j.h}`); }
  else { bad++; console.log(`✗ ${id8} — ${st} ${j.error || ''}`); }
}
console.log(`\nהסתיים: ${ok} עלו, ${bad} נכשלו`);
process.exit(bad ? 1 : 0);
