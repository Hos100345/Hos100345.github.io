// מתמונה לתפרים (W-120): קובץ DST שנוצר בדפדפן, בלי שרת. רץ ב-Worker, ואפשר גם ב-node לבדיקות.
// השלבים: צמצום לכמה צבעים ← ניקוי ← לכל צבע: קווים דקים = סאטן לאורך הקו, שטחים = מילוי + קו מסביב ← כתיבת DST.
(function (root) {
'use strict';
// ───────── כלים על רשת פיקסלים ─────────
const INF = 1e12;
// מרחק אוקלידי לפיקסל הקרוב שבו zero(i) (Felzenszwalb)
function edt(w, h, zero) {
  const f = new Float64Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n), a = new Float64Array(n);
  for (let i = 0; i < f.length; i++) f[i] = zero(i) ? 0 : INF;
  const pass = m => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < m; q++) { let s; for (;;) { const p = v[k]; s = ((a[q] + q*q) - (a[p] + p*p)) / (2*q - 2*p); if (s <= z[k] && k > 0) k--; else break; } if (s <= z[k]) s = z[k]; k++; v[k] = q; z[k] = s; z[k+1] = INF; }
    k = 0; for (let q = 0; q < m; q++) { while (z[k+1] < q) k++; const p = v[k]; d[q] = (q-p)*(q-p) + a[p]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) a[y] = f[y*w+x]; pass(h); for (let y = 0; y < h; y++) f[y*w+x] = d[y]; }
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) a[x] = f[y*w+x]; pass(w); for (let x = 0; x < w; x++) o[y*w+x] = Math.sqrt(Math.min(d[x], INF)); }
  return o;
}
function boxBlur(src, w, h, r) {
  const t = new Float32Array(w*h), o = new Float32Array(w*h), k = 1 / (2*r + 1);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += src[y*w + Math.min(w-1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[y*w+x] = s*k; s += src[y*w + Math.min(w-1, x+r+1)] - src[y*w + Math.max(0, x-r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(h-1, Math.max(0, y))*w + x]; for (let y = 0; y < h; y++) { o[y*w+x] = s*k; s += t[Math.min(h-1, y+r+1)*w + x] - t[Math.max(0, y-r)*w + x]; } }
  return o;
}
function toLab(r, g, b) {
  const l = c => (c /= 255) <= .04045 ? c/12.92 : ((c+.055)/1.055) ** 2.4, f = t => t > .008856 ? Math.cbrt(t) : 7.787*t + 16/116;
  r = l(r); g = l(g); b = l(b);
  const x = f((.4124*r + .3576*g + .1805*b)/.9505), y = f(.2126*r + .7152*g + .0722*b), z = f((.0193*r + .1192*g + .9505*b)/1.089);
  return [116*y - 16, 500*(x-y), 200*(y-z)];
}
const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

// ───────── 1. תמונה → מעט צבעים ─────────
// rgba בגודל הרשת, mm = מ"מ לפיקסל, colors = מספר צבעים או 0 לאוטומטי. 255 = בד
// גוון עור: צבע חם ורך. גם קיר בז' או עץ עוברים, ולכן זה רק רמז
const skinny = (l, a, b) => { const c = hyp(a, b), t = Math.atan2(b, a)*180/Math.PI; return l > 32 && l < 97 && c > 7 && c < 46 && t > 18 && t < 78; };
function segment(rgba, w, h, mm, colors, minMm, detail, photo, glow) { // photo = צילום: גוון חשוב יותר מבהירות, כדי שעור מואר לא יהפוך לאפור או לבד
  const N = w*h, lab = new Float32Array(N*3), op = new Uint8Array(N); let nOp = 0;
  const memo = new Map();
  for (let i = 0; i < N; i++) if (rgba[i*4+3] > 127) { op[i] = 1; nOp++;
    const k = rgba[i*4] << 16 | rgba[i*4+1] << 8 | rgba[i*4+2]; let L = memo.get(k); if (!L) { L = toLab(rgba[i*4], rgba[i*4+1], rgba[i*4+2]); if (memo.size < 3e5) memo.set(k, L); }
    lab[i*3] = L[0]; lab[i*3+1] = L[1]; lab[i*3+2] = L[2]; }
  if (nOp < 20) throw new Error('empty');
  // דגימה מאזורים חלקים בלבד, כדי שקצוות מטושטשים לא יהפכו לצבע
  const st = Math.max(1, Math.floor(Math.sqrt(N / 40000))), S = [], e = Math.max(2, Math.round(.4/mm));
  for (let y = e; y < h-e; y += st) for (let x = e; x < w-e; x += st) { const i = y*w+x; if (!op[i]) continue; let g = 0;
    for (const j of [i-e, i+e, i-e*w, i+e*w]) g += op[j] ? Math.abs(lab[i*3]-lab[j*3]) + Math.abs(lab[i*3+1]-lab[j*3+1]) + Math.abs(lab[i*3+2]-lab[j*3+2]) : 6; S.push([lab[i*3], lab[i*3+1], lab[i*3+2], g, i]); }
  if (!S.length) for (let i = 0; i < N; i++) if (op[i]) S.push([lab[i*3], lab[i*3+1], lab[i*3+2], 0, i]);
  S.sort((a, b) => a[3] - b[3]); let P = S.slice(0, Math.max(30, Math.ceil(S.length * .7)));
  const wl = photo ? .85 : .7, wc = photo ? 1.6 : 1, d2 = (a, b) => (a[0]-b[0])**2*wl + ((a[1]-b[1])**2 + (a[2]-b[2])**2)*wc;
  const want = Math.max(10, colors || 0); let C;
  for (const all of [0, 1]) { if (all) { if (C.length > 1 || photo) break; P = S; } // נמצא רק הרקע: כתב דק כולו 'קצה', אז מחפשים שוב בכל הנקודות
  C = [[0, 1, 2].map(k => P.reduce((s, p) => s + p[k], 0) / P.length)];
  { let b = P[0], bd = INF; for (const p of P) { const d = d2(p, C[0]); if (d < bd) { bd = d; b = p; } } C = [b.slice(0, 3)]; }
  while (C.length < want) { // הכי רחוק, אבל רק אם יש לו חברים (לא רעש)
    const D = P.map(p => Math.min(...C.map(c => d2(p, c)))), o = D.map((_, i) => i).sort((a, b) => D[b] - D[a]);
    let f = null; for (let q = 0; q < Math.min(o.length, 400) && !f; q += 7) { const p = P[o[q]]; if (D[o[q]] < 40) break; let m = 0; for (const r of P) if (d2(p, r) < 90) m++; if (m > P.length * .002 + 2) f = p; }
    if (!f) break; C.push(f.slice(0, 3)); } }
  const near = p => { let b = 0, bd = INF; for (let k = 0; k < C.length; k++) { const d = d2(p, C[k]); if (d < bd) { bd = d; b = k; } } return b; };
  const lloyd = () => { for (let it = 0; it < 12; it++) { const s = C.map(() => [0, 0, 0, 0]); for (const p of P) { const k = s[near(p)]; k[0] += p[0]; k[1] += p[1]; k[2] += p[2]; k[3]++; } C = s.map((k, i) => k[3] ? [k[0]/k[3], k[1]/k[3], k[2]/k[3], k[3]] : [...C[i].slice(0, 3), 0]); } };
  lloyd();
  for (;;) { // מאחדים צבעים דומים וצבעים זניחים, עד המספר שביקשו (או לבד)
    let b = null; for (let i = 0; i < C.length; i++) for (let j = i+1; j < C.length; j++) { const d = Math.sqrt(d2(C[i], C[j])) * Math.min(1, .45 + 6*Math.min(C[i][3], C[j][3])/P.length); if (!b || d < b[0]) b = [d, i, j]; }
    if (!b || (colors ? C.length <= colors : b[0] > 17 && C.length <= 8)) break;
    const [A, B] = [C[b[1]], C[b[2]]], n = A[3] + B[3] || 1; const big = A[3] > B[3] ? A : B; C[b[1]] = (Math.sqrt(d2(A, B)) > 12 ? big.slice(0, 3) : [0, 1, 2].map(k => (A[k]*A[3] + B[k]*B[3]) / n)).concat(n); C.splice(b[2], 1); }
  const K = C.length; let L = new Uint8Array(N).fill(255);
  for (let i = 0; i < N; i++) if (op[i]) L[i] = near([lab[i*3], lab[i*3+1], lab[i*3+2]]);
  // מורידים כל מה שדק מדי לתפר, וממלאים מהשכן הקרוב
  const r = Math.max(1, minMm / 2 / mm), keep = new Uint8Array(N), gone = new Array(256).fill(0), all = new Array(256).fill(0);
  for (const k of [...Array(K).keys(), 255]) { const D = edt(w, h, i => L[i] !== k), O = edt(w, h, i => D[i] > r); for (let i = 0; i < N; i++) if (L[i] === k) { all[k]++; if (O[i] <= r + .8) keep[i] = 1; else gone[k]++; } }
  { const q = new Int32Array(N); let a = 0, b = 0; for (let i = 0; i < N; i++) if (keep[i]) q[b++] = i;
    while (a < b) { const i = q[a++], x = i % w; for (const j of [x ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w]) if (j >= 0 && j < N && !keep[j]) { keep[j] = 1; L[j] = L[i]; q[b++] = j; } } }
  // החלקת קצוות: רוב מקומי
  { const R = Math.max(1, Math.round(.22/mm)), best = new Float32Array(N), out = new Uint8Array(N).fill(255), one = new Float32Array(N);
    for (const k of [...Array(K).keys(), 255]) { for (let i = 0; i < N; i++) one[i] = L[i] === k ? 1 : 0; const B = boxBlur(boxBlur(one, w, h, R), w, h, R); for (let i = 0; i < N; i++) if (B[i] > best[i]) { best[i] = B[i]; out[i] = k; } } L = out; }
  // ניקוי: כתם שקטן מ-detail (מ"מ מרובע) מקבל את הצבע שמסביבו. פחות נקודות = פחות חיתוכי חוט
  if (detail) for (let turn = 0; turn < 2; turn++) { const lim = detail/mm/mm, seen = new Uint8Array(N), q = new Int32Array(N); let any = 0;
    for (let s0 = 0; s0 < N; s0++) { if (seen[s0]) continue; const k = L[s0], cnt = new Map(); let a = 0, b = 0; q[b++] = s0; seen[s0] = 1;
      while (a < b) { const i = q[a++], x = i % w; for (const j of [x ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w]) if (j >= 0 && j < N) { if (L[j] === k) { if (!seen[j]) { seen[j] = 1; q[b++] = j; } } else cnt.set(L[j], (cnt.get(L[j]) || 0) + 1); } }
      if (b < lim && cnt.size) { let m = k, c = 0; for (const [z, n] of cnt) if (n > c) { c = n; m = z; } for (let i = 0; i < b; i++) L[q[i]] = m; any++; } }
    if (!any) break; }
  if (photo) { // אור חזק על הפנים: כתם בצבע הרקע שסגור בתוך עור, ובעצמו נראה עור, מקבל את צבע העור שסביבו
    const ed = new Array(256).fill(0); for (let i = 0; i < N; i++) { const x = i % w; if (x === 0 || x === w-1 || i < w || i >= N-w) ed[L[i]]++; }
    const sk = C.map(c => skinny(c[0], c[1], c[2])), seen = new Uint8Array(N), q = new Int32Array(N), lim = 900/mm/mm;
    for (let s0 = 0; s0 < N; s0++) { if (seen[s0] || L[s0] === 255 || ed[L[s0]] < (w+h)*.4) continue; const k = L[s0], cnt = new Array(256).fill(0); let a = 0, b = 0, warm = 0, rim = false, t = 0; q[b++] = s0; seen[s0] = 1;
      while (a < b) { const i = q[a++], x = i % w; if (lab[i*3+1] > 2 && lab[i*3+2] > 4) warm++; if (x === 0 || x === w-1 || i < w || i >= N-w) rim = true; for (const j of [x ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w]) if (j >= 0 && j < N) { if (L[j] === k) { if (!seen[j]) { seen[j] = 1; q[b++] = j; } } else { cnt[L[j]]++; t++; } } }
      if (rim || b > lim || warm < b*.5) continue; let m = -1, c = 0; for (let z = 0; z < K; z++) if (sk[z] && cnt[z] > c) { c = cnt[z]; m = z; } if (m >= 0 && c > t*.35) for (let i = 0; i < b; i++) L[q[i]] = m; } }
  let lit = -1; // האור על הפנים: שכבה בחוט שמנת, רק על עור. עור כהה מקבל גוון בהיר שלו: לבן ממש נראה כמו צבע על הפנים
  if (glow && K < 250) { const sk = C.map(c => skinny(c[0], c[1], c[2])), at = new Uint8Array(N), seen = new Uint8Array(N), q = new Int32Array(N); for (let i = 0; i < N; i++) if (glow[i] && L[i] !== 255 && sk[L[i]]) at[i] = 1;
    const s = new Array(K).fill(0), P = []; let n = 0; for (let s0 = 0; s0 < N; s0++) if (at[s0] && !seen[s0]) { let a = 0, b = 0; q[b++] = s0; seen[s0] = 1; while (a < b) { const i = q[a++], x = i % w; for (const j of [x ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w]) if (j >= 0 && j < N && at[j] && !seen[j]) { seen[j] = 1; q[b++] = j; } }
      if (b*mm*mm >= 30) P.push(q.slice(0, b)); }
    const big = Math.max(0, ...P.map(p => p.length)); // כתמים קטנים ליד כתם גדול נראים כמו נקודות על הפנים
    for (const p of P) if (p.length > big*.2) for (const i of p) { s[L[i]]++; L[i] = K; n++; }
    if (n) { const from = s.indexOf(Math.max(...s)); lit = { from, l: C[from][0] }; C.push([lit.l, 9, 14, n]); } }
  const sum = C.map(() => [0, 0, 0, 0]), edge = new Array(256).fill(0); let nE = 0;
  for (let i = 0; i < N; i++) { const k = L[i]; if (k !== 255) { const s = sum[k]; if (op[i] && (s[3] < 9 || d2([lab[i*3], lab[i*3+1], lab[i*3+2]], C[k]) < 500)) { s[0] += rgba[i*4]; s[1] += rgba[i*4+1]; s[2] += rgba[i*4+2]; s[3]++; } }
    const x = i % w; if (x === 0 || x === w-1 || i < w || i >= N-w) { edge[k]++; nE++; } }
  const mid = new Array(256).fill(0); let nM = 0; if (photo) for (let y = h >> 2; y < h*.75; y++) for (let x = w >> 2; x < w*.75; x++) { mid[L[y*w+x]]++; nM++; } // בצילום: צבע שממלא גם את האמצע הוא הדבר עצמו, לא הרקע (פנים מקרוב)
  const pal = sum.map((s, k) => ({ hex: hex(s[3] ? [s[0]/s[3], s[1]/s[3], s[2]/s[3]] : [128, 128, 128]), share: s[3]/N, main: mid[k] > nM*.4 && nM > 0, bg: edge[k] > nE*.5 && nOp > N*.97 && !(mid[k] > nM*.4 && nM > 0) }));
  if (lit !== -1) { const c = pal[lit.from].hex, f = lit.l > 66 ? .72 : lit.l > 50 ? .5 : .35; pal[K].hex = hex([255, 245, 230].map((v, z) => { const u = parseInt(c.substr(1+z*2, 2), 16); return u + (v-u)*f; })); pal[K].bg = false; }
  return { L, pal, gone, all, lit: lit === -1 ? -1 : K, skin: C.map(c => photo && skinny(c[0], c[1], c[2])) };
}

// ───────── 2. צורה → תפרים (כל המידות במ"מ) ─────────
const hyp = Math.hypot;
function smooth(P, closed, s) { // החלקה גאוסיאנית של קו, s = סטיית תקן בנקודות
  const R = Math.ceil(s*2.5), W = []; for (let k = -R; k <= R; k++) W.push(Math.exp(-k*k/2/s/s)); const n = P.length;
  return P.map((_, i) => { let x = 0, y = 0, q = 0; const m = closed ? R : Math.min(R, i, n-1-i); for (let k = -m; k <= m; k++) { const p = P[closed ? ((i+k) % n + n) % n : i+k], v = W[k+R]; x += p[0]*v; y += p[1]*v; q += v; } return [x/q, y/q]; });
}
function resample(P, step) {
  const o = [P[0]]; let a = 0; for (let i = 1; i < P.length; i++) { let [x0, y0] = P[i-1]; const [x1, y1] = P[i]; let d = hyp(x1-x0, y1-y0);
    while (a + d >= step) { const t = (step-a)/d; x0 += (x1-x0)*t; y0 += (y1-y0)*t; o.push([x0, y0]); d = hyp(x1-x0, y1-y0); a = 0; } a += d; }
  const l = P[P.length-1], e = o[o.length-1]; if (hyp(l[0]-e[0], l[1]-e[1]) > step*.4) o.push(l); return o;
}
const lenOf = P => { let s = 0; for (let i = 1; i < P.length; i++) s += hyp(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1]); return s; };

// שלד (Zhang–Suen) → ענפים, כולל גיזום זיזים וחיבור ענפים ישרים בצומת
function branches(M, w, h, D) {
  const S = Uint8Array.from(M), q = []; let on = []; for (let i = 0; i < S.length; i++) if (S[i]) on.push(i);
  const nb = i => [S[i-w], S[i-w+1], S[i+1], S[i+w+1], S[i+w], S[i+w-1], S[i-1], S[i-w-1]];
  for (let ch = true; ch;) { ch = false; for (const ph of [0, 1]) { q.length = 0; for (const i of on) { if (!S[i]) continue; const n = nb(i); let b = 0, a = 0; for (let k = 0; k < 8; k++) { b += n[k]; if (!n[k] && n[(k+1) % 8]) a++; }
      if (b >= 2 && b <= 6 && a === 1 && (ph ? !(n[0] && n[2] && n[6]) && !(n[0] && n[4] && n[6]) : !(n[0] && n[2] && n[4]) && !(n[2] && n[4] && n[6]))) q.push(i); }
      if (q.length) { ch = true; for (const i of q) S[i] = 0; } } on = on.filter(i => S[i]); }
  const G = new Map(on.map(i => [i, new Set()]));
  for (const i of on) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const j = i + dy*w + dx; if (j === i || !S[j]) continue; if (dx && dy && (S[i+dx] || S[i+dy*w])) continue; G.get(i).add(j); G.get(j).add(i); }
  if (on.length < 2) return [];
  const deg = i => G.get(i).size, xy = i => [i % w, i / w | 0], R = on.map(i => D[i]).sort((a, b) => a-b), hw = R[R.length >> 1];
  const paths = () => { const out = [], seen = new Set(), E = (a, b) => a < b ? a + ',' + b : b + ',' + a; const walk = n => { for (const m of G.get(n)) { if (seen.has(E(n, m))) continue; const p = [n, m]; seen.add(E(n, m)); while (deg(p[p.length-1]) === 2 && p[p.length-1] !== n) { const l = p[p.length-1], nx = [...G.get(l)].find(k => k !== p[p.length-2]); seen.add(E(l, nx)); p.push(nx); } out.push(p); } };
    for (const n of G.keys()) if (deg(n) !== 2 && deg(n)) walk(n); for (const n of G.keys()) if (deg(n) === 2 && [...G.get(n)].some(m => !seen.has(E(n, m)))) walk(n); return out; };
  const dist = (a, b) => { const [p, q2] = [xy(a), xy(b)]; return hyp(p[0]-q2[0], p[1]-q2[1]); };
  for (let g = 0; g < 400; g++) { const sp = paths().filter(p => (deg(p[0]) === 1) !== (deg(p[p.length-1]) === 1)).map(p => deg(p[0]) === 1 ? p : p.slice().reverse()).filter(p => { const a = p[0], b = p[p.length-1]; return dist(a, b) + D[a] - D[b] < hw*.5; }).sort((a, b) => a.length - b.length);
    if (!sp.length) break; for (const i of sp[0].slice(0, -1)) { for (const j of G.get(i)) G.get(j).delete(i); G.delete(i); } }
  let ps = paths().map(p => ({ p, a: deg(p[0]) === 1, b: deg(p[p.length-1]) === 1 }));
  const dir = p => { const k = Math.min(p.length-1, Math.max(3, Math.round(hw*1.4))), [a, b] = [xy(p[0]), xy(p[k])], l = hyp(a[0]-b[0], a[1]-b[1]) || 1; return [(a[0]-b[0])/l, (a[1]-b[1])/l]; };
  const rev = o => ({ p: o.p.slice().reverse(), a: o.b, b: o.a });
  while (ps.length > 1 && ps.length < 200) { let best = null; for (let i = 0; i < ps.length; i++) for (let j = i+1; j < ps.length; j++) for (const A of [ps[i], rev(ps[i])]) for (const B of [ps[j], rev(ps[j])]) if (!A.a && !B.a && dist(A.p[0], B.p[0]) < 3) { const u = dir(A.p), v = dir(B.p), c = -(u[0]*v[0] + u[1]*v[1]); if (c > .55 && (!best || c > best[0])) best = [c, i, j, A, B]; }
    if (!best) break; const [, i, j, A, B] = best; ps = ps.filter((_, k) => k !== i && k !== j); ps.push({ p: A.p.slice().reverse().concat(B.p.slice(1)), a: A.b, b: B.b }); }
  return ps.filter(o => o.p.length > 3 || (o.a && o.b)).map(o => ({ pts: o.p.map(xy), free: [o.a, o.b], closed: o.p.length > 8 && o.p[0] === o.p[o.p.length-1] }));
}
// קו מתאר של שדה מרחק בגובה lv (marching squares) → לולאות סגורות
function contours(D, w, h, lv) {
  const nx = new Map(), pt = new Map(), H = (x, y) => D[y*w+x] - lv;
  const E = (x, y, v) => { const k = (y*w+x)*2 + v; if (!pt.has(k)) { const a = H(x, y), b = v ? H(x, y+1) : H(x+1, y), t = a/(a-b); pt.set(k, v ? [x, y+t] : [x+t, y]); } return k; };
  for (let y = 0; y < h-1; y++) for (let x = 0; x < w-1; x++) { const c = (H(x, y) > 0) | (H(x+1, y) > 0) << 1 | (H(x+1, y+1) > 0) << 2 | (H(x, y+1) > 0) << 3; if (!c || c === 15) continue;
    const T = () => E(x, y, 0), R = () => E(x+1, y, 1), B = () => E(x, y+1, 0), L = () => E(x, y, 1), add = (a, b) => nx.set(a, b);
    switch (c) { case 1: add(L(), T()); break; case 2: add(T(), R()); break; case 3: add(L(), R()); break; case 4: add(R(), B()); break; case 5: add(L(), T()); add(R(), B()); break; case 6: add(T(), B()); break; case 7: add(L(), B()); break; case 8: add(B(), L()); break; case 9: add(B(), T()); break; case 10: add(T(), R()); add(B(), L()); break; case 11: add(B(), R()); break; case 12: add(R(), L()); break; case 13: add(R(), T()); break; case 14: add(T(), L()); break; } }
  const out = []; while (nx.size) { const s = nx.keys().next().value, p = []; let k = s; while (nx.has(k)) { p.push(pt.get(k)); const n = nx.get(k); nx.delete(k); k = n; } if (p.length > 8) out.push(p); } return out;
}

const FAB = { // הגדרות לפי בד. במגבת הסיבים בולטים, לכן יותר בסיס וקווים עבים יותר
  towel: { sat: .38, row: .36, under: 2, comp: .28, minW: 1.8, minMm: 1.1 },
  smooth: { sat: .42, row: .40, under: 2.6, comp: .18, minW: 1.1, minMm: .7 } };
const SATMAX = 7;

function stitch(seg, w, h, mm, opt) {
  const F = tuneFab(opt), { L, pal } = seg, on = pal.map((p, k) => ({ k, share: p.share })).filter(o => !opt.off.includes(o.k) && o.share > 0);
  // קודם שטחים גדולים, ובסוף קווים דקים: קו המתאר מכסה את הקצה של המילוי
  for (const o of on) { const D = edt(w, h, i => L[i] !== o.k); let s = 0, n = 0; for (let i = 0; i < L.length; i++) if (L[i] === o.k) { s += D[i]; n++; } o.fat = n ? s/n : 0; }
  on.sort((a, b) => b.fat - a.fat); if (opt.order) { const at = k => { const i = opt.order.indexOf(k); return i < 0 ? 99 : i; }; on.sort((a, b) => at(a.k) - at(b.k)); } // סדר ידני של הרוקמת
  const rank = new Int16Array(256).fill(-1); on.forEach((o, i) => rank[o.k] = i);
  const blocks = [];
  on.forEach((o, oi) => {
    // הצבע נכנס קצת מתחת לצבעים שירקמו אחריו, כדי שלא יישאר רווח של בד
    const near = edt(w, h, i => L[i] === o.k), lap = .4/mm, M = new Uint8Array(w*h);
    for (let i = 0; i < M.length; i++) { const x = i % w; if (x > 1 && x < w-2 && i > w*2 && i < w*(h-2) && (L[i] === o.k || (near[i] <= lap && rank[L[i]] > oi))) M[i] = 1; }
    const later = opt.border ? edt(w, h, i => rank[L[i]] > oi) : null; // שכן שיירקם אחר כך יכסה את הקצה בעצמו: בלי מסגרת כפולה, כי שם החוט נערם (S-365)
    const D = edt(w, h, i => !M[i]), comp = new Int32Array(w*h), C = [], q = new Int32Array(w*h);
    for (let s = 0; s < M.length; s++) if (M[s] && !comp[s]) { const id = C.length+1; let a = 0, b = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; q[b++] = s; comp[s] = id;
      while (a < b) { const i = q[a++], x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const j of [i-1, i+1, i-w, i+w]) if (M[j] && !comp[j]) { comp[j] = id; q[b++] = j; } }
      C.push({ id, n: b, x0: x0-3, y0: y0-3, w: x1-x0+7, h: y1-y0+7 }); }
    const st = (opt.styles || {})[o.k] || {}, flow = opt.flow && !st.type && st.angle == null, runs2 = []; // st = סוג תפר שנבחר ביד, runs2 = החוט השני שלו
    // כל האותיות באותו צבע מקבלות אותו סוג תפר, כדי שמילה לא תצא מעורבבת
    let lumpy = false; if (opt.border && !flow) { const A = C.map(() => [0, 0]); for (let i = 0; i < comp.length; i++) if (comp[i]) { const z = A[comp[i]-1]; z[1] += D[i]; if (D[i] > z[0]) z[0] = D[i]; } const big = C.map((c, i) => [2*A[i][0]*mm, 2*A[i][0]/(4*A[i][1]/c.n)]).filter(z => z[0] > 5.2 && z[0]/z[1] > 4); lumpy = big.filter(z => z[1] > 1.25).length >= Math.max(1, big.length*.3); }
    const runs = []; // כל run = {pts, comp}. בין runs: תפר ישר אם אפשר, אחרת חיתוך
    for (const c of C) { if (c.n*mm*mm < F.minMm*F.minMm*1.3) continue;
      const cw = c.w, ch = c.h, m = new Uint8Array(cw*ch), d = new Float32Array(cw*ch); let mx = 0;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x+c.x0, Y = y+c.y0; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = Y*w+X; if (comp[i] === c.id) { m[y*cw+x] = 1; const v = d[y*cw+x] = D[i]; if (v > mx) mx = v; } }
      const g = { m, d, w: cw, h: ch, mm, ox: c.x0*mm, oy: c.y0*mm, hidden: later && ((x, y) => { const X = Math.round(x/mm), Y = Math.round(y/mm); return X >= 0 && Y >= 0 && X < w && Y < h && (later[Y*w+X]*mm < .75 || opt.frame && opt.frame[Y*w+X]*mm < 1.3); }), snug: !!opt.frame }, wide = 2*mx*mm;
      let R = null;
      const deg = st.angle === 'shape' ? axis(g) : st.angle != null ? st.angle : [25, 115, 65, 155, 45, 135][oi % 6], pattern = st.type && st.type !== 'straight' && wide > 5;
      // אותיות עבות שהעובי שלהן משתנה: סאטן יוצא בה מקומט בפינות, ומילוי עם מסגרת יוצא נקי. פס באותו עובי נשאר סאטן
      const uneven = lumpy && wide > 4.2;
      if (!pattern && !uneven && o.k !== seg.lit && wide < (flow ? 3.2 : SATMAX * 1.25)) R = satins(g, F, wide);
      let R2 = null; if (!R && pattern) { const z = pattern2(g, F, st, deg, opt.border, mx*mm); if (z) { R = z.a; R2 = z.b; } }
      if (flow && (!R || !R.length)) { const seeds = []; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (m[y*cw+x]) seeds.push((y+c.y0)*w + x+c.x0); let top = 0; seeds.forEach((s, i) => { if (D[s] > D[seeds[top]]) top = i; }); seeds.unshift(seeds[top]);
        const kin = opt.flow.kin, W = flowRows(seeds, opt.flow.V, (i, e) => comp[i] === c.id || e > 0 && L[i] !== 255 && near[i]*mm < e && (near[i]*mm < F.comp/2 && rank[L[i]] >= 0 || rank[L[i]] >= 0 && rank[L[i]] < oi && kin(o.k, L[i])), F.row*(st.dens || 1), 3.4, 2.2);
        const rim = contours(g.d, g.w, g.h, .55/mm).map(p => resample(smooth(p.map(z => [z[0]*mm+g.ox, z[1]*mm+g.oy]), true, Math.min(p.length/8, .4/mm)), 2.2)).filter(p => p.length > 4);
        if (W.length) R = [...base(g, F, axis(g)), ...rim, ...W]; }
      let hid = false; if (!R || !R.length) { R = fills(g, F, deg, opt.border, st.dens); hid = !!opt.border; }
      const inside = (a, b) => { const l = hyp(b[0]-a[0], b[1]-a[1]), n = Math.ceil(l/mm/1.5) || 1; if (l > 14) return false; for (let i = 0; i <= n; i++) if (!at(g, a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n)) return false; return true; };
      if (R.length) runs.push({ R, inside, hid, a: R[0][0], b: R[R.length-1].at(-1) }); if (R2 && R2.length) runs2.push({ R: R2, inside, a: R2[0][0], b: R2[R2.length-1].at(-1) }); }
    // סדר: השכן הקרוב, מתחילים מימין (כמו כתיבה בעברית)
    const way = router(i => L[i] === o.k || rank[L[i]] > oi, w, h, mm);
    const under = opt.border && runs.some(r => r.hid) ? router(i => M[i] && D[i]*mm < 1.3, w, h, mm) : null; // מעבר בין חלקי המילוי: לאורך הקצה, והמסגרת מכסה אותו
    const loose = st.type === 'cross' || st.type === 'meander'; // תפר פתוח: מעבר ארוך היה נראה לעין, אז עדיף לחתוך
    const chain = runs => { const seq = []; let cur = runs.length ? [Math.max(...runs.map(r => r.a[0])), Math.min(...runs.map(r => r.a[1]))] : null;
          while (runs.length) { let b = 0, bd = INF; runs.forEach((r, i) => { const e = hyp(r.a[0]-cur[0], r.a[1]-cur[1]); if (e < bd) { bd = e; b = i; } }); const r = runs.splice(b, 1)[0]; cur = r.b;
            r.R.forEach((p, i) => { const pv = seq[seq.length-1]; const t = pv && !(loose && hyp(p[0][0]-pv.at(-1)[0], p[0][1]-pv.at(-1)[1]) > 4) && (i && r.hid && hyp(p[0][0]-pv.at(-1)[0], p[0][1]-pv.at(-1)[1]) > 1.5 && under(pv.at(-1), p[0]) || (i && r.inside(pv.at(-1), p[0]) ? [pv.at(-1), p[0]] : way(pv.at(-1), p[0]))); if (t) { for (let j = 1; j < t.length; j++) { const a = t[j-1], c = t[j], n = Math.ceil(hyp(c[0]-a[0], c[1]-a[1])/2.5); for (let k = 1; k <= n - (j === t.length-1); k++) pv.push([a[0]+(c[0]-a[0])*k/n, a[1]+(c[1]-a[1])*k/n]); } pv.push(...p); } else seq.push(p.slice()); }); }
      return seq.map(clean).filter(r => r.length > 2); };
    const one = chain(runs), two = chain(runs2);
    if (one.length) blocks.push({ k: o.k, runs: one });
    if (two.length) { pal.push({ hex: st.hex2 || '#ffffff', share: 0, bg: false, line: true }); blocks.push({ k: pal.length-1, runs: two }); }
  });
  return blocks.filter(b => b.runs.length);
}
// מעבר בלי חיתוך: דרך נסתרת מנקודה לנקודה, רק מעל אותו צבע או מעל שטח שצבע אחר יכסה אחר כך. עד 40 מ"מ, אחרת null = חיתוך
function router(ok, w, h, mm) {
  const q = Math.max(1, Math.round(.5/mm)), W = Math.ceil(w/q), H = Math.ceil(h/q), A = new Uint8Array(W*H), from = new Int32Array(W*H), stamp = new Int32Array(W*H), st = q*mm, max = Math.round(40/st); let id = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(w-1, x*q), Y = Math.min(h-1, y*q); A[y*W+x] = ok(Y*w+X) ? 1 : 0; }
  const cell = p => { const x = Math.round(p[0]/st), y = Math.round(p[1]/st); for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x+dx, Y = y+dy; if (Math.max(Math.abs(dx), Math.abs(dy)) === r && X >= 0 && Y >= 0 && X < W && Y < H && A[Y*W+X]) return Y*W+X; } return -1; };
  const clear = (a, b) => { const x0 = a % W, y0 = a / W | 0, x1 = b % W, y1 = b / W | 0, n = Math.max(Math.abs(x1-x0), Math.abs(y1-y0))*2 || 1; for (let i = 1; i < n; i++) if (!A[Math.round(y0+(y1-y0)*i/n)*W + Math.round(x0+(x1-x0)*i/n)]) return false; return true; };
  return (p, z) => { if (hyp(p[0]-z[0], p[1]-z[1]) > 40) return null; const a = cell(p), b = cell(z); if (a < 0 || b < 0) return null; if (a === b) return [p, z];
    id++; let L0 = [a], hit = false; stamp[a] = id; from[a] = -1;
    for (let k = 0; k < max && L0.length && !hit; k++) { const nx = []; for (const i of L0) { const x = i % W; for (const j of [x ? i-1 : -1, x < W-1 ? i+1 : -1, i-W, i+W, x && i >= W ? i-W-1 : -1, x < W-1 ? i-W+1 : -1, x ? i+W-1 : -1, x < W-1 ? i+W+1 : -1]) if (j >= 0 && j < A.length && A[j] && stamp[j] !== id) { stamp[j] = id; from[j] = i; if (j === b) hit = true; nx.push(j); } } L0 = nx; }
    if (!hit) return null; const c = []; for (let i = b; i >= 0; i = from[i]) c.push(i); c.reverse(); const o = [p]; let i = 0; while (i < c.length-1) { let j = Math.min(c.length-1, i+40); while (j > i+1 && !clear(c[i], c[j])) j--; i = j; if (i < c.length-1) o.push([(c[i] % W)*st, (c[i] / W | 0)*st]); } o.push(z);
    let l = 0; for (let k = 1; k < o.length; k++) l += hyp(o[k][0]-o[k-1][0], o[k][1]-o[k-1][1]); return l > 40 ? null : o; };
}
const at = (g, x, y) => { const X = Math.round((x-g.ox)/g.mm), Y = Math.round((y-g.oy)/g.mm); return X >= 0 && Y >= 0 && X < g.w && Y < g.h && g.m[Y*g.w+X]; };
const clean = p => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const e = o[o.length-1]; if (hyp(p[i][0]-e[0], p[i][1]-e[1]) >= .35) o.push(p[i]); } return o; };

// סאטן לאורך קו: hwAt(i, צד) = חצי רוחב
function satin(P, closed, half, F, under) {
  const n = P.length, T = P.map((_, i) => { const a = P[closed ? (i-2+n) % n : Math.max(0, i-2)], b = P[closed ? (i+2) % n : Math.min(n-1, i+2)], l = hyp(b[0]-a[0], b[1]-a[1]) || 1; return [-(b[1]-a[1])/l, (b[0]-a[0])/l]; });
  const side = (i, s, k = 1) => { const q = half(i, s)*k; return [P[i][0] + T[i][0]*q*s, P[i][1] + T[i][1]*q*s]; }, out = [];
  const step = F.sat/2, z = Math.max(1, Math.round(F.under/2/step)), wide = Math.max(...P.map((_, i) => half(i, 1) + half(i, -1)));
  if (under) { const run = []; for (let i = 0; i < n; i += Math.round(2/step)) run.push(P[i]); run.push(P[n-1]);
    if (wide > 2.4) { out.push(...run); let s = 1; for (let i = n-1; i >= 0; i -= z, s = -s) out.push(side(i, s, .68)); } else out.push(...run, ...run.slice().reverse()); }
  // בסיבוב הצד החיצוני ארוך יותר: מוסיפים שם תפרים כדי שלא ייפתח כמו מניפה, ובצד הפנימי כל תפר שני קצר יותר
  const Z = []; for (let i = 0; i < n; i++) { const A = side(i, 1), B = side(i, -1); if (i) { const [a, b] = Z[Z.length-1], u = hyp(A[0]-a[0], A[1]-a[1]), v = hyp(B[0]-b[0], B[1]-b[1]), m = Math.min(6, Math.ceil(Math.max(u, v)/step/1.4)); for (let k = 1; k < m; k++) { const t = k/m, p = [a[0]+(A[0]-a[0])*t, a[1]+(A[1]-a[1])*t], q = [b[0]+(B[0]-b[0])*t, b[1]+(B[1]-b[1])*t]; Z.push([p, q, i, u > v ? -1 : 1]); } } Z.push([A, B, i, 0]); }
  let s = 1, odd = 0; for (let j = 0; j < Z.length; j++, s = -s) { const [A, B, i, inn] = Z[j]; let q = s > 0 ? A : B; if (inn === s && (odd ^= 1)) { const o = s > 0 ? B : A; q = [q[0]+(o[0]-q[0])*.28, q[1]+(o[1]-q[1])*.28]; } if (wide > SATMAX && out.length) { const e = out[out.length-1], l = hyp(q[0]-e[0], q[1]-e[1]); if (l > SATMAX) out.push([(q[0]+e[0])/2 + T[i][0]*((i % 3)-1)*.6, (q[1]+e[1])/2 + T[i][1]*((i % 3)-1)*.6]); } out.push(q); }
  return out;
}
function satins(g, F, wide) {
  const B = branches(g.m, g.w, g.h, g.d); if (!B.length) return null;
  const tot = B.reduce((s, b) => s + lenOf(b.pts)*g.mm, 0); if (wide > 3 && tot < wide*.9) return null;
  const all = B.flatMap(b => b.pts.map(p => g.d[p[1]*g.w+p[0]])).sort((a, b) => a-b); if (2*all[Math.floor(all.length*.8)]*g.mm > SATMAX) return null;
  const out = [];
  for (const b of B) { let P = b.pts.map(p => [p[0]*g.mm+g.ox, p[1]*g.mm+g.oy]); const med = b.pts.map(p => g.d[p[1]*g.w+p[0]]).sort((a, c) => a-c)[b.pts.length >> 1]*g.mm;
    if (b.closed) P.pop(); P = smooth(P, b.closed, Math.max(1.5, Math.min(P.length/7, med/g.mm*.55)));
    if (b.closed) P.push(P[0]); else for (const e of [0, 1]) if (b.free[e]) { if (e) P.reverse(); const k = P[Math.min(P.length-1, Math.max(2, Math.round(med/g.mm*.9)))], l = hyp(P[0][0]-k[0], P[0][1]-k[1]) || 1, u = [(P[0][0]-k[0])/l, (P[0][1]-k[1])/l]; const add = []; for (let t = .1; t < med*2.2; t += .1) { const q = [P[0][0]+u[0]*t, P[0][1]+u[1]*t]; if (!at(g, q[0], q[1])) break; add.push(q); } P = add.reverse().concat(P); if (e) P.reverse(); }
    P = resample(P, F.sat/2); if (P.length < 4) continue;
    // רוחב אמיתי בכל נקודה: קרן עד קצה הצורה, מוגבלת כדי לא לברוח לענף אחר בצומת
    const n = P.length, raw = [1, -1].map(s => P.map((p, i) => { const a = P[Math.max(0, i-3)], c = P[Math.min(n-1, i+3)], l = hyp(c[0]-a[0], c[1]-a[1]) || 1, u = [-(c[1]-a[1])/l*s, (c[0]-a[0])/l*s]; const X = Math.round((p[0]-g.ox)/g.mm), Y = Math.round((p[1]-g.oy)/g.mm), lim = Math.max(med, (g.d[Y*g.w+X] || 0)*g.mm)*1.22; let t = 0; while (t < lim && at(g, p[0]+u[0]*t, p[1]+u[1]*t)) t += .07; return t; }));
    const z = Math.max(2, Math.round(.9/(F.sat/2))), W = raw.map(r => r.map((_, i) => r.slice(Math.max(0, i-3), i+4).sort((a, c) => a-c)).map(v => v[v.length >> 1])).map(r => r.map((_, i) => { let s = 0, c = 0; for (let k = -z; k <= z; k++) if (r[i+k] != null) { s += r[i+k]; c++; } return Math.max(F.minW/2, s/c) + F.comp/2; }));
    out.push(satin(P, false, (i, s) => W[s > 0 ? 0 : 1][i], F, true)); }
  if (!out.length) return null;
  return order(out);
}
function order(R) { const o = [R.shift()]; while (R.length) { const e = o[o.length-1].at(-1); let b = 0, bd = INF; R.forEach((r, i) => { const d = hyp(r[0][0]-e[0], r[0][1]-e[1]); if (d < bd) { bd = d; b = i; } }); o.push(R.splice(b, 1)[0]); } return o; }

// מילוי: שורות מקבילות בזווית, מחולקות לתאים בלי הסתעפות
function rows(g, deg, gap, inset, comp, maxLen, keep) { // keep(0..1 לאורך השטח, מספר שורה, מ"מ) = אילו שורות נשארות
  const a = deg*Math.PI/180, c = Math.cos(a), s = Math.sin(a), W = g.w*g.mm, H = g.h*g.mm, cs = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => [(x+g.ox)*c + (y+g.oy)*s, -(x+g.ox)*s + (y+g.oy)*c]);
  const u0 = Math.min(...cs.map(p => p[0])), u1 = Math.max(...cs.map(p => p[0])), v0 = Math.min(...cs.map(p => p[1])), v1 = Math.max(...cs.map(p => p[1])), st = Math.min(.12, g.mm), lim = inset/g.mm;
  const XY = (u, v) => [u*c - v*s, u*s + v*c], cells = []; let act = [];
  for (let r = Math.ceil(v0/gap); r*gap < v1; r++) { const v = r*gap, sp = []; let b = null;
    for (let u = u0; u <= u1+st; u += st) { const x = Math.round((u*c - v*s - g.ox)/g.mm), y = Math.round((u*s + v*c - g.oy)/g.mm), i = x >= 0 && y >= 0 && x < g.w && y < g.h && g.m[y*g.w+x] && g.d[y*g.w+x] > lim; if (i && b === null) b = u; if (!i && b !== null) { if (u-b > .7) sp.push([b, u-st]); b = null; } }
    const nx = [], hit = sp.map(q => act.filter(k => k.l[0] < q[1] && k.l[1] > q[0]));
    sp.forEach((q, i) => { let k = hit[i].length === 1 && sp.filter((_, j) => hit[j].includes(hit[i][0])).length === 1 ? hit[i][0] : null; if (!k) { k = { rows: [] }; cells.push(k); } k.l = q; k.rows.push([r, q[0]-comp, q[1]+comp]); nx.push(k); }); act = nx; }
  const lay = (rs, d0) => { const o = []; let d = d0; for (const [r, a1, b1] of rs) { const v = r*gap, P = [a1], o2 = [0, .5, .25, .75][(r % 4 + 4) % 4]*maxLen;
      for (let u = Math.ceil((a1+.6-o2)/maxLen)*maxLen + o2; u < b1-.6; u += maxLen) P.push(u); P.push(b1); if (d) P.reverse(); for (const u of P) o.push(XY(u, v)); d = !d; } return o; };
  if (keep) { let a = INF, b = -INF; for (const k of cells) for (const q of k.rows) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); } for (const k of cells) k.rows = k.rows.filter(q => keep((q[0]-a)/Math.max(1, b-a), q[0]-a, (q[0]-a)*gap)); }
  const out = []; let cur = null; const left = cells.filter(k => k.rows.length).filter(k => k.rows.length > 1 || k.rows[0][2]-k.rows[0][1] > 2);
  while (left.length) { let best = null; left.forEach((k, i) => { for (const rv of [0, 1]) for (const d of [0, 1]) { const q = rv ? k.rows[k.rows.length-1] : k.rows[0], p = XY(d ? q[2] : q[1], q[0]*gap), e = cur ? hyp(p[0]-cur[0], p[1]-cur[1]) : i*1e3 + rv*2 + d; if (!best || e < best[0]) best = [e, i, rv, d]; } }); const k = left.splice(best[1], 1)[0], o = lay(best[2] ? k.rows.slice().reverse() : k.rows, best[3]); out.push(o); cur = o[o.length-1]; }
  return out;
}
const base = (g, F, deg) => F.base === 0 ? [] : [...(F.base === 2 ? rows(g, deg+45, F.under*1.3, .7, 0, 3.2) : []), ...rows(g, deg+90, F.under, .7, 0, 3.2)];
function fills(g, F, deg, border, dens) {
  const R = [...base(g, F, deg), ...rows(g, deg, F.row*(dens || 1), border ? g.snug ? .1 : .35 : 0, border ? 0 : F.comp/2, 3.6)];
  return R.concat(edges(g, F, border));
}
function edges(g, F, border) { const R = [];
  if (border) { const hw = .75; for (const c of contours(g.d, g.w, g.h, hw/g.mm)) { let P = c.map(p => [p[0]*g.mm+g.ox, p[1]*g.mm+g.oy]); if (lenOf(P) < 5) continue; P = smooth(P, true, Math.min(P.length/8, .5/g.mm)); const hid = P.map(p => g.hidden && g.hidden(p[0], p[1])), s0 = hid.indexOf(true); let parts = [];
    if (s0 < 0) { P.push(P[0], P[1]); parts = [P]; } else { let q = []; for (let i = 0; i <= P.length; i++) { const k = (s0+i) % P.length; if (!hid[k]) q.push(P[k]); else { if (q.length > 2 && lenOf(q) > 2.5) parts.push(q); q = []; } } }
    for (let q of parts) { q = resample(q, F.sat/2); if (q.length > 8) R.push(satin(q, false, () => hw + F.comp/2, F, false)); } } }
  return R;
}

// ───────── מילוי שהולך עם הצורה (S-362): כיוון התפר נלקח מהתמונה (structure tensor), והשורות הן קווי זרימה במרווח שווה
// (שיטת Jobard–Lefer 1997, כתיבה עצמאית). שיער נרקם לאורך השיער, ולחי לפי העיגול שלה ─────────
function flowField(rgba, w, h, mm) {
  const N = w*h, g = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N); for (let i = 0; i < N; i++) { const a = rgba[i*4+3]/255; g[i] = (.3*rgba[i*4] + .59*rgba[i*4+1] + .11*rgba[i*4+2])*a + 255*(1-a); }
  const G = boxBlur(boxBlur(g, w, h, Math.max(1, Math.round(.3/mm))), w, h, Math.max(1, Math.round(.3/mm)));
  for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++) { const i = y*w+x, a = G[i+1]-G[i-1], b = G[i+w]-G[i-w], l = hyp(a, b); if (l < .15) continue; const q = 1/Math.pow(l, .9); A[i] = (a*a-b*b)*q; B[i] = 2*a*b*q; } // בלי הכוח המלא: קצה חזק אחד לא ישתלט על הסביבה
  const X = new Float32Array(N), Y = new Float32Array(N), E = new Float32Array(N), Q = new Float32Array(N); for (let i = 0; i < N; i++) E[i] = hyp(A[i], B[i]);
  for (const [r, k] of [[1.1, 1], [3, .7], [8, .35]]) { const R = Math.max(1, Math.round(r/mm)); for (const [S, T] of [[A, X], [B, Y], [E, Q]]) { const b = boxBlur(boxBlur(S, w, h, R), w, h, R); for (let i = 0; i < N; i++) T[i] += b[i]*k; } }
  // אין כיוון ברור (קיר, רעש): נמשכים לכיוון אחד קבוע, במקום להתפתל סתם
  for (let i = 0; i < N; i++) { const u = Math.max(0, .3 - hyp(X[i], Y[i])/(Q[i]+1e-6))*Q[i]*1.6 + .004, t = Math.atan2(Y[i]+u*.64, X[i]-u*.77)/2; X[i] = -Math.sin(t); Y[i] = Math.cos(t); } // לאורך הקו, לא לרוחבו
  return { X, Y, w, h, mm };
}
// ok(פיקסל, הארכה במ"מ) = מותר לתפור כאן. הארכה אקראית לכל שורה: תפר ארוך ותפר קצר נכנסים זה בזה בגבול בין שני גוונים
function flowRows(seeds, V, ok, gap, maxLen, ext) {
  const { X, Y, w, h, mm } = V, st = .3, cs = gap, W = Math.ceil(w*mm/cs)+2, H = Math.ceil(h*mm/cs)+2, cell = new Map(), px = [], py = [], own = [], pos = [], lines = [], dead = new Set(); let near = .62, turn = .82, rs = 7; const rnd = () => (rs = rs*16807 % 2147483647)/2147483647;
  const pix = (x, y) => { const a = Math.round(x/mm), b = Math.round(y/mm); return a < 2 || b < 2 || a >= w-2 || b >= h-2 ? -1 : b*w+a; };
  const free = (x, y, d, id, k) => { const a = Math.floor(x/cs)+1, b = Math.floor(y/cs)+1; for (let v = b-1; v <= b+1; v++) for (let u = a-1; u <= a+1; u++) { const c = cell.get(v*W+u); if (c) for (const i of c) if (!dead.has(own[i]) && (own[i] !== id || Math.abs(pos[i]-k)*st > gap*3) && (px[i]-x)**2 + (py[i]-y)**2 < d*d) return false; } return true; };
  const put = (x, y, id, k) => { const c = (Math.floor(y/cs)+1)*W + Math.floor(x/cs)+1, i = px.length; px.push(x); py.push(y); own.push(id); pos.push(k); const l = cell.get(c); l ? l.push(i) : cell.set(c, [i]); };
  const trace = (x0, y0) => { const id = lines.length, e = [ext*rnd(), ext*rnd()], half = []; put(x0, y0, id, 0);
    for (const sg of [0, 1]) { const P = []; let x = x0, y = y0, i = pix(x, y), ux = X[i]*(sg ? 1 : -1), uy = Y[i]*(sg ? 1 : -1);
      for (let k = 1; k < 1500; k++) { let mx = x+ux*st/2, my = y+uy*st/2, j = pix(mx, my); if (j < 0) break; let vx = X[j], vy = Y[j], c = vx*ux+vy*uy; if (c < 0) { vx = -vx; vy = -vy; c = -c; } if (c < turn) break; x += vx*st; y += vy*st; ux = vx; uy = vy; j = pix(x, y); if (j < 0 || !ok(j, e[sg]) || !free(x, y, gap*near, id, sg ? k : -k)) break; P.push([x, y]); put(x, y, id, sg ? k : -k); }
      half.push(P); }
    const L = half[0].reverse().concat([[x0, y0]], half[1]); lines.push(L); if (L.length*st < .8) { dead.add(id); return []; } return L; }; // קצרה מדי: לא תופסת מקום, ולא ממשיכים ממנה
  const Q = []; let qi = 0; const grow = () => { while (qi < Q.length) { const L = Q[qi++]; for (let i = 0; i < L.length; i += 2) { const [x, y] = L[i], j = pix(x, y); for (const s of [1, -1]) { const a = x - Y[j]*gap*s, b = y + X[j]*gap*s, z = pix(a, b); if (z >= 0 && ok(z, 0) && free(a, b, gap*.96, -1, 0)) Q.push(trace(a, b)); } } } };
  // שלושה סבבים: קודם שורות במרווח שווה, ואז שורות קצרות שסוגרות חורים קטנים במקומות שבהם הזרימה מתפצלת
  for (const [d, n, t] of [[.96, .62, .82], [.84, .4, .7], [.72, .2, .4]]) { near = n; turn = t; for (const i of seeds) { const x = (i % w)*mm, y = (i / w | 0)*mm; if (free(x, y, gap*d, -1, 0)) { const L = trace(x, y); if (d > .9) { Q.push(L); grow(); } } } }
  const out = []; lines.forEach((L, n) => { if (!L.length || L.length*st < .8) return; const m = Math.max(2, Math.round(maxLen/st)), o = [L[0]]; for (let i = Math.max(2, Math.round(m*[1, .5, .75, .25][n % 4])); i < L.length-2; i += m) o.push(L[i]); o.push(L[L.length-1]); out.push(o); });
  return knit(nearestRuns(out));
}
// הקרוב־ביותר משאיר שורות יתומות וקפיצות ארוכות מעל מה שכבר נרקם. כאן כל קבוצה כזאת נכנסת למקום הכי זול בדרך
function knit(R) {
  const d = (a, b) => hyp(a[0]-b[0], a[1]-b[1]), P = [[]]; R.forEach((r, i) => { if (i && d(R[i-1].at(-1), r[0]) > 1.6) P.push([]); P.at(-1).push(r); });
  P.sort((a, b) => b.length - a.length); let T = P.shift() || [];
  for (const c of P) { const a = c[0][0], b = c.at(-1).at(-1); let m = [d(T.at(-1).at(-1), a), T.length, 0]; const e = d(b, T[0][0]); if (e < m[0]) m = [e, 0, 0];
    for (let i = 1; i < T.length; i++) { const p = T[i-1].at(-1), q = T[i][0], z = d(p, q), u = d(p, a)+d(b, q)-z, v = d(p, b)+d(a, q)-z; if (u < m[0]) m = [u, i, 0]; if (v < m[0]) m = [v, i, 1]; }
    T.splice(m[1], 0, ...(m[2] ? c.slice().reverse().map(x => x.slice().reverse()) : c)); }
  return T;
}

// שכבת קווים מעל הצבעים (S-355): line = מסכה באותה רשת. 'black' = סאטן צר, 'pencil' = תפר ישר הלוך ושוב. נרקמת אחרונה, בחוט אחד
function lineBlock(line, sewn, w, h, mm, F, kind, k, thick, face) { // face(i) = עור מסביב: שם גם קו קצר חשוב (עין, גבה, פה)
  const N = w*h, near = edt(w, h, i => sewn(i)), M = new Uint8Array(N), minF = kind === 'pencil' ? 3.5 : 4;
  for (let i = 0; i < N; i++) { const x = i % w; if (line[i] && (line[i] === 2 || near[i]*mm < 9) && x > 2 && x < w-3 && i > w*3 && i < w*(h-3)) M[i] = 1; }
  const D = edt(w, h, i => !M[i]), hw = kind === 'pencil' ? .3 : (F.minW >= 1.5 ? .5 : .42)*thick, out = [];
  // כל כתם בנפרד, כדי שהגיזום של השלד יתאים לעובי שלו
  const seen = new Uint8Array(N), q = new Int32Array(N);
  for (let s = 0; s < N; s++) { if (!M[s] || seen[s]) continue; let a = 0, b = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; q[b++] = s; seen[s] = 1;
    while (a < b) { const i = q[a++], x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const j of [i-1, i+1, i-w, i+w, i-w-1, i-w+1, i+w-1, i+w+1]) if (M[j] && !seen[j]) { seen[j] = 1; q[b++] = j; } }
    let nr = 0, fc = 0, man = 0; for (let z = 0; z < b; z++) { if (near[q[z]]*mm < .8) nr++; if (face && face(q[z])) fc++; if (line[q[z]] === 2) man++; }
    const minLen = man ? 1.5 : !face ? 4.5 : fc > b*.4 ? minF : 8, size = hyp(x1-x0, y1-y0)*mm;
    if (size < minLen*.7 || !man && nr < b*.3 && size < 25) continue; // קו קטן שמרחף על הבד לבד = לכלוך
    const cw = x1-x0+5, ch = y1-y0+5, m = new Uint8Array(cw*ch), d = new Float32Array(cw*ch); for (let z = 0; z < b; z++) { const i = q[z], u = (i % w)-x0+2 + ((i / w | 0)-y0+2)*cw; m[u] = 1; d[u] = D[i]; }
    for (const B of branches(m, cw, ch, d)) { let P = B.pts.map(p => [(p[0]+x0-2)*mm, (p[1]+y0-2)*mm]); if (lenOf(P) < (B.free[0] && B.free[1] ? minLen : Math.min(minLen, 3.5))) continue;
      if (B.closed) P.pop(); P = smooth(P, B.closed, Math.max(1.5, Math.min(P.length/7, .7/mm))); if (B.closed) P.push(P[0]);
      if (kind === 'pencil') { P = resample(P, 2); if (P.length < 3) continue; let q = P; for (let t = 0; t < (thick > 1 ? 3 : 1); t++) q = q.concat((t & 1 ? P.slice(1) : P.slice(0, -1).reverse())); out.push(q); }
      else { P = resample(P, F.sat/2); if (P.length < 8) continue; const n = P.length, tip = 2.2/(F.sat/2), W = i => B.closed ? hw : hw*Math.min(1, .45 + .55*Math.min(i, n-1-i)/tip); out.push(satin(P, false, W, F, true)); } } }
  if (!out.length) return null;
  const way = router(i => M[i], w, h, mm), seq = [];
  for (const p of order(out)) { const pv = seq[seq.length-1], t = pv && way(pv.at(-1), p[0]); if (t) { for (let j = 1; j < t.length; j++) { const a = t[j-1], c = t[j], n = Math.ceil(hyp(c[0]-a[0], c[1]-a[1])/2.5); for (let z = 1; z <= n - (j === t.length-1); z++) pv.push([a[0]+(c[0]-a[0])*z/n, a[1]+(c[1]-a[1])*z/n]); } pv.push(...p); } else seq.push(p.slice()); }
  return { k, runs: seq.map(clean).filter(x => x.length > 2) };
}

// ───────── סוגי תפר לבחירה ידנית (S-356). כתיבה עצמאית, בלי קוד מתוכנות אחרות ─────────
function tuneFab(o) { const F = { ...(FAB[o.fabric] || FAB.towel) }; F.base = o.base == null ? 1 : o.base; if (o.pull) F.comp *= o.pull; if (F.base === 0) F.under = 3; return F; }
function axis(g) { // הכיוון הארוך של הצורה, במעלות
  let n = 0, sx = 0, sy = 0; for (let i = 0; i < g.m.length; i++) if (g.m[i]) { n++; sx += i % g.w; sy += i / g.w | 0; } sx /= n; sy /= n; let a = 0, b = 0, c = 0; for (let i = 0; i < g.m.length; i++) if (g.m[i]) { const x = i % g.w - sx, y = (i / g.w | 0) - sy; a += x*x; b += y*y; c += x*y; }
  return (Math.atan2(2*c, a-b)/2*180/Math.PI + 180) % 180; }
// מחבר קטעים לפי הקרוב, וקטע מותר להפוך. טבעת סגורה מתחילה מהנקודה הקרובה
function nearestRuns(R) { const o = [], left = R.slice(); let cur = null; while (left.length) { let b = null; for (let i = 0; i < left.length; i++) { const p = left[i]; if (!cur) { b = [0, i, 0]; break; } if (p.loop) { for (let j = 0; j < p.length; j += 2) { const e = hyp(p[j][0]-cur[0], p[j][1]-cur[1]); if (!b || e < b[0]) b = [e, i, j]; } } else for (const j of [0, -1]) { const q = j ? p[p.length-1] : p[0], e = hyp(q[0]-cur[0], q[1]-cur[1]); if (!b || e < b[0]) b = [e, i, j]; } }
    let p = left.splice(b[1], 1)[0]; if (p.loop) { p = p.slice(b[2]).concat(p.slice(0, b[2])); p.push(p[0]); } else if (b[2] === -1) p = p.slice().reverse(); o.push(p); cur = p[p.length-1]; } return o; }
function pattern2(g, F, st, deg, border, mx) { // → {a: תפרים, b: תפרי החוט השני}
  const dens = st.dens || 1, gap = F.row*dens, inset = border ? .35 : .1, B = base(g, F, deg), E = edges(g, F, border), W = g.w*g.mm, H = g.h*g.mm;
  const inn = (x, y, d) => { const X = Math.round((x-g.ox)/g.mm), Y = Math.round((y-g.oy)/g.mm); return X >= 0 && Y >= 0 && X < g.w && Y < g.h && g.m[Y*g.w+X] > 0 && g.d[Y*g.w+X]*g.mm > d; };
  if (st.type === 'satin') return { a: [...B, ...rows(g, deg, gap*.92, border ? .35 : 0, border ? 0 : F.comp/2, 6.8), ...E] };
  if (st.type === 'contour') { const R = []; for (let lv = border ? .6 : .2; lv < mx; lv += gap) for (const c of contours(g.d, g.w, g.h, lv/g.mm)) { let P = c.map(p => [p[0]*g.mm+g.ox, p[1]*g.mm+g.oy]); if (lenOf(P) < 3) continue; P = resample(smooth(P, true, Math.min(P.length/8, .35/g.mm)), 1.8); if (P.length < 4) continue; P.loop = true; R.push(P); } return { a: [...B, ...nearestRuns(R), ...E] }; }
  if (st.type === 'circle') { let n = 0, cx = 0, cy = 0; for (let i = 0; i < g.m.length; i++) if (g.m[i]) { n++; cx += i % g.w; cy += i / g.w | 0; } cx = cx/n*g.mm+g.ox; cy = cy/n*g.mm+g.oy; const R = [], max = hyp(W, H);
    for (let q = gap; q < max; q += gap) { const k = Math.max(8, Math.ceil(2*Math.PI*q/.5)), on = Array.from({ length: k }, (_, i) => { const a = i/k*2*Math.PI; return inn(cx+q*Math.cos(a), cy+q*Math.sin(a), inset); }), s0 = on.indexOf(false), P = i => { const a = i/k*2*Math.PI; return [cx+q*Math.cos(a), cy+q*Math.sin(a)]; }, sp = Math.max(1, Math.round(Math.min(2.6, q*.9)/(2*Math.PI*q/k)));
      if (s0 < 0) { const p = []; for (let i = 0; i < k; i += sp) p.push(P(i)); p.loop = true; if (p.length > 3) R.push(p); continue; }
      let b = null; for (let i = s0; i <= s0+k; i++) { const v = on[i % k]; if (v && b === null) b = i; if (!v && b !== null) { if ((i-b)*.5 > 1) { const p = []; for (let j = b; j < i-1; j += sp) p.push(P(j)); p.push(P(i-1)); R.push(p); } b = null; } } }
    return { a: [...B, ...nearestRuns(R), ...E] }; }
  if (st.type === 'cross') { const s = 2.8*(dens > 1 ? Math.min(1.7, dens) : dens), R = []; let flip = false; // זיגזג הלוך, וזיגזג משלים חזור = איקס בכל משבצת, בלי תפר מיותר
    for (let y = g.oy + s/2; y < g.oy+H; y += s) { let b = null; const row = []; for (let x = g.ox; x <= g.ox+W+s; x += s) { const v = inn(x+s/2, y+s/2, s*.32); if (v && b === null) b = x; if (!v && b !== null) { row.push([b, Math.round((x-b)/s)]); b = null; } } if (flip) row.reverse();
      for (const [x, n] of row) { let P = []; for (let t = 0; t < 2; t++) { for (let i = 0; i <= n; i++) P.push([x+i*s, y + (i & 1 ? 0 : s)]); for (let i = n; i >= 0; i--) P.push([x+i*s, y + (i & 1 ? s : 0)]); } if (flip) P = P.map(p => [2*x+n*s-p[0], p[1]]); R.push(P); } flip = !flip; }
    return R.length ? { a: nearestRuns(R).concat(E) } : null; }
  if (st.type === 'meander') { const c = 1.3*Math.max(.7, Math.min(2, dens)), nx = Math.ceil(W/2/c), ny = Math.ceil(H/2/c), ok = new Uint8Array(nx*ny), up = new Uint8Array(nx*ny), lf = new Uint8Array(nx*ny), seen = new Uint8Array(nx*ny); let rs = 11; const rnd = k => (rs = rs*16807 % 2147483647) % k; // עץ אקראי על משבצות, והליכה סביבו = קו אחד מתפתל שלא חוצה את עצמו
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) ok[y*nx+x] = [[.5, .5], [1.5, .5], [.5, 1.5], [1.5, 1.5]].every(q => inn(g.ox+(2*x+q[0])*c, g.oy+(2*y+q[1])*c, inset)) ? 1 : 0;
    const R = []; for (let s0 = 0; s0 < ok.length; s0++) { if (!ok[s0] || seen[s0]) continue; const S = [s0]; seen[s0] = 1; let cnt = 1; while (S.length) { const i = S[S.length-1], x = i % nx, o = [x ? i-1 : -1, x < nx-1 ? i+1 : -1, i-nx, i+nx].filter(j => j >= 0 && j < ok.length && ok[j] && !seen[j]); if (!o.length) { S.pop(); continue; } const j = o[rnd(o.length)]; seen[j] = 1; cnt++; if (j === i-1) lf[i] = 1; else if (j === i+1) lf[j] = 1; else if (j === i-nx) up[i] = 1; else up[j] = 1; S.push(j); }
      const go = (X, Y) => { const x = X >> 1, y = Y >> 1, i = y*nx+x, e = X & 1, f = Y & 1, o = []; // שני שכנים בדיוק לכל תת-משבצת
        const U = up[i], D = y < ny-1 && up[i+nx], Lf = lf[i], Rt = x < nx-1 && lf[i+1]; if (f ? !D : !U) o.push([X + (e ? -1 : 1), Y]); if (e ? !Rt : !Lf) o.push([X, Y + (f ? -1 : 1)]); if (f ? D : U) o.push([X, Y + (f ? 1 : -1)]); if (e ? Rt : Lf) o.push([X + (e ? 1 : -1), Y]); return o; };
      const a = [2*(s0 % nx), 2*(s0 / nx | 0)]; let p = a, pv = null; const P = []; for (let k = 0; k < cnt*4+4; k++) { P.push([g.ox+(p[0]+.5)*c, g.oy+(p[1]+.5)*c]); const n = go(...p).find(q => !pv || q[0] !== pv[0] || q[1] !== pv[1]); if (!n) break; pv = p; p = n; if (p[0] === a[0] && p[1] === a[1]) break; }
      if (P.length > 7) { const f = resample(P.concat([P[0]]), c/4); f.pop(); const q = resample(smooth(f, true, 3.4), 1.3); if (q.length > 4) { q.loop = true; R.push(q); } } }
    if (!R.length) return null; const o = nearestRuns(R); return { a: o.concat(o.map(p => p.slice().reverse()), E) }; }
  if (st.type === 'fade') { const w = (t, r) => (r*.61803 % 1) < t; return { a: [...B, ...rows(g, deg, gap, inset, 0, 3.6, (t, r) => !w(t, r))], b: [...rows(g, deg, gap, inset, 0, 3.6, w), ...E] }; }
  if (st.type === 'plaid') { const k = (t, r, v) => v % 12 < 4 || (v % 12 > 6.4 && v % 12 < 7.4); return { a: fills(g, F, deg, border, dens), b: [...rows(g, deg, .9, .8, 0, 3, k), ...rows(g, deg+90, .9, .8, 0, 3, k)] }; }
  return null;
}

// ───────── ציור הקווים מהתמונה (S-357): הפרש של שני טשטושים, לאורך הזרימה של הצורה (שיטת Flow-based DoG של Kang ואחרים, כתיבה עצמאית).
// הקו רציף יותר, והסף מקומי: בפנים הכול רך ולכן מספיק ניגוד קטן, ובשיער צריך יותר ─────────
function flowLines(rgba,w,h,o={}){const n=w*h,A=Math,g=new Float32Array(n);for(let i=0;i<n;i++){const a=rgba[i*4+3]/255;g[i]=((.35*rgba[i*4]+.55*rgba[i*4+1]+.1*rgba[i*4+2])/255)*a+(1-a);}
  const blur=(a,s)=>{const r=A.ceil(s*2.6),k=[];let t=0;for(let i=-r;i<=r;i++){k.push(A.exp(-i*i/2/s/s));t+=k[k.length-1];}const b=new Float32Array(n),c=new Float32Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=a[y*w+A.min(w-1,A.max(0,x+i))]*k[i+r];b[y*w+x]=v/t;}for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=b[A.min(h-1,A.max(0,y+i))*w+x]*k[i+r];c[y*w+x]=v/t;}return c;};
  const S=w>h?w:h,u=S/900,G=blur(g,(o.pre||1.3)*u),E=new Float32Array(n),F=new Float32Array(n),H=new Float32Array(n);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,p=G[i-w-1],q=G[i-w],r=G[i-w+1],s=G[i-1],t=G[i+1],a=G[i+w-1],b=G[i+w],c=G[i+w+1],gx=r+2*t+c-p-2*s-a,gy=a+2*b+c-p-2*q-r;E[i]=gx*gx;F[i]=gx*gy;H[i]=gy*gy;}
  const e=blur(E,(o.ten||4)*u),f=blur(F,(o.ten||4)*u),k=blur(H,(o.ten||4)*u),tx=new Float32Array(n),ty=new Float32Array(n);
  for(let i=0;i<n;i++){const a=A.atan2(2*f[i],e[i]-k[i])/2;tx[i]=-A.sin(a);ty[i]=A.cos(a);}
  const at=(a,x,y)=>{x=A.min(w-1.001,A.max(0,x));y=A.min(h-1.001,A.max(0,y));const X=x|0,Y=y|0,p=x-X,q=y-Y,i=Y*w+X;return(a[i]*(1-p)+a[i+1]*p)*(1-q)+(a[i+w]*(1-p)+a[i+w+1]*p)*q;};
  const sc=(o.sc||2)*u,ss=sc*1.8,T=A.ceil(ss*2.4),wc=[],ws=[];let a1=0,a2=0;for(let i=-T;i<=T;i++){wc.push(A.exp(-i*i/2/sc/sc));ws.push(A.exp(-i*i/2/ss/ss));a1+=wc[i+T];a2+=ws[i+T];}
  const D=new Float32Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,nx=ty[i],ny=-tx[i];let v=0;for(let j=-T;j<=T;j++)v+=at(G,x+nx*j,y+ny*j)*(ws[j+T]/a2-wc[j+T]/a1);D[i]=v;} // חיובי = קו כהה
  const L=A.round((o.len||9)*u),R=new Float32Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let v=D[i],t=1;for(const d of[1,-1]){let X=x,Y=y,ux=tx[i]*d,uy=ty[i]*d;for(let j=1;j<=L;j++){X+=ux;Y+=uy;if(X<0||Y<0||X>=w-1||Y>=h-1)break;const m=(Y+.5|0)*w+(X+.5|0);let vx=tx[m],vy=ty[m];if(vx*ux+vy*uy<0){vx=-vx;vy=-vy;}ux=vx;uy=vy;const q=A.exp(-j*j/(L*L*.5));v+=D[m]*q;t+=q;}}R[i]=v/t;}
  // ניגוד מקומי: בפנים הכול רך ולכן הסף יורד, בשיער הוא עולה
  const ab=new Float32Array(n);for(let i=0;i<n;i++)ab[i]=R[i]*R[i];const loc=blur(ab,(o.loc||28)*u);let gm=0;for(let i=0;i<n;i++)gm+=ab[i];gm=A.sqrt(gm/n);
  for(let i=0;i<n;i++)R[i]/=A.pow(A.sqrt(loc[i])+gm*.12,o.pw??.65)*A.pow(gm,1-(o.pw??.65));
  return R;}
function mask(R,w,h,lo,hi,minHot){const n=w*h,ok=new Uint8Array(n),st=[],one=[];for(let i=0;i<n;i++){if(ok[i]||R[i]<lo)continue;st.push(i);ok[i]=1;one.length=0;let hot=0;while(st.length){const j=st.pop(),q=j%w;one.push(j);if(R[j]>hi)hot++;for(const m of[q?j-1:-1,q<w-1?j+1:-1,j-w,j+w])if(m>=0&&m<n&&!ok[m]&&R[m]>=lo){ok[m]=1;st.push(m);}}if(hot<minHot)for(const j of one)ok[j]=2;}return ok;}
// ציור שטוח (כיתוב, לוגו): הקו יושב על הקצה של הצורה, מבחוץ, וכך הוא סוגר את הרקמה כמו מסגרת (S-363)
function rims(o) { const { w, h } = o, N = w*h, mm = 180/Math.max(w, h), { L, pal } = segment(o.rgba, w, h, mm, 0, .5, [3, 1, .4][o.level ?? 1]), a = new Uint8Array(N), size = new Array(256).fill(0); for (let i = 0; i < N; i++) size[L[i]]++; size[255] = INF; pal.forEach((p, k) => { if (p.bg) size[k] = INF/2; });
  for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++) { const i = y*w+x, s = size[L[i]]; for (const j of [i-1, i+1, i-w, i+w]) if (L[j] !== L[i] && size[L[j]] < s) a[i] = 255; }
  for (let i = 0; i < N; i++) { const x = i % w; if ((x < 2 || x > w-3 || i < w*2 || i >= N-w*2) && size[L[i]] < INF/2) a[i] = 255; } // נגמר בקצה התמונה: גם שם יש קו
  const b = Uint8Array.from(a); for (let i = w; i < N-w; i++) if (!a[i] && (a[i-1] || a[i-w])) b[i] = 200; return { alpha: b }; }
function sketch(o) { if (o.flat) return rims(o); const t = [[1.1, 2.6], [.72, 1.9], [.5, 1.25]][o.level ?? 1], R = flowLines(o.rgba, o.w, o.h), m = mask(R, o.w, o.h, t[0], t[1], Math.max(o.w, o.h)*.018), a = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) if (m[i] === 1) a[i] = Math.min(255, 128+(R[i]-t[0])*400); return { alpha: a }; }

// ───────── 3. כתיבת DST ─────────
function dst(blocks, name) {
  let x0 = INF, x1 = -INF, y0 = INF, y1 = -INF; for (const b of blocks) for (const r of b.runs) for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const cx = (x0+x1)/2, cy = (y0+y1)/2, B = []; let X = 0, Y = 0, n = 0, trims = 0, ex = [0, 0, 0, 0];
  const rec = (dx, dy, f) => { let a = 0, b = 0, c = f; let x = dx, y = -dy; // במכונה Y חיובי = למעלה
    const dig = (v, w) => v > (w-1)/2 ? 1 : v < -(w-1)/2 ? -1 : 0;
    for (const [w, k] of [[81, 4], [27, 3], [9, 2], [3, 1], [1, 0]]) { const p = dig(x, w), q = dig(y, w); x -= p*w; y -= q*w; const hi = k & 1;
      if (k === 4) { if (p) c |= p > 0 ? 4 : 8; if (q) c |= q > 0 ? 32 : 16; } else { const sh = k >= 2; let bits = 0; if (p) bits |= p > 0 ? (sh ? 4 : 1) : (sh ? 8 : 2); if (q) bits |= q > 0 ? (sh ? 32 : 128) : (sh ? 16 : 64); if (hi) b |= bits; else a |= bits; } }
    B.push(a, b, c); n++; X += dx; Y += dy; ex = [Math.max(ex[0], X), Math.max(ex[1], -X), Math.max(ex[2], -Y), Math.max(ex[3], Y)]; };
  const go = (p, f, min = 1) => { const tx = Math.round((p[0]-cx)*10), ty = Math.round((p[1]-cy)*10), k = Math.max(min, Math.ceil(f === 3 ? hyp(tx-X, ty-Y)/70 : Math.max(Math.abs(tx-X), Math.abs(ty-Y))/120)); const sx = X, sy = Y; for (let i = 1; i <= k; i++) rec(Math.round(sx+(tx-sx)*i/k)-X, Math.round(sy+(ty-sy)*i/k)-Y, f); };
  const tie = (p, q) => { const l = hyp(q[0]-p[0], q[1]-p[1]) || 1, t = [p[0]+(q[0]-p[0])/l*Math.min(.7, l), p[1]+(q[1]-p[1])/l*Math.min(.7, l)]; go(t, 3); go(p, 3); go(t, 3); go(p, 3); };
  blocks.forEach((b, i) => { if (i) rec(0, 0, 0xc3); b.runs.forEach((r, j) => { go(r[0], 0x83, i || j ? 3 : 1); if (i || j) trims++; go(r[0], 3); tie(r[0], r[1]); for (const p of r.slice(1)) go(p, 3); tie(r[r.length-1], r[r.length-2]); }); });
  B.push(0, 0, 0xf3); n++;
  const pad = (v, l) => String(v).padStart(l), sg = v => (v < 0 ? '-' : '+') + pad(Math.abs(v), 5);
  const H = `LA:${name.padEnd(16).slice(0, 16)}\rST:${pad(n, 7)}\rCO:${pad(blocks.length-1, 3)}\r+X:${pad(ex[0], 5)}\r-X:${pad(ex[1], 5)}\r+Y:${pad(ex[2], 5)}\r-Y:${pad(ex[3], 5)}\rAX:${sg(X)}\rAY:${sg(-Y)}\rMX:+    0\rMY:+    0\rPD:******\r\x1a`;
  const u = new Uint8Array(512 + B.length).fill(32, 0, 512); for (let i = 0; i < H.length; i++) u[i] = H.charCodeAt(i); u.set(B, 512); return { file: u, trims, box: [x0, y0, x1, y1] }; // box = איפה הרקמה יושבת בתמונה, במ"מ
}
const nearest = (pal, x) => { const v = [1, 3, 5].map(i => parseInt(x.slice(i, i+2), 16)), a = toLab(...v); let b = 0, bd = INF; pal.forEach((p, i) => { const c = toLab(...[1, 3, 5].map(j => parseInt(p.hex.slice(j, j+2), 16))), d = hyp(a[0]-c[0], a[1]-c[1], a[2]-c[2]); if (d < bd) { bd = d; b = i; } }); return b; };
// קו שחור מסביב לאותיות קטנות סוגר אותן לכתם, לכן הן נשארות בלי קו. אם הכול דק כזה, הקו נשאר
function slim(o, L, cloth, w, h, mm) {
  const N = w*h, seen = new Uint8Array(N), T = new Uint8Array(N), q = new Int32Array(N); let any = 0;
  for (let k = 0; k < 255; k++) { if (cloth[k] || !L.includes(k)) continue; const D = edt(w, h, i => L[i] !== k);
    const near = edt(w, h, i => L[i] === k), lim = 3/mm; seen.fill(0); // מילה שלמה ביחד, לא כל אות: כך גם הרגל של ה' מקבלת אותו קו
    for (let s = 0; s < N; s++) { if (L[s] !== k || seen[s]) continue; let a = 0, b = 0, sum = 0, c = 0; q[b++] = s; seen[s] = 1; while (a < b) { const i = q[a++], x = i % w; if (D[i] > 0) { sum += D[i]; c++; } for (const j of [x ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w]) if (j >= 0 && j < N && near[j] <= lim && !seen[j]) { seen[j] = 1; q[b++] = j; } }
      if (4*sum/c*mm < 3.3) { any = 1; for (let z = 0; z < b; z++) if (L[q[z]] === k) T[q[z]] = 1; } } }
  if (!any) return; const n = edt(w, h, i => T[i]); let all = 0, cut = 0; for (let i = 0; i < N; i++) if (o.line[i]) { all++; if (n[i]*mm < .9) cut++; } if (cut > all*.7) return;
  for (let i = 0; i < N; i++) if (o.line[i] === 1 && n[i]*mm < .9) o.line[i] = 0; }
function run(o) { // {rgba,w,h,mm,colors,fabric,border,offHex:null|[צבעים שלא לרקום], line:מסכת קווים, lineW, styles:{צבע:{type,angle,dens,hex2}}, order:[צבעים], base:0|1|2, pull, lineKind:'black'|'pencil', only:רק קווים} → {file,pal,used,off,trims,lost,box}
  const F = FAB[o.fabric] || FAB.towel, seg = segment(o.rgba, o.w, o.h, o.mm, o.colors, o.text ? .5 : F.minMm * (o.thin || 1), o.text ? 0 : o.detail || 0, o.photo, o.lit);
  // הרקע נבחר לבד במידה הראשונה, ואחרי החיתוך הצבעים זזים קצת: לא להפיל במקומו את הצבע שממלא את האמצע
  if (o.offAuto && o.offHex) { const P = seg.pal, lab = x => toLab(...[1, 3, 5].map(j => parseInt(x.slice(j, j+2), 16))); o.offHex = o.offHex.map(x => { const a = lab(x); let b = null, bd = 25; P.forEach((p, i) => { const c = lab(p.hex), d = hyp(a[0]-c[0], a[1]-c[1], a[2]-c[2]); if (!p.main && i !== seg.lit && d < bd) { bd = d; b = p.hex; } }); return b; }).filter(Boolean); }
  let off = o.offHex ? [...new Set(o.offHex.map(x => seg.lit >= 0 && x !== seg.pal[seg.lit].hex ? nearest(seg.pal.filter((_, i) => i !== seg.lit), x) : nearest(seg.pal, x)))] : seg.pal.map((p, i) => p.bg ? i : -1).filter(i => i >= 0); if (off.length >= seg.pal.length) off = [];
  const base0 = seg.pal.slice(), pick = x => nearest(base0, x), styles = {}; for (const x in o.styles || {}) { const k = pick(x), z = o.styles[x]; if (z && (z.type || z.angle != null || z.dens)) styles[k] = z; }
  let frame = null; // קו שחור על הקצה הוא כבר המסגרת: בלי עוד אחת מתחתיו
  if (o.line && !o.photo && o.lineKind === 'black' && !o.only) { const cloth = new Uint8Array(256); cloth[255] = 1; for (const k of off) cloth[k] = 1; slim(o, seg.L, cloth, o.w, o.h, o.mm); frame = edt(o.w, o.h, i => o.line[i]); }
  const bl = o.only ? [] : stitch(seg, o.w, o.h, o.mm, { fabric: o.fabric, border: o.border, frame, off, styles, order: o.order && o.order.length ? o.order.map(pick) : null, base: o.base, pull: o.pull, flow: o.flow && o.photo ? { V: flowField(o.rgba, o.w, o.h, o.mm), kin: (a, b) => { const [p, q] = [a, b].map(k => toLab(...[1, 3, 5].map(j => parseInt(seg.pal[k].hex.slice(j, j+2), 16)))); return hyp(p[0]-q[0], p[1]-q[1], p[2]-q[2]) < 34; } } : null });
  if (o.line) { const cloth = new Uint8Array(256); cloth[255] = 1; for (const k of off) cloth[k] = 1; let face = null; if (o.photo) { const one = new Float32Array(o.w*o.h); for (let i = 0; i < one.length; i++) one[i] = seg.skin[seg.L[i]] ? 1 : 0; const B = boxBlur(one, o.w, o.h, Math.round(5/o.mm)); face = i => B[i] > .45; }
    const b = lineBlock(o.line, i => !cloth[seg.L[i]], o.w, o.h, o.mm, F, o.lineKind, seg.pal.length, o.lineW || 1, face); if (b && b.runs.length) { bl.push(b); seg.pal.push({ hex: o.lineHex || (o.lineKind === 'pencil' ? '#4a4744' : '#161616'), share: 0, bg: false, line: true }); } }
  if (!bl.length) throw new Error('empty');
  return { ...dst(bl, 'rikma-' + (o.ver || 0)), pal: seg.pal, used: bl.map(b => b.k), off, lit: seg.lit >= 0, lost: bl.reduce((a, b) => a + seg.gone[b.k], 0) / Math.max(1, bl.reduce((a, b) => a + seg.all[b.k], 0)) };
}
root.DIG = { run, sketch };
if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) root.onmessage = e => { try { root.postMessage({ id: e.data.id, ...(e.data.sketch ? sketch(e.data) : run(e.data)) }); } catch (x) { root.postMessage({ id: e.data.id, error: x.message === 'empty' ? 'empty' : 'fail', detail: String(x && x.stack) }); } };
})(typeof self !== 'undefined' ? self : globalThis);
