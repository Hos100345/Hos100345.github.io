/* openers.js — S-309: קווי המתאר של פותחני הבקבוקים (קטלוג זיקית 2026, עמ' 182–185), במ"מ, y למטה, הפינה השמאלית-עליונה = 0,0.
 * מקור אחד לשני הצדדים: העורך השטוח בסטודיו (subPts, חורים) והתלת־ממד (js/subl-3d.js, buildOpener).
 * out = גוף המתכת/הפלסטיק · holes = פתחים · px,py = איפה יושב שטח ההדפסה (w×h של SUB_ITEMS) על הגוף · face = צורת שטח ההדפסה.
 * המידות החיצוניות ושטח ההדפסה מהקטלוג; הפתחים נמדדו מתמונות הקטלוג — קירוב, לא שבלונת חיתוך.
 * ⛔ שינוי כאן = להעלות ?v= ב-studio/index.html. */
(function (W) {
  'use strict';
  var PI = Math.PI;
  // מצולע עם פינות מעוגלות: [x, y, רדיוס]
  function rp(P, n) {
    n = n || 8; var out = [], N = P.length;
    P.forEach(function (p, i) {
      var a = P[(i + N - 1) % N], b = P[(i + 1) % N], r = p[2] || 0, la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      if (!r) { out.push([p[0], p[1]]); return; }
      var ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
      var ang = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))), t = Math.min(r / Math.tan(ang / 2), la * .5, lb * .5);
      var s = [p[0] + ua[0] * t, p[1] + ua[1] * t], e = [p[0] + ub[0] * t, p[1] + ub[1] * t];
      for (var k = 0; k <= n; k++) { var u = k / n, v = 1 - u; out.push([v * v * s[0] + 2 * v * u * p[0] + u * u * e[0], v * v * s[1] + 2 * v * u * p[1] + u * u * e[1]]); }
    });
    return out;
  }
  function circ(cx, cy, r, n) { var P = []; n = n || 48; for (var i = 0; i < n; i++) { var a = i / n * PI * 2; P.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return P; }
  function stadium(w, h) { var r = w / 2, P = [], i; for (i = 0; i <= 32; i++) P.push([r + r * Math.cos(PI + i / 32 * PI), r + r * Math.sin(PI + i / 32 * PI)]); for (i = 0; i <= 32; i++) P.push([r + r * Math.cos(i / 32 * PI), h - r + r * Math.sin(i / 32 * PI)]); return P; }
  // הפתח הקלאסי של פלטה: רחב למעלה, "אוזניים", ולשון שתופסת את הפקק למטה
  function plateHole(cx, y) { return rp([[cx - 16, y, 3], [cx - 8, y + 1.6, 6], [cx + 8, y + 1.6, 6], [cx + 16, y, 3], [cx + 12.5, y + 21, 3], [cx + 9.5, y + 21, 2], [cx + 7.5, y + 16, 2], [cx - 7.5, y + 16, 2], [cx - 9.5, y + 21, 2], [cx - 12.5, y + 21, 3]]); }
  function cap(R, r, n) { var P = []; for (var i = 0; i < n * 8; i++) { var k = (i % 8) / 8, a = i / (n * 8) * PI * 2; P.push([R + (k < .5 ? R : r) * Math.cos(a), R + (k < .5 ? R : r) * Math.sin(a)]); } return P; }
  function clip() { var P = [], c = 27.5, R = 27.5, hw = 18.5, cy = 80 - R, a0 = -PI / 2 + Math.asin(hw / R), i;
    for (i = 0; i <= 60; i++) { var a = a0 + i / 60 * (2 * PI - 2 * (a0 + PI / 2)); P.push([c + R * Math.cos(a), cy + R * Math.sin(a)]); }
    rp([[c - hw, cy - 18, 0], [c - hw, 0, 5], [c + hw, 0, 5], [c + hw, cy - 18, 0]]).forEach(function (p) { P.push(p); }); return P; }
  var bottle = rp([[10.3, 0, 2], [26.7, 0, 2], [27.2, 4, 1], [26.2, 9, 1], [30.6, 53, 6], [37, 63, 5], [37, 142, 4], [0, 142, 4], [0, 63, 5], [6.4, 53, 6], [10.8, 9, 1], [9.8, 4, 1]]);

  W.OPENERS = {
    '8671': { mat: 'leather', bw: 30, bh: 51, px: 0, py: 21, t: 5,
      out: rp([[0, 0, 11], [30, 0, 11], [30, 51, 12], [0, 51, 12]]),
      holes: [rp([[4, 3.5, 6], [26, 3.5, 6], [26, 18.5, 1.5], [22, 18.5, 1], [18, 15.5, 1.5], [12, 15.5, 1.5], [8, 18.5, 1], [4, 18.5, 1.5]])],
      face: rp([[0, 0, .6], [30, 0, .6], [30, 30, 12], [0, 30, 12]]), hole: [15, 27, 1.2] },
    '8678': { mat: 'leather', bw: 55, bh: 95, px: 0, py: 40, t: 5,
      out: rp([[0, 0, 2], [55, 0, 2], [55, 95, 2], [0, 95, 2]]), holes: [plateHole(27.5, 10)],
      face: rp([[0, 0, 1.5], [55, 0, 1.5], [55, 55, 1.5], [0, 55, 1.5]]), hole: [47.5, 48, 1.7] },
    '8672': { mat: 'leather', bw: 40, bh: 180, px: 0, py: 38, t: 5, out: stadium(40, 180),
      holes: [rp([[4, 16.5, 4], [36, 16.5, 4], [35.5, 31, 5], [28, 30.5, 3], [20, 28.5, 6], [12, 30.5, 3], [4.5, 31, 5]]), circ(20, 160, 15)],
      face: rp([[0, 0, .8], [40, 0, .8], [40, 100, .8], [0, 100, .8]]) },
    '8705-1': { mat: 'silver', bw: 37, bh: 142, px: 0, py: 0, t: 2.2, out: bottle, face: bottle,
      holes: [rp([[6, 119.5, 2], [10, 119.5, 1.5], [12, 122, 1], [25, 122, 1], [27, 119.5, 1.5], [31, 119.5, 2], [34, 137, 3], [28, 137, 4], [18.5, 133.5, 9], [9, 137, 4], [3, 137, 3]])] },
    '8705-2': { mat: 'white', bw: 55, bh: 85, px: 0, py: 0, t: 2.2, out: rp([[0, 0, 3], [55, 0, 3], [55, 85, 3], [0, 85, 3]]), face: rp([[0, 0, 3], [55, 0, 3], [55, 85, 3], [0, 85, 3]]), holes: [plateHole(28, 7.5)] },
    '8705-3': { mat: 'silver', bw: 40, bh: 175, px: 0, py: 0, t: 2.2, out: stadium(40, 175), face: stadium(40, 175),
      holes: [circ(20, 20.5, 16.4), rp([[6, 145, 4], [12, 145, 3], [20, 147.5, 9], [28, 145, 3], [34, 145, 4], [37.5, 153, 4], [35.5, 161, 2], [4.5, 161, 2], [2.5, 153, 4]])] },
    '8705-4': { mat: 'black', bw: 55, bh: 80, px: 2.5, py: 27.5, t: 9, out: clip(), holes: [], face: circ(25, 25, 25, 72), disc: true, ribs: true },
    '8705-5': { mat: 'black', bw: 80, bh: 80, px: 15, py: 15, t: 12, out: cap(40, 37.6, 21), holes: [], face: circ(25, 25, 25, 72), disc: true, rim: 34 }
  };
  // הפתחים בקואורדינטות של שטח ההדפסה — העורך מצייר אותם כדי שלא ישימו שם פנים או כיתוב
  Object.keys(W.OPENERS).forEach(function (k) { var o = W.OPENERS[k]; o.cut = o.px || o.py || o.mat === 'leather' ? [] : o.holes; if (o.hole) o.cut = [circ(o.hole[0], o.hole[1], o.hole[2], 20)]; });
})(window);
