/* gift-3d.js — S-310: בוני התלת־ממד של קטלוג המתנות (js/gift-catalog.js). נטען אחרי subl-3d.js ומשתמש בכלים שלו (SUBL3D.kit).
 * כל מוצר בקטלוג מתאר את עצמו בשדה k: {kind, …מידות במ"מ}. כאן יש בונה אחד לכל משפחת צורות, לא לכל מוצר:
 *   plate  לוח/מסגרת/מדליה/תג/קופסה שטוחה/מחברת   turn  כלי עגול (ספל, תרמוס, כוס, עציץ, צלחת, גביע)   bag  תיק
 *   soft   כרית/נרתיק/כל דבר "מנופח"              cloth בד שטוח (מגבת, שמיכה, דגל, כיסוי חלה)      wear בגד      box  קופסה/קובייה
 *   teddy / globe / umbrella / chair / neck / kippah / spin  מוצרים עם צורה משלהם
 * y למטה בכל הנקודות (כמו בקנבס). שטח ההדפסה w×h בגודל אמיתי. הדיו שקוף: על בד/עור/מתכת צבעוניים הוא מוכפל בצבע הבסיס (tint).
 */
(function (W) {
  'use strict';
  const S3 = W.SUBL3D, C = W.GIFTS; if (!S3 || !C || S3.gifts) return; S3.gifts = true;
  const { cv, tex, faceCanvas, fabricize, bumpTex, woodTex, pillowPair, slab, capFace, shapeOf, tube, resample, ribbon, roundRectPts, ellipsePts, noise, hash, clamp, pathOf, ppFor } = S3.kit;
  const PI = Math.PI, T = () => W.THREE;
  const pts = (s, w, h) => C.pts(s, w, h).map(([x, y]) => [x - w / 2, y - h / 2]);
  const phys = o => new (T().MeshPhysicalMaterial)(o);
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new (T().Mesh)(g, m); o.position.set(x, y, z); return o; };
  const lum = c => { const k = new (T().Color)(c); return .3 * k.r + .59 * k.g + .11 * k.b; };
  const STEEL = '#C9CDD3';
  /* חומר לפי שם: kind קובע ברק ומרקם, col את הצבע */
  function mat(kind, col, w = 100, h = 100) {
    const c = new (T().Color)(col);
    if (kind === 'wood' && lum(col) > .9) kind = 'paint';
    if (kind === 'wood') return phys({ color: 0xffffff, map: woodTex(col), roughness: .7 });
    if (kind === 'metal') return phys({ color: c.multiplyScalar(.85), roughness: .32, metalness: .75 });
    if (kind === 'leather') return phys({ color: c, roughness: .7, bumpMap: bumpTex('leather', 12, w, h), bumpScale: .4 });
    if (kind === 'glass') return phys({ color: 0xBFE0D8, roughness: .04, transparent: true, opacity: .5, clearcoat: 1, clearcoatRoughness: .02 });
    if (kind === 'crystal') return phys({ color: 0xE4F2FF, roughness: .03, transparent: true, opacity: .4, clearcoat: 1, clearcoatRoughness: .02 });
    if (kind === 'stone') return phys({ color: 0x17181C, roughness: .95, flatShading: true });
    if (kind === 'fabric' || kind === 'felt') return phys({ color: c, roughness: .97, bumpMap: bumpTex('canvas', 8, w, h), bumpScale: .3 });
    if (kind === 'plush') return phys({ color: c, roughness: 1, bumpMap: bumpTex('nonwoven', 14, w, h), bumpScale: 1.6 });
    if (kind === 'gloss') return phys({ color: c, roughness: .18, clearcoat: 1, clearcoatRoughness: .08 });
    return phys({ color: c, roughness: .5, clearcoat: .25 });
  }
  /* קנבס של שטח ההדפסה: צבע הבסיס ומעליו הדיו. בסיס לבן = ההדפסה כמו שהיא; בסיס צבעוני = הדיו מוכפל בו */
  function ink(w, h, base, a, o = {}) {
    const pp = o.pp || ppFor(w, h, 1500), c = cv(w * pp, h * pp), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, c.width, c.height);
    if (o.grad) { const g = x.createLinearGradient(0, 0, 0, c.height); o.grad.forEach((q, i) => g.addColorStop(i / (o.grad.length - 1), q)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
    if (a) { if (lum(base) < .97 || o.grad) x.globalCompositeOperation = 'multiply'; x.drawImage(a, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; }
    if (o.after) { x.save(); x.scale(pp, pp); o.after(x); x.restore(); }
    if (o.fabric === 'glitter') glitter(c, x, 320); else if (o.fabric) fabricize(c, o.fabric, pp, o.weave == null ? .28 : o.weave);
    return c;
  }
  function glitter(c, x, per) { const n = Math.min(26000, Math.round(c.width * c.height / per)); for (let i = 0; i < n; i++) { const r = .6 + hash(i, i * .3) * 1.5; x.fillStyle = `rgba(255,255,255,${.2 + hash(i * .7, 9) * .6})`; x.fillRect(hash(i, 1.7) * c.width, hash(2.3, i) * c.height, r, r); } }
  function sequins(x, w, h, col) { const s = 5.2, k = new (T().Color)(col); x.lineWidth = .3; for (let j = 0; j * s * .8 < h + s; j++) for (let i = 0; i * s < w + s; i++) { const q = .72 + hash(i, j) * .5; x.fillStyle = `rgb(${[k.r, k.g, k.b].map(v => Math.min(255, Math.round(v * 255 * q))).join(',')})`; x.strokeStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.arc(i * s + (j % 2) * s / 2, j * s * .8, s * .56, 0, 7); x.fill(); x.stroke(); } }
  const v3 = (x, y, z) => new (T().Vector3)(x, y, z);
  function wire(P, r, m, closed) { const c = new (T().CatmullRomCurve3)(P, !!closed); return new (T().Mesh)(new (T().TubeGeometry)(c, Math.max(24, P.length * 10), r, 8, !!closed), m); }
  /* כיתוב שהוא חלק מהמוצר (LOVE, באהבה, מדליה) */
  function label(G, L, z) {
    const [s, x0, y0, size, col, heavy] = L, pp = 8, f = (heavy || 900) + ' ' + size + 'px Rubik, Heebo, Arial, sans-serif', m = cv(8, 8).getContext('2d'); m.font = f; const w = m.measureText(s).width + size * .3, c = cv(w * pp, size * 1.3 * pp), x = c.getContext('2d');
    x.scale(pp, pp); x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = /[א-ת]/.test(s) ? 'rtl' : 'ltr'; x.fillStyle = col; x.fillText(s, w / 2, size * .68);
    for (let i = 0; i < 4; i++) G.add(mesh(new (T().PlaneGeometry)(w, size * 1.3), phys({ map: tex(c), transparent: true, alphaTest: .4, roughness: .4 }), x0, -y0, z + i * .5));
  }
  /* שעון: מחוגים + סימני שעות */
  function clock(G, [x, y, r, col], z) {
    const m = phys({ color: new (T().Color)(col || '#111'), roughness: .5 }), TH = T();
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, b = mesh(new TH.BoxGeometry(r * .035, r * (i % 3 ? .08 : .15), .8), m, x + Math.sin(a) * r * .86, -y + Math.cos(a) * r * .86, z + .6); b.rotation.z = -a; G.add(b); }
    [[.5, .055, -1.02], [.74, .035, 1.05]].forEach(([l, w, a], i) => { const g = new TH.BoxGeometry(r * w, r * l, 1); g.translate(0, r * l * .42, 0); const b = mesh(g, m, x, -y, z + 1.6 + i); b.rotation.z = -a; G.add(b); });
    const p = mesh(new TH.CylinderGeometry(r * .06, r * .06, 4, 24), m, x, -y, z + 2.5); p.rotation.x = PI / 2; G.add(p);
  }

  /* ───────── לוח ───────── */
  function plate(it, art) {
    const TH = T(), G = new TH.Group(), w = it.w, h = it.h, bw = it.bw || w, bh = it.bh || h, t = it.t || 5, m = it.mat || 'wood', col = it.col || '#F6F2EA', base = it.base || '#FFFFFF';
    const ps = it.ps || it.shape || 'rect', bs = it.bs || ps, P = pts(bs, bw, bh), pr = pts(ps, w, h), at = it.at || [[it.px || 0, it.py || 0]], see = m === 'glass' || m === 'crystal';
    const body = new TH.Group(); G.add(body);
    const art2 = (side, bk) => ink(w, h, bk || base, art(w, h, side), { fabric: it.fab, pp: ppFor(w, h, at.length > 1 ? 700 : 1500) });
    const face = (side, z, flip) => { const map = tex(art2(side)); at.forEach(([x, y, q]) => { let c; if (q) { const k = Math.min(q[0] / w, q[1] / h) === 0 ? 1 : 1, cc = cv(700, 700 * q[1] / q[0]), xx = cc.getContext('2d'), s = Math.max(cc.width / w, cc.height / h) * k; xx.drawImage(map.image, (cc.width - w * s) / 2, (cc.height - h * s) / 2, w * s, h * s); c = capFace(pts(q[2] || ps, q[0], q[1]), null, phys({ map: tex(cc), roughness: .3, clearcoat: .5 }), z, flip); }
      else c = capFace(pr, null, phys({ map, ...(it.lit ? { emissive: 0x554d40, emissiveMap: map } : {}), roughness: it.fab || m === 'leather' ? .85 : .28, clearcoat: it.fab || m === 'leather' ? 0 : .6, clearcoatRoughness: .15, side: see ? TH.DoubleSide : TH.FrontSide }), z, flip); c.position.x = flip ? -x : x; c.position.y = -y; body.add(c); }); };
    if (it.frame) { // מסגרת: טבעת מורמת סביב חלונות. frame = [עומק, בליטה]; pass = פספרטו לבן
      const F = shapeOf(P), add = (A, x, y) => { const p = new TH.Path(); A.forEach((q, i) => i ? p.lineTo(q[0] + x, -q[1] - y) : p.moveTo(q[0] + x, -q[1] - y)); p.closePath(); return p; }, pw = it.pass || 0;
      const win = pw ? [[pts(bs, bw - 2 * pw, bh - 2 * pw), 0, 0]] : at.map(([x, y, q]) => [pts(q && q[2] || ps, (q ? q[0] : w) - 1, (q ? q[1] : h) - 1), x, y]);
      win.forEach(([A, x, y]) => F.holes.push(add(A, x, y)));
      const bv = it.bevel == null ? Math.min(4, t * .25) : it.bevel, g = new TH.ExtrudeGeometry(F, { depth: t - 2 * bv, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv * .8, bevelOffset: -bv * .8, bevelSegments: 4, curveSegments: 40 }); g.translate(0, 0, -t / 2 + bv);
      if (m === 'wood') { const A = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < A.count; i++) U.setXY(i, A.getX(i) / 160, A.getY(i) / 160); }
      const fm = mat(m, col, bw, bh); body.add(mesh(g, fm)); body.add(mesh(slab(P, 2, mat('plastic', '#3A3632')).geometry, mat('plastic', '#3A3632'), 0, 0, -t / 2 - 1));
      if (pw) { const Q = shapeOf(pts(bs, bw - 2 * pw, bh - 2 * pw)); at.forEach(([x, y, q]) => Q.holes.push(add(pts('rect', q ? q[0] : w, q ? q[1] : h), x, y))); body.add(mesh(new TH.ExtrudeGeometry(Q, { depth: 1.6, bevelEnabled: false }), phys({ color: new TH.Color(it.passCol || '#FBFAF6'), roughness: .95 }), 0, 0, -t / 2 + 1.2)); }
      if (it.gold) [0, 1].forEach(i => body.add(tube(resample(pts(bs, bw - (i ? 2 * it.gold : 8), bh - (i ? 2 * it.gold : 8)), 120), 1.7, mat('metal', i ? '#C9A45A' : col), true, t / 2)));
      if (it.orn) { const om = mat('metal', col), m2 = (bw - w) / 4, R2 = resample(pts('rect', bw - 2 * m2, bh - 2 * m2), Math.round((bw + bh) / 11)); R2.forEach(([x, y], i) => { const b = mesh(new TH.SphereGeometry(i % 2 ? 3.4 : 5.2, 12, 8), om, x, -y, t / 2); b.scale.z = .5; body.add(b); }); }
      face('front', -t / 2 + .9);
    } else if (see) {
      const b = slab(P, t, mat(m, col), { bevel: it.bevel == null ? (m === 'crystal' ? 3 : 1.2) : it.bevel }); if (m === 'glass') b.material = [phys({ color: 0xE8F4F0, roughness: .02, transparent: true, opacity: .16, clearcoat: 1 }), phys({ color: 0x5FA594, roughness: .1, transparent: true, opacity: .85, clearcoat: 1 })]; body.add(b);
      if (it.mirror) body.add(capFace(P, null, phys({ color: 0xBFC9D0, metalness: .95, roughness: .08 }), -t / 2 - .4));
      face('front', t / 2 + (it.bevel == null ? (m === 'crystal' ? 3 : 1.2) : it.bevel) + .2);
    } else {
      const stone = m === 'stone', bv = stone ? 2.5 : it.bevel || 0, Q = stone ? P.map(([x, y], i) => { const k = 1 + .03 * noise(i * .7, 3) + .02 * (hash(i, 9) - .5); return [x * k, y * k]; }) : P;
      body.add(slab(Q, t, m === 'wood' ? mat('wood', it.edge || col) : mat(m, it.edge || col, bw, bh), { bevel: bv }));
      if (bw !== w || bh !== h || bs !== ps || at.length > 1 || at[0][0] || at[0][1]) body.add(capFace(Q, null, mat(m, col, bw, bh), t / 2 + bv + .05));
      face('front', t / 2 + bv + (it.up || .15));
      if (it.up) at.forEach(([x, y, q]) => { const s = slab(q ? pts(q[2] || ps, q[0], q[1]) : pr, it.up, mat('metal', '#DADDE0')); s.position.set(x, -y, t / 2 + bv + it.up / 2 - .1); body.add(s); });
      if (it.two) face('back', -t / 2 - bv - .15, true); else body.add(capFace(Q, null, m === 'wood' && !it.back ? mat('wood', it.edge || '#D9C6A5') : mat(m === 'wood' ? 'plastic' : m, it.back || it.edge || col, bw, bh), -t / 2 - bv - .05, true));
    }
    const zf = t / 2 + (it.frame ? 0 : m === 'stone' ? 2.5 : see ? 1.2 : it.bevel || 0) + .4;
    if (it.rim) body.add(tube(resample(P, 160), it.rim[1], mat(it.rim[2] || 'fabric', it.rim[0]), true, 0));
    if (it.stitch) { const s = pts(bs, bw - 8, bh - 8), q = resample(s, Math.round((bw + bh) / 3.2)); q.forEach((a, i) => { if (i % 2) return; const b = q[(i + 1) % q.length], o = mesh(new TH.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]), .5, .3), phys({ color: new TH.Color(it.stitch), roughness: .9 }), (a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, zf); o.rotation.z = -Math.atan2(b[1] - a[1], b[0] - a[0]); body.add(o); }); }
    (it.txt || []).forEach(L => label(body, L, zf)); (it.clk || []).forEach(k => clock(body, k, (see ? t / 2 + .5 : zf) + (k[4] ? it.up || 0 : 0)));
    if (it.mir) { const [x, y, a, b, q] = it.mir, m1 = capFace(pts(q, a, b), null, phys({ color: 0xA9B8C2, metalness: .5, roughness: .08 }), zf); m1.position.set(x, -y, zf); body.add(m1); }
    if (it.board) { const [x, y, a, b] = it.board; body.add(mesh(new TH.BoxGeometry(a, b, 2), phys({ color: 0xFDFDFD, roughness: .12, clearcoat: 1 }), x, -y, zf)); const p = mesh(new TH.CylinderGeometry(6, 6, 120, 20), mat('plastic', '#2454C7'), x, -y - b / 2 + 4, zf + 8); p.rotation.z = PI / 2; body.add(p); }
    if (it.wrist) { const o = mesh(new TH.CylinderGeometry(24, 24, bw - 46, 32), mat('fabric', it.wrist), 0, -bh / 2 + 34, 0); o.rotation.z = PI / 2; o.scale.z = .62; body.add(o); [-1, 1].forEach(s => { const e = mesh(new TH.SphereGeometry(24, 28, 20), mat('fabric', it.wrist), s * (bw / 2 - 23), -bh / 2 + 34, 0); e.scale.z = .62; body.add(e); }); }
    if (it.jig) { const m1 = mat('plastic', '#6E655A'), n = 5, z = zf + it.up, clip = (x, y) => { const u = x / (w * .5), v = -y / (h * .5) + .12; return Math.pow(u * u + v * v * 1.0 - .72, 3) - u * u * v * v * v * -1 * -1 < 0 && Math.abs(u) < .95; }; for (let i = 1; i < n; i++) [0, 1].forEach(ax => { let run = []; const flush = () => { if (run.length > 3) body.add(wire(run, .5, m1)); run = []; }; for (let k = 0; k <= 80; k++) { const a = (k / 80 - .5), b = i / n - .5 + .035 * Math.sin(k / 80 * PI * 2 * n), x = (ax ? b : a) * w, y = (ax ? a : b) * h; if (clip(x, y)) run.push(v3(x, y, z)); else flush(); } flush(); }); }
    if (it.pop) [[17, 6], [12, 12], [17, 18]].forEach(([r, z]) => { const o = mesh(new TH.CylinderGeometry(r, r * .8, 6, 40), mat('plastic', '#26262A'), 0, 0, -z - 1); o.rotation.x = PI / 2; body.add(o); });
    if (it.shackle) { const r = it.shackle, y = bh / 2 - 4; G.add(wire([v3(-r, y - 6, 0), v3(-r, y + r * .9, 0), v3(-r * .7, y + r * 1.7, 0), v3(0, y + r * 2, 0), v3(r * .7, y + r * 1.7, 0), v3(r, y + r * .9, 0), v3(r, y - 6, 0)], 2.7, mat('metal', '#D5D8DC'))); }
    (it.dots || []).forEach(([x, y, r, c, d]) => { const o = mesh(new TH.CylinderGeometry(r, r, d || 4, 28), mat(c === 'metal' ? 'metal' : 'plastic', c === 'metal' ? STEEL : c), x, -y, zf + (d || 4) / 2 - 1); o.rotation.x = PI / 2; body.add(o); });
    // מעמדים ותלייה
    const st = it.st, B = -bh / 2;
    if (st === 'nickel') { const r = mesh(new TH.CylinderGeometry(4.5, 4.5, bh * .5, 24), mat('metal', '#D8DBDF'), bw * .3, B + bh * .12, -t / 2 - bh * .2); r.rotation.x = 1.15; G.add(r); }
    if (st === 'easel') { const l = mesh(new TH.BoxGeometry(bw * .3, bh * .72, 3), mat(m === 'wood' ? 'wood' : 'plastic', it.back || '#4A3B2E'), 0, B + bh * .36, -t / 2 - bh * .15); l.rotation.x = .4; G.add(l); }
    if (st === 'feet') [-1, 1].forEach(s => { const f = mesh(new TH.BoxGeometry(12, 26, 60), mat('plastic', '#1C1D20'), s * bw * .28, B + 2, -8); G.add(f); });
    if (st === 'slot') G.add(mesh(new TH.CylinderGeometry(26, 26, 18, 48), mat('wood', '#5A2F26'), 0, B - 5, 0));
    if (st === 'base') G.add(mesh(new TH.BoxGeometry(Math.min(bw * .8, 150), 20, Math.max(46, t * 2.6)), mat('crystal', '#fff'), 0, B - 9, 0));
    if (st === 'pegs') [-1, 1].forEach(s => { const p = mesh(new TH.CylinderGeometry(4, 4, 60, 20), mat('metal', '#E1E4E7'), s * (bw / 2 - 16), B + 18, -28); p.rotation.x = PI / 2 - .25; G.add(p); });
    if (st === 'wood') [-1, 1].forEach(s => { const a = mesh(new TH.BoxGeometry(9, bh * 1.5, 7), mat('wood', '#D9B27C'), s * bw * .2, bh * .1, -14); a.rotation.z = -s * .16; G.add(a); }), G.add(mesh(new TH.BoxGeometry(bw * 1.02, 8, 24), mat('wood', '#D9B27C'), 0, B - 4, 0)), G.add(mesh(new TH.BoxGeometry(bw * .5, 10, 12), mat('wood', '#D9B27C'), 0, bh * .62, -10)), G.add((() => { const l = mesh(new TH.BoxGeometry(8, bh * 1.4, 6), mat('wood', '#CFA56C'), 0, bh * .02, -bh * .28); l.rotation.x = .38; return l; })());
    if (st === 'scroll' || st === 'curl') { const s = mat('metal', '#A9A59C'), cl = (y, k, r) => { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI * 1.8, q = r * (1 - i / 40); p.push(v3(0, y + k * (q * Math.sin(a)), -r + q * Math.cos(a) + r * .0)); } const g = wire(p, 1.6, s); return g; }; [[bh / 2, 1], [B, -1]].forEach(([y, k]) => { const c = mesh(new TH.CylinderGeometry(13, 13, bw, 40, 1, true, 0, PI * 1.7), phys({ color: 0xB8B4AA, metalness: .8, roughness: .3, side: TH.DoubleSide }), 0, y + k * 4, -12); c.rotation.z = PI / 2; G.add(c); }); void cl; }
    if (st === 'iron') [1, -1].forEach(k => { const s = mat('metal', '#B9BCC0'); [-1, 1].forEach(q => { const p = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 3, r = 24 * (1 - i / 52); p.push(v3(q * (26 + r * Math.cos(a) - 24), k * (bh / 2 + 34 + r * Math.sin(a)), 0)); } G.add(wire(p, 3, s)); }); G.add(wire([v3(0, k * bh / 2, 0), v3(0, k * (bh / 2 + 34), 0)], 3, s)); });
    if (it.ring) { const s = mat('metal', '#D5D8DC'), r = it.ring, y = bh / 2 + r * .7 - (it.ry || 0), o = mesh(new TH.TorusGeometry(r, r * .1, 10, 40), s, it.rx || 0, y, 0); o.rotation.y = .5; G.add(o); for (let i = 0; i < (it.links == null ? 3 : it.links); i++) { const l = mesh(new TH.TorusGeometry(r * .3, r * .09, 8, 20), s, it.rx || 0, y + r * (1.2 + i * .5), 0); l.rotation.y = i % 2 ? 0 : PI / 2; G.add(l); } }
    if (it.chain) { const s = mat('metal', '#C2C6CB'), n = 46, R = it.chain; for (let i = 0; i < n; i++) { const a = -PI / 2 + (i + .5) / n * PI * 2, x = R * .55 * Math.cos(a) * (1 + .15 * Math.sin(a)), y = bh / 2 + R + R * Math.sin(a) - 2; G.add(mesh(new TH.SphereGeometry(R * .035, 10, 8), s, x, y, -2)); } }
    if (it.cord) { const c = it.cord, s = mat('fabric', c[0]), y = bh / 2 - (c[2] == null ? 8 : c[2]), L = c[1]; G.add(wire([v3(0, y, 1), v3(-L * .12, y + L * .5, 0), v3(0, y + L, 0), v3(L * .12, y + L * .5, 0)], c[3] || 1.3, s, true)); if (c[4]) { const k = mesh(new TH.SphereGeometry(c[4], 32, 16, 0, PI * 2, 0, PI / 2), phys({ color: 0xE6F2F7, roughness: .1, transparent: true, opacity: .55, clearcoat: 1 }), 0, y + L + 2, 0); G.add(k); } }
    if (it.band) [-1, 1].forEach(s => { const b = mesh(new TH.BoxGeometry(it.band[1], bh * 1.5, 1), mat('fabric', it.band[0]), s * bw * .3, bh * 1.05, -1); b.rotation.z = s * .32; G.add(b); });
    if (it.spiral) { const n = Math.round(bh / 9); for (let i = 0; i < n; i++) { const r = mesh(new TH.TorusGeometry(6.5, .8, 8, 24), mat('metal', it.spiral), bw / 2 - 3, bh / 2 - 7 - i * (bh - 14) / (n - 1), 0); r.rotation.x = PI / 2; G.add(r); } }
    if (it.pages) G.add(mesh(new TH.BoxGeometry(bw - 5, bh - 5, it.pages), phys({ color: 0xFBFAF5, roughness: 1 }), 0, 0, -t / 2 - it.pages / 2)), G.add(mesh(slab(P, 2, mat(m, it.back || col)).geometry, mat(m === 'wood' ? 'wood' : m, it.back || col, bw, bh), 0, 0, -t / 2 - it.pages - 1));
    if (it.strap) G.add(mesh(new TH.BoxGeometry(it.strap[1], bh + 1, (it.pages || 0) + t + 4), mat('leather', it.strap[0]), -bw * .36, 0, -(it.pages || 0) / 2));
    if (it.stick) G.add(mesh(new TH.CylinderGeometry(5, 5, it.stick, 20), mat('plastic', it.stickCol || '#F4F4F2'), 0, B - it.stick / 2 + 14, -1));
    if (it.hooks) for (let i = 0; i < 3; i++) { const o = mesh(new TH.TorusGeometry(8, 2, 8, 24, PI), mat('metal', STEEL), (i - 1) * bw * .3, B + 14, t / 2 + 6); o.rotation.set(0, PI / 2, PI); G.add(o); }
    if (it.reps) { const g2 = new TH.Group(); it.reps.forEach(([x, y]) => { const b = G.clone(); b.position.set(x, -y, 0); g2.add(b); }); const ys = it.reps.map(q => -q[1]), top = Math.max(...ys) + bh / 2 + 40; if (it.line) g2.add(wire([v3(0, top, -t), v3(0, Math.min(...ys), -t)], 1.2, mat('fabric', it.line))); return { group: g2, spin: 'sway', tilt: it.tilt || 0 }; }
    return { group: G, spin: it.spin || (it.two ? 'full' : 'sway'), tilt: it.tilt || 0 };
  }

  /* ───────── כלי עגול ───────── prof = [[רדיוס, גובה מהרצפה]…] מלמטה למעלה. ההדפסה = טלאי גלילי/קוני סביב py (מרכז), ברוחב w ובגובה h */
  function turn(it, art) {
    const TH = T(), G = new TH.Group(), col = it.col || '#FDFDFB', m = it.mat || 'gloss', H = Math.max(...it.prof.map(p => p[1])), PF = it.prof.map(p => new TH.Vector2(Math.max(.01, p[0]), p[1] - H / 2));
    const rAt = y => { let r = it.prof[0][0]; for (let i = 1; i < it.prof.length; i++) { const a = it.prof[i - 1], b = it.prof[i]; if (y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]) && a[1] !== b[1]) r = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return r; };
    const O = { roughness: m === 'frost' ? .55 : m === 'metal' ? .28 : m === 'plastic' ? .35 : .16, metalness: m === 'metal' ? .4 : 0, clearcoat: m === 'frost' ? .1 : .9, clearcoatRoughness: .12, side: TH.DoubleSide };
    if (m === 'frost') Object.assign(O, { transparent: true, opacity: .82 });
    const g = new TH.LatheGeometry(PF, 96); let bm;
    if (it.grad || it.glit) { const c = cv(it.glit ? 1024 : 8, 512), x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 512); (it.grad || [col, col]).forEach((k, i, A) => q.addColorStop(i / (A.length - 1), k)); x.fillStyle = q; x.fillRect(0, 0, c.width, 512); if (it.glit) glitter(c, x, 60);
      const U = g.attributes.uv, A = g.attributes.position; for (let i = 0; i < A.count; i++) U.setY(i, (A.getY(i) + H / 2) / H); bm = phys({ ...O, map: tex(c) }); } else bm = phys({ ...O, color: new TH.Color(it.ends || col) });
    G.add(mesh(g, bm));
    if (it.w && !it.disc && !it.tag && !it.plinth) { const y0 = it.py - it.h / 2, y1 = it.py + it.h / 2, r0 = rAt(y0 + .5), r1 = rAt(y1 - .5), th = Math.min(PI * 2, it.w / ((r0 + r1) / 2)), gr = it.grad && (() => { const k = y => { const u = clamp(1 - y / H, 0, 1) * (it.grad.length - 1), i = Math.min(it.grad.length - 2, Math.floor(u)); return '#' + new TH.Color(it.grad[i]).lerp(new TH.Color(it.grad[i + 1]), u - i).getHexString(); }; return [k(y1), k((y0 + y1) / 2), k(y0)]; })();
      const c = ink(it.w, it.h, col, art(it.w, it.h, 'front'), { grad: gr }); if (it.glit) glitter(c, c.getContext('2d'), 420);
      const N = 28, seg = []; for (let k = 0; k <= N; k++) { const y = y0 + (y1 - y0) * k / N; seg.push(new TH.Vector2(rAt(Math.max(5, y)) + .4, y - it.py)); } // הטלאי עוקב אחרי צורת הכלי
      G.add(mesh(new TH.LatheGeometry(seg, 96, -th / 2, th), phys({ ...O, side: TH.FrontSide, map: tex(c), transparent: false, opacity: 1 }), 0, it.py - H / 2, 0)); }
    const top = it.prof[it.prof.length - 1][0];
    if (it.open) { const ic = new TH.Color(it.inner || col), d = it.open === true ? 3 : it.open, a = [[.01, d + 2], [it.prof[1][0] - 3, d + 2]].concat(it.prof.slice(1).map(p => [p[0] - 2.6, Math.max(d + 3, p[1])])); G.add(mesh(new TH.LatheGeometry(a.map(p => new TH.Vector2(Math.max(.01, p[0]), p[1] - H / 2)), 80), phys({ color: ic, roughness: .25, clearcoat: .6, side: TH.DoubleSide }))); const r = mesh(new TH.TorusGeometry(top - 1.3, 1.5, 12, 96), phys({ ...O, color: new TH.Color(it.rim || col) }), 0, H / 2, 0); r.rotation.x = PI / 2; G.add(r); }
    const back = it.w && it.w / 40 > 2.6 ? new TH.Group() : G; if (back !== G) { back.rotation.y = PI / 2; G.add(back); } // הדפסה כמעט מסביב: הידית מאחור, מולה
    if (it.hd) { // ידית: [צורה, רדיוס, גובה מרכז, עובי, צבע]
      const [k, R, hy, ht, hc] = it.hd, hm = phys({ ...O, transparent: m === 'frost', color: new TH.Color(hc || col) }), x0 = rAt(hy) - 2; let P;
      if (k === 'heart') { P = []; for (let i = 0; i <= 40; i++) { const t = PI * i / 40 * 2, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); P.push(v3(x0 + R * .92 + (y - 2) / 17 * R * -1, hy - H / 2 + x / 17 * R, 0)); } P.pop(); back.add(wire(P, ht, hm, true)); }
      else if (k === 'D') { P = [v3(x0, R, 0), v3(x0 + R * .55, R, 0), v3(x0 + R * .85, R * .62, 0), v3(x0 + R * .85, -R * .62, 0), v3(x0 + R * .55, -R, 0), v3(x0, -R, 0)].map(v => v.setY(v.y + hy - H / 2)); back.add(wire(P, ht, hm)); }
      else { P = []; for (let i = 0; i <= 20; i++) { const a = PI * .62 - i / 20 * PI * 1.24; P.push(v3(x0 + R * .3 + R * Math.cos(a), hy - H / 2 + R * 1.05 * Math.sin(a), 0)); } back.add(wire(P, ht, hm)); }
    }
    (it.add || []).forEach(([pf, c, mk]) => G.add(mesh(new TH.LatheGeometry(pf.map(p => new TH.Vector2(Math.max(.01, p[0]), p[1] - H / 2)), 80), Object.assign(mat(mk || 'plastic', c), { side: TH.DoubleSide }))));
    (it.balls || []).forEach(([x, y, z, r, c, k]) => { const o = mesh(new TH.SphereGeometry(r, 28, 20), mat('gloss', c), x, y - H / 2, z); if (k) o.scale.set(...k); G.add(o); });
    (it.tubes || []).forEach(([P, r, c, mk]) => (P[0].length < 3 ? back : G).add(wire(P.map(p => v3(p[0], p[1] - H / 2, p[2] || 0)), r, mat(mk || 'plastic', c))));
    if (it.disc) { const [r, y] = it.disc, d = mesh(new TH.CircleGeometry(r, 80), phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))), roughness: .25, clearcoat: .8 }), 0, y - H / 2, 0); d.rotation.x = -PI / 2; G.add(d); }
    if (it.slot) G.add(mesh(new TH.BoxGeometry(30, 1, 4), mat('plastic', '#2A211A'), 0, it.slot - H / 2, 0));
    if (it.plinth) { const [bw, bh, pw, ph] = it.plinth; G.add(mesh(new TH.BoxGeometry(bw, bh, bw * .8), mat('gloss', '#1C1C1F'), 0, bh / 2 - H / 2, 0), mesh(new TH.PlaneGeometry(pw, ph), phys({ map: tex(ink(pw, ph, '#FFFFFF', art(pw, ph, 'front'))), roughness: .25, clearcoat: .8 }), 0, bh / 2 - H / 2, bw * .4 + .4)); }
    if (it.tag) { const [w, h, y, z] = it.tag; G.add(mesh(new TH.PlaneGeometry(w, h), phys({ map: tex(ink(w, h, '#FFFFFF', art(w, h, 'front'))), roughness: .25, clearcoat: .8 }), 0, y - H / 2, z)); }
    if (it.set) { const g2 = new TH.Group(); it.set.forEach(([x, z, ry]) => { const b = G.clone(); b.position.set(x, 0, z); b.rotation.y = ry || 0; g2.add(b); }); return { group: g2, spin: 'sway', tilt: .25 }; }
    if (it.lay) G.rotation.x = it.lay; const Q = new TH.Group(); Q.add(G);
    return { group: Q, spin: it.lay ? 'sway' : 'full', tilt: it.tilt || 0 };
  }

  /* ───────── תיק ───────── */
  function bag(it, art) {
    const TH = T(), G = new TH.Group(), bw = it.bw, bh = it.bh, col = it.col || '#F3EEE2', fab = it.fab || 'canvas', P = pts(it.shape || 'soft', bw, bh), glit = fab === 'glitter';
    const face = side => faceCanvas(bw, bh, col, null, 1, 1, glit ? null : fab, { weave: .3, after: x => {
      if (it.half) { x.fillStyle = it.half[1]; x.fillRect(0, bh - it.half[0], bw, it.half[0]); }
      if (it.seq && side !== (it.seq[1] || 'front')) sequins(x, bw, bh, it.seq[0]);
      if (it.panel && side === 'front') { x.fillStyle = '#FFFFFF'; pathOf(x, pts('soft', it.w + 8, it.h + 8).map(([a, b]) => [a + bw / 2, b + bh / 2 + (it.py || 0)])); x.fill(); }
      const a = side === 'none' ? null : art(it.w, it.h, side); if (a && !(it.seq && side !== (it.seq[1] || 'front'))) { x.save(); if (lum(col) < .97 && !it.panel) x.globalCompositeOperation = 'multiply'; x.drawImage(a, (bw - it.w) / 2, (bh - it.h) / 2 + (it.py || 0), it.w, it.h); x.restore(); }
      if (it.frame) { x.strokeStyle = it.frame; x.lineWidth = 26; x.strokeRect(0, 0, bw, bh); }
      if (it.tag) { x.fillStyle = it.tag; x.fillRect(bw / 2 - 30, bh * .04, 60, 26); }
      if (glit) { const c = x.canvas; x.setTransform(1, 0, 0, 1, 0, 0); glitter(c, x, 280); }
    } });
    G.add(pillowPair(P, { depth: it.d || 24, soft: Math.min(bw, bh) * .35, puff: /^(soft|rect|rounded)$/.test(it.shape || 'soft') ? 7 : 0, wrinkle: 2, kind: glit ? 'glitter' : fab, front: face('front'), back: face(it.two ? 'back' : 'none'), mat: glit ? { rough: .45, metal: .35, bump: .5, rep: 3 } : { rep: fab === 'linen' ? 9 : 5 }, pipe: it.pipe ? 3 : 1.6, pipeColor: new TH.Color(it.pipe || col).multiplyScalar(it.pipe ? 1 : .92) }));
    const hc = it.hcol || col, hm = mat('fabric', hc), top = bh / 2, H = it.hnd || 'short', hx = bw * (it.hx || .22);
    if (H === 'short' || H === 'long' || H === 'wide') { const L = H === 'long' ? 290 : H === 'wide' ? 170 : 130, wd = H === 'wide' ? 46 : 24; [1, -1].forEach(s => { const p = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * PI; p.push(v3(-hx * Math.cos(a), top - 22 + L * Math.pow(Math.sin(a), .8), s * (6 + 9 * Math.sin(a)))); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), wd, 80), Object.assign(hm.clone(), { side: TH.DoubleSide }))); if (it.run) [-1, 1].forEach(q => G.add(mesh(new TH.BoxGeometry(wd, bh - 24, 1.2), hm, q * hx, -10, s * (it.d || 24) * 1.02))); }); }
    if (H === 'rope') [1, -1].forEach(s => { const p = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI; p.push(v3(-hx * Math.cos(a), top - 26 + 150 * Math.pow(Math.sin(a), .8), s * (10 + 8 * Math.sin(a)))); } G.add(wire(p, 6, mat('fabric', hc))); [-1, 1].forEach(q => { const e = mesh(new TH.TorusGeometry(9, 2.2, 10, 28), mat('metal', '#C9A45A'), q * hx, top - 26, s * 12); G.add(e); }); });
    if (H === 'cord') { G.add(tube([[-bw / 2 + 8, -bh / 2 + 16], [0, -bh / 2 + 14], [bw / 2 - 8, -bh / 2 + 16]], 3, hm, false, (it.d || 24) * .45)); [-1, 1].forEach(s => { G.add(wire([v3(s * (bw / 2 - 6), top - 16, 0), v3(s * (bw / 2 + 26), top - bh * .3, -18), v3(s * (bw / 2 + 22), top - bh * .7, -18), v3(s * (bw / 2 - 12), -top + 12, 0)], 3.2, hm)); const k = mesh(new TH.TorusGeometry(6, 1.8, 10, 24), mat('metal', STEEL), s * (bw / 2 - 12), -top + 12, 3); G.add(k); G.add(wire([v3(s * 20, top - 6, 6), v3(s * 40, top + 26, 8), v3(s * 12, top + 34, 8), v3(s * 6, top, 6)], 3, hm)); }); }
    if (H === 'strap') { const p = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * PI; p.push(v3(-bw * .48 * Math.cos(a), top - 14 + bh * (it.sl || 1.1) * Math.sin(a), -4)); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), it.sw || 18, 90), Object.assign(hm.clone(), { side: TH.DoubleSide }))); }
    if (H === 'gather') { const y = top - bh * .16, g1 = mat('fabric', '#C9A45A'); G.add(wire([v3(-bw * .5, y, 0), v3(-bw * .25, y + 1, it.d * .62), v3(bw * .25, y + 1, it.d * .62), v3(bw * .5, y, 0), v3(0, y, -it.d * .62)], 1.4, g1, true)); [-1, 1].forEach(s => G.add(wire([v3(0, y, it.d * .62), v3(s * bw * .12, y - bh * .06, it.d * .66), v3(s * bw * .16, y - bh * .2, it.d * .6)], 1.3, g1))); }
    if (H === 'loop') G.add(wire([v3(-bw / 2 + 4, top - 8, 0), v3(-bw / 2 - 34, top + 6, 6), v3(-bw / 2 - 60, top - 60, 8), v3(-bw / 2 - 30, top - 90, 6), v3(-bw / 2, top - 16, 0)], 4, hm));
    if (H === 'cut') { const e = tube(roundRectPts(110, 34, 17, 8).map(([x, y]) => [x, y - bh / 2 + 34]), 3, mat('fabric', new TH.Color(col).multiplyScalar(.85)), true, (it.d || 24) * .5); G.add(e); const q = capFace(roundRectPts(108, 32, 16, 8), null, phys({ color: 0x6B6458, roughness: 1 }), (it.d || 24) * .5); q.position.y = bh / 2 - 34; G.add(q); }
    if (it.zip) { G.add(mesh(new TH.BoxGeometry(bw - 30, 3, 8), mat('fabric', it.zip), 0, top, 0)); G.add(mesh(new TH.BoxGeometry(9, 18, 3), mat('metal', STEEL), bw / 2 - 34, top - 8, 7)); }
    if (it.fringe) for (let i = 0; i < 46; i++) { const x = -bw / 2 + 12 + i * (bw - 24) / 45, l = 90 + 14 * noise(i, 3); G.add(wire([v3(x, -top + 6, (it.d || 24) * .3), v3(x + 3 * noise(i, 8), -top - l * .5, 6), v3(x + 5 * noise(i, 5), -top - l, 3)], 1.5, mat('leather', it.fringe))); }
    return { group: G, spin: 'full' };
  }

  /* ───────── מנופח: כרית, כפפה, ארנק ───────── */
  function soft(it, art) {
    const TH = T(), G = new TH.Group(), bw = it.bw || it.w, bh = it.bh || it.h, col = it.col || '#FBFBF9', P = pts(it.shape || 'soft', bw, bh), fab = it.fab === undefined ? 'canvas' : it.fab, glit = fab === 'glitter';
    const cA = it.clip ? pts(it.clip, it.w, it.h) : null;
    const face = side => { const back = side === 'back' && !it.two, bg = back && it.back ? it.back : col; return faceCanvas(bw, bh, bg, null, 1, 1, glit ? null : fab, { weave: .22, after: x => {
      if (it.seq && side === 'back') sequins(x, bw, bh, it.seq);
      const a = back ? null : art(it.w, it.h, side); if (a && !(it.seq && side === 'back')) { x.save(); x.translate(bw / 2 + (it.px || 0), bh / 2 + (it.py || 0)); if (cA) { pathOf(x, cA); x.clip(); } if (it.white) { x.fillStyle = '#fff'; x.fillRect(-it.w / 2, -it.h / 2, it.w, it.h); } else if (lum(bg) < .97) x.globalCompositeOperation = 'multiply'; x.drawImage(a, -it.w / 2, -it.h / 2, it.w, it.h); x.restore(); }
      if (it.band && !back) { x.fillStyle = it.band[0]; x.fillRect(0, bh - it.band[1], bw, it.band[1]); }
      if (it.corner) { x.fillStyle = it.corner; const q = bw * .3; [[0, 0, 1, 1], [bw, 0, -1, 1], [0, bh, 1, -1], [bw, bh, -1, -1]].forEach(([a1, b1, i, j]) => { x.beginPath(); x.moveTo(a1, b1); x.lineTo(a1 + i * q, b1); x.lineTo(a1, b1 + j * q); x.fill(); }); }
      if (glit) { x.setTransform(1, 0, 0, 1, 0, 0); glitter(x.canvas, x, 280); } } }); };
    G.add(pillowPair(P, { depth: it.d || 55, soft: it.sf || Math.min(bw, bh) * .48, puff: !it.sf && /^(soft|rect|rounded)$/.test(it.shape || 'soft') ? 3.2 : 0, wrinkle: it.wr == null ? 1.6 : it.wr, kind: glit ? 'glitter' : fab === null ? 'nonwoven' : fab, front: face('front'), back: face('back'), mat: it.plush ? { rep: 14, bump: 1.6, rough: 1 } : it.satin ? { rep: 4, bump: .1, rough: .42 } : glit ? { rough: .45, metal: .35, rep: 3, bump: .5 } : { rep: fab === 'linen' ? 9 : 5 }, pipe: it.pipe ? it.pr || 3 : 1.6, pipeMat: it.pipe && it.pm ? mat('metal', it.pipe) : null, pipeColor: new TH.Color(it.pipe || col).multiplyScalar(it.pipe ? 1 : .94) }));
    if (it.strap) { const p = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI; p.push(v3(-bw * .46 * Math.cos(a), bh / 2 - 6 + it.strap[1] * Math.sin(a), 0)); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), it.strap[2] || 12, 70), Object.assign(mat('leather', it.strap[0]), { side: TH.DoubleSide }))); }
    if (it.ring) { const o = mesh(new TH.TorusGeometry(it.ring, it.ring * .12, 10, 36), mat('metal', '#D5D8DC'), 0, bh / 2 + it.ring * .6 - (it.ry || 0), 0); o.rotation.y = .5; G.add(o); }
    if (it.pullz) G.add(mesh(new TH.BoxGeometry(bw * .86, 3, 7), mat('fabric', '#8C8F94'), 0, bh / 2, 0));
    if (it.pairs) { const g2 = new TH.Group(); [-1, 1].forEach(s => { const b = G.clone(); b.position.set(s * bw * .62, 0, s * 12); b.rotation.z = s * .06; g2.add(b); }); return { group: g2, spin: 'sway', tilt: 0 }; }
    return { group: G, spin: 'full', tilt: 0 };
  }

  /* ───────── בד שטוח ───────── */
  function cloth(it, art) {
    const TH = T(), G = new TH.Group(), bw = it.bw || it.w, bh = it.bh || it.h, col = it.col || '#FCFCFA', fab = it.fab || 'canvas', P = pts(it.shape || 'rect', bw, bh);
    const c = side => faceCanvas(bw, bh, col, null, 1, 1, it.satin ? null : fab, { weave: .25, after: x => { if (it.half) { x.fillStyle = it.half[1]; x.fillRect(0, 0, bw, it.half[0]); x.fillRect(0, bh - it.half[0], bw, it.half[0]); }
      if (it.check) { const q = 26; x.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < bw; i += q * 2) x.fillRect(i, 0, q, bh); for (let j = 0; j < bh; j += q * 2) x.fillRect(0, j, bw, q); }
      const X0 = bw / 2 + (it.px || 0), Y0 = bh / 2 + (it.py || 0); if (it.pocket && side === 'front') { x.fillStyle = '#FFFFFF'; x.fillRect(X0 - it.w / 2 - 6, Y0 - it.h / 2 - 6, it.w + 12, it.h + 12); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1.5; x.strokeRect(X0 - it.w / 2 - 6, Y0 - it.h / 2 - 6, it.w + 12, it.h + 12); }
      if (it.strip) { x.fillStyle = '#F1EFE9'; x.fillRect(0, Y0 - it.h / 2 - 4, bw, it.h + 8); }
      const a = art(it.w, it.h, side); if (a && (side === 'front' || it.two)) { x.save(); x.translate(X0, Y0); if (it.clip) { pathOf(x, pts(it.clip, it.w, it.h)); x.clip(); } if (lum(col) < .97 && !it.pocket) x.globalCompositeOperation = 'multiply'; x.drawImage(a, -it.w / 2, -it.h / 2, it.w, it.h); x.restore(); }
      if (it.hem) { x.save(); x.translate(bw / 2, bh / 2); x.strokeStyle = it.hem[0]; x.lineWidth = it.hem[1] * 2; pathOf(x, P); x.stroke(); x.restore(); } } });
    const mk = cv(bw * (900 / Math.max(bw, bh)), bh * (900 / Math.max(bw, bh))), mx = mk.getContext('2d'), k = 900 / Math.max(bw, bh); mx.fillStyle = '#000'; mx.fillRect(0, 0, mk.width, mk.height); mx.scale(k, k); mx.translate(bw / 2, bh / 2); mx.fillStyle = mx.strokeStyle = '#fff'; pathOf(mx, P); mx.fill();
    const g = new TH.PlaneGeometry(bw, bh, 90, 90), A = g.attributes.position, amp = it.wave == null ? Math.max(bw, bh) * .018 : it.wave, L = Math.max(bw, bh);
    for (let i = 0; i < A.count; i++) { const u = A.getX(i) / L, v = A.getY(i) / L; A.setZ(i, amp * (Math.sin(u * 13 + 1.6 * Math.sin(v * 3)) * (it.flat ? .25 : .55 + (.5 - v) * .9) + .5 * noise(u * 6, v * 6))); } g.computeVertexNormals();
    const alpha = tex(mk, false), o = { alphaMap: alpha, alphaTest: .5, roughness: it.satin ? .4 : .95, bumpMap: bumpTex(it.plush ? 'nonwoven' : fab, it.plush ? 12 : 6, bw, bh), bumpScale: it.satin ? .08 : it.plush ? 1 : .35 };
    G.add(mesh(g, phys({ ...o, map: tex(c('front')), side: TH.FrontSide }))); const bt = tex(c('back')); bt.wrapS = TH.RepeatWrapping; bt.repeat.x = -1; G.add(mesh(g, phys({ ...o, map: bt, side: TH.BackSide })));
    if (it.fringe) { const [fc, len, all] = it.fringe, m = mat('fabric', fc), R = resample(P, Math.min(300, Math.round((bw + bh) / 5))); R.forEach(([x, y]) => { const r = Math.hypot(x, y) || 1, nx = it.shape === 'circle' ? x / r : Math.abs(x) > bw / 2 - 2 ? Math.sign(x) : 0, ny = it.shape === 'circle' ? y / r : Math.abs(y) > bh / 2 - 2 ? Math.sign(y) : 0; if (!all && ny <= 0) return; if (!nx && !ny) return; const b = mesh(new TH.CylinderGeometry(1.1, 1.7, len, 5), m, x + nx * len / 2, -y - ny * len / 2, 0); b.rotation.z = Math.atan2(ny, nx) + PI / 2; b.rotation.z = -b.rotation.z; G.add(b); }); }
    if (it.pole) { const pm = mat(it.pole[2] || 'plastic', it.pole[0]); if (it.pole[1] === 'side') G.add(mesh(new TH.CylinderGeometry(4, 4, bh * 1.7, 20), pm, -bw / 2 - 2, -bh * .34, 0)); else { const r = mesh(new TH.CylinderGeometry(3.5, 3.5, bw * 1.1, 20), pm, 0, bh / 2, 0); r.rotation.z = PI / 2; G.add(r); G.add(wire([v3(-bw * .5, bh / 2, 0), v3(0, bh / 2 + bw * .32, 0), v3(bw * .5, bh / 2, 0)], 1, pm)); } }
    if (it.hood) { const h = mesh(new TH.SphereGeometry(bw * .17, 40, 24, 0, PI * 2, 0, PI * .55), mat('plush', it.hood), 0, bh / 2 - bw * .02, 6); h.scale.set(1, 1.25, .55); G.add(h); }
    if (it.buckle) G.add(mesh(new TH.BoxGeometry(bw + 40, 16, 6), mat('fabric', it.buckle), 0, bh / 2 - 2, 0), mesh(new TH.BoxGeometry(30, 22, 11), mat('plastic', '#1B1C1F'), bw / 2 + 18, bh / 2 - 2, 0));
    if (it.shape === 'apronb' || it.kind === 'g-cloth' && it.straps) { const m = mat('fabric', it.straps || col), top = bh / 2; if (it.shape === 'apronb') G.add(wire([v3(-bw * .18, top - 4, 0), v3(-bw * .15, top + 90, -14), v3(0, top + 125, -20), v3(bw * .15, top + 90, -14), v3(bw * .18, top - 4, 0)], 5, m)); const y = it.shape === 'apronb' ? top - bh * .37 : top - 14; [-1, 1].forEach(s => G.add(wire([v3(s * bw * .49, y, 0), v3(s * (bw * .5 + 50), y - 30, -10), v3(s * (bw * .5 + 62), y - 170, -14)], 5, m))); }
    return { group: G, spin: it.flat ? 'sway' : 'sway', tilt: it.tilt || 0 };
  }

  /* ───────── בגד ───────── קווי מתאר ביחידות של רוחב גוף; it.s = רוחב הגוף במ"מ */
  const mir = R => R.concat(R.slice().reverse().map(([x, y]) => [-x, y]));
  const WEAR = {
    tee: mir([[.0, .09], [.1, .075], [.17, 0], [.3, .03], [.42, .07], [.76, .36], [.6, .5], [.49, .4], [.5, 1.35], [0, 1.37]]),
    long: mir([[0, .09], [.1, .075], [.17, 0], [.3, .03], [.43, .08], [.6, .35], [.8, 1.05], [.67, 1.1], [.5, .55], [.5, 1.35], [0, 1.37]]),
    tank: mir([[0, .28], [.12, .24], [.2, .1], [.22, 0], [.33, 0], [.35, .15], [.4, .33], [.48, .42], [.47, .8], [.5, 1.4], [0, 1.42]]),
    body: mir([[0, .1], [.12, .08], [.2, 0], [.34, .04], [.47, .1], [.76, .4], [.6, .54], [.5, .44], [.49, 1.0], [.46, 1.16], [.24, 1.34], [.17, 1.48], [0, 1.48]]),
    bodyl: mir([[0, .1], [.12, .08], [.2, 0], [.34, .04], [.47, .1], [.63, .4], [.8, .92], [.66, .98], [.5, .58], [.49, 1.0], [.46, 1.16], [.24, 1.34], [.17, 1.48], [0, 1.48]]),
    boxer: mir([[0, 0], [.47, 0], [.5, .4], [.56, .8], [.12, .84], [.04, .6], [0, .6]]),
    brief: mir([[0, .03], [.47, 0], [.5, .14], [.3, .3], [.13, .55], [0, .57]]),
    hip: mir([[0, .03], [.47, 0], [.52, .3], [.3, .4], [.13, .56], [0, .58]]),
    coat: mir([[0, .28], [.1, .06], [.17, 0], [.32, .03], [.45, .09], [.62, .4], [.8, 1.1], [.66, 1.15], [.5, .6], [.52, 1.85], [0, 1.87]]),
    cape: mir([[0, .06], [.1, .05], [.16, 0], [.3, .08], [.5, .6], [.52, 1.1], [0, 1.12]]),
    sock: [[-.2, 0], [.2, 0], [.21, .5], [.2, .85], [.26, 1.02], [.5, 1.2], [.62, 1.34], [.56, 1.48], [.36, 1.5], [.1, 1.38], [-.14, 1.25], [-.24, 1.08], [-.2, .8]],
    ankle: [[-.2, .3], [.2, .3], [.2, .6], [.26, .78], [.5, .96], [.62, 1.1], [.56, 1.24], [.36, 1.26], [.1, 1.14], [-.14, 1.0], [-.24, .84]],
  };
  function wear(it, art) {
    const TH = T(), G = new TH.Group(), s = it.s, R = WEAR[it.type], hh = Math.max(...R.map(p => p[1])), y0 = Math.min(...R.map(p => p[1])), P = resample(R.map(([x, y]) => [x * s, (y - (hh + y0) / 2) * s]), 200), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys), bw = x1 - x0, bh = Y1 - Y0, col = it.col || '#FCFCFA', tr = it.trim, sock = /sock|ankle/.test(it.type);
    const face = side => faceCanvas(bw, bh, col, null, 1, 1, 'canvas', { weave: .16, after: x => { x.translate(-x0, -Y0);
      const a = art(it.w, it.h, side); if (a && (side === 'front' || it.two)) { x.save(); if (lum(col) < .97) x.globalCompositeOperation = 'multiply'; if (sock) { pathOf(x, P); x.clip(); } x.drawImage(a, (it.px || 0) - it.w / 2, (it.py || 0) - it.h / 2, it.w, it.h); x.restore(); }
      x.lineJoin = 'round'; const line = (Q, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); Q.forEach((q, i) => i ? x.lineTo(q[0] * s, (q[1] - (hh + y0) / 2) * s) : x.moveTo(q[0] * s, (q[1] - (hh + y0) / 2) * s)); x.stroke(); }, sy = 'rgba(110,110,105,.4)';
      if (tr) { if (sock) { line([[-.24, .02 + y0], [.24, .02 + y0]], tr, s * .1); line([[.36, 1.5 + (it.type === 'ankle' ? -.24 : 0)], [.64, 1.3 + (it.type === 'ankle' ? -.24 : 0)]], tr, s * .16); line([[-.26, 1.1 + (it.type === 'ankle' ? -.24 : 0)], [0, 1.36 + (it.type === 'ankle' ? -.24 : 0)]], tr, s * .16); }
        else { line([[-.18, 0], [-.1, .075], [0, .095], [.1, .075], [.18, 0]], tr, s * .05); if (/^body/.test(it.type)) { const L = it.type === 'body' ? [[.76, .4], [.6, .54]] : [[.8, .92], [.66, .98]]; line(L, tr, s * .05); line(L.map(q => [-q[0], q[1]]), tr, s * .05); line([[.46, 1.16], [.24, 1.34], [.17, 1.48], [-.17, 1.48], [-.24, 1.34], [-.46, 1.16]], tr, s * .05); } if (/boxer|brief|hip/.test(it.type)) line([[-.5, .03], [.5, .03]], tr, s * .1); } }
      if (!sock && !/boxer|brief|hip|cape/.test(it.type)) [-1, 1].forEach(q => line(it.type === 'tank' ? [[q * .35, .1], [q * .42, .36]] : [[q * .42, .09], [q * .49, .45]], sy, 1.4));
      if (it.type === 'coat') { line([[0, .28], [0, 1.86]], sy, 2); line([[-.17, 0], [0, .34], [.17, 0]], sy, 3); [[-.36, 1.1], [.16, 1.1]].forEach(([a1, b1]) => line([[a1, b1], [a1 + .2, b1], [a1 + .2, b1 + .24], [a1, b1 + .24], [a1, b1]], sy, 2)); for (let i = 0; i < 4; i++) { x.fillStyle = '#E3E1DA'; x.beginPath(); x.arc(s * .03, (.5 + i * .3 - (hh + y0) / 2) * s, s * .02, 0, 7); x.fill(); } }
      if (it.pocket && side === 'front') line([[-.3, .86], [.3, .86], [.36, 1.2], [-.36, 1.2], [-.3, .86]], sy, 2.4);
      if (it.type === 'boxer') line([[0, .06], [.05, .4], [0, .6]], sy, 2); } });
    G.add(pillowPair(P, { depth: s * (sock ? .12 : .13), soft: s * (sock ? .2 : .32), wrinkle: Math.min(1.6, s * .012), kind: 'canvas', front: face('front'), back: face('back'), mat: { rep: 4, bump: .15 }, pipe: s * .006, pipeColor: new TH.Color(col).multiplyScalar(.9) }));
    const oy = (hh + y0) / 2 * s;
    if (it.hood) { const h = mesh(new TH.SphereGeometry(s * .27, 40, 30, 0, PI * 2, 0, PI * .72), mat('fabric', col), 0, oy + s * .02, -s * .06); h.scale.set(1, 1.05, .62); G.add(h); const i = mesh(new TH.SphereGeometry(s * .2, 36, 24), phys({ color: 0x8F8D88, roughness: 1 }), 0, oy + s * .02, s * .06); i.scale.set(1, 1.05, .3); G.add(i); [-1, 1].forEach(q => G.add(wire([v3(q * s * .07, oy - s * .06, s * .12), v3(q * s * .08, oy - s * .2, s * .14), v3(q * s * .07, oy - s * .32, s * .14)], s * .008, mat('fabric', '#F2F0EA')))); }
    if (sock) { const g2 = new TH.Group(); [-1, 1].forEach(q => { const b = G.clone(); b.position.set(q * bw * .42 - bw * .05, q * 6, q * 24); g2.add(b); }); return { group: g2, spin: 'sway', tilt: 0 }; }
    return { group: G, spin: it.two ? 'full' : 'sway', tilt: 0 };
  }

  /* ───────── קופסה ───────── bw×bh = הפאה המודפסת, d = עומק. top: רואים אותה מלמעלה (מכסה מודפס) */
  function box(it, art) {
    const TH = T(), G = new TH.Group(), bw = it.bw || it.w, bh = it.bh || it.h, d = it.d, col = it.col || '#F2EEE6', m = it.mat || 'plastic', P = pts(it.shape || 'soft', bw, bh), bv = it.bevel == null ? 2.5 : it.bevel;
    const b = slab(P.map(([x, y]) => [x * (1 - 2 * bv / bw), y * (1 - 2 * bv / bh)]), d - 2 * bv, mat(m, col, bw, bh), { bevel: bv }); G.add(b);
    const map = tex(ink(it.w, it.h, it.base || '#FFFFFF', art(it.w, it.h, 'front'))), pm = phys({ map, roughness: .28, clearcoat: .6, clearcoatRoughness: .15 }), pr = pts(it.ps || 'soft', it.w, it.h);
    const put = (rot, off, x = it.px || 0, y = it.py || 0) => { const g = new TH.Group(), c = capFace(pr, null, pm, off + .3); c.position.x = x; c.position.y = -y; g.add(c); g.rotation.y = rot; G.add(g); };
    put(0, d / 2); if (it.sides) { [PI / 2, -PI / 2, PI].slice(0, it.sides).forEach(r => put(r, r === PI ? d / 2 : bw / 2)); }
    if (it.two) put(PI, d / 2);
    if (it.seam) G.add(tube(resample(P, 120), it.seam[1] || 1.2, mat('leather', it.seam[0]), true, d / 2 - (it.seam[2] || d * .3))), it.seam[3] && G.add(tube(resample(P, 120), it.seam[1] || 1.2, mat('leather', it.seam[0]), true, d / 2 - 1));
    if (it.hd) { const [w, h, c, r] = it.hd; G.add(wire([v3(-w / 2, bh / 2 - 2, 0), v3(-w / 2, bh / 2 + h, 0), v3(w / 2, bh / 2 + h, 0), v3(w / 2, bh / 2 - 2, 0)], r || 5, mat('plastic', c))); }
    if (it.latch) G.add(mesh(new TH.BoxGeometry(26, 10, 16), mat('metal', it.latch), 0, -bh / 2 - 3, d * .15));
    if (it.disp) { const g = new TH.Group(); g.add(mesh(new TH.PlaneGeometry(it.disp[0], it.disp[1]), phys({ color: 0x9DB58A, roughness: .3 }), 0, 0, bw / 2 + .5)); const L = ['12:00', 0, -2, it.disp[1] * .42, '#1D2A1A']; label(g, L, bw / 2 + 1); g.rotation.y = -PI / 2; G.add(g); }
    if (it.lamp) { G.add(mesh(new TH.CylinderGeometry(bw * .42, bw * .46, 14, 48), mat('wood', '#C99A62'), 0, -bh / 2 - 7, 0)); pm.emissive = new TH.Color(0x443a28); pm.emissiveMap = map; pm.emissiveIntensity = .6; }
    if (it.grill) for (let i = -4; i <= 4; i++) G.add(mesh(new TH.CylinderGeometry(1.6, 1.6, 2, 12), mat('plastic', '#444'), i * bw * .09, -bh / 2 + 6, d / 2));
    if (it.pencils) ['#E03131', '#F59F00', '#FFD43B', '#2F9E44', '#1C7ED6', '#7048E8'].forEach((c, i) => { const p = mesh(new TH.CylinderGeometry(4, 4, bh * .85, 6), mat('plastic', c), bw / 2 + 14 + i * 10, 0, 0); G.add(p); const q = mesh(new TH.ConeGeometry(4, 14, 6), mat('wood', '#E8C58F'), bw / 2 + 14 + i * 10, bh * .425 + 7, 0); G.add(q); });
    if (it.cable) G.add(wire([v3(0, -bh / 2, 0), v3(20, -bh / 2 - 30, 0), v3(-20, -bh / 2 - 60, 0), v3(10, -bh / 2 - 100, 0)], 2.2, mat('plastic', it.cable))), [-1, 0, 1].forEach(i => { G.add(wire([v3(10, -bh / 2 - 98, 0), v3(10 + i * 16, -bh / 2 - 112, 0), v3(10 + i * 20, -bh / 2 - 130, 0)], 1.8, mat('plastic', it.cable))); G.add(mesh(new TH.BoxGeometry(9, 16, 5), mat('plastic', it.cable), 10 + i * 20, -bh / 2 - 138, 0)); });
    if (it.arm) { G.add(mesh(new TH.BoxGeometry(it.arm[0], it.arm[1], 8), mat('plastic', '#1D1E21'), 0, -bh / 2 - it.arm[1] / 2, -4)); const f = mesh(new TH.BoxGeometry(it.arm[2], 10, 70), mat('plastic', '#1D1E21'), 0, -bh / 2 - it.arm[1], 0); G.add(f); }
    if (it.usb) G.add(mesh(new TH.BoxGeometry(12, 18, 4.5), mat('metal', STEEL), 0, bh / 2 + 9, 0));
    if (it.coins) G.add(mesh(new TH.BoxGeometry(bw * .3, 3, 6), mat('plastic', '#333'), 0, bh / 2 + .4, 0));
    if (it.bstrap) { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI; p.push(v3(-bw * .5 * Math.cos(a), bh / 2 - 10 + bh * .9 * Math.sin(a), 0)); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), 20, 80), Object.assign(mat('fabric', it.bstrap), { side: TH.DoubleSide }))); }
    if (it.opentop) { G.remove(b); const o = new TH.BoxGeometry(bw, bh, d); G.add(mesh(o, [0, 0, 1, 0, 0, 0].map(q => q ? phys({ transparent: true, opacity: 0, depthWrite: false }) : Object.assign(mat(m, col, bw, bh), { side: TH.DoubleSide }))), wire([v3(-bw / 2, bh / 2, d / 2), v3(bw / 2, bh / 2, d / 2)], 3, mat('fabric', '#FFFFFF')), wire([v3(-bw / 2, bh / 2, -d / 2), v3(bw / 2, bh / 2, -d / 2)], 3, mat('fabric', '#FFFFFF')), wire([v3(-bw / 2, bh / 2, -d / 2), v3(-bw / 2, bh / 2, d / 2)], 3, mat('fabric', '#FFFFFF')), wire([v3(bw / 2, bh / 2, -d / 2), v3(bw / 2, bh / 2, d / 2)], 3, mat('fabric', '#FFFFFF'))); return { group: G, spin: 'full', tilt: it.tilt || .3 }; }
    if (it.top) { G.rotation.x = -.95; G.rotation.z = it.rz || 0; const Q = new TH.Group(); Q.add(G); return { group: Q, spin: 'sway', tilt: 0 }; }
    return { group: G, spin: 'full', tilt: 0 };
  }

  /* ───────── מוצרים עם צורה משלהם ───────── */
  function teddy(it, art) {
    const TH = T(), G = new TH.Group(), s = it.sz, col = it.col, m = mat('plush', col), m2 = mat('plush', it.face || '#F6EBDD'), blk = phys({ color: 0x17130F, roughness: .15, clearcoat: 1 });
    const ball = (r, x, y, z, k = [1, 1, 1], q = m) => { const o = mesh(new TH.SphereGeometry(r * s, 40, 30), q, x * s, y * s, z * s); o.scale.set(...k); G.add(o); return o; };
    ball(.27, 0, .32, 0, [1.06, .96, .95]); ball(.12, 0, .26, .22, [1.1, .85, .8], m2); ball(.032, 0, .3, .32, [1.3, 1, .8], blk); [-1, 1].forEach(q => { ball(.026, q * .1, .37, .235, [1, 1, .7], blk);
      if (it.ears === 'dog') { const e = ball(.1, q * .27, .27, .02, [.55, 1.8, .7], mat('plush', it.ear || col)); e.rotation.z = q * .25; } else ball(it.ears === 'monkey' ? .1 : .09, q * (it.ears === 'monkey' ? .29 : .19), it.ears === 'monkey' ? .33 : .53, 0, [1, 1, .55], it.ears === 'monkey' ? m2 : m);
      const a = ball(.1, q * .3, -.05, .06, [.85, 1.9, .9]); a.rotation.z = q * .55; const l = ball(.12, q * .2, -.42, .2, [.95, .95, 1.6]); l.rotation.y = q * .35; ball(.075, q * .27, -.42, .38, [1, 1, .4], m2); });
    ball(.25, 0, -.18, 0, [1, 1.12, .88]);
    // החולצה: גוף מנופח מעט גדול מהבטן, עם ההדפסה בחזית
    const tee = mat('fabric', '#FCFCFA'), b = mesh(new TH.SphereGeometry(.275 * s, 48, 36, 0, PI * 2, PI * .16, PI * .56), Object.assign(tee, { side: TH.DoubleSide }), 0, -.14 * s, 0); b.scale.set(1, 1.12, .92); G.add(b);
    [-1, 1].forEach(q => { const a = mesh(new TH.CylinderGeometry(.09 * s, .115 * s, .16 * s, 28, 1, true), tee, q * .25 * s, .015 * s, .03 * s); a.rotation.z = q * .75; G.add(a); });
    const R = .279 * s, th = it.w / R, ph = it.h / (R * 1.12), g = new TH.SphereGeometry(R, 40, 30, PI / 2 - th / 2, th, PI / 2 - ph / 2 + .06, ph), p = mesh(g, phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { fabric: 'canvas', weave: .15 })), roughness: .95 }), 0, -.14 * s, 0); p.scale.set(-1, 1.12, .92); p.material.side = TH.BackSide; G.add(p); p.geometry.attributes.uv.array.forEach((v, i, A) => { if (i % 2 === 0) A[i] = 1 - v; }); p.scale.x = 1; p.material.side = TH.FrontSide; p.geometry.attributes.uv.array.forEach((v, i, A) => { if (i % 2 === 0) A[i] = 1 - v; });
    if (it.cord) G.add(wire([v3(0, .56 * s, 0), v3(-8, .75 * s, 0), v3(0, .92 * s, 0), v3(8, .75 * s, 0)], 1.4, mat('fabric', '#D9B24A'), true));
    return { group: G, spin: 'sway', tilt: 0 };
  }
  function globe(it, art) {
    const TH = T(), G = new TH.Group(), r = 45, gl = phys({ color: 0xF2FAFF, roughness: .02, transparent: true, opacity: .26, clearcoat: 1, clearcoatRoughness: .02 });
    G.add(mesh(new TH.SphereGeometry(r, 64, 48), gl)); const pr = pts('soft', it.w * .8, it.h * .8), map = tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))); [false, true].forEach(f => G.add(capFace(pr, null, phys({ map, roughness: .6 }), f ? -.4 : .4, f)));
    for (let i = 0; i < 90; i++) { const a = hash(i, 1) * 7, b = Math.acos(2 * hash(i, 2) - 1), q = r * .9 * Math.cbrt(hash(i, 3)); G.add(mesh(new TH.SphereGeometry(.9, 6, 5), phys({ color: 0xffffff, roughness: .6 }), q * Math.sin(b) * Math.cos(a), q * Math.cos(b), q * Math.sin(b) * Math.sin(a))); }
    G.add(mesh(new TH.CylinderGeometry(34, 42, 24, 64), it.clear ? mat('crystal', '#fff') : mat('gloss', it.col), 0, -r - 4, 0)); return { group: G, spin: 'full', tilt: 0 };
  }
  function umbrella(it, art) {
    const TH = T(), G = new TH.Group(), R = 540, n = 8, map = tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { pp: 4 })), wm = phys({ color: 0xFBFBF9, roughness: .75, side: TH.DoubleSide }), zz = (u, v, a) => { const q = R * u; return [q * Math.sin(a), q * Math.cos(a), 170 * (1 - u * u) - 10 * Math.sin(u * PI) * Math.abs(v)]; };
    for (let k = 0; k < n; k++) { const a0 = (k - .5) / n * PI * 2, P = [], I = [], N = 12; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, a = a0 + j / N * PI * 2 / n, e = 1 - .06 * Math.sin(j / N * PI) * u; const q = zz(u * e, Math.sin(j / N * PI), a); P.push(...q); if (i < N && j < N) { const c = i * (N + 1) + j; I.push(c, c + 1, c + N + 1, c + 1, c + N + 2, c + N + 1); } } const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); G.add(mesh(g, wm));
      G.add(wire([v3(0, 0, 171), v3(...zz(.5, 0, a0)), v3(...zz(1, 0, a0))], 2, phys({ color: 0xD9DADC, roughness: .4 }))); }
    [0, 2, 4, 6].forEach(k => { const a = k / n * PI * 2, g = new TH.PlaneGeometry(it.w, it.h, 10, 10), A = g.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i) + R * .66, q = Math.hypot(x, y), u = q / R; A.setXYZ(i, x, y, 170 * (1 - u * u) + 3); } g.computeVertexNormals(); const o = mesh(g, phys({ map, roughness: .7 })); o.rotation.z = -a; G.add(o); });
    const st = mesh(new TH.CylinderGeometry(6, 6, 780, 20), mat('metal', STEEL), 0, 0, -210); st.rotation.x = PI / 2; G.add(st); G.add(wire([v3(0, 0, -590), v3(0, 0, -690), v3(0, -50, -730), v3(0, -90, -690)], 13, mat('plastic', '#F0F0EE')));
    G.rotation.x = -.5; const Q = new TH.Group(); Q.add(G); return { group: Q, spin: 'sway', tilt: 0 };
  }
  function chair(it, art) {
    const TH = T(), G = new TH.Group(), bl = mat('gloss', '#2C66B8'), or = mat('plastic', '#F2712B'), W2 = 190, seat = mat('fabric', '#22448A');
    [-1, 1].forEach(s => { const x = s * W2; G.add(wire([v3(x, 250, -110), v3(x, -60, -20), v3(x, -250, 150)], 9, bl), wire([v3(x, -20, 150), v3(x, -90, 60), v3(x, -250, -130)], 9, bl), wire([v3(x, 40, 150), v3(x, 48, 20), v3(x, 44, -70)], 12, or), wire([v3(x, 44, 140), v3(x, -20, 150)], 9, bl)); [[-250, 150], [-250, -130]].forEach(([y, z]) => G.add(mesh(new TH.SphereGeometry(14, 20, 14), or, x, y, z))); });
    [[-250, 150], [-250, -130], [250, -110]].forEach(([y, z]) => G.add(wire([v3(-W2, y, z), v3(W2, y, z)], 9, bl)));
    const st = mesh(new TH.BoxGeometry(W2 * 2 - 16, 6, 230), seat, 0, -52, 40); st.rotation.x = .08; G.add(st);
    const b = mesh(new TH.PlaneGeometry(it.w, it.h, 16, 16), phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { fabric: 'canvas' })), roughness: .95, side: TH.DoubleSide }), 0, 100, -62); b.rotation.x = -.29; b.scale.y = .82; G.add(b);
    return { group: G, spin: 'sway', tilt: .05 };
  }
  function neck(it, art) {
    const TH = T(), G = new TH.Group(), P = []; for (let i = 0; i <= 30; i++) { const a = -PI * .36 + i / 30 * PI * 1.72; P.push(v3(92 * Math.cos(a), 88 * Math.sin(a), 0)); }
    const m = mat('fabric', it.col); G.add(wire(P, 48, m)); [P[0], P[30]].forEach(p => G.add(mesh(new TH.SphereGeometry(48, 32, 24), m, p.x, p.y, 0)));
    const g = new TH.PlaneGeometry(it.w, it.h, 50, 16), A = g.attributes.position; for (let i = 0; i < A.count; i++) { const u = A.getX(i) / 92 * .72, f = A.getY(i) / 50, a = PI / 2 - u, R = 92 + 49 * Math.sin(f); A.setXYZ(i, R * Math.cos(a), R * Math.sin(a), 50 * Math.cos(f)); } g.computeVertexNormals(); G.add(mesh(g, phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { fabric: 'canvas' })), roughness: .95, side: TH.DoubleSide })));
    return { group: G, spin: 'sway', tilt: -.35 };
  }
  function kippah(it, art) {
    const TH = T(), G = new TH.Group(), R = 105, a = Math.asin(it.w / 2 / R), g = new TH.SphereGeometry(R, 72, 30, 0, PI * 2, 0, a), A = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < A.count; i++) U.setXY(i, .5 + A.getX(i) / it.w, .5 - A.getZ(i) / it.w);
    G.add(mesh(g, phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))), roughness: .45, side: TH.FrontSide })), mesh(g, phys({ color: 0xF3F1EC, roughness: .6, side: TH.BackSide }))); const r = mesh(new TH.TorusGeometry(it.w / 2, 1.8, 10, 90), mat('fabric', '#F4F2EC'), 0, R * Math.cos(a), 0); r.rotation.x = PI / 2; G.add(r);
    G.rotation.x = .75; const Q = new TH.Group(); Q.add(G); return { group: Q, spin: 'sway', tilt: 0 };
  }
  function cap(it, art) { // כובע תינוק: כיפה עם שפה מקופלת
    const TH = T(), G = new TH.Group(), R = 90, c = ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { fabric: 'canvas', weave: .15 }), g = new TH.SphereGeometry(R, 60, 40, 0, PI * 2, 0, PI * .6); G.add(mesh(g, mat('fabric', '#FBFBF9')));
    const p = new TH.PlaneGeometry(it.w, it.h, 30, 30), A = p.attributes.position; for (let i = 0; i < A.count; i++) { const a = A.getX(i) / (R + 1), b = A.getY(i) / (R + 1) + .32; A.setXYZ(i, (R + 1) * Math.sin(a) * Math.cos(b), (R + 1) * Math.sin(b), (R + 1) * Math.cos(a) * Math.cos(b)); } p.computeVertexNormals(); G.add(mesh(p, phys({ map: tex(c), roughness: .95 })));
    const r = mesh(new TH.TorusGeometry(R * .96, 9, 14, 80), mat('fabric', '#F1EFE9'), 0, -R * .3, 0); r.rotation.x = PI / 2; r.scale.z = 1.8; G.add(r); return { group: G, spin: 'sway', tilt: .1 };
  }
  function spin(it, art) { // שבשבת מתכת: טבעות סביב התמונה, מסובבות מעט
    const TH = T(), G = new TH.Group(), n = 5, w = it.w, map = tex(ink(w, w, '#FFFFFF', art(w, w, 'front'))), sh = it.ps === 'circle' ? 'circle' : 'rect';
    const uv = g => { const A = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < A.count; i++) U.setXY(i, .5 + A.getX(i) / w, .5 + A.getY(i) / w); return g; }, m = phys({ map, roughness: .3, clearcoat: .6, side: TH.DoubleSide });
    G.add(mesh(uv(new TH.ShapeGeometry(shapeOf(pts(sh, w * .52, w * .52)), 40)), m));
    for (let i = 0; i < n; i++) { const a = w * (.55 + i * .09), s = shapeOf(pts(sh, a + w * .078, a + w * .078)), h = new TH.Path(); pts(sh, a, a).forEach((q, j) => j ? h.lineTo(q[0], -q[1]) : h.moveTo(q[0], -q[1])); h.closePath(); s.holes.push(h); const o = mesh(uv(new TH.ShapeGeometry(s, 40)), m); o.rotation.y = .16 * (i + 1); G.add(o); }
    G.add(wire([v3(0, w * .5, 0), v3(0, w * .5 + 40, 0)], 1.2, mat('metal', STEEL)), mesh(new TH.TorusGeometry(9, 1.4, 8, 28), mat('metal', STEEL), 0, w * .5 + 48, 0)); return { group: G, spin: 'full', tilt: 0 };
  }
  function sash(it, art) { // סרט הכתרה: לולאה אלכסונית, ההדפסה על החלק הקדמי
    const TH = T(), G = new TH.Group(), hw = it.h / 2, m = phys({ color: 0xFBFBF9, roughness: .4, side: TH.DoubleSide }), map = tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front')));
    const strip = (x0, x1, f, mt, uv) => { const n = 60, P = [], I = [], U = []; for (let i = 0; i <= n; i++) { const u = x0 + (x1 - x0) * i / n; [1, -1].forEach(s => { P.push(u, s * hw + 0, f(u)); U.push(i / n, s > 0 ? 1 : 0); }); if (i < n) { const c = i * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } } const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new TH.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); void uv; return new TH.Mesh(g, mt); };
    const L = 330, F = u => 95 * Math.sqrt(Math.max(0, 1 - (u / L) * (u / L))); G.add(strip(-L, L, F, m), strip(-L, L, u => -F(u), m), strip(-it.w / 2, it.w / 2, u => F(u) + 1, phys({ map, roughness: .4 })));
    G.rotation.z = -.75; const Q = new TH.Group(); Q.add(G); return { group: Q, spin: 'sway', tilt: 0 };
  }
  function leash(it, art) {
    const TH = T(), G = new TH.Group(), r = it.w / 2 + 9, bk = mat('plastic', '#1B1C1F'); const b = mesh(new TH.CylinderGeometry(r, r, 24, 72), bk); b.rotation.x = PI / 2; G.add(b); G.add(tube(roundRectPts(r * 1.5, r * 1.3, r * .5, 10).map(([x, y]) => [x + r * .1, y - r * 1.25]), 11, bk));
    [false, true].forEach(f => G.add(capFace(ellipsePts(it.w / 2, it.w / 2), null, phys({ map: tex(ink(it.w, it.w, '#FFFFFF', art(it.w, it.w, 'front'))), roughness: .25, clearcoat: .8 }), f ? -12.4 : 12.4, f)));
    G.add(wire([v3(-r * .7, -r * .6, 0), v3(-r * 1.5, -r * 1.1, 0), v3(-r * 1.3, -r * 1.7, 0), v3(-r * 2, -r * 2, 0)], 2.6, mat('fabric', '#2A2B2E'))); G.add(mesh(new TH.TorusGeometry(8, 2, 8, 24), mat('metal', STEEL), -r * 2.05, -r * 2.08, 0)); return { group: G, spin: 'full', tilt: 0 };
  }

  Object.assign(S3.BUILD, { 'g-plate': plate, 'g-turn': turn, 'g-bag': bag, 'g-soft': soft, 'g-cloth': cloth, 'g-wear': wear, 'g-box': box, 'g-teddy': teddy, 'g-globe': globe, 'g-umbrella': umbrella, 'g-chair': chair, 'g-neck': neck, 'g-kippah': kippah, 'g-cap': cap, 'g-spin': spin, 'g-sash': sash, 'g-leash': leash });
  /* צבע נבחר: הדריסות של הצבע (col / inner / …) מתמזגות למוצר לפני הבנייה */
  Object.keys(S3.BUILD).filter(k => /^g-/.test(k)).forEach(k => { const f = S3.BUILD[k]; S3.BUILD[k] = (it, art, opt, id) => { const v = it.colors && (it.colors[opt && opt.color] || it.colors[Object.keys(it.colors)[0]]); const res = f(v ? Object.assign({}, it, v) : it, art, opt, id); res.group.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { const see = m.transparent && m.opacity < .6, metal = m.metalness > .3; m.userData.env = metal ? .85 : see ? 1 : .22; if (see || m.userData.lin) return; m.userData.lin = true; m.color.convertSRGBToLinear(); if (!metal && lum(m.color) > .85) m.color.multiplyScalar(.93); }); }); return res; }; }); // השתקפות חלשה לחומרים לא־מתכתיים: שחור נשאר שחור והצבעים לא נשטפים. הצבעים נכתבו כצבעי מסך, והציור עובד בלינארי — בלי ההמרה אדום יוצא ורוד
  C.items.forEach(i => { S3.ITEMS[i.id] = Object.assign({ name: i.name, w: i.w, h: i.h, two: i.two }, i.k); });
})(window);
