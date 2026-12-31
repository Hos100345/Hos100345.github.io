// קריאת קובץ רקמה DST וציור שלו (W-119). התמונה מצוירת מהתפרים שבקובץ עצמו.
(() => {
  // bytes → {segs:[[x0,y0,x1,y1,צבע]…] במ"מ, w, h, stitches, colors, x0, y0}
  function parse(u8) {
    if (u8.length < 515 || u8[0] !== 0x4c || u8[1] !== 0x41) throw new Error('not_dst');
    const b = (v, n) => (v >> n) & 1, segs = [];
    let x = 0, y = 0, col = 0, n = 0, pending = false, ended = false, L = 1e9, T = 1e9, R = -1e9, B = -1e9, down = false;
    for (let i = 512; i + 2 < u8.length; i += 3) {
      const a = u8[i], c = u8[i + 1], d = u8[i + 2];
      if ((d & 0xf3) === 0xf3) { ended = true; break; }
      const px = x, py = y;
      x += (b(d,2)-b(d,3))*81 + (b(c,2)-b(c,3))*27 + (b(a,2)-b(a,3))*9 + (b(c,0)-b(c,1))*3 + (b(a,0)-b(a,1));
      y -= (b(d,5)-b(d,4))*81 + (b(c,5)-b(c,4))*27 + (b(a,5)-b(a,4))*9 + (b(c,7)-b(c,6))*3 + (b(a,7)-b(a,6));
      if ((d & 0xc3) === 0xc3) { pending = true; down = false; continue; }   // החלפת צבע
      if ((d & 0xc3) === 0x83) { down = false; continue; }                   // קפיצה, בלי תפר
      if (pending) { if (n) col++; pending = false; }
      n++;
      if (down && (px !== x || py !== y)) segs.push([px/10, py/10, x/10, y/10, col]);
      down = true;
      L = Math.min(L, x); R = Math.max(R, x); T = Math.min(T, y); B = Math.max(B, y);
    }
    if (!n || !segs.length) throw new Error('empty_dst');
    return { segs, w: (R-L)/10, h: (B-T)/10, x0: L/10, y0: T/10, stitches: n, colors: col + 1, ended };
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // בהיר יותר בלי לשנות גוון: חיתוך ב-255 הפך צהוב לירקרק
  const css = (c, k) => { const m = Math.max(1, ...c), q = Math.min(k, 255 / m), t = Math.min(.4, Math.max(0, k * m / 255 - 1)); return `rgb(${c.map(v => Math.max(0, Math.round(v * q + (255 - v * q) * t))).join()})`; };
  // מצייר על קנבס ברוחב maxPx לכל היותר. fabric=null: רק החוטים, רקע שקוף (המוצרים, S-361). השוליים: pad
  const padOf = d => Math.max(d.w, d.h) * .09 + 2;
  function draw(cv, d, hexes, maxPx = 1200, fabric = '#ece3d2') {
    const pad = padOf(d), W = d.w + pad*2, H = d.h + pad*2;
    const s = Math.min(maxPx / W, maxPx / H, 14);
    cv.width = Math.round(W*s); cv.height = Math.round(H*s);
    const g = cv.getContext('2d'); 
    if (fabric) { g.fillStyle = fabric; g.fillRect(0, 0, cv.width, cv.height); }
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const f = rgb(fabric || '#ffffff'), dots = !fabric ? 0 : Math.min(26000, cv.width * cv.height / 28);
    for (let i = 0; i < dots; i++) { g.fillStyle = css(f, .9 + rnd() * .17); g.fillRect(rnd()*cv.width, rnd()*cv.height, 2 + rnd()*4, 2 + rnd()*3); }
    g.lineCap = 'round';
    const X = x => (x - d.x0 + pad) * s, Y = y => (y - d.y0 + pad) * s;
    const line = (q, w, st, cut = 0) => { const dx = (q[2]-q[0])*cut, dy = (q[3]-q[1])*cut; g.strokeStyle = st; g.lineWidth = Math.max(.6, w*s); g.beginPath(); g.moveTo(X(q[0]+dx), Y(q[1]+dy)); g.lineTo(X(q[2]-dx), Y(q[3]-dy)); g.stroke(); };
    g.save(); g.translate(.25*s, .45*s); for (const q of d.segs) line(q, .6, 'rgba(70,55,35,.16)'); g.restore();
    const cols = Array.from({ length: d.colors }, (_, i) => rgb(hexes[i] || '#888888'));
    for (const q of d.segs) {
      const len = Math.hypot(q[2]-q[0], q[3]-q[1]) || 1, k = .86 + .3 * Math.abs((q[2]-q[0]) / len), c = cols[q[4]];
      line(q, .44, css(c, .55*k)); line(q, .27, css(c, 1.08*k)); if (len > 1) line(q, .1, css(c.map(v => v + 22), 1.2*k), .25);
    }
  }
  window.DST = { parse, draw, pad: padOf };
})();
