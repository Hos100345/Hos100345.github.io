/* S-228: 💡 אין לכם רעיון? רעיונות מוכנים — בקשת הושעיה 1/12: "באתר שהלקוח נכנס לבחור מוצר, איפה שהוא שם תמונה, כפתור
   'אין לך רעיון? רעיונות מוכנים' — ושם הכיתובים והתמונות (מספריית העיצובים). הוא יכול לכתוב למי המתנה, וזה ידייק לו".
   נטען בלחיצה בלבד מתוך studio/index.html (ideasOpen). עובד בספל (MG) ובמתנות (SB).
   • עיצובים: מספריית העיצובים (/library/, Edge Function design-library, action:'list' — ציבורי, רק מאושרים).
     הדירוג לפי "למי המתנה": תיוג "למי זה מתאים" (W-76) > מילה בשם העיצוב > סוג המוצר. לחיצה = תצוגה גדולה → "לשים על המוצר".
   • כיתובים: studio/captions.js (S-227). מסוננים לפי אותה מילה + הנושאים שמתאימים לה.
   שלב 2 (לא נבנה — מחכה לאישור הושעיה): צ׳אט עזרה עם AI שמדרג את העיצובים ומייצר תמונות חדשות.
   כל קריאת רשת עם timeout (כלל timeout). ⛔ קוד בלבד — כיתובים מוסיפים ב-captions.js. */
(function(){
'use strict';
// למי המתנה — מילה שהלקוח רואה, מילים נרדפות לחיפוש (בתיוג/בשם/בכיתוב), ונושאי כיתובים שמתאימים
const WHO=[
  {t:'אמא',ic:'👩',w:['אמא','אימא','אמאל','אמי','ממא'],c:['parents','family']},
  {t:'אבא',ic:'👨',w:['אבא','אבאל','אבי','פאפא'],c:['parents','family']},
  {t:'סבתא',ic:'👵',w:['סבתא','סבתות','סבתוש'],c:['grand','family']},
  {t:'סבא',ic:'👴',w:['סבא','סבאל'],c:['grand','family']},
  {t:'אישה',ic:'💕',w:['אישה','אשתי','אשה','זוגתי','אהובה'],c:['love']},
  {t:'בעל',ic:'💕',w:['בעל','בעלי','אהוב'],c:['love']},
  {t:'בן',ic:'👦',w:['בן','בני','ילד','בנים'],c:['family','grow']},
  {t:'בת',ic:'👧',w:['בת','בתי','ילדה','בנות'],c:['family','grow']},
  {t:'אח / אחות',ic:'🧑‍🤝‍🧑',w:['אח','אחות','אחים','אחיות','אחי','אחותי'],c:['family']},
  {t:'חבר / חברה',ic:'🤝',w:['חבר','חברה','חברים','חברות','חברותא'],c:['funny','wish']},
  {t:'מורה / גננת',ic:'🍎',w:['מורה','גננת','גן','כיתה','מחנך','מחנכת','סייעת','תלמיד'],c:['teach']},
  {t:'בוס / עבודה',ic:'💼',w:['בוס','מנהל','מנהלת','עבודה','עסק','משרד','צוות'],c:['coffee','funny']},
  {t:'לבית החדש',ic:'🏠',w:['בית','בית חדש','חנוכת בית','משפחה','מזוזה'],c:['home','faith']},
  {t:'יום הולדת',ic:'🎂',w:['הולדת','יומולדת','יום הולדת','מזל טוב'],c:['wish']},
  {t:'אוהבי קפה',ic:'☕',w:['קפה','בוקר','תה'],c:['coffee']},
];
// מילים שלא אומרות למי המתנה — לא מחפשים לפיהן ("לבוס שלי" → בוס)
const STOP=new Set(['שלי','שלנו','שלו','שלה','שלך','שלהם','הכי','עם','את','של','על','אל','זה','זו','מתנה','מתנות','בשביל','עבור','יקר','יקרה','יקרים','שלום','יום','לי','גם','או','רוצה','רוצים','מחפש','מחפשת','משהו']);
const PRE='הולבכמש'; // "לסבתא" → "סבתא", "ולבוס" → "בוס"
const norm=s=>String(s||'').replace(/[\u0591-\u05C7]/g,'').replace(/[״"׳']/g,'').toLowerCase().trim();
const strip=s=>{s=norm(s);const out=[s];for(let i=1;i<=2&&s.length-i>=2&&PRE.includes(s[i-1]);i++)out.push(s.slice(i));return out;};
// מה הלקוח בחר/כתב → {words, topics}
function query(who,typed){const words=new Set(),topics=new Set();
  const add=W=>{W.w.forEach(x=>words.add(norm(x)));W.c.forEach(x=>topics.add(x));};
  if(who){const W=WHO.find(x=>x.t===who);if(W)add(W);}
  norm(typed).split(/[\s,.\-–/]+/).filter(x=>x.length>=2&&!STOP.has(x)).forEach(tok=>{
    const vs=strip(tok),W=vs.map(v=>WHO.find(x=>x.w.some(y=>norm(y)===v))).find(Boolean); // קודם המילה כמו שהיא, אחר כך בלי ל/ה/ו
    if(W)add(W);else vs.forEach((v,i)=>{if(!i||v.length>=3)words.add(v);});});
  return {words:[...words],topics:[...topics],any:words.size>0};}
const toks=text=>{const out=new Set();norm(text).split(/[^\u05D0-\u05EAa-z0-9]+/).forEach(x=>{if(x)strip(x).forEach(v=>out.add(v));});return out;};
const has=(text,words)=>{const n=norm(text),T=toks(text);return words.some(w=>w.length<=3||/\s/.test(w)?(T.has(w)||(/\s/.test(w)&&n.includes(w))):n.includes(w));};

// ── הספרייה: כל העיצובים המאושרים, פעם אחת לביקור (קישורים חתומים לשעה → מרעננים אחרי 50 דק׳) ──
let LIBP=null,LIBT=0;
function libLoad(){if(LIBP&&Date.now()-LIBT<50*60e3)return LIBP;LIBT=Date.now();
  const one=page=>withTimeout(fetch(SB_URL+'/functions/v1/design-library',{method:'POST',headers:{'Content-Type':'application/json',apikey:SB_KEY},body:JSON.stringify({action:'list',sort:'top',page,size:48})}),25000,'timeout')
    .then(r=>r.json().catch(()=>({})).then(j=>{if(!r.ok||j.error)throw new Error(j.error||('שגיאה '+r.status));return j;}));
  LIBP=(async()=>{const all=[];let page=0,more=true;
    while(more&&page<9){const J=await Promise.all([page,page+1,page+2].map(one));page+=3; // 3 בקשות במקביל — הספרייה ~100 עיצובים = סבב אחד
      J.forEach(j=>(j.items||[]).forEach(it=>{if(it&&it.url&&!all.some(x=>x.id===it.id))all.push(it);}));more=!!J[2].more;}
    return all;})();
  LIBP.catch(()=>{LIBP=null;});return LIBP;}
// שם העיצוב ללקוח: "כיתוב: X | תמונה: Y" → X (או Y כשאין כיתוב); בלי הסוגריים של הספרייה
function niceTitle(s){s=String(s||'').trim();const m=s.match(/כיתוב:\s*([^|]+)/),p=s.match(/תמונה:\s*(.+)$/);
  if(m&&!/^בלי כיתוב/.test(m[1].trim()))s=m[1];else if(p)s=p[1];return s.replace(/\s*\([^)]*\)\s*$/,'').trim()||'עיצוב';}
// איזה סוג עיצוב מתאים למוצר שעל המסך — W-87: אותם שמות כמו fits בספרייה (design_fit_products)
function prodCat(pid){if(pid==='mug')return 'כוסות';if(isShirt(pid))return 'חולצות';const it=subItem(),n=it.name||'';
  if(/מחזיק/.test(n))return 'מחזיקי מפתחות';if(/פותחן/.test(n))return 'מטבח ותחתיות';if(it.stand)return 'מעמדי טלפון';if(/בקבוק|תרמוס/.test(n))return 'בקבוקים';if(/סינר/.test(n))return 'סינרים';if(/מגנט/.test(n))return 'מגנטים';if(/פאזל/.test(n))return 'פאזלים ומשחקים';if(/מזוז/.test(n))return 'מזוזות'; // W-86
  if(it.cat==='kids')return 'ילקוטים וקלמרים';if(it.cat==='bags')return 'תיקים';if(it.cat==='coasters'||it.cat==='openers'||/חיתוך|פלייסמנט|כפפ|ראנר|משקל/.test(n))return 'מטבח ותחתיות';
  if(it.cat==='mugs')return 'כוסות';if(it.cat==='photo'||it.cat==='wood')return 'תמונות';if(it.cat==='home')return 'מתנות לבית';return '';}
// למי המוצר: ילקוט/קלמר/סינר ילד = ילדים; מטבח/פותחן/סינר מבוגר = מבוגרים; השאר = כולם
function prodAud(pid){if(pid==='mug'||isShirt(pid))return '';const n=subItem().name||'',pc=prodCat(pid);
  if(/ילד|לגן|קלמר/.test(n)||pc==='ילקוטים וקלמרים'||pc==='פאזלים ומשחקים')return 'kids';
  if(/מבוגר/.test(n)||pc==='מטבח ותחתיות')return 'adults';return '';}
// W-87: מתאים למוצר (fits) קודם; קהל הפוך (עיצוב קפה על ילקוט) יורד לסוף, לא נעלם
function rank(items,q,pid){const pc=prodCat(pid),pa=prodAud(pid);
  return items.map((it,i)=>{let s=0;const tags=it.tags||{};
    if(q.any){for(const k in tags)if(has(k,q.words))s+=30+Math.min(20,tags[k]|0);if(has(it.title,q.words))s+=20;}
    const hit=s>0,fits=Array.isArray(it.fits)?it.fits:[],au=it.audience||'all';
    if(pc){if(it.category===pc)s+=8;else if(fits.includes(pc))s+=5;else s-=6;}
    if(pa){if(au===pa)s+=4;else if(au!=='all')s-=12;}
    s+=Math.min(4,(it.rating_avg||0)*(it.rating_count?1:0)*.8);
    return {it,s,hit,i};}).sort((a,b)=>b.s-a.s||a.i-b.i);}

// ── מוסיפים למוצר ──
const isMug=pid=>pid==='mug';
// S-248: חולצה — התמונה הראשונה נכנסת כתמונה הראשית של הצד שעורכים (קדימה/גב); אם כבר יש — כתמונה נוספת (SH.ex)
const isShirt=pid=>pid==='tshirt';
const onTxt=pid=>isMug(pid)?'✅ לשים על הספל':isShirt(pid)?'✅ לשים על החולצה':'✅ לשים על המתנה';
async function addDesign(pid,it,btn){
  if(btn)btn.disabled=true;toastStay('⏳ מביא את העיצוב…');
  try{const r=await withTimeout(fetch(it.url),30000,'timeout');if(!r.ok)throw new Error('http '+r.status);
    const ok=await addBlob(pid,await r.blob(),niceTitle(it.title),{libId:it.id});if(ok)aiTrack('idea-design',pid+' · '+(it.title||it.id));return ok;}
  catch(e){toastDone();toast('⚠ לא הצלחתי להביא את העיצוב — בדקו את האינטרנט ונסו שוב');console.warn('idea design',e);return false;}
  finally{if(btn)btn.disabled=false;}}
// תמונה (blob) → שכבה שלמה במרכז המוצר, מתחת לכיתובים. משותף לעיצוב מהספרייה ולתמונה שנוצרה ב-AI
async function addBlob(pid,b,name,extra){
  if(isShirt(pid))return addShirt(b,name,extra);
  const O=isMug(pid)?MG:SB,max=isMug(pid)?MG_MAXIMG:SG_MAXIMG,nm=isMug(pid)?'בספל':'במתנה';
  if((O.img||[]).length>=max){toastDone();toast(nm+' כבר יש '+max+' תמונות — מוחקים אחת ואז בוחרים שוב');return false;}
  const out=await readImages([new File([b],'design.'+(((b.type||'').split('/')[1])||'jpg'),{type:b.type||'image/jpeg'})],1,2400);
  if(!out.length)return false;const f=Object.assign(out[0],{name},extra||{});
  if(isMug(pid)){mgEnsure();mgSnap();MG.img=(MG.img||[]).concat([f]);mgEnsure();
    const L=MG.layers.find(o=>o.src===phId(f)),M=mugType();
    if(L){const a=natW(f.img)/natH(f.img);Object.assign(L,{x:MUG_W/2,y:M.ph/2,w:Math.min(MUG_W,M.ph*a)*.96,rot:0});if(MGE)MGE.sel=L.id;}}
  else{sgEnsure();sgSnap();SB.img=(SB.img||[]).concat([f]);sgEnsure();
    const L=SB.layers.find(o=>o.src===phId(f)),M=subItem();
    if(L){const a=natW(f.img)/natH(f.img);Object.assign(L,{x:SGW()/2,y:M.h/2,w:Math.min(SGW(),M.h*a)*.96,rot:0});
      const ti=SB.layers.findIndex(q=>q.k==='text'&&q!==L);if(ti>=0&&SB.layers.indexOf(L)>ti){SB.layers=SB.layers.filter(o=>o!==L);SB.layers.splice(ti,0,L);} // מתחת לכיתובים
      if(SGE)SGE.sel=L.id;}}
  toastDone();rebuild();toast('✓ התמונה '+(isMug(pid)?'על הספל':'על המתנה')+' — אפשר להזיז, להגדיל ולהוסיף כיתוב');return true;}
async function addShirt(b,name,extra){
  const file=new File([b],'design.'+(((b.type||'').split('/')[1])||'jpg'),{type:b.type||'image/jpeg'}),sd=SH.side||'front';
  if(!SH.img[0]){const out=await readImages([file],1,4000);if(!out.length){toastDone();return false;}const f=Object.assign(out[0],{name},extra||{});
    withSide(sd,()=>{shSnap();SH.img=[f];SH.eff={};SH.ih=null;SH.ix=SH.iy=null;});}
  else{if((SH.ex||[]).filter(E=>E.k==='img').length>=SH_XMAX){toastDone();toast('על החולצה כבר יש הרבה תמונות — מוחקים אחת ואז בוחרים שוב');return false;}await shXAddImgs([file]);}
  toastDone();rebuild();toast('✓ התמונה על החולצה — אפשר להזיז, להגדיל ולהוסיף כיתוב');return true;}
// ── S-229: 💬 יועץ מתנות (שלב 2) — Edge Function gift-ideas. פתוח לכל הלקוחות (הושעיה 1/12); ההגבלות בשרת: 3 ציורים ביום ללקוח ──
const aiOk=()=>true;
const AIST={hist:[],res:null,gen:{},busy:false};
async function giftCall(body){const h={'Content-Type':'application/json',apikey:SB_KEY};
  if(isAdmin&&sb){const {data}=await sb.auth.getSession(),tok=data&&data.session&&data.session.access_token;if(tok)h.Authorization='Bearer '+tok;}
  else if(AD_CODE)body=Object.assign({},body,{code:AD_CODE});
  const r=await withTimeout(fetch(SB_URL+'/functions/v1/gift-ideas',{method:'POST',headers:h,body:JSON.stringify(body)}),body.action==='image'?130000:60000,'timeout');
  const j=await r.json().catch(()=>({}));if(!r.ok||j.error)throw new Error(j.error||('שגיאה '+r.status));return j;}
// S-265: מחזיר [אובייקט,'font'] — כדי לפתוח מיד את בורר הפונטים עם הכיתוב הזה בכל הפונטים
function addCaption(pid,t,L){t=String(t).slice(0,120);let fo=null;
  if(isShirt(pid)){if(!SH.text){shSnap();SH.text=t;fo=SH;if(SHE)SHE.sel='text';}else{const n=(SH.ex||[]).length;shXAddText();if((SH.ex||[]).length===n)return null;const E=SH.ex[n];if(E&&E.k==='text'){E.text=t;fo=E;}}}
  else if(isMug(pid)){mgSnap();const T=mgTexts();L=L||T.find(o=>!o.text);
    if(!L){const M=mugType();L=mgNewText(t);if(T.some(o=>Math.abs(o.y-L.y)<M.ph*.15))L.y=M.ph*.2;MG.layers.push(L);}else L.text=t;fo=L;if(MGE)MGE.sel=L.id;}
  else{sgSnap();const T=sgTexts();L=L||T.find(o=>!o.text);
    if(!L){const M=subItem();L=sgNewText(t);if(T.some(o=>Math.abs(o.y-L.y)<M.h*.15))L.y=M.h*.2;SB.layers.push(L);}else L.text=t;fo=L;if(SGE)SGE.sel=L.id;}
  rebuild();aiTrack('idea-caption',pid+' · '+t);return fo;}
// כיתוב נבחר → החלון נסגר → נפתח "איזה פונט?" עם הכיתוב בכל הפונטים. לוחצים על אחד והוא על המוצר
function pickCaption(pid,t,L,close){const fo=addCaption(pid,t,L);close();
  if(fo&&typeof window.studioCapFont==='function')window.studioCapFont(fo,'font',String(t).slice(0,120));
  else toast('✓ הכיתוב נכנס — אפשר לשנות בו כל מילה בתיבת הכיתוב');}

// ── החלון ──
const ST={who:'',typed:'',tab:'des',topic:null};
// S-265 (בקשת הושעיה 7/12): שני כפתורים נפרדים — 'des' = 🖼️ עיצובים מוכנים בלבד · 'cap' = ✍️ רעיונות לכיתוב (+ 💬 ספרו לנו)
function open(pid,opt){opt=opt||{};const old=document.getElementById('ideaModal');if(old)old.remove();
  const mode=opt.mode||(opt.tab==='cap'||opt.tab==='ai'?'cap':'des');
  if(opt.tab)ST.tab=opt.tab;if(mode==='des')ST.tab='des';else if(ST.tab==='des')ST.tab='cap';const L=opt.layer||null,ret=document.activeElement,CAP=window.STUDIO_CAPTIONS||[];
  const font=fam(L?L.font:'Secular One');loadFont(font);
  const close=()=>{m.remove();document.removeEventListener('keydown',esc,true);if(ret&&ret.isConnected)ret.focus({preventScroll:true});};
  const esc=e=>{if(e.key==='Escape'&&!document.querySelector('.st-bar')){e.stopPropagation();if(!pv.hidden)back();else close();}};
  // למי המתנה
  const whoRow=el('div',{class:'captops idwho',role:'group','aria-label':'למי המתנה'});
  const inp=el('input',{type:'search',class:'idtyped',placeholder:'או כתבו: למשל דודה, שכנה, חתן…','aria-label':'למי המתנה — כתבו במילים',value:ST.typed});
  let tmr=0;inp.addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(()=>{ST.typed=inp.value;if(ST.typed.trim())ST.who='';drawWho();paint();},250);});
  function drawWho(){whoRow.innerHTML='';
    [{t:'',ic:'✨',l:'הכול'}].concat(WHO).forEach(W=>whoRow.append(el('button',{type:'button','aria-pressed':String(ST.who===W.t&&!(W.t===''&&ST.typed.trim())),
      on:{click:()=>{ST.who=W.t;ST.typed='';inp.value='';drawWho();paint();}}},W.ic+' '+(W.l||W.t))));}
  const whoBox=el('div',{class:'idwhobox'},el('p',{class:'idq'},'🎁 למי המתנה?'),whoRow,inp);
  // לשוניות
  const tabs=el('div',{class:'seg idtabs',role:'tablist'}),body=el('div',{class:'idbody','aria-live':'polite'});
  const tabBtn=(id,t)=>el('button',{type:'button',role:'tab','aria-selected':String(ST.tab===id),'aria-pressed':String(ST.tab===id),on:{click:()=>{ST.tab=id;tabs.querySelectorAll('button').forEach(b=>{const on=b.dataset.t===id;b.setAttribute('aria-selected',String(on));b.setAttribute('aria-pressed',String(on));});paint();}},'data-t':id},t);
  if(mode==='cap')tabs.append(tabBtn('cap','✍️ כיתובים'),aiOk()?tabBtn('ai','💬 ספרו לנו'):null);else tabs.hidden=true;if(ST.tab==='ai'&&!aiOk())ST.tab='cap';
  // תצוגה גדולה של עיצוב
  const pv=el('div',{class:'idprev',hidden:''});let pvIt=null;
  let pvY=0;const back=()=>{pv.hidden=true;main.hidden=false;pv.parentElement.scrollTop=pvY;const b=pvIt&&body.querySelector(`[data-id="${pvIt.id}"]`);if(b)b.focus({preventScroll:true});};
  function preview(it){pvIt=it;pv.innerHTML='';const im=el('img',{src:it.url||it.thumb,alt:niceTitle(it.title)});im.onerror=()=>{if(im.src!==it.thumb)im.src=it.thumb;};
    const go=el('button',{type:'button',class:'btn gold shbig',on:{click:async()=>{if(await addDesign(pid,it,go))close();}}},onTxt(pid));
    pv.append(el('div',{class:'idbig'},im),el('p',{class:'idttl'},niceTitle(it.title)),go,
      el('button',{type:'button',class:'btn ghost',on:{click:back}},'→ חזרה לרעיונות'),
      el('p',{class:'hint'},'אחרי שהעיצוב על המוצר אפשר להזיז, להגדיל, להוסיף תמונה שלכם או לשנות את הכיתוב.'));
    const sc=pv.parentElement;pvY=sc.scrollTop;main.hidden=true;pv.hidden=false;sc.scrollTop=0;go.focus({preventScroll:true});}
  // ציור התוכן
  const grid=list=>el('ul',{class:'idgrid'},...list.map(({it})=>el('li',{},el('button',{type:'button','data-id':it.id,'aria-label':niceTitle(it.title),on:{click:()=>preview(it)}},
    el('span',{class:'ph'},(()=>{const i=el('img',{src:it.thumb||it.url,alt:'',loading:'lazy',decoding:'async'});i.onerror=()=>{if(it.url&&i.src!==it.url)i.src=it.url;};return i;})()),
    el('span',{class:'tt'},niceTitle(it.title))))));
  // S-243: ערכה מוכנה (בקבוק חלל) — אריח ראשון בבקבוקים, ועולה בחיפוש "חלל"/"כוכבים"/"טיל". הקוד של הערכה ב-index.html (studioKits)
  const KITS=!isMug(pid)&&!isShirt(pid)&&window.studioKits?window.studioKits.forItem():[];
  const kitHits=q=>KITS.filter(K=>q.any?has(K.tags.join(' ')+' '+K.t,q.words):true);
  function kitPreview(K){pvIt={id:'kit-'+K.id};pv.innerHTML='';
    const go=el('button',{type:'button',class:'btn gold shbig',on:{click:()=>{if(window.studioKits.apply(K.id))close();}}},'✅ לשים על הבקבוק');
    pv.append(el('div',{class:'idbig'},el('img',{src:K.thumb,alt:K.t})),el('p',{class:'idttl'},K.ic+' '+K.t),go,
      el('button',{type:'button',class:'btn ghost',on:{click:back}},'→ חזרה לרעיונות'),
      el('p',{class:'hint'},'מקום לתמונה, שורה לשם וקישוטי חלל מסודרים. תמונה ושם — לא חובה. אחר כך "🔀 פזרו מחדש" מזיז רק את הקישוטים.'));
    const sc=pv.parentElement;pvY=sc.scrollTop;main.hidden=true;pv.hidden=false;sc.scrollTop=0;go.focus({preventScroll:true});}
  const kitGrid=list=>el('ul',{class:'idgrid'},...list.map(K=>el('li',{},el('button',{type:'button','data-id':'kit-'+K.id,'aria-label':K.t,on:{click:()=>kitPreview(K)}},
    el('span',{class:'ph'},el('img',{src:K.thumb,alt:'',loading:'lazy',decoding:'async'})),el('span',{class:'tt'},K.ic+' '+K.t)))));
  function kitRow(q){const k=kitHits(q);if(!k.length)return[];return[el('p',{class:'idsum'},q.any?(k.length>1?'✨ עיצובים מוכנים שמתאימים':'✨ עיצוב מוכן שמתאים בדיוק'):'🎁 עיצובים מוכנים לבקבוק'),kitGrid(k)];}
  let seq=0;
  function paint(){const q=query(ST.who,ST.typed),my=++seq;body.innerHTML='';whoBox.hidden=ST.tab==='ai';
    if(ST.tab==='cap')return paintCaps(q);
    if(ST.tab==='ai')return paintAI();
    body.append(...kitRow(q),el('p',{class:'hint'},'⏳ טוען עיצובים…'));
    libLoad().then(items=>{if(my!==seq)return;body.innerHTML='';const kr=kitRow(q);body.append(...kr);
      if(!items.length){body.append(el('p',{class:'hint'},'עוד אין עיצובים בספרייה.'));return;}
      const R=rank(items,q,pid),hits=R.filter(x=>x.hit),rest=R.filter(x=>!x.hit);
      if(q.any){body.append(el('p',{class:'idsum'},hits.length?'✨ '+hits.length+' עיצובים שמתאימים במיוחד':kr.length?'עוד עיצובים':'לא מצאתי עיצוב מתויג למילה הזו — הנה כל העיצובים.'));
        if(hits.length){body.append(grid(hits),el('p',{class:'idsum'},'עוד עיצובים'));}}
      body.append(grid(q.any&&hits.length?rest:R));
      body.append(el('p',{class:'hint'},'העיצובים מספריית העיצובים שלנו. רוצים משהו אחר? כתבו לנו בהזמנה ונעצב בשבילכם.'));})
    .catch(()=>{if(my!==seq)return;body.innerHTML='';body.append(...kitRow(q));body.append(el('p',{class:'hint'},'⚠ לא הצלחתי לטעון את העיצובים — בדקו את האינטרנט.'),
      el('button',{type:'button',class:'btn ghost',on:{click:paint}},'🔄 נסו שוב'));});}
  function paintCaps(q){const clean=t=>t.replace(/^\*/,''),item=t=>el('button',{type:'button',style:`font-family:"${font}",sans-serif`,on:{click:()=>pickCaption(pid,t,L,close)}},t);
    if(!CAP.length){body.append(el('p',{class:'hint'},'⏳ טוען כיתובים…'));return;}
    if(q.any){const hit=[],near=[];
      CAP.forEach(c=>c.items.forEach(x=>{x=clean(x);if(hit.includes(x))return;if(has(x,q.words))hit.push(x);}));
      CAP.filter(c=>q.topics.includes(c.id)).forEach(c=>c.items.forEach(x=>{x=clean(x);if(!hit.includes(x)&&!near.includes(x))near.push(x);}));
      if(!hit.length&&!near.length){body.append(el('p',{class:'hint'},'לא מצאתי כיתוב למילה הזו. בחרו נושא למטה, או כתבו כיתוב משלכם בתיבת הכיתוב.'));}
      else{if(hit.length)body.append(el('p',{class:'idsum'},'✨ כיתובים בדיוק בשבילכם'),el('div',{class:'caplist'},...hit.map(item)));
        if(near.length)body.append(el('p',{class:'idsum'},hit.length?'עוד כיתובים שמתאימים':'כיתובים שמתאימים'),el('div',{class:'caplist'},...near.map(item)));
        return;}}
    if(!CAP.some(c=>c.id===ST.topic))ST.topic=CAP[0].id;
    const tops=el('div',{class:'captops',role:'group','aria-label':'נושאים'}),list=el('div',{class:'caplist'});
    CAP.forEach(c=>tops.append(el('button',{type:'button','aria-pressed':String(c.id===ST.topic),on:{click:()=>{ST.topic=c.id;paint();}}},c.t)));
    const c=CAP.find(c=>c.id===ST.topic);if(c)list.append(...c.items.map(clean).map(item));
    body.append(tops,list);}
  // 💬 ספרו לנו — שיחה קצרה עם היועץ: עיצובים מהספרייה + כיתובים חדשים + תמונות חדשות
  function paintAI(){const capItem=t=>el('button',{type:'button',style:`font-family:"${font}",sans-serif`,on:{click:()=>pickCaption(pid,t,L,close)}},t);
    body.append(el('p',{class:'hint'},'ספרו לנו למי המתנה: מי זה, מה הוא או היא אוהבים, לאיזה אירוע. נמצא עיצובים מתאימים, נמציא כיתובים ונצייר תמונות חדשות (עד 3 ביום).'));
    AIST.hist.forEach(t=>body.append(el('p',{class:'idmsg'},t)));
    const R=AIST.res;
    if(R){if(R.say||R.ask)body.append(el('p',{class:'idsay'},'💡 '+[R.say,R.ask].filter(Boolean).join(' ')));
      if(R.ids&&R.ids.length){const box=el('div',{class:'idbody'},el('p',{class:'hint'},'⏳ טוען עיצובים…'));body.append(el('p',{class:'idsum'},'🖼️ עיצובים מוכנים שמתאימים'),box);
        libLoad().then(items=>{box.innerHTML='';const pick=R.ids.map(id=>items.find(x=>x.id===id)).filter(Boolean).map(it=>({it}));
          box.append(pick.length?grid(pick):el('p',{class:'hint'},'העיצובים לא נטענו — נסו שוב.'));}).catch(()=>{box.innerHTML='';box.append(el('p',{class:'hint'},'⚠ העיצובים לא נטענו — בדקו את האינטרנט.'));});}
      if(R.captions&&R.captions.length)body.append(el('p',{class:'idsum'},'✍️ כיתובים חדשים בשבילכם'),el('div',{class:'caplist'},...R.captions.map(capItem)));
      if(R.images&&R.images.length){body.append(el('p',{class:'idsum'},'🎨 תמונות חדשות שאפשר לצייר'));
        R.images.forEach((g,k)=>body.append(genCard(g,k)));}}
    const ta=el('textarea',{class:'idtyped idask',rows:3,maxlength:500,placeholder:AIST.hist.length?'רוצים לדייק? למשל: היא אוהבת חתולים, משהו מצחיק יותר…':'למשל: לסבתא שלי בת 80, אוהבת לגדל עגבניות ולאפות עוגות',
      'aria-label':'למי המתנה — ספרו במילים'});
    const go=el('button',{type:'button',class:'btn gold shbig',on:{click:send}},AIST.hist.length?'✨ עוד רעיונות':'✨ תמצאו לי רעיונות');
    async function send(){const t=ta.value.trim();if(!t){ta.focus();return;}if(AIST.busy)return;AIST.busy=true;go.disabled=true;go.textContent='⏳ חושב…';
      try{const j=await giftCall({action:'suggest',text:t,history:AIST.hist,product:isMug(pid)?'ספל':isShirt(pid)?'חולצה':subItem().name});AIST.hist.push(t);AIST.res=j;AIST.gen={};aiTrack('idea-ai',pid+' · '+t);paint();body.parentElement&&(m.querySelector('.obody').scrollTop=0);}
      catch(e){toast('⚠ '+(e.message==='timeout'?'היועץ לא ענה בזמן — נסו שוב':e.message));go.disabled=false;go.textContent='✨ נסו שוב';}
      finally{AIST.busy=false;}}
    ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))send();});
    body.append(ta,go);
    if(AIST.hist.length)body.append(el('button',{type:'button',class:'btn ghost',on:{click:()=>{AIST.hist=[];AIST.res=null;AIST.gen={};paint();}}},'🔄 להתחיל מחדש'));
    if(!R)setTimeout(()=>ta.focus({preventScroll:true}),50);}
  // תמונה חדשה: תיאור → "צרו" → ai-image (generate) → תצוגה → על המוצר
  function genCard(g,k){const box=el('div',{class:'idgen'},el('p',{},g.he));
    const show=()=>{const url=AIST.gen[k];box.querySelectorAll('.idbig,.idgenb').forEach(n=>n.remove());
      if(url){const put=el('button',{type:'button',class:'btn gold',on:{click:async()=>{put.disabled=true;toastStay('⏳ שם את התמונה…');
          try{const b=await (await fetch(url)).blob();if(await addBlob(pid,b,g.he.slice(0,40),{aiSrc:[g.prompt]}))close();}catch(e){toastDone();toast('⚠ לא הצלחתי לשים את התמונה');}finally{put.disabled=false;}}}},onTxt(pid));
        box.append(el('div',{class:'idbig'},el('img',{src:url,alt:g.he})),el('div',{class:'inline idgenb'},put,mk('🔄 תמונה אחרת')));}
      else box.append(el('div',{class:'inline idgenb'},mk('🎨 תציירו לי')));};
    const mk=t=>{const b=el('button',{type:'button',class:'btn ghost',on:{click:async()=>{b.disabled=true;b.textContent='⏳ מצייר… (עד דקה)';
      try{const j=await giftCall({action:'image',req_id:AIST.res&&AIST.res.req_id,idx:k});if(!j.image)throw new Error('לא חזרה תמונה');AIST.gen[k]=j.image;aiTrack('idea-ai-img',pid+' · '+g.he);show();
        if(j.left!=null)toast(j.left>0?'🎨 אפשר לצייר עוד '+j.left+' היום':'🎨 זו התמונה האחרונה שאפשר לצייר היום');}
      catch(e){toast('⚠ '+(e.message==='timeout'?'הציור לקח יותר מדי זמן — נסו שוב':e.message));b.disabled=false;b.textContent=t;}}}},t);return b;};
    show();return box;}
  const main=el('div',{class:'idmain'},
    el('p',{class:'hint'},mode==='cap'?'לוחצים על כיתוב, ואז בוחרים פונט. אחר כך אפשר לשנות כל מילה.':'בוחרים עיצוב מוכן — והוא נכנס למוצר. אחר כך אפשר לשנות הכול.'),
    whoBox,tabs,body);
  const m=el('div',{class:'fmodal',id:'ideaModal',style:'z-index:70',role:'dialog','aria-modal':'true','aria-label':mode==='cap'?'רעיונות לכיתוב':'עיצובים מוכנים'},el('div',{class:'fsheet idsheet'},
    el('div',{class:'fhead'},el('h2',{},mode==='cap'?'✍️ רעיונות לכיתוב':'🖼️ עיצובים מוכנים'),el('span',{style:'flex:1'}),el('button',{type:'button','aria-label':'סגירה',on:{click:close}},'✕')),
    el('div',{class:'obody'},main,pv)));
  m.addEventListener('click',e=>{if(e.target===m)close();});document.addEventListener('keydown',esc,true);
  document.body.append(m);drawWho();paint();
  const s=whoRow.querySelector('[aria-pressed="true"]');if(s){s.scrollIntoView({inline:'nearest',block:'nearest'});s.focus({preventScroll:true});}
}
window.studioIdeas={open,_t:{query,rank,niceTitle,has,WHO}};
})();
