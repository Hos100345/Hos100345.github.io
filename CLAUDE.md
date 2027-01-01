# CLAUDE.md — מחולל משחק Dobble

## סקירה
> 🗺️ **הריפו הזה מכיל שני מותגים — אתר הבלונים ועיצובישי (`store/`, `studio/`, `games/`, `matchito.html`, `play/`, `mikdash/`).** המפה של כל הריפואים (מערכת הניהול `hoshaya-quotes`, הבוט ועוד) והניתוב ביניהם: `CLAUDE.md` בריפו `Hos100345/Hos100345`.

> 📋 **לפני כל עבודה — לקרוא את `מרשם.md` (דף שער) ואת המרשם של התחום שלך:**
> `מרשם-מחולל.md` (`dobble.html` + `pencil-stickers.html`, מספור `D-n`) · `מרשם-סטודיו.md` (`studio/`, `S-n`) · `מרשם-אתר.md` (`index.html`, `css/`, `js/main.js`, `W-n`).
> בסיום כל משימה — לעדכן **רק** את המרשם של התחום שלך, באותו PR. ⛔ **אף סשן לא נוגע במרשם של תחום אחר** — כל הקונפליקטים בין סשנים מקבילים נבעו מכתיבה לאותו קובץ מרשם. שורה ששייכת לשני תחומים חיה בקובץ העיקרי ומקבלת שורת-הפניה בשני.

מחולל קלפי Dobble/Spot-It אישי — אפליקציית ווב חד-קובצית ב-GitHub Pages.
- **Repo:** `github.com/Hos100345/Hos100345.github.io` (**ציבורי** — ראה כללי אבטחה)
- **Deploy:** GitHub Pages מ-`main` בלבד. push ל-`main` = לייב מיידי.
- ⛔ **D-101 (25/10/2026): המחולל עצמו הוא `matchito.html`.** `dobble.html` הוא עכשיו דף הפניה בלבד (מעביר search+hash) — **לא לערוך בו קוד**. בכל מקום במסמך הזה ובמרשמים שכתוב `dobble.html` כקובץ המחולל — הכוונה ל-`matchito.html`.
- **URLs:** `www.hoshaya.co.il/matchito.html` (הישן `dobble.html` מפנה אליו). בנוסף `matchito-info.html` (לשעבר `dobble-info.html`, שנשאר הפניה) — עמוד שיווקי/הסבר ללקוחות (מקושר מ-`index.html` ומחלון הפתיחה של המחולל).

## ⛔ שם המוצר — "מאצ׳טו", לא "דאבל" (14/10/2026, D-75)
"Dobble" ו-"Spot It" הם סימני מסחר רשומים של Asmodee. **אסור שיופיעו בשום טקסט שהלקוח רואה** — עברית ("דאבל") ואנגלית כאחד: כותרות, כפתורים, הודעות, וואטסאפ, שמות קבצים להורדה, meta/og. בעברית: **מאצ׳טו** (גרש עברי ׳ ולא ' — כך לא נשבר בתוך מחרוזות JS). באנגלית: **One Match**. מותר: שמות קבצים קיימים ב-URL (`dobble.html`), מזהים פנימיים והערות קוד.

## Stack
- Vanilla JS + Canvas, קובץ יחיד (6880 שורות). ללא framework, ללא build step.
- ספריות: jsPDF, JSZip, Supabase (מ-CDN) · **heic2any ו-UTIF מגיעות מ-`vendor/` בריפו עצמו** (ראו "פורמטים" למטה).
- Supabase: project ref `sccivxenkyzxolpraexf`, region `eu-west-2`. auth = Magic Link (מייל, בלי סיסמאות).

## סטטוס עבודה נוכחי (מעודכן 2026-08-18 — עדכנו את זה בכל סבב עבודה)

### מוזג ל-main ופעיל באתר
- **תרגום עברית ומחולל נושאים דרך Anthropic (PR #61/#62)** — `text.pollinations.ai` הוצא משימוש ע"י הספק (402 + `deprecation_notice`). `translateToEnglish` עבר ל-`api.anthropic.com` (`claude-haiku-4-5-20251001`) עם קאש ב-`ai_translation_cache`. נוסף `action:'theme'` — נושא חופשי + כמות ← רשימת פריטים דו-לשונית `{he,en}` שממלאת את תיבת הטקסט. `?v=4`. **`image-gateway` נפרס בפועל (גרסה 7, 17.8) והקוד בשרת זהה לגיט — אומת דרך MCP.** יצירת התמונות עצמן ממשיכה דרך Pollinations עם `?token=`.
- **תיקון כניסה חוזרת (PR #63)** — מניעת איפוס מסך ואירוע unlock כפול בכל פליטת `SIGNED_IN` חוזרת (`_authHandledUid`).
- **מחולל סמלים ב-AI — שלב 0, מנהל בלבד (PR #58–#61)** — Edge Function חדש `image-gateway` (קאש+מדידה ב-`ai_image_log`, בקט פרטי `ai-symbols`), שער אמיתי בצד שרת לפי `ADMIN_EMAILS`. בפרונט: `js/ai-symbols.js` + כפתור ליד `uz`, גשר `window.dobbleAddFiles`, פאנל שגיאות גלוי (`#ai-sym-fails`). **Secrets מוגדרים** (`POLLINATIONS_TOKEN`, `ADMIN_EMAILS`) — יצירת תמונות עובדת ומאומתת מול `ai_image_log`. תיקוני `.btn[hidden]` ו-`?v=` cache busting נכללים (PR #59/#60).
- ⚠️ **בדיקת קבלה לא בוצעה עדיין** — `ai_translation_cache` ריקה (0 שורות) ו-`ai_image_log` מכיל רק 5 רשומות ישנות. לפני פתיחה למנויים: לבדוק תרגום עברית (כולל מקרי הקצה `חנוכייה`/`לולב`), קאש-היט, `action:'theme'`, וחפיסה מלאה עד PDF/הדפסה. זו משימת בדיקה ידנית בדפדפן, לא סבב פיתוח.
- **מודל גישה מדורג (PR #19)** — הכניסה חסומה. שלושה מסלולים: קוד קיים / הרשמה חינם (7 קלפים, `max_order:7`) / רכישת מנוי (13/21/31/57 קלפים). ראו "מונטיזציה" למטה.
- **מעבר ללינקי תשלום קבועים (PR #33/#34)** — `create-payment` הוחלף ב-4 לינקי Morning קבועים. ראו "מונטיזציה".
- **דשבורד מנהל מאוחד (PR #35)** — כרטיס לקוח עם שימוש/עיצובים, פעולות בלחיצה, ומצב תמיכה. ראו "מצב תמיכה" למטה.
- **מודל העלאה + תיקיות + מחיקה מרובה (PR #36)** — מודל התקדמות, `confirmDialog()` במקום `confirm()`, גלריה מקובצת בתיקיות למנוי מחובר.
- **תיקוני מצב תמיכה (PR #37/#38)** — הבאנר הצף הוחלף בכפתור קומפקטי בתוך ה-header (`#support-mini-exit`); `isWithinTier()` עוקף את מגבלת המסלול כשמנהל מייצא עבור לקוח.
- **מכסת הדפסות בשליטת מנהל (PR #40)** — ראו "מכסת הדפסות" למטה.
- **תאריך תפוגה מדויק (PR #39)** — פעולת `set_expiry` + שדה תאריך בכרטיס המנוי.
- **הקשחת timeouts (PR #41/#42)** — ראו "כלל timeout" למטה.
- **ביצועי גלריה (PR #45)** — ראו "כלל renderGallery" למטה.
- **עמוד שיווקי (PR #43/#44)** — `dobble-info.html` + הרחבות "איך משחקים" לכל אחד מ-4 המשחקים.
- קודם לכן: גלישת IndexedDB (#24), העלאה עמידה לענן (#26), fallback לענן (#29), HEIC מוסווה (#30), גודל/מיקום סמלים (#20–#23), צורת סמל (#28).

### ⚠️ כללים שנלמדו מבאגים אמיתיים — אל תחזרו עליהם

**כלל timeout — כל קריאת רשת בלולאה חייבת timeout.**
מקור: העלאה נתקעה ~15 דק' כי `ensureHeic2Any()` טענה CDN דרך תג `<script>` בלי timeout — `onload`/`onerror` לא נורו לעולם, וה-`await` נשאר תלוי. מכיוון שהלולאות מעבדות פריט-אחרי-פריט, פריט אחד תקוע עוצר את הכול בלי שום הודעה.
קיים `withTimeout(promise, ms, msg)`. עטוף בו: טעינת סקריפט מ-CDN (15s), `loadImgFile` לכל קובץ (30s), `SB.storage.upload`/`download` (20s), `loadImgUrl` בחבילות (20s). גם `fetchWithTimeout(url, ms)` לקישורים חתומים במצב תמיכה.

**כלל renderGallery — לעולם לא בתוך לולאת העלאה.**
`renderGallery()` משרטט מחדש את **כל** הגלריה (canvas לכל פריט), לא רק חדשים. קריאה לה בתוך הלולאה הופכת העלאת N תמונות עם M קיימות ל-O(N×M) — ההעלאה נעשית איטית יותר ויותר ככל שמאגר הלקוח גדל, בלי ששום דבר בקובץ השתנה. קוראים לה **פעם אחת אחרי כל האצווה** (`addFiles`, `loadPack`). `updateCropHint()` מגיע דרך `updateCounter()`, אז אין צורך לקרוא לו בנפרד.

**כלל fail-open** — תקלת רשת/שגיאת RPC לא חוסמת לקוח משלם. חוסמים רק על תשובת שרת מפורשת (`ok:false`). עקבי ב-`subscriptionGate()` וב-`consume_print_quota`.

**כלל `[hidden]` על `.btn`** — `.btn{display:inline-flex}` (specificity מחלקה) גובר על ברירת המחדל של הדפדפן `[hidden]{display:none}` (UA stylesheet, לא נספר בתחרות specificity מול author styles) — `<button class="btn ..." hidden>` נשאר **גלוי**. קרה בפועל: כפתור AI-symbols המיועד למנהל בלבד הוצג לכל משתמש (PR #58, לא נתפס לפני המיזוג). התיקון: `.btn[hidden]{display:none}` — כללי על כל `.btn`, לא רק על המקרה שהתגלה, כי המלכודת חוזרת בכל כפתור עתידי שמסתמך על `hidden`. הכלל כבר גובר בספציפיות על `.btn` לבד — **בלי `!important`**. תקדים דומה קיים ב-`.modal-bg[hidden]{display:none}`.

**כלל סליידרים — כל `input type=range` חדש בתוך `data-sl-lock`.** בטלפון האצבע שגוללת נוחתת על סליידר, והעיצוב משתנה בלי שהלקוחה יודעת. השורה = האלמנט הקטן ביותר שמכיל את הסליידר, התווית שלו וכפתורי −/+ שלו (אם אין כזה — עוטף `.sl-lock`), עם `data-sl-lock="<id של הסליידר>"`. ⛔ לא קטע עם כמה סליידרים. המנגנון מואצל על `document` (D-59), כך שגם סליידר בחלון נכלל בלי קוד נוסף. השחרור קורה רק אחרי שהנגיעה הסתיימה (click), כדי שנגיעת השחרור לא תקפיץ את הערך.

**כלל cache busting — כל שינוי בקובץ תחת `js/` מחייב העלאת ה-`?v=N` בתגית ה-`<script>` המתאימה ב-`dobble.html`, באותו commit.** בלי זה הדפדפן יגיש את הגרסה הישנה מהמטמון. קרה בפועל: אחרי מיזוג PR #59 (תיקן באג ב-`dobble.html` וגם ב-`js/ai-symbols.js`) התיקון ב-HTML נכנס מיד והתיקון ב-JS לא — שתי כתובות מטמון נפרדות, והדפדפן החזיק את ה-JS הישן. ההשלכה חמורה מהבאג עצמו: בדיקה ידנית שרואה התנהגות ישנה אחרי תיקון נראית כמו כישלון התיקון, כשבפועל הוא פשוט לא נטען.
**כלל idbLoad — פונקציה שעושה `push` ל-`S.assets` חייבת שומר ריצה-אחת.**
מקור: המאגר הוכפל אחרי רענון. `idbLoad()` מוסיף ל-`S.assets` ולא מאפס אותו (בניגוד ל-`applyDesignToState()` שכן מאפס), ושני נתיבים קוראים לו — האתחול (`sessionStorage.dobble_unlocked==='1'`) ו-`window._afterUnlock`, והאחרון נקרא גם מ-`unlockFromSession` שרץ על `onAuthStateChange('SIGNED_IN')`. אצל משתמש מחובר שניהם רצו: כל תמונה פעמיים, נשמרה כפולה חזרה ל-IDB, והוכפלה שוב בטעינה הבאה. היום `idbLoad` מחזיר הבטחה יחידה (`_idbLoadOnce`) ומדלג על `id` שכבר קיים — הדילוג גם מרפא מאגר שכבר הוכפל אצל לקוח.

**כלל מחיקה — כל מחיקה מרובה חייבת ביטול.**
`flushCloudAfterDelete()` מוחק מהענן **מיד**, כך שמחיקה מוטעית היא סופית. בנוסף `deleteSelected()` מוחק כל נכס עם `selected!==false` — וכל העלאה מסומנת כברירת מחדל, כלומר הכפתור מוחק את *כל* המאגר. שלושת מסלולי המחיקה (`removeAsset`/`deleteSelected`/`deleteFolder`) שומרים את הנכסים ב-`_undoBuf` ומציגים "בטל ↩" ל-10 שנ'. גם: כפתור מחיקה לא יושב בתוך אזור לחיצה תמים בלי יעד מגע מלא.

## פורמטי תמונה — מה נתמך ואיך זה נבדק

**נתמכים (מאומת מול Chromium אמיתי):** JPEG (כולל progressive ו-CMYK), PNG (כולל 16-bit gray), GIF (כולל מונפש), WebP (כולל lossless+alpha), AVIF, HEIC/HEIF, BMP, TIFF (raw ו-LZW), ICO, SVG.

- **אין לסנן לפי `f.type`.** בוררי קבצים בנייד ובענן (Drive/OneDrive) מחזירים MIME ריק, ו-SVG מגיע כ-`text/xml`. הסינון (`looksLikeImage`) פוסל רק מה שידוע שאינו תמונה; הזיהוי האמיתי הוא `sniffMime()` לפי magic bytes ב-`loadImgFile`.
- **HEIC ו-TIFF מפוענחים ב-JS**, כי שום דפדפן (מלבד Safari) לא מפענח אותם: `heic2any` ו-`UTIF`.
- **הספריות האלה נטענות קודם מ-`vendor/` ורק אחר כך מ-CDN** (`loadLibOnce`). זה מכוון: HEIC הוא הפורמט של **כל** תמונה מאייפון, וכשהוא היה תלוי אך ורק ב-CDN חיצוני, כל חסימה/תקלת רשת הפכה את כל התמונות מאייפון לבלתי-ניתנות-להעלאה. הטעינה עצלה — הקבצים יורדים רק כשבאמת מגיע קובץ מהסוג הזה.
- `vendor/heic2any.min.js` (1.35MB, MIT) · `vendor/UTIF.js` (58KB, MIT).

### 🩺 בדיקה עצמית מובנית — לוח מנהל
`runUploadSelfTest()` (מקטע "בדיקה עצמית — העלאת תמונות"). מריצה דגימה אמיתית מכל פורמט (base64 מוטמע, ~4KB) דרך `looksLikeImage` + `loadImgFile` — **אותו צינור שהלקוח מריץ** — ומאמתת שהתקבל קנבס עם מידות אמיתיות. כל פורמט נבדק פעמיים: עם MIME ובלי MIME (המקרה שגרם לבאג). כולל בקרה שלילית — טקסט/PDF/וידאו שחייבים להידחות.

**למה זה שווה:** תמיכה בפורמטים משתנה בין מכשירים ודפדפנים. כשלקוח מדווח "התמונה לא נטענת", ההרצה הזו **על המכשיר שלו** היא התשובה, ולא ניחוש. כפתור "העתק דוח" מייצר טקסט עם ה-user-agent לשליחה בוואטסאפ.

## ⛔ אילוצים קריטיים בקוד הפרונט — לא לגעת
1. **מתמטיקת GF(4)** של Dobble היא load-bearing. אין לשנות אותה בשום מצב.
2. **ציור תמונה ריבועית = `drawCover()`**, לא `drawImage` מתוח. אחרת העיוות חוזר באופן גלוי.
3. **שקיפות = PNG.** תוכן canvas עם alpha (crop עגול / הסרת רקע) חייב להישמר כ-PNG ולא JPEG, אחרת הרקע יוצא שחור. קיים זיהוי alpha אוטומטי.

## ארכיטקטורת פרונט
- state מרכזי ב-`const S`. assets נושאים `{type:'image'|'crop', selected, isCropSource, srcAssetId}`.
- שמירה: IndexedDB (מקומי) + Supabase (ענן). הפרטים המדויקים ב-Persistence internals למטה.
- בחירת assets עם checkboxes + סרגל בחירה/ניקוי; דגל `selected` נשמר מקומית ובענן.

## Persistence internals (עובדות לא-טריוויאליות — מאומת מול main)

### assetsToRows — lean מול full
- `assetsToRows()` = **lean**: metadata בלבד (`id,type,name,srcAssetId,isCropSource,selected`), **בלי `dataURL`**. משמש **רק** את הכתיבה המקומית של `saveDesign()` ל-`IDB_DESIGNS` (store שמצטבר שורה לכל עיצוב שמור).
- `assetsToRowsWithImages()` = **full**: כולל `dataURL` (PNG אם `type==='crop' || canvasHasAlpha(cv)`, אחרת JPEG באיכות .82). משמש את `idbSave()` (גיבוי מאגר-העבודה ל-`IDB_STORE`) ואת `buildDesignObject()` → `cloudSaveDesign`/`cloudAutosave`.
- כלל: metadata בלבד היכן שעיצובים מצטברים; תמונות מלאות היכן שצריך לשרוד רענון או להגיע ל-Storage. **אין לאחד אותן חזרה.**

### IndexedDB overflow
- סיבה: בעבר `assetsToRows()` הטמיע `dataURL` מלא (base64), ו-`saveDesign()` כתב אותו ל-`IDB_DESIGNS` — שורה עמוסת-תמונות לכל עיצוב, עד חריגת quota.
- תיקון (חי ב-`main`, PR #24 — ברנץ' `claude/dobble-idb-overflow-fix`): `saveDesign()`→`IDB_DESIGNS` כותב lean בלבד. התמונות חיות בזיכרון (`imgEl`) למשך ה-session; store מאגר-העבודה (`IDB_STORE` דרך `idbSave`) עדיין מחזיק תמונות מלאות כדי לשחזר את הגלריה אחרי רענון.
- טעינת עיצוב lean שתמונותיו לא זמינות → מדלג ומציג toast של העלאה-מחדש; עיצובים ישנים עם `dataURL` עדיין נטענים.

### Cloud autosave (נבדל מ-`idbSave` המקומי)
- `cloudAutosave()` עושה upsert לשורה **יחידה** בשם `AUTOSAVE_NAME` (`⏳ טיוטה אוטומטית`) לכל מנוי — לעולם לא שורה חדשה. רץ רק כש-`isSignedIn()`.
- טריגר: `schedCloudAutosave()` נקרא מתוך `schedIdbSave()`. **שני debounce נפרדים:** `idbSave` מקומי = 800ms, `cloudAutosave` = 25000ms. לא לבלבל.
- Flush: `visibilitychange`(hidden) ו-`pagehide`, מוגן ע"י `_cloudAutoDirty`; best-effort בסגירה.
- מדלג על תמונות שה-`path` שלהן (`${uid}/${rowId}/${row.id}.${ext}`) כבר קיים; מוחק מ-Storage קבצים של assetים שנמחקו. השורות נבנות דרך `assetsToRowsWithImages()`.

## גישה — שלושה מנגנונים (חשוב להבחין!)
1. **`dobble_access_codes` + `max_order` (נוכחי, PR #19)** — הקוד שכל משתמש חדש מקבל: `validate-code`/`register-free`/`claim-code`. `max_order` קובע איזה גודל משחק נפתח במלואו. ראו "מונטיזציה" למטה.
2. **קוד גישה מקומי (legacy)** (בקובץ `js/dobble-config.js`): קוד משותף/גלובלי, לא מזוהה ללקוח. חסימה = החלפת הקוד בקובץ. אין אכיפת תוקף אוטומטית, אין סנכרון תמונות אישי. נכנס תמיד עם `max_order:57` (גישה מלאה).
3. **מנוי Supabase Auth (legacy)** (חשבון ב-Supabase, טבלת `profiles`): קוד אישי לכל לקוח (4–20 תווים, בלי רווחים) שהוא בפועל סיסמה לחשבון עם אימייל סינתטי (`{code}@sub.hoshaya.co.il`); תוקף נאכף אוטומטית מול `profiles.subscription_expires`, תמונות מסונכרנות בין מכשירים דרך `designs`/Storage. נכנס עם `max_order:57`.
- אכיפת תוקף (מנגנון 3 בלבד): מנוי שפג/הושבת נחסם עם הודעה + קישור חידוש. **המנהל לעולם לא נחסם.** תקלת רשת רגעית = fail-open (לא חוסם בטעות). הזנת קוד קיים = חידוש/הארכה, לא כפילות.

## מונטיזציה — מודל גישה מדורג (PR #19, נוכחי; מחליף freemium פתוח מ-PR #17/#18)
**הכניסה חסומה — אין גישה למחולל בלי קוד, כולל הרמה החינמית.** מסך הכניסה: שלושה טאבים.

| מסלול | תוצאה |
|---|---|
| "יש לי קוד" | `validate-code` → `max_order` מהקוד הקיים |
| "הרשמה חינם" | `register-free` → `max_order:7`, קוד אישי שהמשתמש בוחר |
| "רכישת מנוי" | בחירת רמה (13/21/31/57 קלפים = 5/10/12/15 ₪) → **לינק Morning קבוע** |

- `max_order` נשמר ב-`sessionStorage` אחרי כניסה. גדלים **עד** `max_order` עובדים במלואם כולל ייצוא; גדלים **מעל** — תצוגה מקדימה עם watermark אלכסוני, והייצוא פותח חלון שדרוג.
- קודים ישנים/מנהל/מנויי Supabase Auth (מנגנון legacy, ראו "גישה" למעלה) → `max_order:57` (גישה מלאה), לא צריך הרשמה מחדש.

### ⚠️ תשלום = 4 לינקים קבועים, לא API
`create-payment` **פרש**. יצירת לינקי תשלום דרך ה-API חסומה מצד Morning לחשבון הזה לצמיתות (`errorCode 2600` — "אין מסוף סליקה פעיל"), ותמיכת Morning אישרה שזה לא זמין. **אל תנסו להחיות את המסלול הזה.**
- `window.PAYMENT_LINKS` ב-`dobble.html` — 4 לינקים קבועים, אחד לכל מדרגה.
- `payForTier()` שומרת את האימייל ב-`localStorage` ופותחת את הלינק בכרטיסייה חדשה. לינק קבוע לא יכול להחזיר `successUrl`, לכן הכפתור הופך ל-"שילמתי — בחר קוד ✓" שמוביל ל-`showClaimScreen`.
- `morning-webhook` מזהה את התשלום לפי **allowlist של `productId` → `{amount, tier}`**. מסמן `paid` רק אם ה-productId מוכר **וגם** הסכום תואם; אחרת `pending` (לא מעניק גישה).
- **הוספת מדרגה/לינק חדש = לעדכן את `LINKS` בתוך `morning-webhook` *וגם* redeploy דרך MCP.** ה-productId מופק מכתובת היעד (`pages.greeninvoice.co.il/payments/links/<productId>`).
- **החוליה הרגישה:** `claim_access_code` מתאים לפי `customer_email`. הלקוח חייב לשלם ב-Morning עם **אותו אימייל** שהזין אצלנו, אחרת התשלום לא יימצא.

### מכסת הדפסות (ייצוא בבית) — בשליטת מנהל
- `profiles.print_limit` (`null` = ללא הגבלה, ברירת מחדל) ו-`profiles.print_count`.
- אכיפה: RPC `consume_print_quota()` — `SECURITY DEFINER`, אטומי (`FOR UPDATE`), לפי `auth.uid()`. נקרא מ-`doExport()` לפני כל PDF/ZIP/DXF. **לא נבדק בצד לקוח בלבד** — אי אפשר לעקוף מ-DevTools.
- אין שורת `profiles` (מנהל/לא-מנוי) → תמיד מותר. לא רץ במצב תמיכה.
- ניהול: פעולות `set_print_limit` / `reset_print_count` ב-`manage-subscriber`.
- **שימו לב לבלבול:** המונה "🖨️ בקשות הדפסה מקצועית" בכרטיס סופר לחיצות על כפתור הוואטסאפ (`print-order`), **לא** ייצוא בבית. שני מונים נפרדים.

### מצב תמיכה (מנהל צופה בעיצוב לקוח)
- `window.__supportMode` — דגל גלובלי. כשהוא פעיל: `schedIdbSave()` הופך ל-no-op (עיצוב הלקוח לא נשמר אצל המנהל), `isWithinTier()` מחזיר תמיד `true` (המנהל מייצא לפי המנוי של הלקוח, לא לפי הקוד שלו), ומכסת ההדפסות לא נצרכת.
- כניסה/יציאה: `enterSupportMode()`/`exitSupportMode()`. היציאה משחזרת snapshot מדויק של מצב המנהל — **`S.frame`/`S.bg` מועתקים ללא fallback ל-null**, כי הם נגישים בלי הגנה בכל קוד הציור.

## Supabase — סכמה ופונקציות
- **טבלאות:** `profiles` (מנויי Auth legacy; `subscription_expires`, `subscriber_status`, `label`, `max_order`, `print_limit`, `print_count`) · `designs` (עיצובים שמורים) · `events` (מעקב פעילות + audit של פעולות מנהל, עמודת `actor`) · `dobble_access_codes` (**המנגנון הנוכחי** — `code`, `type`, `max_order`, `expires_at`, `usage_limit`, `current_usage`, `created_for`, `is_active`) · `dobble_transactions` (עסקאות Morning — `customer_email`, `amount`, `tier`, `status`, `claimed_at`, `claimed_code`) · `ai_image_log` (מחולל AI — קאש+מדידה, `cache_key`/`prompt`/`storage_path`/`hits`/`est_cost_usd`, SELECT למנהל בלבד) · `ai_translation_cache` (חדש — קאש תרגומי עברית→אנגלית, `source_he`/`english`/`hits`, SELECT למנהל בלבד).
- **Storage bucket `symbols`:** תמונות פרטיות לכל משתמש (`public=false`). **Storage bucket `ai-symbols`** (חדש): פלט מחולל ה-AI, פרטי, נכתב רק דרך service_role מ-`image-gateway`.
- **RPC:** `redeem_access_code` · `register_free_code` · `claim_access_code` · `consume_print_quota` (מכסת הדפסות, ראו למעלה).

### Edge Functions — 7 בשימוש
| פונקציה | תפקיד |
|---|---|
| `validate-code` | בודק קוד מול `dobble_access_codes` (RPC `redeem_access_code`), מחזיר `max_order` |
| `register-free` | RPC `register_free_code` — קוד חינמי אחד לאימייל, `max_order:7` |
| `claim-code` | אחרי תשלום — RPC `claim_access_code`, מאתר עסקה `paid` לפי אימייל, מחזיר `max_order` |
| `manage-subscriber` | ניהול מנויים, **מנהל בלבד** (service_role). 11 פעולות: `create`/`delete`/`list`/`set_tier`/`extend`/`set_expiry`/`set_print_limit`/`reset_print_count`/`block`/`unblock`/`subscriber-designs`. כל פעולה נרשמת ל-audit |
| `morning-webhook` | `payment/received` מ-Morning. `verify_jwt=false` (חובה — Morning לא שולח JWT). allowlist של productId |
| `play-load` | **נגן `/play/` (D-70)**, `verify_jwt=false`. קוד + אימייל (=`created_for`) → העיצוב האחרון של הלקוחה מ-`designs` + קישורים חתומים ל-`symbols` (שעה). `dobble_access_codes.code_only=true` = מספיק קוד (הושעיה מסמן ידנית). **מנוי legacy בלי אימייל (D-71):** קוד שלא בטבלה נבדק כסיסמה ל-`{code}@sub.hoshaya.co.il` (כמו `subscriberLogin`) + סטטוס/תוקף ב-`profiles` → `expired`/`disabled`. כל ניסיון ב-`play_login_attempts`; 8 כשלונות לכתובת / 5 לקוד ב-15 דק' → 429. תשובת כשל אחידה. **לא** נוגע ב-`current_usage`. אומת דרך `pg_net`: אימייל שגוי/חסר → 401, נכון → 49 תמונות, 5 כשלונות → 429 גם לנכון, `code_only` בלי אימייל → 200 |
| `image-gateway` | יצירת סמלי AI דרך Pollinations (`?token=`, מאומת עובד — לא לגעת), **מנהל בלבד** לפי `ADMIN_EMAILS`. קאש+מדידה ב-`ai_image_log`, פלט ב-bucket `ai-symbols`. תרגום עברית→אנגלית + `action:'theme'` דרך Anthropic (`ANTHROPIC_API_KEY`), קאש תרגום ב-`ai_translation_cache`. `text.pollinations.ai` **לא בשימוש עוד** — הוצא משימוש ע"י הספק (402) |

הפרונט קורא **רק** לחמש הראשונות (`morning-webhook` נקרא מ-Morning בלבד); `image-gateway` נקרא רק מ-`js/ai-symbols.js` שגלוי למנהל בלבד.

### ⛔ Edge Functions שפרשו — אל תחזירו לשימוש
נוטרלו (מחזירות 410) ב-09/08. **עדיין קיימות בדשבורד** — MCP לא יכול למחוק פונקציות, ו-`api.supabase.com` חסום מהסביבה המרוחקת. מחיקה סופית = ידנית מהדשבורד.

| פונקציה | למה פרשה |
|---|---|
| `create-payment` | הוחלפה בלינקי Morning קבועים. **חסומה מצד Morning לצמיתות** (2600). המקור נשאר בגיט להיסטוריה |
| `create-payment-test` | עותק בדיקה חד-פעמי |
| `dynamic-worker` | **כפילות ישנה של `manage-subscriber`** (v3) שנוצרה בטעות תחת slug שגוי. הריצה קוד ניהול מורשה עם service_role שיודע ליצור/למחוק מנויים |
| `upload-design-image` | קיבלה dataURL שרירותי מ**כל** משתמש מחובר וכתבה ל-bucket ציבורי עם service_role, בלי הגבלת גודל/rate-limit. העלאות עוברות ישירות מהלקוח ל-Storage (bucket `symbols`, פרטי, תחת RLS) |

- כל ה-SQL בריפו תחת `supabase/`. **לא כל הפונקציות בגיט** — לפני שנוגעים בפונקציה, לבדוק עם `get_edge_function` מה חי בפועל, לא לסמוך על הגיט.

## 🔒 עקרונות אבטחה (קריטי)
- **אימות בצד שרת בלבד.** אסור לגזור הרשאה ממשתנה JS בדפדפן (כמו `isPaid=true`) — ניתן לעקוף ב-DevTools. שחרור ייצוא רק מול אישור שרת.
- **RLS (מאומת מול ה-DB):** `designs` — self-CRUD מלא (`auth.uid()=user_id`). `events` — כל אחד `INSERT`, `SELECT` למנהל בלבד. `profiles` — **רק `SELECT`-own; אין policies ל-`INSERT`/`UPDATE`/`DELETE` למשתמש** (כתיבה רק דרך trigger/service_role), כך שמשתמש לא יכול להאריך לעצמו מנוי. bucket `symbols` פרטי (`public=false`).
- **service_role לעולם לא בקוד/צ'אט** — רק כ-Secret בדשבורד Supabase. ב-frontend רק anon key.
- **הריפו ציבורי:** אין לבצע commit של קודי גישה, קודי ניהול, tokens או secrets לקוד המקור. סודות → Supabase secrets; קודים → DB/config לפי המנגנון.
- תמונות נשמרות ב-Storage, לא כ-base64 ב-JSONB (ב-DB רק הגדרות + נתיבים).
- מתועד כדרישה, טרם מיושם: אימות חתימת Webhook מספק הסליקה (Signature Verification).

## Edge Functions — פריסה
- **לא נפרסים אוטומטית מ-GitHub.** מיזוג PR שנוגע ב-`supabase/functions/` **לא מעלה כלום לאוויר** — צריך `deploy_edge_function` מפורש אחרי המיזוג. זו טעות שקל ליפול בה.
- `verify_jwt=false` נדרש ל-`morning-webhook` (Morning לא שולח JWT). לכל השאר `true`.
- **מגבלות סביבה מרוחקת:** `api.supabase.com` ו-`*.supabase.co` ו-`hos100345.github.io` חסומים במדיניות הרשת (403 CONNECT). לכן: אין CLI, אין מחיקת פונקציות, ואי אפשר לאמת את האתר החי מכאן — רק דרך כלי ה-MCP. לדווח, לא לעקוף.

## נתוני build — `js/emoji-he.json`
`js/emoji-he.json` (אינדקס עברי לספריית הסמלים — סמל, קוד הקסדצימלי, שם עברי, מילות חיפוש) **נוצר מ-CLDR** (`unicode-org/cldr` → `common/annotations/he.xml`) ע"י `tools/build-emoji-index.py`. **אין לערוך אותו ידנית — להריץ מחדש את הסקריפט.** `python3 tools/build-emoji-index.py`. נכון ל-18.8.2026: 1,536 רשומות, `main` של CLDR הוא ענף חי כך שמספר שונה בעתיד תקין (סטייה גדולה מ-1,400–1,700 מצביעה על שינוי במבנה ה-XML, לא לסמוך על הסקריפט בלי בדיקה).

## נתוני build — `js/play-engine.js` (הנגן `play/index.html`)
`js/play-engine.js` הוא **עותק אוטומטי** של מנוע הקלפים מ-`dobble.html` (GF/`genDeck`, `buildLayouts`, `computeCardPositions`, `drawCard`, `symImg`…) שנוצר ע"י `tools/build-play-engine.py` — **אין לערוך אותו ידנית.** כך הקלף בנגן זהה בפיקסלים לקלף במחולל, בלי ש-`play.html` נוגע ב-`dobble.html`.
- ⛔ **כל שינוי בציור/פריסה/מתמטיקה ב-`dobble.html` (אחת הפונקציות ברשימת `NAMES` בסקריפט) → להריץ `python3 tools/build-play-engine.py` ולהעלות `?v=` של `play-engine.js` ב-`play/index.html` **וגם** ב-`SHELL` של `play/sw.js` (+ להעלות `V` שם), באותו PR.** בלי זה הנגן מצייר אחרת מהמחולל.
- פונקציה חדשה שהציור תלוי בה → להוסיף ל-`NAMES`. הסקריפט מזהה לפי שם ונכשל בקול אם שם חסר או כפול.
- הנגן הוא אפליקציה להתקנה (PWA) בתיקייה `/play/` — `manifest.webmanifest` + `sw.js` ששולט **רק** ב-`/play/` (אותו דפוס כמו `/studio/`: התקנה מהשורש לא נפתחה בסמסונג). `play.html` בשורש = הפניה בלבד.
- **גם `games/index.html` (מחולל המשחקים, G-1) טוען את `play-engine.js`** — שינוי בו = להעלות `?v=` גם שם וגם ב-`SHELL` של `games/sw.js` (+`V`).
- `play/index.html` מגדיר בעצמו את `S` (אותן ברירות מחדל כמו `applyDesignToState`) ואת `needsWatermark`.

## Workflow (git)
- ברנץ' ייעודי `claude/<שם-מתאר>`. לפני commit: `git diff --stat` + `node --check` על כל בלוק סקריפט.
- commit → push → פתיחת PR. **אין למזג ל-`main` בלי אישור מפורש של הושעיה.**
- פיתוח incremental — רכיב אחד עובד במלואו לפני המעבר לבא.

### ⛔ קבצי `js/` משותפים — בדיקה בכל דף שמשתמש בהם לפני מיזוג
שינוי בקובץ משותף נוגע בכל הדפים שטוענים אותו, גם אם המשימה "שייכת" לדף אחד. לפני מיזוג של שינוי באחד מהקבצים האלה — להריץ את הבדיקות של **כל** דף ברשימה (לפחות טעינה נקייה + הזרימה שמשתמשת בקובץ), ולדווח על כך במפורש ב-PR.

| קובץ | מי טוען אותו היום | מה לבדוק |
|---|---|---|
| `js/back-assets.js` | `dobble.html` (עורך גב הקלף), `pencil-stickers.html` (סמלים בחלון האייקונים) | גב: `toDataURL` זהה בייט-לבייט לכל preset/סמל מול `main` (הבדיקה מ-PR #149) · מדבקות: הוספת סמל, צבע, ייצוא ×4 וקטורי |
| `js/hebrew-fonts.js` | `pencil-stickers.html` (בורר הפונטים), `dobble.html` (טאב "עברית" בבורר הגב, `backFontLookup`) | שני הבוררים נפתחים עם 35 אריחים; `sans`/`serif`/`round` בגב ללא רגרסיה |
| `js/latin-fonts.js` | `dobble.html` (טאב "English") | 30 אריחים, בדיקת חפיפה מול העברי ריקה |
| `studio/rikma.js` + `rikma/digitize.js` + `rikma/dst.js` + `rikma/products.js` + `rikma/feedback.js` + `rikma/products-3d.js` + `rikma/order.js` (S-352–S-368) | `studio/index.html` (לשונית 🧵 רקמה, מנהל), `rikma/page.js` (הדפים `rikma/dst/` לרוקמת, `rikma/try/` ללקוח ו-`rikma/shop/` למכירה; `rikma/index.html` טוען רק את `dst.js`, ומציג בתוכו את `rikma/shop/` ואת `rikma/dst/`; לשונית הרקמה בסטודיו מציגה אותו). המסך טוען בעצמו בלחיצה את `hebrew-fonts.js?v=1`, `ai-image.js?v=3`, `paint-styles.js?v=1` | תמונה, שם, הסרת רקע, מחק, גלריית התוצאות וקווים, סוגי תפר, 3 הגרסאות של הלקוח, הורדת DST · ⛔ שינוי = להעלות `?v=` של `rikma.js` ב-`studio/index.html` **וב-`rikma/page.js`** (ואז גם `page.js?v=` בשלושת הדפים), ושל המנוע ושל `feedback.js` בתוך `rikma.js`; שינוי שהרוקמת תרגיש = שורה חדשה בראש `VERS` ב-`rikma.js` (המספר נכתב גם בקובץ ה-DST); שינוי בשלוש הספריות = גם הגרסאות ב-`rikma.js` |
| `js/lineart.js` | `studio/index.html` בלבד (עריכת תמונה ← ציור קווים; נטען כ-`../js/lineart.js?v=N`). ⛔ הדאבל לא טוען אותו — ציור קווים הוסר מהדאבל (D-55) | הורדה+מטמון (בפעם השנייה בלי רשת), ביטול באמצע, כשל רשת = הודעה והמקור לא נוגע, תמונה עם שקיפות → PNG |
| `js/ai-image.js` | `studio/index.html` (עריכת תמונה ← הסרת רקע אוטומטית / הגדלה ×4 / מחיקת חפץ / צביעה / סגנונות / 🔒 תיקון פנים; חלון החיתוך ← מצא פנים; לשונית עריכת תמונות; נטען כ-`../js/ai-image.js?v=AI_V`), `dobble.html` (⛔ שום דבר אוטומטי מ-D-62 — הכול בלחיצה: 🙂 "מצא פנים בכל התמונות" ו-🙂 בחלון החיתוך — `detectFaces`, `afRun`/`afFindAll`/`cropFindFaces`; הסרת רקע לפרצוף `removeBg({mode:'person'})`, `afCutout`/`afToggleBg` · ✨ לחפצים לפי בחירה `removeBg({mode:'object'})`, `obCutout`/`bgToggle`/`bgBulk` · 💎 "מדויק" (D-63) = `removeBg({mode:'precise'})` IS-Net 88MB לכל סוג סמל, בחירה ב-localStorage `dobble_bg_q`, שער `preciseAllowed()` — מוסתר באייפון/iPad/`deviceMemory<4`; נטען כ-`js/ai-image.js?v=AI_V`) | הורדה+מטמון (`ai-image-v1`, ה-wasm גם מ-`lineart-v1`), שני מצבי הסרת רקע, הגדלה באריחים, מחיקת חפץ במכחול, צביעה + סליידר עוצמה, תיקון פנים ו-🔒 סגנונות מוסתרים מלקוח, מצא פנים בתמונה קבוצתית, ביטול, כשל רשת = הודעה והמקור לא נוגע, שקיפות → PNG. ⛔ שינוי = להעלות `AI_V` · ⛔ **כל שינוי בקובץ הזה חייב להיבדק גם בדאבל**: העלאה = אפס בקשות למודלים; "מצא פנים בכל התמונות" → כל פרצוף סמל נפרד, 🙂 בחלון החיתוך, ✨ מסיר רקע בלי לחתוך פנים, כשל טעינה = הודעה קבועה + "🔄 נסה שוב", 🖼 "החזר רקע" על סמל בודד, ✨ על חפץ (רקע צבעוני + קליפ-ארט) ו"הסר רקע מהנבחרים", תמונה בלי פנים נכנסת כרגיל, `deviceMemory<4` ותקלת רשת = התמונה נכנסת בלי זיהוי. **מדויק:** "מהיר" נשאר פיקסלים זהים; בלי "מדויק" ובלי בקשה ל-IS-Net באייפון/iPad-כ-Mac/זיכרון<4GB; מד הורדה אמיתי (עולה בלבד) ומד עיבוד שעוצר ב-95%; כשל הורדה = "🔄 נסה שוב"; "עצור" משחרר Worker. ⛔ שינוי = להעלות `AI_V` **בשני הדפים באותו PR** |
| `js/cmyk-jpeg.js` | `dobble.html` (חיתוך צורני, D-77), `studio/index.html` (חיתוך צורני לכל המשחקים, S-61 — נטען בלחיצה כ-`../js/cmyk-jpeg.js?v=1`) | חיתוך צורני בשני הדפים: קובץ הגרפיקה CMYK נפתח בצבעים נכונים (לא בתשליל) · ⛔ שינוי = להעלות `?v=` **בשני הדפים** |
| `js/a11y-modal.js` | `dobble.html`, `pencil-stickers.html` (נטען כ-`js/a11y-modal.js?v=N`), `library/index.html` (W-75, `../js/a11y-modal.js?v=1`) | כל חלון (`.modal-bg`/`.modal-overlay`): מיקוד נכנס, Tab לכוד, `inert` לרקע, Esc לפי `data-esc`, חזרת מיקוד, role/aria; skip-link. חלון חדש = להוסיף `data-esc` · ⛔ שינוי = להעלות `?v=` **בכל הדפים ברשימה** |
| `js/share-link.js` | `index.html`, `card-games.html`, `matchito-info.html`, `matchito.html`, `games/`, `play/`, `studio/`, `library/` (W-67, W-75; נטען כ-`js/share-link.js?v=N` או `../js/…`) | בכל דף: כפתור `[data-share]` אחד, בטלפון `navigator.share` עם הכתובת בלי פרמטרים (חוץ מ-`data-share-keep`), במחשב חלון וואטסאפ **אחד** · ⛔ שינוי = להעלות `?v=` **בכל הדפים ברשימה** |
| `js/print-fit.js` | `games/index.html` (דף המוצר, `js/zikit-products.js`), `studio/index.html` (`subl-3d.js` סוג `photo`; נטען עצל מ-`loadSubl3d`) | שטחי ההדפסה של 27 המתנות מזיקית וההלבשה בקוד. בשני הדפים: ההדפסה יושבת בשטח הנכון, לא גולשת מחוץ לגוף המוצר, ספלים/בקבוקים עוטפים חזית בלבד · ⛔ שינוי = להעלות `?v=` **בשני הדפים** (`games/index.html` + `loadSubl3d` בסטודיו) |
| `js/i18n.js` + `js/i18n/en-*.js` (W-77) | **עיצובישי בלבד:** `studio/index.html` (W-79, `site,store,studio`), `store/index.html`, `store/hebrew.html`, `card-games.html`, `hanukkah.html`, `library/index.html`, `matchito-info.html` (מפנה ל-`one-match.html`), `one-match.html` (נטען כ-`js/i18n.js?v=N` או `../js/…`). ⛔ **אסור** לטעון אותו באתר הבלונים או ב-`mikdash/` | עברית: אין שינוי מלבד כפתור השפה (צילום מול `main` עם הכפתור מוסתר = זהה) · `?lang=en`: הדף LTR, אין מחרוזת עברית פרט לתוכן לקוח (`ITZ_I18N.missing` ריק), וואטסאפ = טקסט באנגלית + שורת "לקוח דובר אנגלית" · מעבר חזרה לעברית בכפתור · ⛔ שינוי = להעלות `?v=` **בכל הדפים ברשימה** (גרסת המילונים = גרסת `i18n.js`) |
| `js/gift-catalog.js` (S-310) | `studio/index.html` (בטעינה, `?v=`), `store/index.html` (נטען בפתיחת חלון קבוצה, `s.src=…?v=`) | בחנות: כל 17 החלונות נפתחים, תמונה לכל כרטיס · בסטודיו: `?p=subl&item=<מזהה>`, החלפת גודל, צבע ותלת־ממד · ⛔ שינוי = להעלות `?v=` **בשני הדפים**; טקסט חדש = גם ב-`js/i18n/{en,fr,ru}-gifts.js` (+`?v=` של `i18n.js`) · ⛔ בלי עלויות ובלי שם ספק בקובץ |
| `js/products-off.js` (W-83) | `store/index.html`, `card-games.html`, `library/index.html` (נטען כסקריפט רגיל **לפני** `share-link.js` ולפני סקריפטי `defer`) | מוצר כבוי ב-`site_products`: הכרטיס/הקישור נעלם, נעלם גם מבמת התלת־ממד בחנות; מוסתר גם למנהל (W-85); תקלת רשת = שום דבר לא נעלם · ⛔ שינוי = להעלות `?v=` **בכל הדפים ברשימה** |

הרשימה תגדל — הסטודיו צפוי לטעון את `back-assets.js` ו-`hebrew-fonts.js`. **מי שמוסיף דף לרשימה מעדכן את הטבלה הזו באותו PR.**

### ניקוי ברנצ'ים
- ברנץ' שה-PR שלו מוזג — למחוק מיד אחרי המיזוג. היסטוריית ה-PR נשמרת ב-GitHub בלי קשר.
- **מגבלת סביבה מרוחקת: אי אפשר למחוק ברנצ'ים מכאן.** `git push origin --delete` מחזיר 403 מה-proxy, וכלי ה-MCP של GitHub לא כוללים מחיקת ref (`create_branch` קיים, אין `delete_branch`). מחיקה = ידנית ב-GitHub (Settings→Branches או ברשימת ה-branches), או דרך `gh`/git ממכונה עם הרשאות כתיבה אמיתיות.
- אומתו 56 ברנצ'ים בטוחים למחיקה (47 מוזגים במלואם + 5 שתוכנם כבר ב-main בדרך אחרת + 4 ישנים של אתר הבלונים שאושרו). המחיקה עצמה לא בוצעה — מגבלת הסביבה למעלה.

## Supabase (MCP)
- העדף `execute_sql` לכל DDL / שינויי schema / אימות מצב (אמין יותר בנייד מ-`apply_migration`).
- `deploy_edge_function` עובד עם מערך `files` (`name` + `content`). secrets נקבעים בדשבורד בלבד:
  supabase.com/dashboard/project/sccivxenkyzxolpraexf/functions/secrets
