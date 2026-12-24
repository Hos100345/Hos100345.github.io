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
  const { earHandle, cv, tex, faceCanvas, fabricize, bumpTex, woodTex, pillowPair, slab, capFace, shapeOf, tube, resample, ribbon, roundRectPts, ellipsePts, noise, hash, clamp, pathOf, ppFor } = S3.kit;
  const PI = Math.PI, T = () => W.THREE;
  const pts = (s, w, h) => C.pts(s, w, h).map(([x, y]) => [x - w / 2, y - h / 2]);
  const phys = o => new (T().MeshPhysicalMaterial)(o);
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new (T().Mesh)(g, m); o.position.set(x, y, z); return o; };
  const lum = c => { const k = new (T().Color)(c); return .3 * k.r + .59 * k.g + .11 * k.b; };
  const STEEL = '#C9CDD3';
  /* מרקם עץ טבעי: סיבים ארוכים וגליים וכמה "עיניים", בלי פסים חדים */
  const _w2 = {}; function wood2(col) {
    if (_w2[col]) return _w2[col]; const S = 768, c = cv(S, S), x = c.getContext('2d'), k = new (T().Color)(col), d = x.createImageData(S, S), D = d.data;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S, v = j / S, w = v * 9 + .55 * Math.sin(u * PI * 2 + 1) + .5 * Math.sin(v * PI * 2 + u * PI * 2) + .9 * Math.exp(-((u - .62) * (u - .62) * 26 + (v - .36) * (v - .36) * 190)), g = .5 + .5 * Math.sin(w * 6.3), f = noise(u * 7, v * 240) * .5 + noise(u * 3 + 5, v * 90) * .5, q = .93 + .1 * g * g + .09 * f, a = (j * S + i) * 4; D[a] = clamp(k.r * 255 * q, 0, 255); D[a + 1] = clamp(k.g * 255 * q * (.985 + .015 * g), 0, 255); D[a + 2] = clamp(k.b * 255 * q * (.96 + .04 * g), 0, 255); D[a + 3] = 255; }
    x.putImageData(d, 0, 0); const t = tex(c); t.wrapS = t.wrapT = T().RepeatWrapping; return (_w2[col] = t); }
  const pin = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  /* חומר לפי שם: kind קובע ברק ומרקם, col את הצבע */
  function mat(kind, col, w = 100, h = 100) {
    const c = new (T().Color)(col);
    if (kind === 'wood' && lum(col) > .9) kind = 'paint';
    if (kind === 'wood') return phys({ color: 0xffffff, map: wood2(col), roughness: .62, clearcoat: .15 });
    if (kind === 'chrome') return phys({ color: c, roughness: .2, metalness: .9 });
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
  /* אותיות חתוכות מעץ: שכבות דקות לכל העובי, כך שרואים את הצד. [טקסט, x, y, גודל, צבע, צבע הצד, מסגרת] */
  function letters(G, [s, x0, y0, size, col, side, out], t) {
    const pp = 5, f = '900 ' + size + 'px Rubik, Heebo, Arial Black, Arial, sans-serif', m = cv(8, 8).getContext('2d'); m.font = f; const o = out || 0, w = m.measureText(s).width + size * .2 + 2 * o, h = size * 1.3 + 2 * o;
    const mk = (c1, lw) => { const c = cv(w * pp, h * pp), x = c.getContext('2d'); x.scale(pp, pp); x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.direction = /[א-ת]/.test(s) ? 'rtl' : 'ltr'; x.fillStyle = x.strokeStyle = c1; if (lw) { x.lineWidth = lw; x.strokeText(s, w / 2, h / 2 + size * .05); } x.fillText(s, w / 2, h / 2 + size * .05); return tex(c); };
    const n = Math.max(6, Math.round(t / .7)), sd = phys({ map: mk(side, 2 * o + size * .03), alphaTest: .5, transparent: false, roughness: .8, side: T().DoubleSide }), fr = phys({ map: mk(o ? '#FBFAF6' : col, 2 * o + size * .03), alphaTest: .5, roughness: .35, clearcoat: .4 }), g = new (T().PlaneGeometry)(w, h);
    for (let i = 0; i < n; i++) G.add(mesh(g, sd, x0, -y0, -t / 2 + i * t / n)); G.add(mesh(g, fr, x0, -y0, t / 2)); if (o) G.add(mesh(g, phys({ map: mk(col, size * .03), alphaTest: .5, roughness: .3, clearcoat: .5 }), x0, -y0, t / 2 + .5));
  }
  const cover = (art, w0, h0) => (w, h, side) => { const a = art(w0, h0, side); if (!a) return a; const c = cv(700, 700 * h / w), s = Math.max(c.width / w0, c.height / h0); c.getContext('2d').drawImage(a, (c.width - w0 * s) / 2, (c.height - h0 * s) / 2, w0 * s, h0 * s); return c; };
  /* שעון: מחוגים + סימני שעות */
  function clock(G, [x, y, r, col], z) {
    const m = phys({ color: new (T().Color)(col || '#111'), roughness: .5 }), TH = T();
    const num = r > 70; if (num) [['12', 0, -1], ['3', 1, 0], ['6', 0, 1], ['9', -1, 0]].forEach(([s, a, b]) => label(G, [s, x + a * r * .84, y + b * r * .82, r * .2, col || '#111', 600], z + .3));
    for (let i = 0; i < 12; i++) { if (num && !(i % 3)) continue; const a = i / 12 * PI * 2, b = mesh(new TH.BoxGeometry(r * .035, r * (i % 3 ? .08 : .15), .8), m, x + Math.sin(a) * r * .86, -y + Math.cos(a) * r * .86, z + .6); b.rotation.z = -a; G.add(b); }
    [[.5, .055, -1.02], [.74, .035, 1.05]].forEach(([l, w, a], i) => { const g = new TH.BoxGeometry(r * w, r * l, 1); g.translate(0, r * l * .42, 0); const b = mesh(g, m, x, -y, z + 1.6 + i); b.rotation.z = -a; G.add(b); });
    const p = mesh(new TH.CylinderGeometry(r * .06, r * .06, 4, 24), m, x, -y, z + 2.5); p.rotation.x = PI / 2; G.add(p);
  }

  /* ───────── לוח ───────── */
  function plate(it, art) {
    if (it.wings) { const g = new (T().Group)(); it.wings.forEach(([x, z, ry, w, h]) => { const p = plate(Object.assign({}, it, { wings: null, at: null, w, h, bw: w + 3, bh: h + 3, st: null }), cover(art, it.w, it.h)).group; p.position.set(x, 0, z); p.rotation.y = ry; g.add(p); }); return { group: g, spin: 'sway', tilt: it.tilt || 0 }; }
    if (it.bend) { // לוח דק וקעור על בסיס כהה
      const TH = T(), g = new TH.Group(), w = it.w, h = it.h, k = it.bend, geo = new TH.PlaneGeometry(w, h, 60, 1), A = geo.attributes.position, zz = x => k * Math.pow(2 * x / w, 2); for (let i = 0; i < A.count; i++) A.setZ(i, zz(A.getX(i))); geo.computeVertexNormals();
      g.add(mesh(geo, phys({ map: tex(ink(w, h, '#FFFFFF', art(w, h, 'front'))), roughness: .2, clearcoat: .8, side: TH.FrontSide })), mesh(geo, phys({ color: 0xF1F1EE, roughness: .4, side: TH.BackSide }))); if (it.lampb) { g.children.forEach(o => { if (o.material.map) { o.material.emissive = new TH.Color(0x5a4a30); o.material.emissiveMap = o.material.map; } }); const s = mat('metal', '#C9CDD3'); g.add(wire([v3(-w / 2, -h / 2, k), v3(-w / 4, -h / 2, k * .25), v3(0, -h / 2, 0), v3(w / 4, -h / 2, k * .25), v3(w / 2, -h / 2, k)], 2.2, s), wire([v3(-w / 2, h / 2, k), v3(-w / 4, h / 2, k * .25), v3(0, h / 2, 0), v3(w / 4, h / 2, k * .25), v3(w / 2, h / 2, k)], 2.2, s), mesh(new TH.BoxGeometry(w * .42, 5, 34), s, 0, -h / 2 - 2, -20), mesh(new TH.BoxGeometry(34, 44, 26), mat('plastic', '#F4F3EF'), 0, -h / 2 - 24, -24), mesh(new TH.SphereGeometry(13, 24, 18), new TH.MeshBasicMaterial({ color: 0xFFE9B0 }), 0, -h / 2 + 26, -26)); [-1, 1].forEach(q => { const c = mesh(new TH.CylinderGeometry(2.2, 2.2, 18, 14), s, q * 9, -h / 2 - 26, -46); c.rotation.x = PI / 2; g.add(c); }); return { group: g, spin: 'sway', tilt: .05 }; }
      const S = new TH.Shape(), N = 40; for (let i = 0; i <= N; i++) { const x = -w / 2 - 5 + (w + 10) * i / N; i ? S.lineTo(x, -zz(x) - 14) : S.moveTo(x, -zz(x) - 14); } S.lineTo(w / 2 + 5, 22); S.lineTo(-w / 2 - 5, 22);
      const b = new TH.ExtrudeGeometry(S, { depth: 18, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 }), o = mesh(b, mat('wood', '#3A2318'), 0, -h / 2 - 16, 0); o.rotation.x = -PI / 2; g.add(o); return { group: g, spin: 'sway', tilt: .06 }; }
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
      if (it.orn) { const om = mat(lum(col) < .75 ? 'metal' : 'plastic', col), hi = mat(lum(col) < .75 ? 'metal' : 'plastic', new TH.Color(col).lerp(new TH.Color('#FFFFFF'), .35).getStyle()), mm = (bw - w) / 2; [[.12, 1.5, hi], [.72, 1.1, om], [.92, 1.6, hi]].forEach(([u, r, q]) => body.add(tube(resample(pts('rect', bw - 2 * u * mm, bh - 2 * u * mm), 120), r, q, true, t / 2 - .3))); // פיתוח: שרשרת עלים בין שני פסים
        const L = 2 * (bw + bh) - 8 * mm * .42, n = Math.round(L / 7.5 / 2) * 2, R2 = resample(pts('rect', bw - .84 * mm, bh - .84 * mm), n), g1 = new TH.SphereGeometry(1, 10, 7), I1 = new TH.InstancedMesh(g1, om, n * 2), ob = new TH.Object3D(); R2.forEach(([x, y], i) => { const v = Math.abs(Math.abs(x) - (bw / 2 - .42 * mm)) < 1; [-1, 1].forEach((s, j) => { ob.position.set(x + (v ? s * mm * .13 : 0), -y + (v ? 0 : s * mm * .13), t / 2); ob.rotation.set(0, 0, (v ? PI / 2 : 0) + s * (i % 2 ? .6 : -.6)); ob.scale.set(4.4, 1.9 * (i % 2 ? 1 : 1.25), 1.5); ob.updateMatrix(); I1.setMatrixAt(i * 2 + j, ob.matrix); }); }); body.add(I1); }
      if (it.vint) { const q = [], R = resample(P, 420), R2 = resample(pts('rect', w, h), 420); [[R, -1], [R2, 1]].forEach(([Q, k]) => Q.forEach(([x, y], i) => { if (hash(i, k + 4) > .42) return; const n = Q[(i + 1) % Q.length], z = t / 2 + .25; for (let j = 0; j < 3; j++) q.push(x * (1 + k * .004 * j), -y * (1 + k * .004 * j), z, n[0] * (1 + k * .004 * j), -n[1] * (1 + k * .004 * j), z); })); const lg = new TH.BufferGeometry(); lg.setAttribute('position', new TH.Float32BufferAttribute(q, 3)); body.add(new TH.LineSegments(lg, new TH.LineBasicMaterial({ color: 0x5A4632 }))); }
      if (it.coins) body.add(mesh(new TH.BoxGeometry(bw * .3, 1, 5), mat('plastic', '#2A2622'), 0, bh / 2 + .3, 0));
      face('front', Math.max(-t / 2 + .9, t / 2 - (it.deep || 5)));
    } else if (see) {
      const b = slab(P, t, mat(m, col), { bevel: it.bevel == null ? (m === 'crystal' ? 3 : 1.2) : it.bevel }); if (m === 'glass') b.material = [phys({ color: 0xE8F4F0, roughness: .02, transparent: true, opacity: .16, clearcoat: 1 }), phys({ color: 0x5FA594, roughness: .1, transparent: true, opacity: .85, clearcoat: 1 })]; body.add(b);
      if (it.mirror) body.add(capFace(P, null, phys({ color: 0xBFC9D0, metalness: .95, roughness: .08 }), -t / 2 - .4));
      face('front', t / 2 + (it.bevel == null ? (m === 'crystal' ? 3 : 1.2) : it.bevel) + .2);
    } else {
      const stone = m === 'stone', bv = stone ? 2.5 : it.bevel || 0, Q = stone ? P.map(([x, y], i) => { const k = 1 + .03 * noise(i * .7, 3) + .02 * (hash(i, 9) - .5); return [x * k, y * k]; }) : P;
      if (!it.nob) body.add(slab(Q, t, m === 'wood' ? mat('wood', it.edge || col) : mat(m, it.edge || col, bw, bh), { bevel: bv }));
      if (stone) body.add(capFace(Q.map(([x, y]) => [x * .975, y * .975]), null, phys({ color: 0xF5F4F0, roughness: .25, clearcoat: .5 }), t / 2 + bv + .08));
      else if (it.deco) { const c = cv(900, 900 * bh / bw), x = c.getContext('2d'), F = ['#E8672C', '#F2B632', '#C92F3C', '#FFFFFF', '#4E9A57']; x.fillStyle = col; x.fillRect(0, 0, 900, 900); for (let i = 0; i < 70; i++) { const X = hash(i, 1) * 900, Y = hash(2, i) * c.height, r = 22 + hash(i, 5) * 34; x.fillStyle = F[i % 5]; for (let k = 0; k < 8; k++) { x.beginPath(); x.arc(X + r * .62 * Math.cos(k * PI / 4), Y + r * .62 * Math.sin(k * PI / 4), r * .38, 0, 7); x.fill(); } x.fillStyle = F[(i + 2) % 5]; x.beginPath(); x.arc(X, Y, r * .42, 0, 7); x.fill(); } body.add(capFace(Q, null, phys({ map: tex(c), roughness: .25, clearcoat: .8 }), t / 2 + bv + .05)); }
      else if (!it.nob) if (bw !== w || bh !== h || bs !== ps || at.length > 1 || at[0][0] || at[0][1]) body.add(capFace(Q, null, mat(m, col, bw, bh), t / 2 + bv + .05));
      const zg = Math.max(.4, bw / 700); if (it.bord) { const b = it.bord, c = capFace(pts(bs, bw - 2 * b, bh - 2 * b), null, mat('fabric', '#F7F5EF', bw, bh), t / 2 + bv + zg); body.add(capFace(P, null, mat('fabric', '#1C1C1E'), t / 2 + bv + zg / 2), c); }
      face('front', t / 2 + bv + (it.up || (it.bord ? zg * 1.5 : .15)));
      if (it.up) at.forEach(([x, y, q]) => { const s = slab(q ? pts(q[2] || ps, q[0], q[1]) : pr, it.up, mat('metal', '#DADDE0')); s.position.set(x, -y, t / 2 + bv + it.up / 2 - .1); body.add(s); });
      if (it.nob) at.forEach(([x, y]) => { const s = slab(pts(ps, w + 7, h + 7), t, mat('wood', '#FBFAF6')); s.position.set(x, -y, -.1); body.add(s); }); else if (it.two) face('back', -t / 2 - bv - .15, true); else body.add(capFace(Q, null, m === 'wood' && !it.back ? mat('wood', it.edge || '#D9C6A5') : mat(m === 'wood' ? 'plastic' : m, it.back || it.edge || col, bw, bh), -t / 2 - bv - .05, true));
    }
    if (it.grip) { const [gw, gh] = it.grip, y = -(it.py || 0), s = slab(pts('pill', gw - 2, gh - 2), 5, mat('gloss', '#FBFBF9'), { bevel: 1.6 }); s.position.y = y; body.add(s); body.children.forEach(o => { if (o !== s && o.geometry.type === 'ShapeGeometry') { const f = Math.sign(o.position.z); if (o.material.map) o.position.z = f * 4.3; } }); }
    const zf = t / 2 + (it.frame ? 0 : m === 'stone' ? 2.5 : see ? 1.2 : it.bevel || 0) + .4;
    if (it.rim) body.add(tube(resample(P, 160), it.rim[1], mat(it.rim[2] || 'fabric', it.rim[0]), true, 0));
    if (it.stitch) { const s = pts(bs, bw - 8, bh - 8), q = resample(s, Math.round((bw + bh) / 3.2)); q.forEach((a, i) => { if (i % 2) return; const b = q[(i + 1) % q.length], o = mesh(new TH.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]), .5, .3), phys({ color: new TH.Color(it.stitch), roughness: .9 }), (a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, zf); o.rotation.z = -Math.atan2(b[1] - a[1], b[0] - a[0]); body.add(o); }); }
    (it.cut || []).forEach(L => letters(body, L, t)); if (it.holes) resample(pts(bs, bw - 15, bh - 16), it.holes).forEach(([x, y]) => body.add(mesh(new TH.CircleGeometry(2.1, 20), phys({ color: 0x3B3833, roughness: 1 }), x, -y, zf - .1)));
    if (it.top2) { const h2 = slab(pts('heart', bw * .34, bh * .34), t, mat('gloss', col)); h2.position.set(0, bh * .62, 0); G.add(h2); G.add(wire([v3(0, bh / 2 - bh * .14, 0), v3(0, bh * .5, 0)], 1.4, mat('metal', STEEL))); }
    (it.txt || []).forEach(L => label(body, L, zf)); (it.clk || []).forEach(k => clock(body, k, (see ? t / 2 + .5 : zf) + (k[4] ? it.up || 0 : 0)));
    if (it.mir) { const [x, y, a, b, q] = it.mir, m1 = capFace(pts(q, a, b), null, phys({ color: 0xA9B8C2, metalness: .5, roughness: .08 }), zf); m1.position.set(x, -y, zf); body.add(m1); }
    if (it.board) { const [x, y, a, b] = it.board; body.add(mesh(new TH.BoxGeometry(a, b, 2), phys({ color: 0xFDFDFD, roughness: .12, clearcoat: 1 }), x, -y, zf)); const px = bw / 2 - 16; body.add(mesh(new TH.CylinderGeometry(7, 7, 110, 20), mat('plastic', '#F4F4F2'), px, 40, zf + 8), mesh(new TH.CylinderGeometry(7.4, 7.4, 34, 20), mat('plastic', '#2E8B57'), px, 104, zf + 8), mesh(new TH.BoxGeometry(22, 12, 16), mat('metal', STEEL), px, 40, zf + 4)); }
    if (it.wrist) { const o = mesh(new TH.CylinderGeometry(24, 24, bw - 46, 32), mat('fabric', it.wrist), 0, -bh / 2 + 34, 0); o.rotation.z = PI / 2; o.scale.z = .62; body.add(o); [-1, 1].forEach(s => { const e = mesh(new TH.SphereGeometry(24, 28, 20), mat('fabric', it.wrist), s * (bw / 2 - 23), -bh / 2 + 34, 0); e.scale.z = .62; body.add(e); }); }
    if (it.jig) { const m1 = mat('plastic', '#6E655A'), n = 5, z = zf + it.up, clip = (x, y) => { const u = x / (w * .5), v = -y / (h * .5) + .12; return Math.pow(u * u + v * v * 1.0 - .72, 3) - u * u * v * v * v * -1 * -1 < 0 && Math.abs(u) < .95; }; for (let i = 1; i < n; i++) [0, 1].forEach(ax => { let run = []; const flush = () => { if (run.length > 3) body.add(wire(run, .5, m1)); run = []; }; for (let k = 0; k <= 80; k++) { const a = (k / 80 - .5), b = i / n - .5 + .035 * Math.sin(k / 80 * PI * 2 * n), x = (ax ? b : a) * w, y = (ax ? a : b) * h; if (clip(x, y)) run.push(v3(x, y, z)); else flush(); } flush(); }); }
    if (it.pop) [[17, 6], [12, 12], [17, 18]].forEach(([r, z]) => { const o = mesh(new TH.CylinderGeometry(r, r * .8, 6, 40), mat('plastic', '#26262A'), 0, 0, -z - 1); o.rotation.x = PI / 2; body.add(o); });
    if (it.pclip) { const y = bh / 2, bk = mat('plastic', '#1C1C1E'), s = mat('metal', '#D5D8DC'); body.add(mesh(new TH.BoxGeometry(bw + 3, 9, 7), s, 0, y + 1, 0), mesh(slab(pts('round', 21, 30), 5, bk).geometry, bk, 0, y + 20, 1), mesh(slab(pts('round', 15, 20), 3, s).geometry, s, 0, y + 24, 5)); body.add(wire([v3(-5, -y, 0), v3(-9, -y - 16, 0), v3(0, -y - 28, 0), v3(9, -y - 16, 0), v3(5, -y, 0)], 1.5, mat('fabric', '#F1EFE9'))); }
    if (it.ucut) { const p = [], r = w * .2, y = h / 2 - 8; p.push(v3(-r, y, zf)); for (let i = 0; i <= 16; i++) { const a = PI + i / 16 * PI; p.push(v3(r * Math.cos(a), y - h * .3 + r * Math.sin(a), zf)); } p.push(v3(r, y, zf)); body.add(wire(p, .55, mat('plastic', '#5A5D62'))); }
    if (it.usbp) G.add(mesh(new TH.BoxGeometry(12, 15, 4.5), mat('metal', STEEL), 0, -bh / 2 - 7, 0));
    if (it.paddle) { const L = it.paddle, m = mat('plastic', '#EFEDE8'), s = slab(pts('dog', 20, L), 5, m, { bevel: 1 }), k = mesh(new TH.CylinderGeometry(17, 17, 8, 40), m, 0, -bh / 2 + 6, 0); k.rotation.x = PI / 2; s.position.y = -bh / 2 + 14 - L / 2; G.add(s, k); const d = mesh(new TH.CircleGeometry(4, 24), mat('plastic', '#8C8F94'), 0, -bh / 2 + 14 - L + 14, 4.2); G.add(d); }
    if (it.key) { const s = mat('metal', '#8C8983'), k = new TH.Group(), x0 = it.shackle, y0 = bh / 2 + it.shackle * .8; for (let i = 0; i <= 12; i++) { const u = i / 12; k.add(mesh(new TH.SphereGeometry(1.2, 10, 8), s, x0 + 2 + u * 24, y0 + 4 - 16 * Math.sin(u * PI) * .5 - u * 4, 0)); } k.add(tube(pts('heart', 14, 13).map(([x, y]) => [x + x0 + 30, y - y0 + 6]), 1.5, s), mesh(new TH.CylinderGeometry(1.4, 1.4, 26, 12), s, x0 + 30, y0 - 25, 0), mesh(new TH.BoxGeometry(6, 6, 1.6), s, x0 + 33, y0 - 34, 0)); G.add(k); }
    if (it.shackle) { const r = it.shackle, y = bh / 2 - 4; G.add(wire([v3(-r, y - 6, 0), v3(-r, y + r * 1.5, 0), v3(-r * .75, y + r * 2.35, 0), v3(0, y + r * 2.7, 0), v3(r * .75, y + r * 2.35, 0), v3(r, y + r * 1.5, 0), v3(r, y - 6, 0)], 2.7, mat('metal', '#D5D8DC'))); }
    (it.dots || []).forEach(([x, y, r, c, d]) => { const o = mesh(new TH.CylinderGeometry(r, r, d || 4, 28), mat(c === 'metal' ? 'metal' : 'plastic', c === 'metal' ? STEEL : c), x, -y, zf + (d || 4) / 2 - 1); o.rotation.x = PI / 2; body.add(o); });
    // מעמדים ותלייה
    const st = it.st, B = -bh / 2;
    if (st === 'nickel') { const r = mesh(new TH.CylinderGeometry(4.5, 4.5, bh * .5, 24), mat('metal', '#D8DBDF'), bw * .3, B + bh * .12, -t / 2 - bh * .2); r.rotation.x = 1.15; G.add(r); }
    if (st === 'easel') { const l = mesh(new TH.BoxGeometry(bw * .3, bh * .72, 3), mat(m === 'wood' ? 'wood' : 'plastic', it.back || '#4A3B2E'), 0, B + bh * .36, -t / 2 - bh * .15); l.rotation.x = .4; G.add(l); }
    if (st === 'feet') [-1, 1].forEach(s => { const f = mesh(new TH.BoxGeometry(12, 26, 60), mat('plastic', '#1C1D20'), s * bw * .28, B + 2, -8); G.add(f); });
    if (st === 'slot') G.add(mesh(new TH.CylinderGeometry(26, 26, 18, 48), mat('gloss', '#2A2220'), 0, B - 5, 0));
    if (st === 'ped') { const s = mat('metal', '#D5D8DC'); G.add(mesh(new TH.CylinderGeometry(8, 11, 40, 28), s, 0, B - 14, 0), mesh(new TH.CylinderGeometry(20, 26, 10, 40), s, 0, B - 36, 0), mesh(new TH.BoxGeometry(84, 16, 84), s, 0, B - 48, 0)); }
    if (st === 'base') G.add(mesh(new TH.BoxGeometry(Math.min(bw * .8, 150), 20, Math.max(46, t * 2.6)), mat('crystal', '#fff'), 0, B - 9, 0));
    if (st === 'pegs') [-1, 1].forEach(s => { const p = mesh(new TH.CylinderGeometry(4, 4, 60, 20), mat('metal', '#E1E4E7'), s * (bw / 2 - 16), B + 18, -28); p.rotation.x = PI / 2 - .25; G.add(p); });
    if (st === 'wood') [-1, 1].forEach(s => { const a = mesh(new TH.BoxGeometry(9, bh * 1.5, 7), mat('wood', '#D9B27C'), s * bw * .2, bh * .1, -14); a.rotation.z = -s * .16; G.add(a); }), G.add(mesh(new TH.BoxGeometry(bw * 1.02, 8, 24), mat('wood', '#D9B27C'), 0, B - 4, 0)), G.add(mesh(new TH.BoxGeometry(bw * .5, 10, 12), mat('wood', '#D9B27C'), 0, bh * .62, -10)), G.add((() => { const l = mesh(new TH.BoxGeometry(8, bh * 1.4, 6), mat('wood', '#CFA56C'), 0, bh * .02, -bh * .28); l.rotation.x = .38; return l; })());
    if (st === 'scroll' || st === 'curl') { const s = mat('metal', '#A9A59C'), cl = (y, k, r) => { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI * 1.8, q = r * (1 - i / 40); p.push(v3(0, y + k * (q * Math.sin(a)), -r + q * Math.cos(a) + r * .0)); } const g = wire(p, 1.6, s); return g; }; [[bh / 2, 1], [B, -1]].forEach(([y, k]) => { const c = mesh(new TH.CylinderGeometry(13, 13, bw, 40, 1, true, 0, PI * 1.7), phys({ color: 0xB8B4AA, metalness: .8, roughness: .3, side: TH.DoubleSide }), 0, y + k * 4, -12); c.rotation.z = PI / 2; G.add(c); }); void cl; }
    if (st === 'iron') [1, -1].forEach(k => { const s = mat('metal', '#B9BCC0'); const u = Math.min(1.2, bw / 150), y0 = bh / 2 - 2; [-1, 1].forEach(q => { const p = [v3(q * 5 * u, k * y0, 0), v3(q * 4 * u, k * (y0 + 14 * u), 0)]; for (let i = 0; i <= 44; i++) { const a = PI - i / 44 * PI * 3.1, r = 21 * u * (1 - i / 58); p.push(v3(q * (25 * u + r * Math.cos(a)), k * (y0 + 32 * u + r * Math.sin(a)), 0)); } G.add(wire(p, 2.6 * u, s)); const l = []; for (let i = 0; i <= 24; i++) { const a = -PI * .42 + i / 24 * PI * .92; l.push(v3(q * 15 * u * Math.cos(a), k * (y0 + 68 * u + 17 * u * Math.sin(a)), 0)); } G.add(wire([v3(q * 14 * u, k * (y0 + 51 * u), 0)].concat(l), 2.4 * u, s)); }); });
    if (it.ring) { const s = mat('metal', '#D5D8DC'), r = it.ring, y = bh / 2 + r * .7 - (it.ry || 0), o = mesh(new TH.TorusGeometry(r, r * .1, 10, 40), s, it.rx || 0, y, 0); o.rotation.y = .5; G.add(o); for (let i = 0; i < (it.links == null ? 3 : it.links); i++) { const l = mesh(new TH.TorusGeometry(r * .3, r * .09, 8, 20), s, it.rx || 0, y + r * (1.2 + i * .5), 0); l.rotation.y = i % 2 ? 0 : PI / 2; G.add(l); } }
    if (it.chain) { const s = mat('metal', '#C2C6CB'), n = 46, R = it.chain; for (let i = 0; i < n; i++) { const a = -PI / 2 + (i + .5) / n * PI * 2, x = R * .55 * Math.cos(a) * (1 + .15 * Math.sin(a)), y = bh / 2 + R + R * Math.sin(a) - 2; G.add(mesh(new TH.SphereGeometry(R * .035, 10, 8), s, x, y, -2)); } }
    if (it.cord) { const c = it.cord, s = mat('fabric', c[0]), y = bh / 2 - (c[2] == null ? 8 : c[2]), L = c[1]; G.add(wire([v3(0, y, 1), v3(-L * .12, y + L * .5, 0), v3(0, y + L, 0), v3(L * .12, y + L * .5, 0)], c[3] || 1.3, s, true)); if (c[4]) { const k = mesh(new TH.SphereGeometry(c[4], 32, 16, 0, PI * 2, 0, PI / 2), phys({ color: 0xE6F2F7, roughness: .1, transparent: true, opacity: .88, clearcoat: 1 }), 0, y + L + 2, 0); G.add(k); } }
    if (it.band) [-1, 1].forEach(s => { const L = bh * 1.9, a = .27, y = bh / 2 + (it.ring || 0) * 1.1; [[it.band[1], it.band[0], 0], [it.band[1] * .36, it.band[2] || '#FFFFFF', .6]].forEach(([w, c, z]) => { const b = mesh(new TH.BoxGeometry(w, L, 1), mat('fabric', c), s * Math.sin(a) * L / 2, y + Math.cos(a) * L / 2, -1 + z + (s > 0 ? 1.4 : 0)); b.rotation.z = -s * a; G.add(b); }); });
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
    if (m === 'chrome') Object.assign(O, { roughness: .2, metalness: .8, clearcoat: .3 });
    if (m === 'fabric') Object.assign(O, { roughness: .95, clearcoat: 0, bumpMap: bumpTex('canvas', 6, 400, H), bumpScale: .5 });
    if (m === 'frost') Object.assign(O, { transparent: true, opacity: .55, roughness: .7 });
    const g = new TH.LatheGeometry(PF, 96); let bm;
    if (it.grad || it.glit) { const c = cv(it.glit ? 1024 : 8, 512), x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 512); (it.grad || [col, col]).forEach((k, i, A) => q.addColorStop(i / (A.length - 1), k)); x.fillStyle = q; x.fillRect(0, 0, c.width, 512); if (it.glit) glitter(c, x, 60);
      const U = g.attributes.uv, A = g.attributes.position; for (let i = 0; i < A.count; i++) U.setY(i, (A.getY(i) + H / 2) / H); bm = phys({ ...O, map: tex(c) }); } else bm = phys({ ...O, color: new TH.Color(it.ends || col) });
    G.add(mesh(g, bm));
    if (it.w && !it.disc && !it.tag && !it.plinth) { const y0 = it.py - it.h / 2, y1 = it.py + it.h / 2, r0 = rAt(y0 + .5), r1 = rAt(y1 - .5), th = Math.min(PI * 2, it.w / ((r0 + r1) / 2)), gr = it.grad && (() => { const k = y => { const u = clamp(1 - y / H, 0, 1) * (it.grad.length - 1), i = Math.min(it.grad.length - 2, Math.floor(u)); return '#' + new TH.Color(it.grad[i]).lerp(new TH.Color(it.grad[i + 1]), u - i).getHexString(); }; return [k(y1), k((y0 + y1) / 2), k(y0)]; })();
      const c = ink(it.w, it.h, col, art(it.w, it.h, 'front'), { grad: gr }); if (it.glit) glitter(c, c.getContext('2d'), 420);
      const N = 28, seg = []; for (let k = 0; k <= N; k++) { const y = y0 + (y1 - y0) * k / N; seg.push(new TH.Vector2(rAt(Math.max(5, y)) + .4, y - it.py)); } // הטלאי עוקב אחרי צורת הכלי
      G.add(mesh(new TH.LatheGeometry(seg, 96, -th / 2, th), phys({ ...O, side: TH.FrontSide, map: tex(c), transparent: m === 'frost', opacity: m === 'frost' ? .9 : 1 }), 0, it.py - H / 2, 0)); }
    const top = it.prof[it.prof.length - 1][0];
    if (it.open) { const ic = new TH.Color(it.inner || col), d = it.open === true ? 3 : it.open, a = [[.01, d + 2], [it.prof[1][0] - 3, d + 2]].concat(it.prof.slice(1).map(p => [p[0] - 2.6, Math.max(d + 3, p[1])])); G.add(mesh(new TH.LatheGeometry(a.map(p => new TH.Vector2(Math.max(.01, p[0]), p[1] - H / 2)), 80), phys({ color: ic, roughness: .25, clearcoat: .6, side: TH.DoubleSide }))); const r = mesh(new TH.TorusGeometry(top - 1.3, 1.5, 12, 96), phys({ ...O, color: new TH.Color(it.rim || col) }), 0, H / 2, 0); r.rotation.x = PI / 2; G.add(r); }
    const back = it.w && it.w / 40 > 2.6 ? new TH.Group() : G; if (back !== G) { back.rotation.y = PI / 2; G.add(back); } // הדפסה כמעט מסביב: הידית מאחור, מולה
    if (it.hd) { // ידית: [צורה, רדיוס, גובה מרכז, עובי, צבע]
      const [k, R, hy, ht, hc] = it.hd, hm = phys({ ...O, transparent: m === 'frost', color: new TH.Color(hc || col) }), x0 = rAt(hy) - 2; let P;
      if (k === 'heart') { const o = wire([[0, .5], [.12, .62], [.26, .56], [.4, .78], [.72, 1.0], [1.06, .88], [1.18, .5], [1.0, .06], [.6, -.42], [.2, -.82], [0, -1.0]].map(([a, b]) => v3(x0 + a * R * 1.5, hy - H / 2 + b * R * 1.12, 0)), ht * .85, hm); o.scale.z = 1.35; back.add(o); }
      else if (k === 'D') { P = [v3(x0, R, 0), v3(x0 + R * .55, R, 0), v3(x0 + R * .85, R * .62, 0), v3(x0 + R * .85, -R * .62, 0), v3(x0 + R * .55, -R, 0), v3(x0, -R, 0)].map(v => v.setY(v.y + hy - H / 2)); back.add(wire(P, ht, hm)); }
      else back.add(earHandle(y => rAt(y + H / 2), R * 1.2, R * 1.1, hy - H / 2 + 1, ht * .8, hm));
    }
    (it.add || []).forEach(([pf, c, mk]) => G.add(mesh(new TH.LatheGeometry(pf.map(p => new TH.Vector2(Math.max(.01, p[0]), p[1] - H / 2)), 80), Object.assign(mat(mk || 'plastic', c), { side: TH.DoubleSide }))));
    (it.balls || []).forEach(([x, y, z, r, c, k]) => { const o = mesh(new TH.SphereGeometry(r, 28, 20), mat('gloss', c), x, y - H / 2, z); if (k) o.scale.set(...k); G.add(o); });
    (it.tubes || []).forEach(([P, r, c, mk]) => (P[0].length < 3 ? back : G).add(wire(P.map(p => v3(p[0], p[1] - H / 2, p[2] || 0)), r, mat(mk || 'plastic', c))));
    if (it.band) { const n = it.band.length - 1; G.add(mesh(ribbon(new TH.CatmullRomCurve3(it.band.slice(0, n).map(p => v3(p[0], p[1] - H / 2, p[2]))), it.band[n], 80), Object.assign(mat('fabric', col), { side: TH.DoubleSide }))); }
    if (it.disc) { const [r, y] = it.disc, d = mesh(new TH.CircleGeometry(r, 80), phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))), roughness: .25, clearcoat: .8 }), 0, y - H / 2, 0); d.rotation.x = -PI / 2; G.add(d); }
    if (it.facet) { const [r, h] = it.facet, f = phys({ ...O, color: new TH.Color(col), flatShading: true }); G.add(mesh(new TH.LatheGeometry([[r - 4, 0], [r, 3], [r, h - 3], [r - 2.4, h]].map(p => new TH.Vector2(p[0], p[1] - H / 2)), 14), f)); }
    if (it.wcap) { const [r, y, h, c] = it.wcap, wm = mat('wood', c); G.add(mesh(new TH.CylinderGeometry(r, r, h, 80), wm, 0, y + h / 2 - H / 2, 0)); }
    if (it.flame) { const f = mesh(new TH.SphereGeometry(4, 20, 20), new TH.MeshBasicMaterial({ color: 0xFFB43A }), 0, it.flame + 7 - H / 2, 0), q = mesh(new TH.SphereGeometry(2.3, 16, 16), new TH.MeshBasicMaterial({ color: 0xFFF6C8 }), 0, it.flame + 5 - H / 2, 1.6); [f, q].forEach(o => { const A = o.geometry.attributes.position; for (let i = 0; i < A.count; i++) { const y = A.getY(i); if (y > 0) { const k = Math.max(0, 1 - y / 8); A.setXYZ(i, A.getX(i) * k, y * 2.6, A.getZ(i) * k); } } }); G.add(f, q); }
    if (it.slot) G.add(mesh(new TH.BoxGeometry(30, 1, 4), mat('plastic', '#2A211A'), 0, it.slot - H / 2, 0));
    if (it.plinth) { const [bw, bh, pw, ph] = it.plinth; G.add(mesh(new TH.BoxGeometry(bw, bh, bw * .8), mat('gloss', '#1C1C1F'), 0, bh / 2 - H / 2, 0), mesh(new TH.PlaneGeometry(pw, ph), phys({ map: tex(ink(pw, ph, '#FFFFFF', art(pw, ph, 'front'))), roughness: .25, clearcoat: .8 }), 0, bh / 2 - H / 2, bw * .4 + .4)); }
    if (it.tag) { const [w, h, y, z] = it.tag; G.add(mesh(new TH.PlaneGeometry(w, h), phys({ map: tex(ink(w, h, '#FFFFFF', art(w, h, 'front'))), roughness: .25, clearcoat: .8 }), 0, y - H / 2, z)); }
    if (it.set) { const g2 = new TH.Group(); it.set.forEach(([x, z, ry]) => { const b = G.clone(); b.position.set(x, 0, z); b.rotation.y = ry || 0; g2.add(b); }); return { group: g2, spin: 'sway', tilt: it.stilt || .25 }; }
    if (it.lay) G.rotation.x = it.lay; const Q = new TH.Group(); Q.add(G);
    return { group: Q, spin: it.lay ? 'sway' : 'full', tilt: it.tilt || 0 };
  }

  /* ───────── תיק ───────── */
  function bag(it, art) {
    const TH = T(), G = new TH.Group(), bw = it.bw, bh = it.bh, col = it.col || '#F3EEE2', fab = it.fab || 'canvas', glit = fab === 'glitter';
    const face = side => faceCanvas(bw, bh, col, null, 1, 1, glit ? null : fab, { weave: .3, after: x => {
      if (it.half) { x.fillStyle = it.half[1]; x.fillRect(0, bh - it.half[0], bw, it.half[0]); }
      x.setLineDash([3, 2]); x.lineWidth = .8; x.strokeStyle = 'rgba(90,80,60,.35)'; x.beginPath(); x.moveTo(0, 24); x.lineTo(bw, 24); if (it.half) { x.moveTo(0, bh - it.half[0] + 3); x.lineTo(bw, bh - it.half[0] + 3); } x.stroke(); x.setLineDash([]);
      if (it.seq && side !== (it.seq[1] || 'front')) sequins(x, bw, bh, it.seq[0]);
      if (it.sfront && side === 'front') sequins(x, bw, bh, it.seq[0]);
      if (it.panel && side === 'front') { x.fillStyle = '#FFFFFF'; pathOf(x, pts('soft', it.w + 8, it.h + 8).map(([a, b]) => [a + bw / 2, b + bh / 2 + (it.py || 0)])); x.fill(); }
      const a = side === 'none' ? null : art(it.w, it.h, side); if (a && !(it.seq && side !== (it.seq[1] || 'front'))) { x.save(); if (lum(col) < .97 && !it.panel) x.globalCompositeOperation = 'multiply'; x.drawImage(a, (bw - it.w) / 2, (bh - it.h) / 2 + (it.py || 0), it.w, it.h); x.restore(); }
      if (it.frame) { x.strokeStyle = it.frame; x.lineWidth = 26; x.strokeRect(0, 0, bw, bh); }
      if (it.tag) { x.fillStyle = it.tag; x.fillRect(bw / 2 - 30, bh * .04, 60, 26); }
      if (glit) { const c = x.canvas; x.setTransform(1, 0, 0, 1, 0, 0); glitter(c, x, 280); }
    } });
    // S-313: תיק אמיתי = שתי שכבות בד רכות שתפורות בצדדים ובתחתית, לא כרית. cinch = הידוק השרוך למעלה
    const H = it.hnd || 'short', cin = it.cinch || (H === 'gather' ? [.44, .17, .62] : H === 'cord' ? [.8, .035, .84] : null), D = it.d || 13, sd = bw * .13 + bh * .07, cut = it.cut || 0;
    const wAt = v => { let k = 1 - .012 * Math.sin(v * 5 + 1) * (1 - v); if (cin) { const [n, y, r] = cin; k *= v < y ? r + (n - r) * (v / y) : n + (1 - n) * (1 - Math.pow(1 - clamp((v - y) / .3, 0, 1), 2.4)); } return k; };
    const surf = (u, v, sg) => { const k = wAt(v), e = Math.pow(1 - Math.pow(Math.abs(u), 2.6), .55), dn = Math.pow(1 - Math.pow(v, 9), .5), tp = cin ? clamp((v - cin[1]) * 5 + .25, .25, 1) : .3 + .7 * clamp(v * 2.4, 0, 1);
      let x = bw / 2 * u * k; if (cut && v > .68 && x * sg > 0 && sg > 0) x *= 1; let z = D * e * dn * tp;
      z += e * dn * (.9 + D * .05) * (noise(u * 2.1 + sd, v * 3.1) * 2.1 + noise(u * 4.6 + 7, v * 1.7 + sd) * 1.5 + 1.2 * Math.sin(u * 7 + v * 4 + 2 * noise(u * 2, v * 3)) * (1 - v) * .8);
      if (cin) { const q = Math.exp(-Math.pow((v - cin[1]) / (v < cin[1] ? .2 : .13), 2)) * (1 - k * .55); z += q * Math.sin(u * PI * (H === 'gather' ? 9 : 13) + sd) * bw * (H === 'gather' ? .05 : .012); x += q * Math.cos(u * PI * 9) * bw * .008; }
      return [x, bh / 2 - v * bh + (cin ? Math.sin(u * PI * 7) * bh * .006 * (v < .1 ? 1 : 0) : 0), sg * Math.max(.25, z)]; };
    const sheet = (sg, c) => { const nx = 90, ny = 90, p = [], uv = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / ny; p.push(...surf(u, v, sg)); uv.push(sg > 0 ? i / nx : 1 - i / nx, 1 - v); if (i < nx && j < ny) { const q = j * (nx + 1) + i, n = nx + 1; sg > 0 ? ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1) : ix.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); } }
      const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new TH.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      let am = null; if (cut) { const k = cv(512, 512), x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#000'; x.beginPath(); x.moveTo(sg > 0 ? 512 : 0, 512 * (1 - cut * bw / bh)); x.lineTo(sg > 0 ? 512 : 0, 512); x.lineTo(sg > 0 ? 512 * (1 - cut) : 512 * cut, 512); x.fill(); am = tex(k, false); }
      const o = { map: tex(c), alphaMap: am, alphaTest: am ? .5 : 0, roughness: glit ? .45 : it.satin ? .38 : .93, metalness: glit ? .3 : 0, bumpMap: bumpTex(glit ? 'glitter' : fab, fab === 'linen' ? 9 : 5, bw, bh), bumpScale: it.satin ? .06 : .4 };
      G.add(mesh(g, phys({ ...o, side: TH.FrontSide })), mesh(g, phys({ color: new TH.Color(col).multiplyScalar(.82), alphaMap: am, alphaTest: am ? .5 : 0, roughness: 1, side: TH.BackSide }))); };
    sheet(1, face('front')); sheet(-1, face(it.two ? 'back' : 'none'));
    const rim = (f, n, r, c) => { const p = []; for (let i = 0; i <= n; i++) p.push(v3(...f(i / n))); G.add(wire(p, r, mat('fabric', c))); }, ec = it.pipe || new TH.Color(col).multiplyScalar(.9).getStyle(), er = it.pipe ? it.pr || 2.6 : .8;
    const cv0 = 1 - cut * bw / bh; [-1, 1].forEach(q => rim(t => { const v = t * (q > 0 && cut ? cv0 : 1), p = surf(q, v, 1); p[2] = 0; return p; }, 24, er, ec)); if (cut) rim(t => [bw / 2 - t * bw * cut, bh / 2 - bh * cv0 - t * bw * cut, 0], 4, er, ec); else rim(t => [bw * (t - .5), -bh / 2, 0], 8, er, ec);
    [1, -1].forEach(q => rim(t => surf(t * 2 - 1, .002, q), 40, .9, new TH.Color(col).multiplyScalar(.95).getStyle()));
    const hc = it.hcol || col, hm = mat('fabric', new TH.Color(hc).multiplyScalar(it.hcol ? 1 : .96).getStyle()), top = bh / 2, hx = bw * (it.hx || .22), two = o => Object.assign(o.clone(), { side: TH.DoubleSide });
    if (H === 'short' || H === 'long' || H === 'wide') { const L = it.hl || (H === 'long' ? 300 : H === 'wide' ? 230 : 190) * Math.min(1, bh / 340), wd = H === 'wide' ? 42 : Math.min(26, bw * .085); [1, -1].forEach(s => { const p = [], z = s * (D * .3 + 1.4); // רצועה שטוחה: עולה ישר מהבד ומתעגלת למעלה
      const zb = v => surf(hx / bw * 2, v, s)[2] + s * .9, low = it.run ? .97 : 38 / bh; for (let i = 0; i <= 6; i++) p.push(v3(-hx, top - bh * low * (1 - i / 6), zb(low * (1 - i / 6)))); for (let i = 1; i < 24; i++) { const a = i / 24 * PI, c = Math.cos(a); p.push(v3(-hx * Math.sign(c) * Math.pow(Math.abs(c), .62), top + L * Math.pow(Math.sin(a), .8), z + s * 5 * Math.sin(a) - (s < 0 ? 0 : 4 * Math.sin(a)))); } for (let i = 6; i >= 0; i--) p.push(v3(hx, top - bh * low * (1 - i / 6), zb(low * (1 - i / 6))));
      G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), wd, 140), two(hm))); if (!it.run) [-1, 1].forEach(q => { const e = [[-1, 4], [1, 4], [1, 34], [-1, 34]].map(([a, b]) => v3(q * hx + a * (wd / 2 - 3), top - b, zb(b / bh) + s * .5)); e.push(e[0].clone()); G.add(new TH.Line(new TH.BufferGeometry().setFromPoints(e), new TH.LineBasicMaterial({ color: new TH.Color(hc).multiplyScalar(.62) }))); }); }); }
    if (H === 'rope') [1, -1].forEach(s => { const p = [], z = s * (D * .3 + 3); for (let i = 0; i <= 24; i++) { const a = i / 24 * PI, c = Math.cos(a); p.push(v3(-hx * Math.sign(c) * Math.pow(Math.abs(c), .65), top - 24 + 175 * Math.pow(Math.sin(a), .8), z + s * 8 * Math.sin(a))); } const w1 = mat('fabric', hc); // חבל שזור: שני גדילים מסובבים, קשר בכל קצה
      const cu = new TH.CatmullRomCurve3(p); [0, PI].forEach(f => { const q = []; for (let i = 0; i <= 150; i++) { const c = cu.getPoint(i / 150), a = i * .8 + f; q.push(v3(c.x + 2.8 * Math.cos(a), c.y + 1.2 * Math.sin(a), c.z + 2.8 * Math.sin(a))); } G.add(new TH.Mesh(new TH.TubeGeometry(new TH.CatmullRomCurve3(q), 420, 3.3, 7, false), w1)); }); [-1, 1].forEach(q => { const k = mesh(new TH.TorusKnotGeometry(6.5, 4, 60, 8), w1, q * hx, top - 26, z + s * 3); G.add(k); }); });
    if (H === 'cord') { [-1, 1].forEach(s => { const x = s * bw / 2, y = top - bh * cin[1], r = it.cr || 3.2; G.add(wire([v3(x * cin[0], y, 0), v3(x * cin[0] * 1.12, y - 6, -10), v3(x * 1.1, top - bh * .3, -20), v3(x * 1.16, top - bh * .62, -20), v3(x * 1.06, -top + bh * .1, -8), v3(x * .97, -top + 10, 0)], r, hm), wire([v3(x * .97, -top + 10, 2), v3(x * 1.04, -top - 6, 3), v3(x * 1.03, -top - 26, 4)], r, hm)); if (it.eye !== false) G.add(mesh(new TH.TorusGeometry(6, 1.8, 10, 24), mat('metal', STEEL), x * .94, -top + 12, 2)); }); [1, -1].forEach(q => rim(t => { const p = surf(t * 2 - 1, cin[1], q); p[2] += q * 1.5; return p; }, 60, 2.4, hc)); }
    if (H === 'tie') { rim(t => { const p = surf(t * 2 - 1, .035, 1); p[2] += 1; return p; }, 40, 1.8, hc); G.add(wire([v3(-bw / 2, top - bh * .035, 0), v3(-bw / 2 - 16, top - 4, 0), v3(-bw / 2 - 30, top - 40, 2), v3(-bw / 2 - 14, top - 60, 2), v3(-bw / 2, top - 26, 0)], 2.4, hm)); }
    if (H === 'strap') { const p = [], L = bh * (it.sl || 1.1), x0 = bw * .47; for (let i = 0; i <= 30; i++) { const a = i / 30 * PI, c = Math.cos(a); p.push(v3(-x0 * Math.sign(c) * Math.pow(Math.abs(c), .75), top - 26 + (L + 20) * Math.pow(Math.sin(a), .85), 0)); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), it.sw || 18, 110), two(hm))); }
    if (H === 'gather') { const y = cin[1], g1 = mat('fabric', it.hcol || '#C9A45A'), a0 = surf(0, y, 1); [1, -1].forEach(q => rim(t => { const p = surf(t * 2 - 1, y, q); p[2] += q * bw * .015; return p; }, 70, Math.max(1.1, bw * .012), it.hcol || '#D9C08A')); [-1, 1].forEach(s => { const x = s * bw * cin[0] / 2; G.add(wire([v3(x, a0[1], 0), v3(x + s * bw * .13, a0[1] + bh * .05, 2), v3(x + s * bw * .24, a0[1] - bh * .06, 3), v3(x + s * bw * .2, a0[1] - bh * .22, 3)], Math.max(1, bw * .011), g1)); }); }
    if (H === 'tab') G.add(wire([v3(bw / 2 - 3, top - 5, 0), v3(bw / 2 + 24, top + 2, 2), v3(bw / 2 + 44, top - 6, 2), v3(bw / 2 + 24, top - 14, 2), v3(bw / 2 - 3, top - 8, 0)], 2.6, hm));
    if (H === 'loop') G.add(wire([v3(-bw / 2 + 4, top - 8, 0), v3(-bw / 2 - 34, top + 6, 6), v3(-bw / 2 - 60, top - 60, 8), v3(-bw / 2 - 30, top - 90, 6), v3(-bw / 2, top - 16, 0)], 4, hm));
    if (H === 'cut') { const e = tube(roundRectPts(110, 34, 17, 8).map(([x, y]) => [x, y - bh / 2 + 34]), 3, mat('fabric', new TH.Color(col).multiplyScalar(.85)), true, (it.d || 24) * .5); G.add(e); const q = capFace(roundRectPts(108, 32, 16, 8), null, phys({ color: 0x6B6458, roughness: 1 }), (it.d || 24) * .5); q.position.y = bh / 2 - 34; G.add(q); }
    if (it.zip) { G.add(mesh(new TH.BoxGeometry(bw - 30, 3, 8), mat('fabric', it.zip), 0, top, 0)); G.add(mesh(new TH.BoxGeometry(9, 18, 3), mat('metal', STEEL), bw / 2 - 34, top - 8, 7)); }
    if (it.fringe) for (let i = 0; i < 46; i++) { const x = -bw / 2 + 5 + i * (bw - 10) / 45, l = (it.fl || 90) * (1 + .15 * noise(i, 3)); G.add(wire([v3(x, -top + 2, 0), v3(x + 3 * noise(i, 8), -top - l * .5, 6), v3(x + 5 * noise(i, 5), -top - l, 3)], 1.5, mat('leather', it.fringe))); }
    return { group: G, spin: 'full' };
  }

  /* ───────── מנופח: כרית, כפפה, ארנק ───────── */
  function soft(it, art) {
    const TH = T(), G = new TH.Group(), bw = it.bw || it.w, bh = it.bh || it.h, col = it.col || '#FBFBF9', P = pts(it.shape || 'soft', bw, bh), fab = it.fab === undefined ? 'canvas' : it.fab, glit = fab === 'glitter';
    const cA = it.clip ? pts(it.clip, it.w, it.h) : null;
    const fur = x => { if (!it.fur) return; const k = new (T().Color)(col); x.lineWidth = .7; for (let i = 0; i < bw * bh / 22; i++) { const q = .78 + hash(i, 4) * .5, X = hash(i, 1.3) * bw, Y = hash(2.1, i) * bh, a = hash(i, 7) * 7; if (cA && !back0 && Math.abs(X - bw / 2) < it.w / 2 + 6 && pin([X - bw / 2, Y - bh / 2 - (it.py || 0)], cA)) continue; x.strokeStyle = `rgb(${[k.r, k.g, k.b].map(v => Math.min(255, Math.round(v * 255 * q))).join(',')})`; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + it.fur * .5 * Math.cos(a), Y + it.fur * .3, X + it.fur * Math.cos(a), Y + it.fur * (.5 + .5 * Math.sin(a))); x.stroke(); } }; let back0 = false;
    const face = side => { const back = side === 'back' && !it.two, bg = back && it.back ? it.back : col; return faceCanvas(bw, bh, bg, null, 1, 1, glit ? null : fab, { weave: .22, after: x => {
      back0 = back; if (it.seq && side === 'back') sequins(x, bw, bh, it.seq);
      if (it.pat) { const k = new TH.Color(col).multiplyScalar(.62).getStyle(); x.strokeStyle = k; x.lineWidth = 1.1; for (let j = 0; j * 27 < bh + 20; j++) for (let i = 0; i * 30 < bw + 20; i++) { x.save(); x.translate(i * 30 + (j % 2) * 15 + 4 * hash(i, j), j * 27 + 4 * hash(j, i)); x.rotate((hash(i, j + 5) - .5) * 1.2); x.beginPath(); if ((i + j) % 3) { x.arc(0, 0, 6, 0, 7); x.moveTo(-3.5, -7.5); x.arc(-5.5, -6, 2.4, 0, 7); x.moveTo(7.9, -6); x.arc(5.5, -6, 2.4, 0, 7); x.moveTo(1.5, 2); x.arc(0, 2, 1.5, 0, 7); } else { x.moveTo(0, 5); x.bezierCurveTo(-9, -2, -4, -8, 0, -3); x.bezierCurveTo(4, -8, 9, -2, 0, 5); } x.stroke(); x.restore(); } }
      if (it.quilt && back) { x.strokeStyle = 'rgba(60,62,68,.5)'; x.lineWidth = 1; for (let i = -bh; i < bw + bh; i += 26) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + bh, bh); x.moveTo(i + bh, 0); x.lineTo(i, bh); x.stroke(); } }
      const a = back ? null : art(it.w, it.h, side); if (a && !(it.seq && side === 'back')) { x.save(); x.translate(bw / 2 + (it.px || 0), bh / 2 + (it.py || 0)); if (cA) { pathOf(x, cA); x.clip(); } if (it.white) { x.fillStyle = '#fff'; x.fillRect(-it.w / 2, -it.h / 2, it.w, it.h); } else if (lum(bg) < .97) x.globalCompositeOperation = 'multiply'; x.drawImage(a, -it.w / 2, -it.h / 2, it.w, it.h); x.restore(); }
      if (it.seq && side === 'front') { x.save(); const q = Math.min(bw, bh) * .62; x.beginPath(); [[bw, 0, -1, 1], [0, bh, 1, -1]].forEach(([X, Y, i, j]) => { x.moveTo(X, Y); x.lineTo(X + i * q, Y); for (let k = 0; k <= 12; k++) { const u = k / 12; x.lineTo(X + i * q * (1 - u) + (k % 2 ? 5 : -5), Y + j * q * u + (k % 2 ? 5 : -3)); } x.closePath(); }); x.clip(); sequins(x, bw, bh, it.seq); x.restore(); }
      fur(x);
      if (it.band && !back) { x.fillStyle = it.band[0]; x.fillRect(0, bh - it.band[1], bw, it.band[1]); }
      if (it.corner) { x.fillStyle = it.corner; const q = bw * .3; [[0, 0, 1, 1], [bw, 0, -1, 1], [0, bh, 1, -1], [bw, bh, -1, -1]].forEach(([a1, b1, i, j]) => { x.beginPath(); x.moveTo(a1, b1); x.lineTo(a1 + i * q, b1); x.lineTo(a1, b1 + j * q); x.fill(); }); }
      if (glit) { x.setTransform(1, 0, 0, 1, 0, 0); glitter(x.canvas, x, 280); } } }); };
    G.add(pillowPair(P, { depth: it.d || 55, soft: it.sf || Math.min(bw, bh) * .48, puff: !it.sf && /^(soft|rect|rounded|pillow)$/.test(it.shape || 'soft') ? 3.2 : 0, wrinkle: it.wr == null ? 1.6 : it.wr, ridge: it.shape === 'pillow' || it.shape === 'heart' ? (X, Y, t) => { const u = Math.abs(X) / bw * 2, v = Math.abs(Y) / bh * 2, a = Math.atan2(Y, X), e = Math.min(1, t * 5) * (1 - Math.min(1, t * 1.6)); if (it.fur > 5) return 0; const f = .5 + .5 * Math.sin(a * 3 + 1.3); return e * bw * .0042 * (Math.sin(a * 17 + 3 * Math.sin(a * 2)) * f + .5 * Math.sin(a * 31 + 1) * (1 - f)) + bw * .005 * u * v * Math.sin((X * Math.sign(Y) - Y * Math.sign(X)) / bw * 34); } : null, kind: glit ? 'glitter' : fab === null ? 'nonwoven' : fab, front: face('front'), back: face('back'), mat: it.plush ? { rep: 14, bump: 1.6, rough: 1 } : it.satin ? { rep: 4, bump: .1, rough: .42 } : glit ? { rough: .45, metal: .35, rep: 3, bump: .5 } : { rep: fab === 'linen' ? 9 : 5 }, pipe: it.pipe ? it.pr || 3 : 1.6, pipeMat: it.pipe && it.pm ? mat('metal', it.pipe) : null, pipeColor: new TH.Color(it.pipe || col).multiplyScalar(it.pipe ? 1 : .94) }));
    if (it.fur) { const R = resample(P, Math.round((bw + bh) * 1.6)), q = [], k = new TH.Color(col).multiplyScalar(.95); R.forEach(([x, y], i) => { const l = Math.hypot(x, y) || 1, L = it.fur * (.5 + hash(i, 3)); for (let j = -2; j <= 2; j++) { const z = j * it.d * .1; q.push(x * .985, -y * .985, z, x + x / l * L * (1 - Math.abs(j) * .15) + 3 * (hash(i, j) - .5), -y - y / l * L + 3 * (hash(j, i) - .5) - 1, z); } }); const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(q, 3)); G.add(new TH.LineSegments(g, new TH.LineBasicMaterial({ color: k }))); }
    if (it.lp) G.add(wire([v3(-bw / 2 + 6, bh / 2 - 3, 0), v3(-bw / 2 - 6, bh / 2 + 12, 0), v3(-bw / 2 + 2, bh / 2 + 22, 0), v3(-bw / 2 + 14, bh / 2 + 12, 0), v3(-bw / 2 + 10, bh / 2 - 3, 0)], 2.4, mat('fabric', it.pipe || '#EDEBE6')));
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
      if (it.corner && side === 'front') { const q = it.corner * Math.SQRT2; x.fillStyle = '#FBFAF7'; x.beginPath(); x.moveTo(0, 0); x.lineTo(q, 0); x.lineTo(0, q); x.fill(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.beginPath(); x.moveTo(q, 0); x.lineTo(0, q); x.stroke(); }
      if (it.neckh) { x.strokeStyle = 'rgba(90,90,90,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(bw / 2, 0); x.lineTo(bw / 2, it.neckh * 1.4); x.stroke(); }
      if (it.strip) { x.fillStyle = '#F1EFE9'; x.fillRect(0, Y0 - it.h / 2 - 4, bw, it.h + 8); }
      const a = art(it.w, it.h, side); if (a && (side === 'front' || it.two)) { x.save(); if (it.corner) { x.rotate(-PI / 4); x.translate(0, it.corner - it.h / 2 - 14); } else x.translate(X0, Y0); if (it.clip) { pathOf(x, pts(it.clip, it.w, it.h)); x.clip(); } if (lum(col) < .97 && !it.pocket && !it.corner) x.globalCompositeOperation = 'multiply'; x.drawImage(a, -it.w / 2, -it.h / 2, it.w, it.h); x.restore(); }
      if (it.hem) { x.save(); x.translate(bw / 2, bh / 2); x.strokeStyle = it.hem[0]; x.lineWidth = it.hem[1] * 2; pathOf(x, P); x.stroke(); x.restore(); } } });
    const mk = cv(bw * (900 / Math.max(bw, bh)), bh * (900 / Math.max(bw, bh))), mx = mk.getContext('2d'), k = 900 / Math.max(bw, bh); mx.fillStyle = '#000'; mx.fillRect(0, 0, mk.width, mk.height); mx.scale(k, k); mx.translate(bw / 2, bh / 2); mx.fillStyle = mx.strokeStyle = '#fff'; pathOf(mx, P); mx.fill();
    const g = new TH.PlaneGeometry(bw, bh, 90, 90), A = g.attributes.position, amp = it.wave == null ? Math.max(bw, bh) * .018 : it.wave, L = Math.max(bw, bh);
    for (let i = 0; i < A.count; i++) { const u = A.getX(i) / L, v = A.getY(i) / L; A.setZ(i, amp * (Math.sin(u * 13 + 1.6 * Math.sin(v * 3)) * (it.flat ? .25 : .55 + (.5 - v) * .9) + .5 * noise(u * 6, v * 6))); } g.computeVertexNormals();
    const alpha = tex(mk, false), o = { alphaMap: alpha, alphaTest: .5, roughness: it.satin ? .4 : .95, bumpMap: bumpTex(it.plush ? 'nonwoven' : fab, it.plush ? 12 : 6, bw, bh), bumpScale: it.satin ? .08 : it.plush ? 1 : .35 };
    G.add(mesh(g, phys({ ...o, map: tex(c('front')), side: TH.FrontSide }))); const bt = tex(c('back')); bt.wrapS = TH.RepeatWrapping; bt.repeat.x = -1; G.add(mesh(g, phys({ ...o, map: bt, side: TH.BackSide })));
    if (it.corner) G.rotation.z = -PI / 4;
    if (it.neckh) { const r = it.neckh, y = bh / 2 - r * 1.6; G.add(mesh(new TH.CircleGeometry(r, 48), phys({ color: 0xBDBAB2, roughness: 1 }), 0, y, 16), mesh(new TH.TorusGeometry(r, 9, 12, 60), mat('fabric', '#1C1C1E'), 0, y, 16)); }
    if (it.neckl) { const y = bh / 2, m = mat('fabric', col); G.add(mesh(ribbon(new TH.CatmullRomCurve3([v3(-6, y - 14, 0), v3(-46, y + 66, -10), v3(-44, y + 120, -24), v3(0, y + 146, -30), v3(44, y + 120, -24), v3(46, y + 66, -10), v3(6, y - 14, 0)]), 26, 70), Object.assign(m.clone(), { side: TH.DoubleSide }))); const k = pillowPair([[-24, -26], [24, -26], [15, 22], [-15, 22]], { depth: 9, soft: 12, wrinkle: .3, kind: 'canvas', mat: { rep: 4, bump: .1 }, pipe: 0 }); k.position.set(0, y - 12, 4); G.add(k); }
    if (it.fringe && it.tas) { const [fc, len] = it.fringe, m = mat('fabric', fc), n = Math.round((bw + bh) * 2 / 24), R = resample(P, n); R.forEach(([x, y], i) => { const r = Math.hypot(x, y) || 1, c = it.shape === 'circle', nx = c ? x / r : Math.abs(x) > bw / 2 - 2 ? Math.sign(x) : 0, ny = c ? y / r : Math.abs(y) > bh / 2 - 2 ? Math.sign(y) : 0, t = new TH.Group(); t.add(mesh(new TH.SphereGeometry(4.6, 12, 10), m, 0, -5, 0), mesh(new TH.CylinderGeometry(3.2, 6.4, len, 9), m, 0, -8 - len / 2, 0)); t.position.set(x, -y, 0); t.rotation.z = Math.atan2(nx, ny) + .12 * (hash(i, 2) - .5); G.add(t); }); } else if (it.fringe) { const [fc, len, all] = it.fringe, m = mat('fabric', fc), R = resample(P, Math.min(300, Math.round((bw + bh) / 5))); R.forEach(([x, y]) => { const r = Math.hypot(x, y) || 1, nx = it.shape === 'circle' ? x / r : Math.abs(x) > bw / 2 - 2 ? Math.sign(x) : 0, ny = it.shape === 'circle' ? y / r : Math.abs(y) > bh / 2 - 2 ? Math.sign(y) : 0; if (!all && ny <= 0) return; if (!nx && !ny) return; const b = mesh(new TH.CylinderGeometry(Math.max(1.1, bw / 420), Math.max(1.7, bw / 330), len, 5), m, x + nx * len / 2, -y - ny * len / 2, 0); b.rotation.z = Math.atan2(ny, nx) + PI / 2; b.rotation.z = -b.rotation.z; G.add(b); }); }
    if (it.pole) { const pm = mat(it.pole[2] || 'plastic', it.pole[0]); if (it.pole[1] === 'side') G.add(mesh(new TH.CylinderGeometry(4, 4, bh * 1.7, 20), pm, -bw / 2 - 2, -bh * .34, 0)); else { const r = mesh(new TH.CylinderGeometry(3.5, 3.5, bw * 1.1, 20), pm, 0, bh / 2, 0); r.rotation.z = PI / 2; G.add(r); G.add(wire([v3(-bw * .5, bh / 2, 0), v3(0, bh / 2 + bw * .32, 0), v3(bw * .5, bh / 2, 0)], 1, pm)); } }
    if (it.hood) G.add(hoodG(bw, 0, bh / 2, HOOD.up, col, 'nonwoven'));
    if (it.buckle) G.add(mesh(new TH.BoxGeometry(bw + 40, 16, 6), mat('fabric', it.buckle), 0, bh / 2 - 2, 0), mesh(new TH.BoxGeometry(30, 22, 11), mat('plastic', '#1B1C1F'), bw / 2 + 18, bh / 2 - 2, 0));
    if (it.shape === 'apronb' || it.kind === 'g-cloth' && it.straps) { const m = mat('fabric', it.straps || col), top = bh / 2; if (it.shape === 'apronb') G.add(wire([v3(-bw * .18, top - 4, 0), v3(-bw * .15, top + 90, -14), v3(0, top + 125, -20), v3(bw * .15, top + 90, -14), v3(bw * .18, top - 4, 0)], 5, m)); const y = it.shape === 'apronb' ? top - bh * .37 : top - 14; [-1, 1].forEach(s => G.add(wire([v3(s * bw * .49, y, 0), v3(s * (bw * .5 + 50), y - 30, -10), v3(s * (bw * .5 + 62), y - 170, -14)], 5, m))); }
    return { group: G, spin: it.flat ? 'sway' : 'sway', tilt: it.tilt || 0 };
  }

  /* ───────── בגד ───────── קווי מתאר ביחידות של רוחב גוף; it.s = רוחב הגוף במ"מ */
  const mir = R => R.concat(R.slice().reverse().map(([x, y]) => [-x, y]));
  const WEAR = {
    tee: mir([[.0, .09], [.1, .075], [.17, 0], [.3, .03], [.42, .07], [.76, .36], [.6, .5], [.49, .4], [.5, 1.35], [0, 1.37]]),
    long: mir([[0, .09], [.1, .075], [.17, 0], [.3, .03], [.43, .08], [.6, .35], [.8, 1.05], [.67, 1.1], [.5, .55], [.5, 1.35], [0, 1.37]]),
    tank: mir([[0, .3], [.1, .27], [.19, .14], [.23, 0], [.33, 0], [.32, .16], [.34, .34], [.46, .48], [.45, .8], [.52, 1.4], [0, 1.44]]),
    body: mir([[0, .1], [.12, .08], [.2, 0], [.34, .04], [.47, .1], [.76, .4], [.6, .54], [.5, .44], [.49, 1.0], [.46, 1.16], [.24, 1.34], [.17, 1.48], [0, 1.48]]),
    bodyl: mir([[0, .1], [.12, .08], [.2, 0], [.34, .04], [.47, .1], [.63, .4], [.8, .92], [.66, .98], [.5, .58], [.49, 1.0], [.46, 1.16], [.24, 1.34], [.17, 1.48], [0, 1.48]]),
    boxer: mir([[0, 0], [.47, 0], [.5, .4], [.56, .8], [.12, .84], [.04, .6], [0, .6]]),
    brief: mir([[0, .03], [.47, 0], [.5, .14], [.3, .3], [.13, .55], [0, .57]]),
    hip: mir([[0, .03], [.47, 0], [.52, .3], [.3, .4], [.13, .56], [0, .58]]),
    scrub: mir([[0, .3], [.09, .1], [.16, 0], [.3, .03], [.43, .08], [.74, .44], [.57, .56], [.47, .42], [.46, .85], [.53, 1.45], [0, 1.47]]),
    coat: mir([[0, .28], [.1, .06], [.17, 0], [.32, .03], [.45, .09], [.62, .4], [.8, 1.1], [.66, 1.15], [.5, .6], [.52, 1.85], [0, 1.87]]),
    cape: mir([[0, .06], [.1, .05], [.16, 0], [.3, .08], [.5, .6], [.52, 1.1], [0, 1.12]]),
    sock: [[-.2, 0], [.2, 0], [.21, .5], [.2, .85], [.26, 1.02], [.5, 1.2], [.62, 1.34], [.56, 1.48], [.36, 1.5], [.1, 1.38], [-.14, 1.25], [-.24, 1.08], [-.2, .8]],
    ankle: [[-.2, .3], [.2, .3], [.2, .6], [.26, .78], [.5, .96], [.62, 1.1], [.56, 1.24], [.36, 1.26], [.1, 1.14], [-.14, 1.0], [-.24, .84]],
  };
  /* קפוצ׳ון: up = כובע על הראש (פונצ׳ו), dn = כובע מונח על הכתפיים. ביחידות של רוחב הגוף */
  const HOOD = { up: [[[-.17, .1], [-.185, -.08], [-.13, -.24], [0, -.33], [.13, -.24], [.185, -.08], [.17, .1], [0, .2]], [[-.1, .03], [-.115, -.08], [-.075, -.18], [0, -.235], [.075, -.18], [.115, -.08], [.1, .03], [0, .15]]],
    dn: [[[-.27, .12], [-.25, -.02], [-.15, -.13], [0, -.16], [.15, -.13], [.25, -.02], [.27, .12], [.1, .26], [0, .32], [-.1, .26]], [[-.15, .06], [-.13, -.03], [0, -.075], [.13, -.03], [.15, .06], [.06, .19], [0, .25], [-.06, .19]]] };
  function hoodG(s, x0, y0, [A, B], col, kind) {
    const TH = T(), g = new TH.Group(), sm = Q => new TH.CatmullRomCurve3(Q.map(q => v3(q[0] * s, q[1] * s, 0)), true).getPoints(70).slice(0, -1).map(p => [p.x, p.y]), P = sm(A), I = sm(B);
    g.add(pillowPair(P, { depth: s * .06, soft: s * .09, wrinkle: s * .006, kind, front: faceCanvas(s, s, col, null, 1, 1, 'canvas', { weave: .16, pp: 1 }), back: faceCanvas(s, s, col, null, 1, 1, 'canvas', { weave: .16, pp: 1 }), mat: { rep: 4, bump: .15 }, pipe: s * .005, pipeColor: new TH.Color(col).multiplyScalar(.88) }));
    const c = capFace(I, null, phys({ color: new TH.Color(col).multiplyScalar(.72), roughness: 1 }), s * .074); g.add(c, tube(I, s * .013, mat('fabric', col), true, s * .068)); g.position.set(x0, y0, s * .012); return g;
  }
  function wear(it, art) {
    const TH = T(), G = new TH.Group(), s = it.s, R = WEAR[it.type], hh = Math.max(...R.map(p => p[1])), y0 = Math.min(...R.map(p => p[1])), P = resample(R.map(([x, y]) => [x * s, (y - (hh + y0) / 2) * s]), 200), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys), bw = x1 - x0, bh = Y1 - Y0, col = it.col || '#FCFCFA', tr = it.trim, sock = /sock|ankle/.test(it.type);
    const face = side => faceCanvas(bw, bh, col, null, 1, 1, 'canvas', { weave: .16, after: x => { x.translate(-x0, -Y0);
      if (it.heather) for (let i = 0; i < 9000; i++) { x.fillStyle = hash(i, 1) > .5 ? 'rgba(255,255,255,.16)' : 'rgba(60,55,50,.13)'; x.fillRect(x0 + hash(i, 2) * bw, Y0 + hash(3, i) * bh, 1 + 6 * hash(i, 5), 1.1); }
      const a = art(it.w, it.h, side); if (a && (side === 'front' || it.two)) { x.save(); if (lum(col) < .97) x.globalCompositeOperation = 'multiply'; if (sock) { pathOf(x, P); x.clip(); } x.drawImage(a, (it.px || 0) - it.w / 2, (it.py || 0) - it.h / 2, it.w, it.h); x.restore(); }
      x.lineJoin = 'round'; const line = (Q, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); Q.forEach((q, i) => i ? x.lineTo(q[0] * s, (q[1] - (hh + y0) / 2) * s) : x.moveTo(q[0] * s, (q[1] - (hh + y0) / 2) * s)); x.stroke(); }, sy = 'rgba(110,110,105,.4)';
      if (tr) { if (sock) { line([[-.24, .02 + y0], [.24, .02 + y0]], tr, s * .1); line([[.36, 1.5 + (it.type === 'ankle' ? -.24 : 0)], [.64, 1.3 + (it.type === 'ankle' ? -.24 : 0)]], tr, s * .16); line([[-.26, 1.1 + (it.type === 'ankle' ? -.24 : 0)], [0, 1.36 + (it.type === 'ankle' ? -.24 : 0)]], tr, s * .16); }
        else { line([[-.18, 0], [-.1, .075], [0, .095], [.1, .075], [.18, 0]], tr, s * .05); if (/^body/.test(it.type)) { const L = it.type === 'body' ? [[.76, .4], [.6, .54]] : [[.8, .92], [.66, .98]]; line(L, tr, s * .05); line(L.map(q => [-q[0], q[1]]), tr, s * .05); line([[.46, 1.16], [.24, 1.34], [.17, 1.48], [-.17, 1.48], [-.24, 1.34], [-.46, 1.16]], tr, s * .05); } if (/boxer|brief|hip/.test(it.type)) line([[-.5, .03], [.5, .03]], tr, s * .1); } }
      if (!sock && !/boxer|brief|hip/.test(it.type)) [-1, 1].forEach(q => line(it.type === 'tank' ? [[q * .35, .1], [q * .42, .36]] : [[q * .42, .09], [q * .49, .45]], sy, 1.4));
      if (it.type === 'scrub') { line([[0, .3], [0, 1.47]], sy, 2); line([[-.17, 0], [0, .34], [.17, 0]], sy, 4); [[-.42, 1.02], [.18, 1.02]].forEach(([a1, b1]) => line([[a1, b1], [a1 + .24, b1]], sy, 3)); for (let i = 0; i < 6; i++) { x.fillStyle = '#D9D6CE'; x.beginPath(); x.arc(s * .03, (.4 + i * .18 - (hh + y0) / 2) * s, s * .014, 0, 7); x.fill(); } }
      if (it.belt) { line([[-.5, .86], [.5, .86]], 'rgba(120,115,100,.28)', s * .012); line([[-.5, .98], [.5, .98]], 'rgba(120,115,100,.28)', s * .012); line([[-.02, .98], [-.08, 1.5], [.02, 1.5], [.03, .98]], 'rgba(120,115,100,.4)', s * .01); }
      if (it.cuff && !it.nothing) { line([[-.5, 1.27], [.5, 1.27]], sy, 2.4); [-1, 1].forEach(q => line([[q * .775, .96], [q * .645, 1.0]], sy, 2.4)); }
      if (it.type === 'coat') { line([[0, .28], [0, 1.86]], sy, 2); line([[-.17, 0], [0, .34], [.17, 0]], sy, 3); [[-.36, 1.1], [.16, 1.1]].forEach(([a1, b1]) => line([[a1, b1], [a1 + .2, b1], [a1 + .2, b1 + .24], [a1, b1 + .24], [a1, b1]], sy, 2)); if (!it.belt) for (let i = 0; i < 4; i++) { x.fillStyle = '#E3E1DA'; x.beginPath(); x.arc(s * .03, (.5 + i * .3 - (hh + y0) / 2) * s, s * .02, 0, 7); x.fill(); } }
      if (it.pocket && side === 'front') line([[-.3, .86], [.3, .86], [.36, 1.2], [-.36, 1.2], [-.3, .86]], sy, 2.4);
      if (it.type === 'boxer') line([[0, .06], [.05, .4], [0, .6]], sy, 2); } });
    G.add(pillowPair(P, { depth: s * (sock ? .1 : .055), soft: s * (sock ? .17 : .1), wrinkle: sock ? 1.2 : .6, ridge: sock ? null : (X, Y, t) => { const x = X / s, y = Y / s, k = Math.min(1, t * 1.6); return s * k * (.0075 * Math.sin(x * 11 + 1.8 * Math.sin(y * 2.2 + 1)) * clamp(y + .55, 0, 1) + .005 * Math.sin((Math.abs(x) * 1.2 + y) * 13 + 1.2 * Math.sin(x * 4)) * clamp(.35 - y, 0, 1) + (Math.abs(x) > .5 ? .006 * Math.sin((x * Math.sign(x) * .5 + y) * 30) : 0)); }, kind: it.plush ? 'nonwoven' : 'canvas', front: face('front'), back: face('back'), mat: { rep: 4, bump: .15 }, pipe: s * .006, pipeColor: new TH.Color(col).multiplyScalar(.9) }));
    const oy = (hh + y0) / 2 * s;
    if (it.hood) { G.add(hoodG(s, 0, oy, HOOD.dn, col, 'canvas')); [-1, 1].forEach(q => G.add(wire([v3(q * s * .07, oy - s * .2, s * .08), v3(q * s * .085, oy - s * .32, s * .085), v3(q * s * .07, oy - s * .44, s * .075)], s * .009, mat('fabric', '#26262A')))); }
    if (sock) { const g2 = new TH.Group(); [-1, 1].forEach(q => { const b = G.clone(); b.position.set(q * bw * .42 - bw * .05, q * 6, q * 24); g2.add(b); }); return { group: g2, spin: 'sway', tilt: 0 }; }
    return { group: G, spin: it.two ? 'full' : 'sway', tilt: 0 };
  }

  /* ───────── קופסה ───────── bw×bh = הפאה המודפסת, d = עומק. top: רואים אותה מלמעלה (מכסה מודפס) */
  function chestB(it, art) { // תיבת עץ פתוחה: ההדפסה בצד הפנימי של המכסה, רצועות עור ומסמרות
    const TH = T(), G = new TH.Group(), w = it.bw, D = it.bh, h = 84, lh = 44, t = 7, wd = mat('wood', it.col), st = mat('leather', lum(it.col) > .6 ? '#B9966A' : '#7A4A2E'), gd = mat('metal', '#B08A4A'), B = (a, b, c, x, y, z, m, g = G) => g.add(mesh(new TH.BoxGeometry(a, b, c), m || wd, x, y, z));
    B(w, h, t, 0, 0, D / 2 - t / 2); B(w, h, t, 0, 0, -D / 2 + t / 2); [-1, 1].forEach(s => B(t, h, D - 2 * t, s * (w / 2 - t / 2), 0, 0)); B(w, t, D, 0, -h / 2 + t / 2, 0);
    for (let i = 0; i < 260; i++) { const o = mesh(new TH.BoxGeometry(17, 1.4, 4), phys({ color: 0xF7F6F2, roughness: .9 }), (hash(i, 1) - .5) * (w - 34), h / 2 - 15 + hash(i, 2) * 9, (hash(i, 3) - .5) * (D - 34)); o.rotation.set(hash(i, 4) * 2, hash(i, 5) * 6, hash(i, 6) * 2 - 1); G.add(o); }
    [-1, 1].forEach(s => { B(17, h + 1, 2, s * w * .3, 0, D / 2 + 1, st); [-.34, -.05, .3].forEach(y => G.add(mesh(new TH.SphereGeometry(2.8, 14, 10), gd, s * w * .3, y * h, D / 2 + 2.4))); [[1, 1], [1, -1]].forEach(([a, b]) => B(20, 20, 2, s * a * (w / 2 - 10), b * (h / 2 - 10), D / 2 + .6, st)); }); B(26, 24, 3, 0, h / 2 - 14, D / 2 + 1.5, gd); B(7, 9, 3, 0, h / 2 - 16, D / 2 + 3, mat('plastic', '#2A1A12'));
    const L = new TH.Group(); L.position.set(0, h / 2, -D / 2); L.rotation.x = -.22; G.add(L); B(w, D, t, 0, D / 2, -lh + t / 2, wd, L); [-1, 1].forEach(s => B(t, D, lh, s * (w / 2 - t / 2), D / 2, -lh / 2, wd, L)); B(w, t, lh, 0, D - t / 2, -lh / 2, wd, L); B(w, t, lh, 0, t / 2, -lh / 2, wd, L);
    L.add(mesh(new TH.PlaneGeometry(it.w, it.h), phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))), roughness: .28, clearcoat: .6 }), 0, D / 2, -8), mesh(new TH.BoxGeometry(it.w, it.h, 2), wd, 0, D / 2, -9.2));
    return { group: G, spin: 'sway', tilt: .3 };
  }
  function box(it, art) {
    if (it.chest) return chestB(it, art);
    const TH = T(), G = new TH.Group(), bw = it.bw || it.w, bh = it.bh || it.h, d = it.d, col = it.body || it.col || '#F2EEE6', m = it.mat || 'plastic', P = pts(it.shape || 'soft', bw, bh), bv = it.bevel == null ? 2.5 : it.bevel;
    const b = slab(P.map(([x, y]) => [x * (1 - 2 * bv / bw), y * (1 - 2 * bv / bh)]), d - 2 * bv, mat(m, col, bw, bh), { bevel: bv }); G.add(b);
    const map = tex(ink(it.w, it.h, it.base || '#FFFFFF', art(it.w, it.h, 'front'))), pm = phys({ map, roughness: .28, clearcoat: .6, clearcoatRoughness: .15 }), pr = pts(it.ps || 'soft', it.w, it.h);
    const put = (rot, off, x = it.px || 0, y = it.py || 0) => { const g = new TH.Group(), c = capFace(pr, null, pm, off + .3); c.position.x = x; c.position.y = -y; g.add(c); g.rotation.y = rot; G.add(g); };
    put(0, d / 2 + (it.flap ? 3 : 0)); if (it.sides) { (it.disp ? [-PI / 2, PI] : [PI / 2, -PI / 2, PI]).slice(0, it.sides).forEach(r => put(r, r === PI ? d / 2 : bw / 2)); }
    if (it.two) put(PI, d / 2);
    if (it.seam) G.add(tube(resample(P, 120), it.seam[1] || 1.2, mat('leather', it.seam[0]), true, d / 2 - (it.seam[2] || d * .3))), it.seam[3] && G.add(tube(resample(P, 120), it.seam[1] || 1.2, mat('leather', it.seam[0]), true, d / 2 - 1));
    if (it.hd) { const [w, h, c, r, q] = it.hd; G.add(wire([v3(-w / 2, bh / 2 - 2, 0), v3(-w / 2 + h * .15, bh / 2 + h * .75, 0), v3(-w / 4, bh / 2 + h, 0), v3(w / 4, bh / 2 + h, 0), v3(w / 2 - h * .15, bh / 2 + h * .75, 0), v3(w / 2, bh / 2 - 2, 0)], r || 5, mat(q || 'plastic', c || col))); }
    if (it.bands) [d / 2 - .8, d * .02, -d * .06, -d / 2 + .8].forEach(z => G.add(tube(resample(P, 140), Math.max(1, d * .035), mat('leather', it.bands), true, z)));
    if (it.whitelid) { const s = slab(pts(it.shape, bw - 16, bh - 16), 5, mat('gloss', '#FBFBF9'), { bevel: 2 }); s.position.z = d / 2 - 1; G.add(s); G.children.forEach(o => { if (o.type === 'Group') o.position.z += 5; }); [-1, 1].forEach(q => G.add(mesh(new TH.BoxGeometry(7, 38, 16), mat('plastic', col), q * (bw / 2 + 1), 0, d / 2 - 12))); }
    if (it.cord2) G.add(wire([v3(0, bh / 2 - 2, 0), v3(6, bh / 2 + 30, 0), v3(-14, bh / 2 + 60, 0), v3(10, bh / 2 + 92, 0)], 1.8, mat('plastic', '#26262A')));
    if (it.blade) { G.add(mesh(new TH.BoxGeometry(120, 1.2, 19), mat('plastic', '#F6CF1D'), bw / 2 + 58, -bh / 2 + 8, 0), mesh(new TH.BoxGeometry(2, 9, 19), mat('metal', STEEL), bw / 2 + 118, -bh / 2 + 5, 0)); for (let i = 0; i < 23; i++) G.add(mesh(new TH.BoxGeometry(.8, 1.5, i % 5 ? 7 : 13), mat('plastic', '#1C1C1E'), bw / 2 + 6 + i * 5, -bh / 2 + 8.1, i % 5 ? 6 : 3)); }
    if (it.latch) G.add(mesh(new TH.BoxGeometry(26, 10, 16), mat('metal', it.latch), 0, -bh / 2 - 3, d * .15));
    if (it.disp) { const g = new TH.Group(); g.add(mesh(new TH.PlaneGeometry(it.disp[0], it.disp[1]), phys({ color: 0x9DB58A, roughness: .3 }), 0, 0, bw / 2 + .5)); label(g, ['12:10', 0, -8, it.disp[1] * .5, '#1D2A1A', 700], bw / 2 + 1); label(g, ['12/24   25°C', 0, 13, it.disp[1] * .16, '#1D2A1A', 600], bw / 2 + 1); g.rotation.y = PI / 2; G.add(g); }
    if (it.lamp) { G.add(mesh(new TH.CylinderGeometry(bw * .42, bw * .46, 14, 48), mat('wood', '#C99A62'), 0, -bh / 2 - 7, 0)); pm.emissive = new TH.Color(0x443a28); pm.emissiveMap = map; pm.emissiveIntensity = .6; }
    if (it.grill) for (let i = -4; i <= 4; i++) G.add(mesh(new TH.CylinderGeometry(1.6, 1.6, 2, 12), mat('plastic', '#444'), i * bw * .09, -bh / 2 + 6, d / 2));
    if (it.pencils) ['#E03131', '#F59F00', '#FFD43B', '#2F9E44', '#1C7ED6', '#7048E8'].forEach((c, i) => { const p = mesh(new TH.CylinderGeometry(4, 4, bh * .85, 6), mat('plastic', c), bw / 2 + 14 + i * 10, 0, 0); G.add(p); const q = mesh(new TH.ConeGeometry(4, 14, 6), mat('wood', '#E8C58F'), bw / 2 + 14 + i * 10, bh * .425 + 7, 0); G.add(q); });
    if (it.cable) { const m = mat('plastic', it.cable), y = -bh / 2; G.add(mesh(new TH.BoxGeometry(19, 8, 7), m, 0, y - 3, 0)); [-1.5, -.5, .5, 1.5].forEach((i, k) => { G.add(wire([v3(i * 4.4, y - 5, 0), v3(i * 6, y - 26, i), v3(i * 13, y - 58, 0), v3(i * 17, y - 78, 0)], 1.7, m)); const e = new TH.Group(), wd = k ? 7 : 11; e.add(mesh(new TH.BoxGeometry(wd + 2, 13, 5.5), m, 0, 0, 0), mesh(new TH.BoxGeometry(wd - 1, 8, 3), mat('metal', STEEL), 0, -10, 0)); e.position.set(i * 18.4, y - 84, 0); e.rotation.z = i * .16; G.add(e); }); }
    if (it.arm) { G.add(mesh(new TH.BoxGeometry(it.arm[0], it.arm[1], 8), mat('plastic', '#1D1E21'), 0, -bh / 2 - it.arm[1] / 2, -4)); const f = mesh(new TH.BoxGeometry(it.arm[2], 10, 70), mat('plastic', '#1D1E21'), 0, -bh / 2 - it.arm[1], 0); G.add(f); }
    if (it.usb) G.add(mesh(new TH.BoxGeometry(12, 18, 4.5), mat('metal', STEEL), 0, bh / 2 + 9, 0));
    if (it.flap) { // קלפה שיורדת מלמעלה על החזית, עם שוליים, רצועת צד ואבזמים
      const f = it.flap, dk = new TH.Color(col).multiplyScalar(.72).getStyle(), fm = mat('fabric', col, bw, bh); G.add(mesh(slab(pts('soft', bw + 5, f), 4, fm).geometry, fm, 0, bh / 2 - f / 2 + 4, d / 2 + 1), mesh(new TH.BoxGeometry(bw + 5, 4, d + 2), fm, 0, bh / 2 + 2, 0)); G.add(tube(resample(pts('soft', bw + 3, f - 2), 120).map(([x, y]) => [x, y - bh / 2 + f / 2 - 4]), 2.4, mat('fabric', dk), true, d / 2 + 3.4));
      const sm = Object.assign(mat('fabric', dk), { side: TH.DoubleSide }); [-1, 1].forEach(s => { G.add(mesh(new TH.BoxGeometry(5, bh * .62, d * .7), mat('fabric', dk), s * (bw / 2 + 2), -bh * .1, 0)); }); const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI; p.push(v3(-(bw / 2 + 4) * Math.cos(a), bh / 2 - 24 + bh * .75 * Math.pow(Math.sin(a), .85), -8)); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), 24, 90), sm)); }
    if (it.elast) for (let i = 0; i < 60; i++) { const x = -bw / 2 + 20 + i * (bw - 40) / 59, o = mesh(new TH.CylinderGeometry(3, 3, d * .5, 5), mat('fabric', '#E6E4DE'), x, -bh / 2 - 1, -d * .2); o.rotation.x = PI / 2; G.add(o); }
    if (it.lid) { const L = it.lid, lm = mat('fabric', it.col, bw, bh); G.add(mesh(new TH.BoxGeometry(bw + 9, L, d + 9), lm, 0, bh / 2 - L / 2 + 5, 0)); [d / 2 + 4.8, -d / 2 - 4.8].forEach(z => G.add(wire([v3(-bw / 2 - 4, bh / 2 - L + 6, z), v3(bw / 2 + 4, bh / 2 - L + 6, z)], 1.4, mat('fabric', new TH.Color(it.col).multiplyScalar(.8).getStyle())))); }
    if (it.coins) G.add(mesh(new TH.BoxGeometry(bw * .3, 3, 6), mat('plastic', '#333'), 0, bh / 2 + .4, 0));
    if (it.bstrap) { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI; p.push(v3(-bw * .5 * Math.cos(a), bh / 2 - 10 + bh * .9 * Math.sin(a), 0)); } G.add(mesh(ribbon(new TH.CatmullRomCurve3(p), 20, 80), Object.assign(mat('fabric', it.bstrap), { side: TH.DoubleSide }))); }
    if (it.opentop) { G.remove(b); const o = new TH.BoxGeometry(bw, bh, d); G.add(mesh(o, [0, 0, 1, 0, 0, 0].map(q => q ? phys({ transparent: true, opacity: 0, depthWrite: false }) : Object.assign(mat(m, col, bw, bh), { side: TH.DoubleSide }))), wire([v3(-bw / 2, bh / 2, d / 2), v3(bw / 2, bh / 2, d / 2)], 3, mat('fabric', '#FFFFFF')), wire([v3(-bw / 2, bh / 2, -d / 2), v3(bw / 2, bh / 2, -d / 2)], 3, mat('fabric', '#FFFFFF')), wire([v3(-bw / 2, bh / 2, -d / 2), v3(-bw / 2, bh / 2, d / 2)], 3, mat('fabric', '#FFFFFF')), wire([v3(bw / 2, bh / 2, -d / 2), v3(bw / 2, bh / 2, d / 2)], 3, mat('fabric', '#FFFFFF'))); return { group: G, spin: 'full', tilt: it.tilt || .3 }; }
    if (it.top) { G.rotation.x = -.95; G.rotation.z = it.rz || 0; const Q = new TH.Group(); Q.add(G); return { group: Q, spin: 'sway', tilt: 0 }; }
    return { group: G, spin: 'full', tilt: 0 };
  }

  /* ───────── מוצרים עם צורה משלהם ───────── */
  function teddy(it, art) {
    const TH = T(), G = new TH.Group(), s = it.sz, col = it.col, m = mat('plush', col), m2 = mat('plush', it.face || '#F6EBDD'), blk = phys({ color: 0x17130F, roughness: .15, clearcoat: 1 });
    const mk = it.ears === 'monkey'; const ball = (r, x, y, z, k = [1, 1, 1], q = m) => { const o = mesh(new TH.SphereGeometry(r * s, 40, 30), q, x * s, y * s, z * s); o.scale.set(...k); G.add(o); return o; };
    ball(.27, 0, .32, 0, [1.06, .96, .95]); if (mk) { [-1, 1].forEach(q => ball(.1, q * .075, .385, .17, [1, 1.05, .9], m2)); } ball(mk ? .15 : .12, 0, mk ? .245 : .26, mk ? .165 : .22, [1.15, .85, .8], m2); if (mk) G.add(wire([v3(-.07 * s, .235 * s, .285 * s), v3(-.04 * s, .2 * s, .287 * s), v3(0, .188 * s, .288 * s), v3(.04 * s, .2 * s, .287 * s), v3(.07 * s, .235 * s, .285 * s)], .005 * s, blk)); ball(mk ? .018 : .032, 0, mk ? .29 : .3, mk ? .285 : .32, [1.3, 1, .8], blk); [-1, 1].forEach(q => { ball(.026, q * (mk ? .07 : .1), mk ? .385 : .37, mk ? .255 : .235, [1, 1, .7], blk);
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
    const TH = T(), G = new TH.Group(), r = 45, gl = phys({ color: 0xF2FAFF, roughness: .02, transparent: true, opacity: .13, clearcoat: 1, clearcoatRoughness: .02 });
    G.add(mesh(new TH.SphereGeometry(r, 64, 48, 0, PI * 2, 0, PI * .72), gl)); const pr = pts('soft', it.w * .8, it.h * .8), map = tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))); [false, true].forEach(f => { const c = capFace(pr, null, phys({ map, roughness: .6 }), f ? -.4 : .4, f); c.position.y = 7; G.add(c); });
    for (let i = 0; i < 90; i++) { const a = hash(i, 1) * 7, b = Math.acos(2 * hash(i, 2) - 1), q = r * .9 * Math.cbrt(hash(i, 3)); G.add(mesh(new TH.SphereGeometry(.9, 6, 5), phys({ color: 0xffffff, roughness: .6 }), q * Math.sin(b) * Math.cos(a), q * Math.cos(b), q * Math.sin(b) * Math.sin(a))); }
    G.add(mesh(new TH.CylinderGeometry(43, 47, 20, 64), it.clear ? mat('crystal', '#fff') : mat('gloss', it.col), 0, -r + 3, 0), mesh(new TH.CylinderGeometry(39, 40, 3, 64), phys({ color: 0xFBFCFD, roughness: .9 }), 0, -r + 14, 0)); return { group: G, spin: 'full', tilt: 0 };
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
    const TH = T(), G = new TH.Group(), P = [], R0 = 84, A0 = PI * .5 * R0, at = s => { const q = Math.sign(s), b = Math.abs(s); return b <= A0 ? [R0 * Math.sin(s / R0), R0 * Math.cos(s / R0), s / R0] : [q * R0 * (1 - .2 * Math.pow((b - A0) / 95, 2)), -(b - A0), q * PI / 2]; }; for (let i = 0; i <= 30; i++) { const p = at((i / 30 * 2 - 1) * (A0 + 95)); P.push(v3(p[0], p[1], 0)); }
    const m = mat('fabric', it.col); G.add(wire(P, 48, m)); [P[0], P[30]].forEach(p => G.add(mesh(new TH.SphereGeometry(48, 32, 24), m, p.x, p.y, 0)));
    const g = new TH.PlaneGeometry(it.w, it.h, 50, 16), A = g.attributes.position; for (let i = 0; i < A.count; i++) { const q = at(A.getX(i)), f = A.getY(i) / 50, r = 49 * Math.sin(f); A.setXYZ(i, q[0] + r * Math.sin(q[2]), q[1] + r * Math.cos(q[2]), 49.6 * Math.cos(f)); } g.computeVertexNormals(); G.add(mesh(g, phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { fabric: 'canvas' })), roughness: .95, side: TH.DoubleSide })));
    return { group: G, spin: 'sway', tilt: -.35 };
  }
  function kippah(it, art) {
    const TH = T(), G = new TH.Group(), R = 105, a = Math.asin(it.w / 2 / R), g = new TH.SphereGeometry(R, 72, 30, 0, PI * 2, 0, a), A = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < A.count; i++) { const x = A.getX(i), z = A.getZ(i), q = Math.hypot(x, z) / (it.w / 2), t = Math.atan2(z, x); U.setXY(i, .5 + x / it.w, .5 - z / it.w); A.setY(i, R * Math.cos(a) + (R * (1 - Math.cos(a)) + 12) * (1 - .62 * q - .38 * q * q) - 7 * Math.abs(Math.sin(t * 2)) * q * (1 - q) * 2.2); } g.computeVertexNormals();
    [0, 1, 2, 3].forEach(k => { const p = [], t = k * PI / 2; for (let i = 0; i <= 12; i++) { const q = i / 12; p.push(v3(q * it.w / 2 * Math.cos(t), R * Math.cos(a) + (R * (1 - Math.cos(a)) + 12) * (1 - .62 * q - .38 * q * q) + .3, q * it.w / 2 * Math.sin(t))); } G.add(wire(p, .55, mat('fabric', '#D8D5CC'))); });
    G.add(mesh(g, phys({ map: tex(ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'))), roughness: .45, side: TH.FrontSide })), mesh(g, phys({ color: 0xF3F1EC, roughness: .6, side: TH.BackSide }))); const r = mesh(new TH.TorusGeometry(it.w / 2, 1.8, 10, 90), mat('fabric', '#F4F2EC'), 0, R * Math.cos(a), 0); r.rotation.x = PI / 2; G.add(r);
    G.rotation.x = .75; const Q = new TH.Group(); Q.add(G); return { group: Q, spin: 'sway', tilt: 0 };
  }
  function cap(it, art) { // כובע תינוק: כיפה עם שפה מקופלת
    const TH = T(), G = new TH.Group(), R = 90, c = ink(it.w, it.h, '#FFFFFF', art(it.w, it.h, 'front'), { fabric: 'canvas', weave: .15 }), g = new TH.SphereGeometry(R, 60, 40, 0, PI * 2, 0, PI * .6); G.add(mesh(g, mat('fabric', '#FBFBF9')));
    const p = new TH.PlaneGeometry(it.w, it.h, 30, 30), A = p.attributes.position; for (let i = 0; i < A.count; i++) { const a = A.getX(i) / (R + 1), b = A.getY(i) / (R + 1) + .32; A.setXYZ(i, (R + 1) * Math.sin(a) * Math.cos(b), (R + 1) * Math.sin(b), (R + 1) * Math.cos(a) * Math.cos(b)); } p.computeVertexNormals(); G.add(mesh(p, phys({ map: tex(c), roughness: .95 })));
    const r = mesh(new TH.TorusGeometry(R * .96, 9, 14, 80), mat('fabric', '#F1EFE9'), 0, -R * .3, 0); r.rotation.x = PI / 2; r.scale.z = 1.8; G.add(r); return { group: G, spin: 'sway', tilt: .1 };
  }
  function spin(it, art) { // שבשבת מתכת: טבעות סביב התמונה, מסובבות מעט
    const TH = T(), G = new TH.Group(), n = 5, w = it.w, map = tex(ink(w, w, '#FFFFFF', art(w, w, 'front'))), sh = it.ps || 'rect';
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
    const TH = T(), G = new TH.Group(), r = it.w / 2 + 9, bk = mat('plastic', '#1B1C1F'); const b = mesh(new TH.CylinderGeometry(r, r, 24, 72), bk); b.rotation.x = PI / 2; G.add(b); G.add(tube(roundRectPts(r * 1.9, r * 1.5, r * .62, 12).map(([x, y]) => [x * (1 - .18 * (y / r)) + r * .1, y - r * 1.3]), 9, bk));
    [false, true].forEach(f => G.add(capFace(ellipsePts(it.w / 2, it.w / 2), null, phys({ map: tex(ink(it.w, it.w, '#FFFFFF', art(it.w, it.w, 'front'))), roughness: .25, clearcoat: .8 }), f ? -12.4 : 12.4, f)));
    G.add(wire([v3(-r * .7, -r * .6, 0), v3(-r * 1.5, -r * 1.1, 0), v3(-r * 1.3, -r * 1.7, 0), v3(-r * 2, -r * 2, 0)], 2.6, mat('fabric', '#2A2B2E'))); G.add(mesh(new TH.TorusGeometry(8, 2, 8, 24), mat('metal', STEEL), -r * 2.05, -r * 2.08, 0)); return { group: G, spin: 'full', tilt: 0 };
  }

  Object.assign(S3.BUILD, { 'g-plate': plate, 'g-turn': turn, 'g-bag': bag, 'g-soft': soft, 'g-cloth': cloth, 'g-wear': wear, 'g-box': box, 'g-teddy': teddy, 'g-globe': globe, 'g-umbrella': umbrella, 'g-chair': chair, 'g-neck': neck, 'g-kippah': kippah, 'g-cap': cap, 'g-spin': spin, 'g-sash': sash, 'g-leash': leash });
  /* צבע נבחר: הדריסות של הצבע (col / inner / …) מתמזגות למוצר לפני הבנייה */
  Object.keys(S3.BUILD).filter(k => /^g-/.test(k)).forEach(k => { const f = S3.BUILD[k]; S3.BUILD[k] = (it, art, opt, id) => { const v = it.colors && (it.colors[opt && opt.color] || it.colors[Object.keys(it.colors)[0]]); const res = f(v ? Object.assign({}, it, v) : it, art, opt, id); res.group.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { const see = m.transparent && m.opacity < .6, metal = m.metalness > .3; m.userData.env = m.metalness > .7 ? 1.3 : metal ? .85 : see ? 1 : .22; if (see || m.userData.lin) return; m.userData.lin = true; m.color.convertSRGBToLinear(); if (!metal && lum(m.color) > .85) m.color.multiplyScalar(.93); }); }); return res; }; }); // השתקפות חלשה לחומרים לא־מתכתיים: שחור נשאר שחור והצבעים לא נשטפים. הצבעים נכתבו כצבעי מסך, והציור עובד בלינארי — בלי ההמרה אדום יוצא ורוד
  /* כוסות ובקבוקים ותיקים לפי תמונת המוצר: כוס חיבוק עם ידית ומכסה שקוף, גביע עגול, בקבוק עם פקק ושאקל, בקבוק עם קשית, מגה מאג */
  const lidC = (y, r) => [[[[0, y], [r - 6, y], [r + .8, y + 2], [r + 1.2, y + 7], [r - 2, y + 9], [r - 9, y + 6], [0, y + 6]], '#DCE3E8', 'crystal'], [[[r - .6, y - 5], [r + .3, y - 5], [r + .4, y + 1], [r - .8, y + 1]], '#C9CDD3', 'metal']];
  const HUG = { kind: 'g-turn', mat: 'metal', prof: [[0, 0], [18, 0], [27, 3], [34, 11], [38.5, 24], [40, 40], [40.5, 116]], py: 66, hd: ['D', 30, 68, 6], add: lidC(116, 40.5) };
  const TWO = { '8714-3': {}, '8714-4': { col: '#C9CDD3' } };
  Object.entries({
    '8714-1': { name: 'האג מאג טרמי', w: 200, h: 90, k: HUG }, '8714-2': { name: 'האג מאג טרמי — פנינה נוצצים', w: 200, h: 90, k: { ...HUG, col: '#EFE9E1', glit: true } },
    '8714-3': { name: 'גביע יין נירוסטה', w: 200, h: 70, k: { kind: 'g-turn', mat: 'metal', colors: TWO, prof: [[0, 0], [36, 0], [37, 2], [30, 5], [9, 9], [5, 16], [5, 66], [10, 73], [26, 81], [37, 94], [42, 114], [42, 140], [38, 176]], py: 138, add: lidC(176, 38) } },
    '8703-2': { name: 'בקבוק אלומיניום 600 מ״ל', w: 200, h: 110, k: { kind: 'g-turn', mat: 'metal', prof: [[0, 0], [33, 0], [36, 3], [36, 138], [34.5, 150], [29, 163], [21, 172], [18, 175], [18, 180]], py: 72, add: [[[[0, 179], [20, 179], [20, 195], [18, 198], [0, 198]], '#1E2023', 'plastic'], [[[0, 197], [9, 197], [10, 203], [7, 210], [0, 212]], '#FBFBF9', 'gloss']], tubes: [[[[-17, 192, 0], [-25, 199, 0], [-18, 214, 0], [0, 219, 0], [18, 214, 0], [25, 199, 0], [17, 192, 0]], 2.6, '#1E2023'], [[[-24, 204, 0], [-34, 206, 0], [-46, 190, 0], [-48, 168, 0], [-42, 160, 0], [-37, 170, 0], [-30, 194, 0], [-24, 203, 0]], 1.9, '#C2C6CB', 'metal']] } },
    '8703-1': { name: 'בקבוק עם קשית', w: 200, h: 110, k: { kind: 'g-turn', mat: 'metal', prof: [[0, 0], [33, 0], [36, 3], [36, 162], [33, 170]], py: 82, add: [[[[0, 168], [34, 168], [34, 190], [30, 198], [0, 200]], '#1E2023', 'plastic']], tubes: [[[[-30, 186, 0], [-44, 202, 0], [-36, 222, 0], [-12, 222, 0], [4, 206, 0], [8, 198, 0]], 5, '#1E2023'], [[[12, 197, 0], [16, 212, 0], [28, 226, 0]], 5.5, '#33363B', 'gloss']] } },
    '8715-1': { name: 'מגה מאג טרמי עם קשית', w: 220, h: 210, k: { kind: 'g-turn', mat: 'metal', prof: [[0, 0], [36, 0], [38, 3], [43, 215]], py: 109, hd: ['D', 48, 150, 7], add: lidC(215, 43), tubes: [[[[-12, 30, 0], [-12, 224, 0], [-22, 280, 0]], 3.2, '#DCE8EE', 'crystal']] } }
  }).forEach(([id, { k, ...o }]) => { S3.ITEMS[id] = { ...o, ...k }; });
  C.items.forEach(i => { S3.ITEMS[i.id] = Object.assign({ name: i.name, w: i.w, h: i.h, two: i.two }, i.k); });
})(window);
