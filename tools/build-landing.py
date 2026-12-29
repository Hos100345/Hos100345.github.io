#!/usr/bin/env python3
"""W-116: דפי מוצר לגוגל — store/<slug>.html. דף סטטי לכל מוצר, כי בחנות עצמה כל המוצרים בכתובת אחת.
הרצה: python3 tools/build-landing.py   (אין לערוך את הדפים ביד — עורכים כאן ומריצים)
⛔ מחיר: הטקסט בדף מתעדכן לבד מ-studio_blank_prices (data-bp), אבל המחיר ב-ld+json קבוע. שינוי מחיר ב-manage.html = לעדכן כאן ולהריץ.
⛔ רק עובדות שכתובות באתר (חומר, מידה, מחיר, משלוח). בלי המלצות מומצאות, בלי aggregateRating.
דף חדש = גם ב-sitemap.xml וגם ב-.lp-links בתחתית store/index.html."""
import html, json, pathlib, re, urllib.parse
ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://www.hoshaya.co.il/'
IMG = '../images/games/'
ST = '../studio/?p='
PICK = ('איך מקבלים את ההזמנה?', 'איסוף עצמי בחינם מעיצובישי, בכניסה למצפה יריחו ליד תחנת הדלק, בתיאום מראש. נוח גם למי שגר במעלה אדומים, בכפר אדומים ובבקעת הירדן. אפשר גם בדואר ישראל או עם שליח, ואת מחיר המשלוח סוגרים איתכם לפני שמשלמים.')
PAY = ('מתי משלמים?', 'שולחים את ההזמנה מהאתר, ואנחנו חוזרים אליכם לסגור את הפרטים. משלמים רק אחרי שאישרתם.')
QUAL = ('איזו תמונה כדאי להעלות?', 'את התמונה המקורית מהטלפון. תמונה שעברה בוואטסאפ או צילום מסך יוצאים פחות חדים בהדפסה.')

# כרטיס: (תמונה, alt, שם, הסבר, קישור, מפתח מחיר, מחיר)
P = [
 dict(slug='photo-mug', prod='mug', name='ספל עם תמונה', short='☕ ספל עם תמונה',
  title='ספל עם תמונה בעיצוב אישי — מ-45 ₪ | עיצובישי',
  desc='ספל עם תמונה, שם או ברכה. 7 סוגים: לבן קלאסי, ספל פלא שמתגלה עם שתייה חמה, ספל עם כפית ועוד. מעצבים בטלפון ורואים בתלת־ממד לפני שמזמינים.',
  h1='ספל עם תמונה בעיצוב אישי', lead='מעלים תמונה מהטלפון, מוסיפים שם או ברכה, ורואים את הספל בתלת־ממד לפני שמזמינים. אפשר להזמין גם ספל אחד.',
  img='mugs.webp', alt='שלושה ספלים מודפסים בעיצוב אישי: לבן, כתום וירוק', w=800, h=600,
  cta=(ST+'mug&easy=1', '✨ העלו תמונה, ואנחנו נעצב'), cta2=('./#gifts-mugs', 'לעצב לבד'), lo=45, hi=119,
  gt='איזה ספל מתאים לכם?', cards=[
   ('mug-classic.webp','ספל לבן קלאסי עם הדפסה','ספל לבן קלאסי','צורה ישרה. הבחירה הפשוטה למתנה',ST+'mug&item=8501','mug-8501',45),
   ('mug-new.webp','ספל לבן רחב עם פרח וכיתוב','ספל לבן בעיצוב חדש','רחב יותר למעלה',ST+'mug&item=8517','mug-8517',49),
   ('mug-neon.webp','ספלים עם פנים וידית בצהוב, כתום וירוק','ספל ניאון','צבע חזק בפנים ובידית: כתום, צהוב או ירוק',ST+'subl&item=8514','subl-8514',55),
   ('models/mug-magic.webp','ספל שחור שהתמונה מתגלה בו כשמוזגים תה','ספל פלא','שחור כשהוא קר. התמונה מופיעה כשמוזגים משקה חם',ST+'subl&item=8503-1','subl-8503-1',69),
   ('models/mug-spoon.webp','ספל עם כפית כחולה בתוך הידית','ספל עם כפית','הכפית יושבת בתוך הידית. 4 צבעים',ST+'subl&item=8510','subl-8510',59),
   ('models/mug-enamel.webp','ספל אמייל גדול עם מכסה','ספל אמייל ענק','700 מ״ל, עם מכסה',ST+'subl&item=8724-3','subl-8724-3',89),
   ('models/wine.webp','גביע יין מנירוסטה עם מכסה שקוף','גביע יין מנירוסטה','עם מכסה שקוף, בלבן או בכסף',ST+'subl&item=8714-3','subl-8714-3',119)],
  it='רעיונות לספל', ideas=[('לסבא ולסבתא','תמונה של כל הנכדים, ומתחתיה השמות.'),('לגננת ולמורה','ציור של הילד או תמונת הכיתה, עם "תודה" ליד.'),('ליום הולדת','תמונה מצחיקה בספל פלא. מוזגים קפה, והיא מתגלה.'),('לעובדים ולצוות','לוגו מצד אחד, ושם של כל עובד מצד שני.')],
  faq=[('אפשר להזמין ספל אחד בלבד?','כן. אין מינימום הזמנה.'),QUAL,('אפשר לכתוב על הספל בעברית?','כן. יש מבחר גופנים בעברית, ורשימה של רעיונות מוכנים לכיתוב אם חסר לכם משפט.'),PICK,PAY]),
 dict(slug='memory-game', prod='memory', name='משחק זיכרון עם תמונות', short='🧠 משחק זיכרון מתמונות',
  title='משחק זיכרון עם תמונות אישיות — חינם להדפסה או מ-70 ₪ | עיצובישי',
  desc='משחק זיכרון מהתמונות של המשפחה, הגן או הכיתה. מעלים את כל התמונות יחד, והמערכת מסדרת אותן לבד. קובץ להדפסה בבית בחינם, או משחק מודפס מ-70 ₪.',
  h1='משחק זיכרון עם התמונות שלכם', lead='בוחרים את כל התמונות בבת אחת, והמערכת בונה מהן זוגות של קלפים, עם הפנים באמצע. מדפיסים בבית בחינם, או מזמינים מאיתנו מודפס וחתוך.',
  img='memory.webp', alt='משחק זיכרון אישי: זוגות קלפים עם תמונות ושמות של סבתא, אמא ונועם', w=800, h=600,
  cta=(ST+'memory&easy=1', '✨ העלו תמונות, ואנחנו נעצב'), cta2=('./#gifts-memory', 'לעצב לבד'), lo=70, hi=None,
  gt='שתי דרכים לקבל את המשחק', cards=[
   ('memory.webp','קלפי זיכרון מודפסים עם פרצופים של בני המשפחה','מודפס מאיתנו','קלפים חתוכים ומוכנים למשחק. המחיר לפי כמות הקלפים, ורואים אותו לפני ששולחים',ST+'memory&item=shop','',-70),
   ('models/home-memory.webp','דפי קלפי זיכרון להדפסה ומספריים','הדפסה בבית','מורידים קובץ, מדפיסים וגוזרים',ST+'memory&item=home','',0)],
  it='למי זה מתאים?', ideas=[('לסבא ולסבתא','זוגות של הנכדים, הבנים והכלות, עם השם מתחת לכל תמונה.'),('לפעוטות','מעט זוגות של פרצופים מוכרים: אמא, אבא, סבתא והכלב.'),('לגן ולכיתה','כל ילד הוא זוג. דרך נעימה ללמוד את השמות בתחילת השנה.'),('לבר ובת מצווה','תמונות מכל השנים, מהלידה ועד היום.')],
  faq=[('כמה זוגות אפשר לעשות?','עד 200 זוגות. לילדים קטנים עדיף להתחיל במעט.'),('אפשר להוסיף שם לכל תמונה?','כן. ליד כל תמונה יש מקום לשם, והוא מופיע על הקלף.'),('התמונות שלי לא מרובעות. זה בעיה?','לא. המערכת ממלאת את הקלף וממקמת את הפנים באמצע, ואפשר להזיז כל תמונה.'),('איך מקבלים את המשחק המודפס?','איסוף עצמי בחינם מבית הדפוס בבית שמש, דואר ישראל ב-30 ₪, או שליח עד הבית ב-70 ₪. שליח לא מגיע לכל יישוב.'),('מתי משלמים?','על משחק מודפס משלמים בקישור מאובטח אחרי ששולחים את ההזמנה. הקובץ להדפסה בבית בחינם.')]),
 dict(slug='photo-puzzle', prod='puzzle', name='פאזל מתמונה', short='🧩 פאזל מתמונה',
  title='פאזל מתמונה אישית — עץ או קרטון, מ-59 ₪ | עיצובישי',
  desc='פאזל מהתמונה שלכם: קרטון מ-59 ₪ או עץ מ-89 ₪, בצורת לב, מלבן, עיגול, חמסה או כדורגל. מ-16 ועד 252 חלקים. רואים את החיתוך על התמונה לפני שמזמינים.',
  h1='פאזל מהתמונה שלכם', lead='מעלים תמונה, בוחרים עץ או קרטון, ורואים איך קווי החיתוך עוברים עליה. מ-16 חלקים לקטנים ועד 252 חלקים לכל המשפחה.',
  img='photo-puzzle-wood.webp', alt='פאזלי עץ עם תמונות משפחה: לב, מלבן, עיגול, חמסה וכדורגל', w=1200, h=900,
  cta=('./#gifts-puzzle', '🧩 לבחירת פאזל'), cta2=None, lo=59, hi=149,
  gt='איזה פאזל לבחור?', cards=[
   ('models/pz-30.webp','פאזל קרטון של 30 חלקים','קרטון · 30 חלקים','⁦24×19⁩ ס״מ. לילדים צעירים',ST+'puzzle&item=9313-30','puzzle-9313-30',59),
   ('models/pz-80.webp','פאזל קרטון של 80 חלקים','קרטון · 80 חלקים','⁦24×19⁩ ס״מ. אותו גודל, יותר אתגר',ST+'puzzle&item=9313-80','puzzle-9313-80',59),
   ('models/pz-stand.webp','פאזל קרטון עומד על מעמד','קרטון עם מעמד','63 חלקים, ⁦23.5×19.5⁩ ס״מ. מרכיבים ומעמידים על המדף',ST+'puzzle&item=9312-3','puzzle-9312-3',69),
   ('models/pz-252.webp','פאזל קרטון גדול של 252 חלקים','קרטון גדול · 252 חלקים','⁦36×28⁩ ס״מ. לנוער ולמבוגרים',ST+'puzzle&item=9313-252','puzzle-9313-252',79),
   ('models/pz-heart.webp','פאזל עץ בצורת לב עם תמונת משפחה','עץ · 5 צורות','לב, מלבן, חמסה, עיגול או כדורגל. 16 עד 20 חלקים',ST+'puzzle&item=9321-1','puzzle-9321',89),
   ('models/pz-rect.webp','פאזל עץ גדול מלבני עם תמונה','עץ גדול','מלבן ⁦37×28⁩ ס״מ או לב ⁦28.5×27.5⁩ ס״מ',ST+'puzzle&item=9331-2','puzzle-9331',149)],
  it='איזו תמונה עובדת טוב בפאזל?', ideas=[('פנים גדולות וברורות','בפאזל עם מעט חלקים עדיף פרצוף אחד או שניים, ולא קבוצה גדולה.'),('הרבה צבעים','רקע אחיד כמו שמיים או קיר קשה יותר להרכבה.'),('לזוגות','פאזל לב מעץ עם תמונה מהחתונה או מהאירוסין.'),('לילד שאוהב כדורגל','פאזל עץ עגול בצורת כדורגל, עם הילד באמצע.')],
  faq=[('מה ההבדל בין עץ לקרטון?','פאזל עץ עבה וחזק, עם חלקים גדולים ומעטים, ומתאים גם כמתנה מרגשת. קרטון זול יותר, ויש בו יותר חלקים.'),('כמה חלקים מתאימים לילד קטן?','לילדים צעירים מתאימים 16 עד 30 חלקים. אחר כך עולים ל-63 או 80.'),('אפשר להדפיס פאזל בבית?','כן. מורידים קובץ ב-10 ₪, בוחרים כמה חלקים, מדפיסים וגוזרים.'),QUAL,PICK,PAY]),
 dict(slug='photo-shirt', prod='tshirt', name='חולצה עם הדפסת תמונה', short='👕 חולצה עם תמונה',
  title='הדפסה על חולצה עם תמונה — 50 ₪, גם חולצה אחת | עיצובישי',
  desc='חולצה עם התמונה, השם או הלוגו שלכם. 50 ₪ להדפסה מקדימה, 60 ₪ עם הגב. מידות ילדים 2–16 ומבוגרים S–3XL. מעצבים בטלפון ורואים בתלת־ממד.',
  h1='חולצה עם התמונה שלכם', lead='מעלים תמונה או לוגו, מוסיפים כיתוב, ורואים את החולצה בתלת־ממד מקדימה ומאחור. אפשר להזמין חולצה אחת, או חולצות לכל הקבוצה.',
  img='tshirt.webp', alt='חולצה לבנה עם הדפסה צבעונית של ילד מחייך, קשת וכדור הארץ', w=800, h=600,
  cta=(ST+'tshirt&easy=1', '✨ העלו תמונה, ואנחנו נעצב'), cta2=(ST+'tshirt', 'לעצב לבד'), lo=50, hi=60,
  gt='מחירים ומידות', cards=[
   ('tshirt.webp','חולצה עם הדפסה מקדימה','הדפסה מקדימה','תמונה, שם או לוגו',ST+'tshirt','tshirt-front',50),
   ('','','הדפסה מקדימה ומאחור','למשל תמונה מקדימה ושם גדול על הגב',ST+'tshirt','tshirt-both',60),
   ('','','מידות','ילדים: 2 עד 16. מבוגרים: S עד 3XL. שרוול קצר או ארוך',ST+'tshirt','',None),
   ('','','צבעים','לבן, או אפור מלנג׳ במידות S עד XXL. על לבן הצבעים יוצאים הכי חזקים',ST+'tshirt','',None)],
  it='למה מזמינים חולצות?', ideas=[('יום הולדת','חולצה לילד החוגג עם התמונה והגיל, וחולצות תואמות להורים.'),('טיול ומשפחה','אותו עיצוב לכל המשפחה, כל אחד במידה שלו.'),('גן, כיתה ותנועת נוער','חולצת סוף שנה עם תמונת הקבוצה ושמות על הגב.'),('עסק קטן','לוגו קטן על החזה, בצד הלב.')],
  faq=[('אפשר להזמין חולצה אחת?','כן. אין מינימום הזמנה.'),('אפשר כמה מידות באותה הזמנה?','כן. בוחרים כמה חולצות רוצים מכל מידה.'),('איך יודעים שהתמונה בגודל הנכון?','העורך מראה את הגודל בס״מ, ועוזר למקם באמצע או על החזה.'),QUAL,PICK,PAY]),
 dict(slug='photo-bottle', prod='subl', name='בקבוק עם שם ותמונה', short='🥤 בקבוק עם שם',
  title='בקבוק עם שם ותמונה, וגם ספל טרמי — מ-69 ₪ | עיצובישי',
  desc='בקבוק שתייה עם שם ותמונה לגן, לבית הספר ולטיול, וספל טרמי מודפס לרכב. 6 סוגים, 69–99 ₪. מעצבים בטלפון ורואים בתלת־ממד לפני שמזמינים.',
  h1='בקבוק עם שם ותמונה', lead='בקבוק לילד שלא הולך לאיבוד, או ספל טרמי שמחכה באוטו. בוחרים סוג, מוסיפים שם ותמונה, ורואים איך זה ייצא.',
  img='bottles.webp', alt='בקבוק עם קשית, ספל טרמי ובקבוק עם פקק, מודפסים בעיצוב אישי', w=800, h=600,
  cta=(ST+'subl&item=8703-2&easy=1', '✨ העלו תמונה, ואנחנו נעצב'), cta2=('./#gifts-bottles', 'לכל הסוגים'), lo=69, hi=99,
  gt='איזה בקבוק מתאים?', cards=[
   ('models/bottle.webp','בקבוק אלומיניום לבן עם וו לתיק','בקבוק עם פקק','אלומיניום, 600 מ״ל, עם וו לתלייה על התיק',ST+'subl&item=8703-2','subl-8703-2',69),
   ('models/bottle-straw.webp','בקבוק אלומיניום לבן עם קשית','בקבוק עם קשית','אלומיניום, 600 מ״ל',ST+'subl&item=8703-1','subl-8703-1',79),
   ('models/thermo.webp','ספל טרמי עם ידית שחורה ומכסה','ספל טרמי לרכב','נירוסטה, 400 מ״ל, בלבן או בכסף',ST+'subl&item=8706-1','subl-8706-1',89),
   ('models/hugmug.webp','ספל טרמי לבן עם מכסה שקוף','ספל טרמי עם מכסה שקוף','שומר על חום ועל קור',ST+'subl&item=8714-1','subl-8714-1',89),
   ('models/hugmug-pearl.webp','ספל טרמי בצבע פנינה נוצץ','ספל טרמי נוצץ','צבע פנינה, עם מכסה שקוף',ST+'subl&item=8714-2','subl-8714-2',99),
   ('models/megamug.webp','כוס טרמית ענקית עם קשית','כוס ענקית עם קשית','600 מ״ל, שומרת על חום ועל קור',ST+'subl&item=8715-1','subl-8715-1',99)],
  it='רעיונות', ideas=[('לגן ולבית הספר','שם גדול וברור, ותמונה שהילד מזהה מרחוק.'),('לחוג ולקבוצת ספורט','אותו עיצוב לכולם, ושם אחר על כל בקבוק.'),('לאבא שנוסע הרבה','ספל טרמי לרכב עם תמונה של הילדים.'),('למורה ולגננת','ספל טרמי עם תודה ושמות הילדים.')],
  faq=[('איזה סוג שומר על חום?','הספלים הטרמיים והכוס הענקית. בקבוקי האלומיניום מתאימים למים.'),('אפשר שם אחר על כל בקבוק?','כן. כותבים לנו בהזמנה או בוואטסאפ את רשימת השמות.'),('אפשר להזמין בקבוק אחד?','כן. אין מינימום הזמנה.'),QUAL,PICK,PAY]),
 dict(slug='photo-keychain', prod='keychains', name='מחזיק מפתחות עם תמונה', short='🔑 מחזיק מפתחות עם תמונה',
  title='מחזיק מפתחות עם תמונה או שם, מעץ — 15 ₪ | עיצובישי',
  desc='מחזיק מפתחות מעץ עם תמונה או שם: לב, לב נטוי, מלבן או עיגול. 15 ₪ ליחידה, ומ-12 יחידות 10 ₪ ליחידה. מתאים גם כמזכרת לאירוע.',
  h1='מחזיק מפתחות עם תמונה או שם', lead='מתנה קטנה מעץ, עם תמונה, שם או שניהם. 15 ₪ ליחידה, ומ-12 יחידות ומעלה רק 10 ₪ ליחידה.',
  img='keychains.webp', alt='חמישה מחזיקי מפתחות מעץ: לבבות, מלבן ועיגול, עם תמונות ועם השמות נועה ואיתי', w=800, h=600,
  cta=('./#gifts-keychains', '🔑 לבחירת צורה'), cta2=None, lo=10, hi=15,
  gt='5 צורות', cards=[
   ('models/kc-h6.webp','מחזיק מפתחות לב עם תמונת ילדה','לב','⁦6×6⁩ ס״מ',ST+'keychains&item=kc-h6','',15),
   ('models/kc-tilt.webp','מחזיק מפתחות בצורת לב נטוי','לב נטוי','⁦6×5.5⁩ ס״מ',ST+'keychains&item=kc-tilt','',15),
   ('models/kc-rect.webp','מחזיק מפתחות מלבני עם תמונת משפחה','מלבן','⁦5×7⁩ ס״מ. הכי מתאים לתמונה משפחתית',ST+'keychains&item=kc-rect','',15),
   ('models/kc-circ.webp','מחזיק מפתחות עגול עם שם','עיגול','קוטר 5.5 ס״מ',ST+'keychains&item=kc-circ','',15),
   ('models/kc-h5.webp','מחזיק מפתחות לב קטן','לב קטן','⁦5×5⁩ ס״מ',ST+'keychains&item=kc-h5','',15)],
  it='מתי מזמינים?', ideas=[('מזכרת לאורחים','שם הילד והתאריך, לבר מצווה, לבת מצווה או לברית.'),('לכל ילדי הגן','שם אחר על כל מחזיק. מ-12 יחידות המחיר יורד.'),('לתיק של הילד','שם וטלפון של ההורים, על הרוכסן.'),('ליום המשפחה','תמונה של הילדים לאבא, לאמא, לסבא ולסבתא.')],
  faq=[('ממה זה עשוי?','מעץ, עם הדפסה צבעונית ושרשרת מתכת.'),('כמה זה עולה בכמות?','מ-12 יחידות המחיר הוא 10 ₪ ליחידה במקום 15 ₪.'),('אפשר שם אחר על כל אחד?','כן. כותבים לנו בהזמנה או בוואטסאפ את רשימת השמות.'),QUAL,PICK,PAY]),
 dict(slug='kindergarten-bag', prod='subl', name='תיק גן עם שם ותמונה', short='🎒 תיק גן עם שם',
  title='תיק גן עם שם ותמונה, קלמר ותיק שרוכים | עיצובישי',
  desc='תיק גב לגן עם שם ותמונה של הילד ב-89 ₪, קלמר מודפס ותיק שרוכים מבד ב-39 ₪. מעצבים בטלפון ורואים בתלת־ממד. מתאים גם להזמנה לכל הגן.',
  h1='תיק גן עם שם ותמונה', lead='הילד מזהה את התיק שלו לפי התמונה, גם לפני שהוא יודע לקרוא. מעצבים תיק, קלמר ותיק שרוכים באותו סגנון.',
  img='backpack-kids.webp', alt='תיק גב אדום לגן עם קלפה מודפסת של חלל, שבתאי וטיל', w=800, h=600,
  cta=(ST+'subl&item=7309-1&easy=1', '✨ העלו תמונה, ואנחנו נעצב'), cta2=(ST+'subl&item=7309-1', 'לעצב לבד'), lo=39, hi=89,
  gt='מה אפשר להזמין?', cards=[
   ('backpack-kids.webp','תיק גב לגן עם קלפה מודפסת','תיק גב לגן','הדפסה על הקלפה, ⁦23.5×19⁩ ס״מ. אדום, ורוד, פוקסיה, כחול כהה או אפור',ST+'subl&item=7309-1','subl-7309-1',89),
   ('pencil-case.webp','שני קלמרים עם קלפה מודפסת','קלמר עם קלפה','3 תאים, 5 צבעים',ST+'subl&item=7326-1','subl-7326-1',39),
   ('drawstring-bag.webp','תיק שרוכים לבן עם תמונת ילדה וקשת','תיק שרוכים מבד','⁦40×33⁩ ס״מ. לחוג, לטיול ולבגדים להחלפה',ST+'subl&item=7307-4','subl-7307-4',39)],
  it='איך מעצבים תיק שילד אוהב?', ideas=[('תמונה אחת גדולה','הפנים של הילד, או חיה, חללית ונסיכה שהוא אוהב.'),('שם קצר וגדול','שם פרטי באותיות גדולות נקרא גם מרחוק.'),('אותו סגנון לכל הגן','מסגרת אחת עם לוגו הגן, ובתוכה תמונה של כל ילד.'),('מתנה לתחילת שנה','תיק וקלמר תואמים, ארוזים יחד.')],
  faq=[('אפשר להזמין לכל הגן?','כן. כתבו לנו בוואטסאפ כמה ילדים יש, ונחזור אליכם עם הצעה.'),('אפשר שם אחר על כל תיק?','כן. שולחים לנו רשימה של שמות ותמונות.'),QUAL,PICK,PAY]),
]
E_ = lambda s: html.escape(s, quote=True)
CSS = """*,*::before,*::after{box-sizing:border-box}body{margin:0;font-family:var(--font-ui);color:var(--c-text);background:var(--c-bg);line-height:var(--lh-body)}
h1,h2,h3{font-family:var(--font-display);color:var(--c-brand);line-height:var(--lh-tight);margin:0}h1{font-size:clamp(1.8rem,6vw,2.7rem)}h2{font-size:var(--fs-xl);margin-bottom:var(--sp-4)}
img{max-width:100%;height:auto;display:block}.in{max-width:1040px;margin:0 auto;padding:0 var(--sp-4)}section{margin-top:var(--sp-7)}
.top{background:var(--c-brand)}.top .in{display:flex;align-items:center;justify-content:space-between;min-height:60px}.top a{color:#fff;text-decoration:none;font-weight:700;display:inline-flex;align-items:center;gap:var(--sp-2);min-height:var(--tap)}.top img{border-radius:50%;background:#fff;padding:2px}
.crumb{font-size:var(--fs-sm);color:var(--c-muted);padding-top:var(--sp-3)}.crumb a{color:inherit;display:inline-block;padding:var(--sp-2) 0}
.hero{display:grid;gap:var(--sp-5);align-items:center;margin-top:var(--sp-3)}.hero p{font-size:1.1rem;margin:var(--sp-3) 0}.hero img{border-radius:var(--r-lg);box-shadow:var(--sh-2);width:100%}.from{font-weight:800;color:var(--c-brand);font-size:var(--fs-lg)!important}.act{display:flex;flex-wrap:wrap;gap:var(--sp-3)}.act .ds-btn{min-height:52px}
.grid{display:grid;gap:var(--sp-4);grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));list-style:none;margin:0;padding:0}.grid.wide{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
.it{display:flex;flex-direction:column;gap:2px;background:var(--c-surface);border:1.5px solid var(--c-line);border-radius:var(--r-md);overflow:hidden;color:var(--c-text);text-decoration:none;height:100%;padding-bottom:var(--sp-3)}.it>:not(img){padding:0 var(--sp-3)}.it img{width:100%;aspect-ratio:4/3;object-fit:cover;margin-bottom:var(--sp-2)}.it b{color:var(--c-brand)}.it:not(:has(img)){padding-top:var(--sp-3)}.it em{font-style:normal;font-weight:800;margin-top:auto}.it span{font-size:var(--fs-sm);color:var(--c-muted)}
.steps{counter-reset:s;list-style:none;padding:0;margin:0;display:grid;gap:var(--sp-3);grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}.steps li{counter-increment:s;background:var(--c-surface);border-radius:var(--r-md);padding:var(--sp-4);display:flex;gap:var(--sp-3);align-items:center}.steps li::before{content:counter(s);flex:none;width:36px;height:36px;border-radius:50%;background:var(--c-accent);color:var(--c-brand);font:700 1.1rem/36px var(--font-display);text-align:center}
.idea h3{font-size:var(--fs-lg)}.idea p{margin:var(--sp-1) 0 0}details{background:var(--c-surface);border:1.5px solid var(--c-line);border-radius:var(--r-md);margin-bottom:var(--sp-2)}summary{cursor:pointer;font-weight:700;padding:var(--sp-3) var(--sp-4);min-height:var(--tap)}details p{margin:0;padding:0 var(--sp-4) var(--sp-4)}
.more{display:flex;flex-wrap:wrap;gap:var(--sp-2);list-style:none;padding:0;margin:0}.more a{display:inline-flex;align-items:center;min-height:var(--tap);padding:0 var(--sp-4);background:var(--c-surface);border:1.5px solid var(--c-line);border-radius:var(--r-pill);color:var(--c-brand);text-decoration:none;font-weight:700}
footer{background:var(--c-brand);color:#fff;margin-top:var(--sp-7);padding:var(--sp-6) 0;text-align:center;font-size:var(--fs-sm)}footer a{color:#fff;display:inline-block;padding:var(--sp-2)}
@media(min-width:760px){.hero{grid-template-columns:1fr 1fr}}"""
# המחיר החי: אותו מקור כמו בחנות (W-95). הטקסט בקובץ = גיבוי
JS = """(function(){var E=document.querySelectorAll('[data-bp]');if(!E.length||!window.fetch)return;var k='sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz';
fetch('https://sccivxenkyzxolpraexf.supabase.co/rest/v1/studio_blank_prices?select=key,price',{headers:{apikey:k,Authorization:'Bearer '+k}}).then(function(r){return r.ok?r.json():[]}).then(function(R){var m={};R.forEach(function(r){if(r.price>0)m[r.key]=r.price});E.forEach(function(e){var v=m[e.getAttribute('data-bp')];if(v)e.textContent=e.textContent.replace(/\\d+/,v)})}).catch(function(){})})();"""

def card(c):
    img, alt, name, txt, href, key, pr = c
    im = f'<img src="{IMG}{img}?v=4" alt="{E_(alt)}" width="560" height="420" loading="lazy">' if img else ''
    em = '' if pr is None else '<em>חינם</em>' if pr == 0 else f'<em>מ-{-pr} ₪</em>' if pr < 0 else f'<em{f" data-bp={chr(34)}{key}{chr(34)}" if key else ""}>{pr} ₪</em>'
    return f'<li><a class="it" href="{E_(href)}">{im}<b>{E_(name)}</b><span>{E_(txt)}</span>{em}</a></li>'

def page(p):
    url = f'{SITE}store/{p["slug"]}.html'; img = f'{SITE}images/games/{p["img"]}'
    offer = {'@type': 'AggregateOffer', 'priceCurrency': 'ILS', 'lowPrice': p['lo'], 'availability': 'https://schema.org/InStock', 'url': url, 'seller': {'@id': SITE + 'store/#store'}}
    if p['hi']: offer['highPrice'] = p['hi']
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Product', '@id': url + '#product', 'name': p['name'], 'description': p['desc'], 'image': img, 'brand': {'@type': 'Brand', 'name': 'עיצובישי'}, 'offers': offer},
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'עיצובישי', 'item': SITE + 'store/'}, {'@type': 'ListItem', 'position': 2, 'name': p['name'], 'item': url}]}]}
    wa = 'https://wa.me/972505918734?text=' + urllib.parse.quote(f'שלום הושעיה, הגעתי מהדף "{p["name"]}" ואשמח לשמוע פרטים')
    c2 = f'<a class="ds-btn ds-btn--secondary" href="{E_(p["cta2"][0])}">{E_(p["cta2"][1])}</a>' if p['cta2'] else ''
    fr = {'memory-game': 'חינם להדפסה בבית · מודפס מ-70 ₪', 'photo-keychain': '15 ₪ · מ-12 יחידות 10 ₪ ליחידה'}.get(p['slug'], f'מ-{p["lo"]} ₪ עד {p["hi"]} ₪')
    more = ''.join(f'<li><a href="{q["slug"]}.html">{q["short"]}</a></li>' for q in P if q is not p) + '<li><a href="../card-games.html">🃏 משחקי קלפים</a></li>'
    return f'''<!DOCTYPE html>
<!-- W-116: נוצר ע"י tools/build-landing.py — לא לערוך ביד -->
<html lang="he" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E_(p["title"])}</title>
<meta name="description" content="{E_(p["desc"])}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{E_(p["title"])}">
<meta property="og:description" content="{E_(p["desc"])}">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="he_IL">
<meta property="og:site_name" content="עיצובישי">
<meta property="og:image" content="{img}">
<meta name="theme-color" content="#0A2A5C">
<link rel="icon" href="../favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&amp;family=Rubik:wght@400;500;700;800&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="../css/tokens.css?v=3">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}</style>
</head>
<body>
<a class="skip-link" href="#main">דלג לתוכן</a>
<header class="top"><div class="in"><a href="./"><img src="../images/brand/itzuvishi-logo-192.webp" alt="" width="42" height="42">עיצובישי</a><a href="./">לכל החנות ←</a></div></header>
<main id="main" class="in">
<nav class="crumb" aria-label="איפה אני"><a href="./">עיצובישי</a> › {E_(p["name"])}</nav>
<div class="hero"><div><h1>{E_(p["h1"])}</h1><p>{E_(p["lead"])}</p><p class="from">{fr}</p><div class="act"><a class="ds-btn ds-btn--primary" href="{E_(p["cta"][0])}">{E_(p["cta"][1])}</a>{c2}</div></div>
<img src="{IMG}{p["img"]}?v=4" alt="{E_(p["alt"])}" width="{p["w"]}" height="{p["h"]}" fetchpriority="high"></div>
<section><h2>{E_(p["gt"])}</h2><ul class="grid">{"".join(map(card, p["cards"]))}</ul></section>
<section><h2>איך זה עובד?</h2><ol class="steps"><li>מעלים תמונה מהטלפון</li><li>רואים איך זה ייצא, ומתקנים אם צריך</li><li>שולחים הזמנה, ואנחנו מדפיסים</li></ol></section>
<section><h2>{E_(p["it"])}</h2><div class="grid wide">{"".join(f'<div class="ds-card idea"><h3>{E_(a)}</h3><p>{E_(b)}</p></div>' for a, b in p["ideas"])}</div></section>
<section><h2>שאלות נפוצות</h2>{"".join(f"<details><summary>{E_(a)}</summary><p>{E_(b)}</p></details>" for a, b in p["faq"])}
<p><a class="ds-btn ds-btn--secondary" href="{E_(wa)}" target="_blank" rel="noopener noreferrer">💬 שאלה בוואטסאפ</a></p></section>
<section><h2>עוד מתנות עם התמונות שלכם</h2><ul class="more">{more}</ul></section>
</main>
<footer><div class="in"><p>📍 עיצובישי: בכניסה למצפה יריחו, ליד תחנת הדלק · בתיאום מראש · <a href="tel:+972505918734">050-591-8734</a></p><p><a href="./">החנות</a><a href="../library/">ספריית העיצובים</a><a href="../terms.html">תנאי שימוש</a><a href="../privacy.html">פרטיות</a><a href="../accessibility.html">הצהרת נגישות</a></p></div></footer>
<script src="../js/products-off.js?v=3"></script>
<script>{JS}</script>
</body>
</html>
'''

for p in P:
    for c in p['cards'] + [(p['img'],)]:
        assert not c[0] or (ROOT / 'images/games' / c[0]).exists(), c[0]
    (ROOT / 'store' / (p['slug'] + '.html')).write_text(page(p), encoding='utf8')
    print(p['slug'], len(p['title']), len(p['desc']))
