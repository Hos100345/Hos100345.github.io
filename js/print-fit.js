/* print-fit.js — S-131/G-45: שטח ההדפסה האמיתי של כל מתנה מזיקית על התמונה הנקייה שלה, וההלבשה של ההדפסה עליו בקוד.
 * משותף לעמוד המשחקים (js/zikit-products.js — דף המוצר) ולסטודיו (js/subl-3d.js — המוצר למעלה עם העיצוב של הלקוח).
 * לכל מפתח: sku (מק"ט זיקית = SUB_ITEMS בסטודיו), mm = גובה המוצר בתמונה במ"מ (לקנה מידה בבמה), והצורה:
 *   area: 4 נקודות ב-0..1 של התמונה (tl,tr,br,bl) — מישור, גם בפרספקטיבה · cyl: {cx,x0,x1,y0,y1} — גליל, ההדפסה עוטפת רק את החזית הנראית
 *   heart / ellipse: תיבה [x0,y0,x1,y1] · alpha/blend: איך ההדפסה "נבלעת" בחומר (זכוכית/בד שקופים יותר; ספל פלא שחור = source-over)
 * התמונות: images/games/zikit/<key>.webp, 900×900 עם שקיפות. ⛔ שינוי כאן = להעלות ?v= בשני הדפים (games/index.html, studio/index.html).
 * PRINTFIT.render(canvas, spec, productImg, printImg|null) · PRINTFIT.load(key, base) · PRINTFIT.P · PRINTFIT.BY_SKU */
(function () {
  'use strict';
  var P = {
    'enamel':      { mm: 130, sku: '8724-3', name: 'ספל אמייל ענק עם מכסה', size: '700 מ״ל · הדפסה 20×7 ס״מ', cyl: { cx: .41, x0: .10, x1: .72, y0: .44, y1: .86 } },
    'mug-neon':    { mm: 100, sku: '8514', name: 'ספל נאון', size: '300 מ״ל · הדפסה 20×9.5 ס״מ', cyl: { cx: .38, x0: .07, x1: .70, y0: .25, y1: .85 } },
    'mug-magic':   { mm: 100, sku: '8503-1', name: 'ספל פלא — ההדפסה מתגלה בחום', size: '300 מ״ל · הדפסה 19×8 ס״מ', cyl: { cx: .37, x0: .05, x1: .70, y0: .24, y1: .85 }, blend: 'source-over' },
    'mug-spoon':   { mm: 100, sku: '8510', name: 'ספל עם כפית', size: '300 מ״ל · הדפסה 20×9.5 ס״מ', cyl: { cx: .35, x0: .08, x1: .62, y0: .27, y1: .86 } },
    'hugmug':      { mm: 150, sku: '8714-1', name: 'האג מאג טרמי', size: 'נירוסטה · הדפסה בחזית', cyl: { cx: .38, x0: .10, x1: .66, y0: .30, y1: .80 } },
    'wine':        { mm: 160, sku: '8714-3', name: 'גביע יין נירוסטה', size: 'הדפסה על הכוס', cyl: { cx: .50, x0: .33, x1: .68, y0: .15, y1: .45 } },
    'megamug':     { mm: 240, sku: '8715-1', name: 'מגה מאג טרמי עם קשית', size: '600 מ״ל · הדפסה 22×21 ס״מ', cyl: { cx: .45, x0: .30, x1: .60, y0: .30, y1: .85 } },
    'thermo':      { mm: 170, sku: '8706-1', name: 'ספל טרמי נירוסטה', size: '400 מ״ל · הדפסה 20×9 ס״מ', cyl: { cx: .31, x0: .10, x1: .54, y0: .25, y1: .78 } },
    'bottle':      { mm: 240, sku: '8703-2', name: 'בקבוק אלומיניום 600 מ״ל', size: 'הדפסה סביב הבקבוק', cyl: { cx: .50, x0: .34, x1: .65, y0: .45, y1: .88 } },
    'bottle-straw':{ mm: 250, sku: '8703-1', name: 'בקבוק עם קשית', size: 'הדפסה סביב הבקבוק', cyl: { cx: .53, x0: .40, x1: .66, y0: .40, y1: .85 } },
    'basalt':      { mm: 230, sku: '8582', name: 'אבן בזלת 12×22', size: 'אבן טבעית · הדפסה על הפן הלבן', area: [[.34, .13], [.67, .13], [.67, .85], [.34, .85]] },
    'basalt-heart':{ mm: 210, sku: '8589', name: 'אבן בזלת לב 20×20', size: 'אבן טבעית · הדפסה על הפן הלבן', heart: [.15, .08, .85, .78] },
    'woodphoto':   { mm: 220, sku: '8360-4', name: 'תמונה על עץ עם רגל ניקל', size: '15×20 ס״מ · הדפסה מלאה', area: [[.37, .09], [.68, .04], [.67, .85], [.37, .91]] },
    'glass':       { mm: 240, sku: '6452', name: 'תמונה על זכוכית עם מעמד', size: '18×23 ס״מ', area: [[.09, .08], [.90, .06], [.90, .71], [.12, .87]], alpha: .9 },
    'board':       { mm: 230, sku: '6458', name: 'לוח חיתוך זכוכית', size: '20×28 ס״מ · הדפסה מלאה', area: [[.13, .27], [.86, .27], [.96, .70], [.04, .70]] },
    'crystal':     { mm: 210, sku: '6424', name: 'מגן קריסטל', size: '15×20 ס״מ', area: [[.16, .13], [.78, .09], [.83, .86], [.15, .90]], alpha: .92 },
    'clock':       { mm: 260, sku: '8022-3', name: 'שעון עמוד LOVE', size: 'הדפסה על לוח השעון 20×20', ellipse: [.39, .37, .59, .57], stretch: true },
    'woodshape':   { mm: 210, sku: '6101-H20', name: 'לב מעץ מבריק', size: '20 ס״מ · הדפסה מלאה', heart: [.11, .06, .95, .90] },
    'tin':         { mm: 120, sku: '8707-3', name: 'קופסת מתכת עגולה', size: 'קוטר 15 ס״מ · הדפסה על המכסה', ellipse: [.11, .14, .89, .60], stretch: true },
    'bracelet':    { mm: 70, sku: '9172-1', name: 'צמיד אלומיניום', size: 'רוחב 3.5 ס״מ', cyl: { cx: .50, x0: .05, x1: .95, y0: .36, y1: .68 } },
    'hairbrush':   { mm: 230, sku: '8670-1', name: 'מברשת שיער', size: 'הדפסה 6.5×10.5 ס״מ', area: [[.0413, .3989], [.173, .2976], [.5515, .4349], [.4904, .5717]], radius: .07 } /* S-327: צילום אמיתי, המברשת שוכבת */,
    'magnet':      { mm: 160, sku: '8381', name: 'מגנט עץ 10×15', size: 'הדפסה מלאה', area: [[.21, .07], [.77, .05], [.81, .92], [.21, .95]] },
    'leather':     { mm: 260, sku: '8609', name: 'תמונה מעור עם מעמד', size: '20×25 ס״מ', area: [[.23, .06], [.82, .05], [.70, .91], [.11, .82]] },
    'scale':       { mm: 280, sku: '9608', name: 'משקל זכוכית דיגיטלי', size: '26×26 ס״מ · הדפסה מלאה', area: [[.09, .07], [.91, .07], [.95, .91], [.05, .91]], radius: .06 },
    'apron-purple':{ mm: 700, sku: 'apron-p', name: 'סינר סגול עם כיס להדפסה', size: 'הדפסה על הכיס הלבן 18×25.5 ס״מ', area: [[.352, .205], [.566, .205], [.566, .44], [.352, .44]] }, // S-226: תמונה של הושעיה, רקע הוסר
    'apron':       { mm: 790, sku: '7603', name: 'סינר מבוגר', size: '58×79 ס״מ · הדפסה 34×38 ס״מ באמצע', body: { w: 580, h: 790, pw: 340, ph: 380, top: 235, box: [.03, .115, .97, .985] }, alpha: .92 }, // S-226: צילום אמיתי של הושעיה · S-366: w/h = מידת הסינר (מהקטלוג, לאמת במדידה), pw/ph = ההדפסה, top = מהקצה העליון של הבד
    'backpack-red':{ mm: 330, sku: '7309-1', name: 'תיק גב לגן עם קלפה', size: 'הדפסה על הקלפה הלבנה 23.5×19 ס״מ', area: [[.035, .245], [.81, .19], [.862, .768], [.04, .79]], alpha: .95 }, // S-244 הצילום של הושעיה
    // S-247: שאר הקטלוג — תמונת המוצר = רינדור התלת־ממד (js/subl-3d.js), שטח ההדפסה נמדד מהרינדור
    'z-8585':{ mm: 200, sku: '8585', name: 'אבן בזלת 30×20', size: '30×20 ס״מ', area: [[0.157, 0.183], [0.874, 0.208], [0.861, 0.779], [0.168, 0.671]] },
    'z-8360-1':{ mm: 200, sku: '8360-1', name: 'תמונה מעץ עם רגל ניקל (קטן)', size: '15×10 ס״מ', area: [[0.039, 0.131], [0.889, 0.154], [0.873, 0.872], [0.059, 0.723]] },
    'z-6451':{ mm: 200, sku: '6451', name: 'זכוכית דקה 30×16 עם מעמד יהלום', size: '30×16 ס״מ', area: [[0.126, 0.174], [0.95, 0.198], [0.938, 0.748], [0.138, 0.632]] },
    'z-6443':{ mm: 200, sku: '6443', name: 'זכוכית 23×18 עם מסגרת מראה', size: '23×18 ס״מ', area: [[0.126, 0.05], [0.941, 0.047], [0.922, 0.846], [0.143, 0.714]] },
    'z-6422':{ mm: 200, sku: '6422', name: 'מגן קריסטל 10×15', size: '10×15 ס״מ', area: [[0.314, 0.087], [0.76, 0.086], [0.746, 0.872], [0.324, 0.793]] },
    'z-6101-R20':{ mm: 200, sku: '6101-R20', name: 'עיגול מעץ מבריק 20 ס״מ', size: 'קוטר 20 ס״מ', ellipse: [0.2, 0.179, 0.844, 0.923], stretch: true },
    'z-6115-1':{ mm: 200, sku: '6115-1', name: 'לוח עץ אינסטגרם ל-9 תמונות', size: '61×61 · 9 תמונות ס״מ', area: [[0.148, 0.049], [0.897, 0.038], [0.874, 0.962], [0.168, 0.818]] },
    'z-8310-4':{ mm: 200, sku: '8310-4', name: 'מפתח ברכה FAMILY (3 מתלים)', size: '38×15 · עיגול 11 ס״מ', ellipse: [0.164, 0.062, 0.882, 0.896], stretch: true },
    'z-8201':{ mm: 200, sku: '8201', name: 'שלט עץ דק לדלת', size: 'כ-20×11 ס״מ', area: [[0.13, 0.22], [0.937, 0.252], [0.926, 0.787], [0.149, 0.674]] },
    'z-6111':{ mm: 200, sku: '6111', name: 'ספרה מעץ עם רגל ניקל', size: 'A4 ס״מ', area: [[0.192, 0.047], [0.723, 0.039], [0.712, 0.962], [0.214, 0.853]] },
    'z-9613':{ mm: 200, sku: '9613', name: 'דיסק און קי 16GB מעץ מואר', size: '3.7×7 · עיגול 3.6 ס״מ', ellipse: [0.274, 0.108, 0.677, 0.582], stretch: true },
    'z-9609':{ mm: 200, sku: '9609', name: 'סוללת גיבוי 5000mAh עם תמונה', size: '6.3×10.9 ס״מ', area: [[0.252, 0.063], [0.664, 0.057], [0.666, 0.944], [0.27, 0.876]] },
    'z-9802-4':{ mm: 200, sku: '9802-4', name: 'מלבן שלג עם תמונה 16×11', size: '16×11 · תמונה 15×10 ס״מ', area: [[0.207, 0.172], [0.913, 0.194], [0.897, 0.764], [0.216, 0.657]] },
    'z-8193':{ mm: 200, sku: '8193', name: 'מעמד אקריל לשתי תמונות 10×15', size: '10×15 ×2 ס״מ', area: [[0.158, 0.179], [0.92, 0.214], [0.908, 0.707], [0.167, 0.602]] },
    'z-7175-11':{ mm: 200, sku: '7175-11', name: 'ציפה לכרית כיסא 40×40', size: '40×40 ס״מ', area: [[0.167, 0.064], [0.892, 0.056], [0.874, 0.953], [0.184, 0.819]] },
    'z-7362-5':{ mm: 200, sku: '7362-5', name: 'אריזת מתנה פשתן 10×15', size: '10×15 ס״מ', area: [[0.28, 0.097], [0.726, 0.087], [0.721, 0.919], [0.294, 0.848]] },
    'z-7307-4':{ mm: 200, sku: '7307-4', name: 'תיק שרוכים בד 40×33', size: '40×33 ס״מ · הדפסה מלאה', area: [[0.197, 0.144], [0.757, 0.14], [0.756, 0.912], [0.2, 0.861]] }, // S-283 מודל חדש עם שרוכים
    'z-7300-2':{ mm: 200, sku: '7300-2', name: 'כיסוי למזוודה 24״', size: '53×73 ס״מ · הדפסה 34×38 ס״מ באמצע, שני הצדדים', area: [[0.343, 0.38], [0.638, 0.378], [0.643, 0.722], [0.343, 0.715]] }, // S-283, S-349
    'z-7331':{ mm: 200, sku: '7331', name: 'קלמר דו־צדדי בד', size: '23×14.5 ס״מ', area: [[0.149, 0.229], [0.87, 0.261], [0.854, 0.816], [0.158, 0.701]] },
    'z-8519':{ mm: 110, sku: '8519', name: 'עציץ קרמיקה', size: 'גובה 10 ס״מ · קוטר 9 ס״מ · הדפסה מסביב לכל העציץ', area: [[0.164, 0.064], [0.838, 0.064], [0.737, 0.879], [0.264, 0.879]] }, // S-297: רינדור התלת־ממד, השטח נמדד מרינדור מג׳נטה
    'z-8714-2':{ mm: 200, sku: '8714-2', name: 'האג מאג טרמי — פנינה נוצצים', size: 'גובה 12 · קוטר 8 ס״מ', area: [[0.196, 0.197], [0.747, 0.196], [0.726, 0.798], [0.227, 0.809]] },
    'z-7402-2':{ mm: 200, sku: '7402-2', name: 'פד לעכבר מרובע', size: '23×19 ס״מ · הדפסה מלאה', area: [[0.256, 0.308], [0.899, 0.338], [0.819, 0.744], [0.059, 0.671]] }, // S-281
    'apron-kid':   { mm: 450, sku: '7602', name: 'סינר ילדים', size: '34×45 ס״מ · הדפסה 26×28 ס״מ באמצע', body: { w: 340, h: 450, pw: 260, ph: 280, top: 155, box: [.03, .115, .97, .985] }, alpha: .92 },
    'runner':      { mm: 420, sku: '7410-17', name: 'ראנר שולחן פשתן', size: '32×120 ס״מ', area: [[.10, .73], [.85, .23], [.92, .31], [.16, .82]], stretch: true },
    'doormat':     { mm: 450, sku: '7413', name: 'שטיחון כניסה', size: 'הדפסה 25×56 ס״מ', area: [[.17, .37], [.86, .36], [.88, .60], [.13, .63]], alpha: .9 }
  };
  /* S-366: מוצר עם body — התמונה והדפסה בקנה מידה אמיתי. body.w/h = מידת הבד במ"מ, box = איפה הבד יושב בתמונה (0..1). מכאן מחושבים mm, area ומקום התמונה (im) */
  Object.keys(P).forEach(function (k) {
    var p = P[k], b = p.body; if (!b) return;
    var fw = b.w / (b.box[2] - b.box[0]), fh = b.h / (b.box[3] - b.box[1]), S = Math.max(fw, fh), x0 = (1 - fw / S) / 2, y0 = (1 - fh / S) / 2;
    var cx = x0 + (b.box[0] + b.box[2]) / 2 * fw / S, t = y0 + (b.box[1] * fh + b.top) / S, w = b.pw / S / 2, h = b.ph / S;
    p.mm = S; p.im = [x0, y0, fw / S, fh / S]; p.area = [[cx - w, t], [cx + w, t], [cx + w, t + h], [cx - w, t + h]];
  });
  /* ── ציור: המוצר, ועליו ההדפסה בשטח ההדפסה בלבד ── */
  function cover(ctx, im, x, y, w, h) { var s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s; ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h); }
  function heartPath(ctx, x0, y0, x1, y1) {
    var w = x1 - x0, h = y1 - y0, cx = x0 + w / 2;
    ctx.beginPath(); ctx.moveTo(cx, y1);
    ctx.bezierCurveTo(x0 - w * .05, y0 + h * .55, x0 + w * .02, y0 - h * .08, cx, y0 + h * .22);
    ctx.bezierCurveTo(x1 - w * .02, y0 - h * .08, x1 + w * .05, y0 + h * .55, cx, y1); ctx.closePath();
  }
  function quadPath(ctx, q, W, H, r) {
    ctx.beginPath(); if (!r) { q.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0] * W, p[1] * H); }); ctx.closePath(); return; }
    var rr = r * W; q.forEach(function (p, i) { var a = q[(i + 1) % 4], b = q[(i + 2) % 4]; if (!i) ctx.moveTo((p[0] + a[0]) / 2 * W, (p[1] + a[1]) / 2 * H); ctx.arcTo(a[0] * W, a[1] * H, b[0] * W, b[1] * H, rr); }); ctx.closePath();
  }
  // ציור תמונה לתוך מרובע כללי (פרספקטיבה) — בפסים אנכיים, כל פס אפיני
  // הדף מסובב ב-90° כשהכיוון שלו הפוך מכיוון שטח ההדפסה בתמונה (לוח חיתוך 20×28 ששוכב, תמונת עץ 20×15 שעומדת)
  function orient(im, landscape) {
    var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight; if ((iw > ih) === landscape) return im;
    var c = document.createElement('canvas'); c.width = ih; c.height = iw; var x = c.getContext('2d'); x.translate(ih / 2, iw / 2); x.rotate(-Math.PI / 2); x.drawImage(im, -iw / 2, -ih / 2); return c;
  }
  function drawQuad(ctx, im, q, W, H, stretch) {
    im = orient(im, Math.hypot((q[1][0] - q[0][0]) * W, (q[1][1] - q[0][1]) * H) > Math.hypot((q[3][0] - q[0][0]) * W, (q[3][1] - q[0][1]) * H));
    var N = 48, s = Math.max(1, Math.min(im.width / (q[1][0] - q[0][0]) / W, 4));
    var cw = im.width, ch = im.height;
    // חיתוך cover ליחס של המרובע
    var qw = Math.hypot((q[1][0] - q[0][0]) * W, (q[1][1] - q[0][1]) * H), qh = Math.hypot((q[3][0] - q[0][0]) * W, (q[3][1] - q[0][1]) * H);
    var sc = Math.max(qw / cw, qh / ch), sw = qw / sc, sh = qh / sc, sx = (cw - sw) / 2, sy = (ch - sh) / 2;
    if (stretch && Math.max(qw / qh, cw / ch) / Math.min(qw / qh, cw / ch) < 3) { sw = cw; sh = ch; sx = 0; sy = 0; }   // רק כשזה באמת הדף (לא תמונת דמו ריבועית)   // ראנר: המרובע בפרספקטיבה צר בהרבה מהדף — מועכים במקום לחתוך
    for (var i = 0; i < N; i++) {
      var t0 = i / N, t1 = (i + 1) / N;
      var ax = (q[0][0] + (q[1][0] - q[0][0]) * t0) * W, ay = (q[0][1] + (q[1][1] - q[0][1]) * t0) * H;
      var bx = (q[0][0] + (q[1][0] - q[0][0]) * t1) * W, by = (q[0][1] + (q[1][1] - q[0][1]) * t1) * H;
      var dx = (q[3][0] + (q[2][0] - q[3][0]) * t0) * W, dy = (q[3][1] + (q[2][1] - q[3][1]) * t0) * H;
      // אפיני: (0,0)->a, (1,0)->b, (0,1)->d
      ctx.save(); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx + (bx - ax) * .02, by + (by - ay) * .02); ctx.lineTo(bx + (bx - ax) * .02 + (dx - ax), by + (by - ay) * .02 + (dy - ay)); ctx.lineTo(dx, dy); ctx.closePath(); ctx.clip();
      ctx.transform(bx - ax, by - ay, dx - ax, dy - ay, ax, ay);
      ctx.drawImage(im, sx + sw * t0, sy, sw / N, sh, 0, 0, 1, 1); ctx.restore();
    }
  }
  // גליל: ההדפסה עוטפת את החזית — כל פס זז לפי sin, מתכווץ לפי cos
  function drawCyl(ctx, im, c, W, H) {
    var R = (c.x1 - c.x0) / 2 * W, cx = c.cx * W, y0 = c.y0 * H, h = (c.y1 - c.y0) * H, N = 64;
    var span = Math.PI * .92, ar = (span * R) / h;   // רוחב "פרוש" של ההדפסה ביחס לגובה
    var sw = Math.min(im.width, im.height * ar), sh = sw / ar, sx = (im.width - sw) / 2, sy = (im.height - sh) / 2;
    for (var i = 0; i < N; i++) {
      var a0 = -span / 2 + span * i / N, a1 = -span / 2 + span * (i + 1) / N;
      var px0 = cx + R * Math.sin(a0), px1 = cx + R * Math.sin(a1);
      var w = Math.max(px1 - px0, .5), shade = .55 + .45 * Math.cos((a0 + a1) / 2);
      ctx.drawImage(im, sx + sw * i / N, sy, sw / N + 1, sh, px0, y0, w + .7, h);
      ctx.fillStyle = 'rgba(0,0,0,' + ((1 - shade) * .35).toFixed(3) + ')'; ctx.fillRect(px0, y0, w + .7, h);
    }
  }
  function render(cv, prod, im, printIm) {
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height; ctx.clearRect(0, 0, W, H);
    var R = prod.im || [0, 0, 1, 1]; ctx.drawImage(im, R[0] * W, R[1] * H, R[2] * W, R[3] * H);
    if (!printIm) return;
    ctx.save(); ctx.globalCompositeOperation = prod.blend || 'multiply'; ctx.globalAlpha = prod.alpha || 1;
    if (prod.cyl) { ctx.beginPath(); ctx.rect(prod.cyl.x0 * W - 2, prod.cyl.y0 * H, (prod.cyl.x1 - prod.cyl.x0) * W + 4, (prod.cyl.y1 - prod.cyl.y0) * H); ctx.clip(); drawCyl(ctx, printIm, prod.cyl, W, H); }
    else if (prod.area) { quadPath(ctx, prod.area, W, H, prod.radius); ctx.clip(); drawQuad(ctx, printIm, prod.area, W, H, prod.stretch); }
    else if (prod.heart) { var b = prod.heart; heartPath(ctx, b[0] * W, b[1] * H, b[2] * W, b[3] * H); ctx.clip(); cover(ctx, printIm, b[0] * W, b[1] * H, (b[2] - b[0]) * W, (b[3] - b[1]) * H); }
    else if (prod.ellipse) { var e = prod.ellipse; ctx.beginPath(); ctx.ellipse((e[0] + e[2]) / 2 * W, (e[1] + e[3]) / 2 * H, (e[2] - e[0]) / 2 * W, (e[3] - e[1]) / 2 * H, 0, 0, Math.PI * 2); ctx.clip(); if (prod.stretch) ctx.drawImage(printIm, e[0] * W, e[1] * H, (e[2] - e[0]) * W, (e[3] - e[1]) * H); else cover(ctx, printIm, e[0] * W, e[1] * H, (e[2] - e[0]) * W, (e[3] - e[1]) * H); }
    ctx.restore();
    // ההדפסה רק איפה שיש מוצר — מחוץ לגוף (שקיפות התמונה) לא נשאר כלום
    ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(im, 0, 0, W, H); ctx.restore();
    // ברק עדין מעל ההדפסה כדי שתשב "בתוך" החומר
    if (prod.cyl) { var g = ctx.createLinearGradient(prod.cyl.x0 * W, 0, prod.cyl.x1 * W, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.3, 'rgba(255,255,255,.18)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(prod.cyl.x0 * W, prod.cyl.y0 * H, (prod.cyl.x1 - prod.cyl.x0) * W, (prod.cyl.y1 - prod.cyl.y0) * H); ctx.restore(); }
  }
  function loadImg(src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = src; }); }
  var BY_SKU = {}; Object.keys(P).forEach(function (k) { P[k].key = k; BY_SKU[P[k].sku] = P[k]; });
  var cache = {};
  function load(key, base) { var src = (base || '../images/games/zikit/') + key + '.webp'; return cache[src] || (cache[src] = loadImg(src)); }
  window.PRINTFIT = { P: P, BY_SKU: BY_SKU, render: render, load: load };
})();
