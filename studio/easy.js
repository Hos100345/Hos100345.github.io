/* S-340: ✨ תעצבו לי — משחק זיכרון שהמערכת מעצבת לבד. נטען בלחיצה מתוך studio/index.html (easyOpen), או מהקישור ?p=memory&easy=1.
   הלקוחה בוחרת את כל התמונות ביחד, המערכת חותכת כל אחת לריבוע שממלא את הקלף (בלי למתוח) ושמה את הפנים באמצע, ומראה את המשחק המוכן.
   שום דבר לא נכנס למשחק שעל המסך עד "✓ מאשרים". הקלפים כאן מצוירים באותו photoCard של קובץ ההדפסה, אז מה שרואים = מה שמודפס.
   החיתוך נשמר ליד התמונה (f.sq) והמקור נשאר שלם. */
(function(){
'use strict';
const MAX=60,POOL=200,MANY=30,SIDE=1600,THUMB=240,GOOD=8; // MAX = זוגות במשחק, POOL = תמונות שאפשר להעלות, MANY = מעל זה בוחרים מה נכנס (S-341)
const LOOK={shape:'rounded',fit:'full',mode:'same',capPos:'over',capSize:85,capFrame:'plate',capFrameColor:'#14294D',capBg:'#FFFFFF',color:'#14294D',font:'Secular One',capOutline:false,backs:true};
const css=`.ezw .fsheet{max-width:900px;height:94vh;max-height:94vh}.ezw .obody{grid-template-columns:minmax(0,1fr);flex:1;min-height:0}
.ezw .ezt{font-size:1.15rem;margin:0;color:var(--navy);font-weight:700}
.ezw .shbig{min-height:64px;font-size:1.2rem}
.ezgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
.ezc{display:grid;gap:6px;min-width:0;align-content:start}
.ezc .ezp{position:relative;border:0;background:none;padding:0;cursor:pointer;display:block;width:100%}
.ezc canvas,.ezback canvas{width:100%;height:auto;display:block;filter:drop-shadow(0 1px 3px rgba(20,41,77,.35))}
.ezc.warn .ezp{outline:3px solid #E8A33D;outline-offset:3px;border-radius:12px}
.ezc .ezw1{font-size:.95rem;font-weight:700;color:#7A4A00;margin:0}
.ezc input{text-align:center;font-size:1rem}
.ezpick{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.ezpick button{position:relative;border:4px solid transparent;border-radius:12px;padding:0;background:#E3E8EE;aspect-ratio:1;overflow:hidden;cursor:pointer}
.ezpick img{width:100%;height:100%;object-fit:contain;display:block}
.ezpick button[aria-pressed=true]{border-color:#1F8A3B}.ezpick button[aria-pressed=true]::after{content:"✓";position:absolute;top:4px;inset-inline-start:4px;width:30px;height:30px;border-radius:50%;background:#1F8A3B;color:#fff;font-size:20px;font-weight:700;line-height:30px;text-align:center}
.ezback{display:grid;gap:6px;text-align:center;align-content:start}
.ezed{display:grid;gap:10px;justify-items:center}.ezed canvas{width:min(100%,46vh,420px);height:auto;touch-action:none;cursor:grab;filter:drop-shadow(0 1px 4px rgba(20,41,77,.4))}
.ezrow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;width:100%}.ezrow .btn{min-height:52px;font-size:1.05rem}
.ezfoot{border-top:1px solid var(--line);padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;background:#fff}.ezfoot .btn{min-height:56px;font-size:1.15rem;flex:1;max-width:320px}
.ezbar{height:14px;border-radius:7px;background:#E3E8EE;overflow:hidden}.ezbar i{display:block;height:100%;background:var(--c-primary,#E8A33D);transition:width .2s}
.ezwait{display:grid;gap:12px;text-align:center;padding:40px 6px;font-size:1.2rem;font-weight:700;color:var(--navy)}
.ezundo{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#EEF4FF;border-radius:10px;padding:6px 10px}`;
if(!document.getElementById('ezCss'))document.head.append(el('style',{id:'ezCss'},css));
// pool = כל מה שהועלה; items = מה שמסומן (o.on) ונכנס למשחק. תמונה שלא נבחרה מחזיקה רק קובץ דחוס ותמונה קטנה, כדי ש-200 תמונות לא יכבידו על הטלפון
let pool=[],picking=false,okd=false;const sync=()=>{items=pool.filter(o=>o.on);};
let win=null,ret=null,items=[],ed=null,run=0,ac=null,busy=null,undo=null,undoT=0,raf=0,noFaces=false,swallow=0,onBack=null;

// ── חישוב הריבוע ──
// פנים שנחשבות: הגדולות, וכל מי שלפחות 40% מהן. פרצוף זעיר ברקע לא מזיז את התמונה.
const mainFaces=F=>{const m=Math.max(0,...F.map(b=>b.w));return F.filter(b=>b.w>=m*.4);};
// f.sq: מרכז ביחס לרוחב/לגובה, צלע ביחס לצד הקצר. low = יש שם למטה, אז הפנים קצת יותר גבוה
function plan(W,H,faces,low){const M=Math.min(W,H),F=mainFaces(faces||[]);if(!faces&&H>W)return{x:.5,y:(M/2+(H-M)*.12)/H,s:1}; // הזיהוי לא רץ: בתמונה גבוהה הראש בדרך כלל למעלה, וחיתוך מהאמצע מוריד אותו
  if(!F.length)return{x:.5,y:.5,s:1};
  let U={x0:Math.min(...F.map(b=>b.x)),y0:Math.min(...F.map(b=>b.y-b.h*.3)),x1:Math.max(...F.map(b=>b.x+b.w)),y1:Math.max(...F.map(b=>b.y+b.h*1.1))};
  if(U.x1-U.x0>M||U.y1-U.y0>M){ // לא כולם נכנסים: החלון שמכיל הכי הרבה פנים
    const tall=H>W,p=tall?b=>[b.y,b.y+b.h]:b=>[b.x,b.x+b.w];let best=null;
    for(const a of F){const st=p(a)[0],G=F.filter(b=>p(b)[0]>=st-1&&p(b)[1]<=st+M),v=G.reduce((t,b)=>t+b.w*b.h,0)*(1+G.length);if(G.length&&(!best||v>best.v))best={v,G};}
    const G=best?best.G:[F[0]];U={x0:Math.min(...G.map(b=>b.x)),y0:Math.min(...G.map(b=>b.y-b.h*.3)),x1:Math.max(...G.map(b=>b.x+b.w)),y1:Math.max(...G.map(b=>b.y+b.h*1.1))};}
  const ux=(U.x0+U.x1)/2,uy=(U.y0+U.y1)/2,ty=low?.4:.47,need=Math.max(U.x1-U.x0,U.y1-U.y0)*1.12;let best=null;
  for(const k of [1,.94,.88,.82,.75]){const s=M*k;if(k<1&&s<need)break; // מתקרבים קצת רק כשזה באמת עוזר למרכז
    const l=Math.max(0,Math.min(W-s,ux-s/2)),t=Math.max(0,Math.min(H-s,uy-s*ty)),off=Math.hypot((ux-l)/s-.5,(uy-t)/s-ty),c=off+(1-k)*.4+Math.max(0,.3-(U.y1-U.y0)/s)*.35;
    if(!best||c<best.c-1e-6)best={c,x:(l+s/2)/W,y:(t+s/2)/H,s:k};}
  return{x:best.x,y:best.y,s:best.s};}
const WH=o=>[natW(o.f.img),natH(o.f.img)];
function clampSq(o){const[W,H]=WH(o),q=o.sq;q.s=Math.max(.2,Math.min(1,q.s));const S=Math.min(W,H)*q.s;q.x=Math.max(S/2/W,Math.min(1-S/2/W,q.x));q.y=Math.max(S/2/H,Math.min(1-S/2/H,q.y));}
// מה כדאי לבדוק בקלף הזה (null = הכול טוב)
function warn(o){const[W,H]=WH(o),S=Math.min(W,H)*o.sq.s;if(o.seen)return null;
  if(o.faces&&o.faces.length){const l=o.sq.x*W-S/2,t=o.sq.y*H-S/2;if(mainFaces(o.faces).some(b=>b.x<l-b.w*.12||b.x+b.w>l+S+b.w*.12||b.y<t-b.h*.12||b.y+b.h>t+S+b.h*.12))return 'לא כולם נכנסו לקלף';}
  if(S*25.4/MM.size<150)return 'תמונה קטנה, אולי לא תצא חדה';
  return null;}
function place(o){if(o.man)return;const[W,H]=WH(o);o.sq=plan(W,H,o.faces,!!o.name);}

// ── תמונות ──
const toBlob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(new Error('toBlob')),t,q));
async function shrink(r){const im=r.img,W=natW(im),H=natH(im),k=Math.min(1,SIDE/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const png=canvasHasAlpha(c),b=await toBlob(c,png?'image/png':'image/jpeg',.92),t=document.createElement('canvas');const q=THUMB/Math.max(c.width,c.height);t.width=Math.max(1,Math.round(c.width*q));t.height=Math.max(1,Math.round(c.height*q));const x=t.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,t.width,t.height);x.drawImage(c,0,0,t.width,t.height); // התמונה שלמה: בוחרים לפי מי שמופיע בה
  const th=URL.createObjectURL(await toBlob(t,'image/jpeg',.8));
  c.width=c.height=t.width=t.height=0;if(im instanceof HTMLCanvasElement)im.width=im.height=0;else if(/^blob:/.test(im.src))URL.revokeObjectURL(im.src); // קנבסים ששוכחים לשחרר ממלאים את הזיכרון של טלפון
  return{blob:b,th,png,name:r.name||''};}
const fresh1=(z,on)=>({z,f:null,on,faces:null,sq:{x:.5,y:.5,s:1},man:false,name:'',seen:false});
async function ensure(o){if(!o.f)o.f={img:await blobToImg(o.z.blob),name:o.z.name,edited:o.z.png,_blob:o.z.blob,up:1};}
async function add(files,at=null){let fs=[...files];if(!fs.length||busy)return;const room=at!=null?1:POOL-pool.length;if(room<=0){toast('אפשר להעלות עד '+POOL+' תמונות');return;}
  const over=fs.length>room;fs=fs.slice(0,room);const my=++run,fresh=[];let bad=0;ac=new AbortController();const sig=ac.signal,many=at==null&&pool.length+fs.length>MANY;
  for(let i=0;i<fs.length;i++){step('📷 פותח תמונה '+(i+1)+' מתוך '+fs.length,(many?1:.5)*i/fs.length,true);
    try{const r=await withTimeout(readOneImage(fs[i],SIDE),45000,'timeout'),z=await withTimeout(shrink(r),30000,'timeout');if(run!==my)return;const o=fresh1(z,false);fresh.push(o);if(at==null)pool.push(o);} // נכנס מיד: מי שסוגר באמצע לא מאבד את מה שכבר נפתח
    catch(e){if(run!==my)return;console.warn('easy photo',fs[i].name,e);bad++;}}
  if(at!=null){const old=items[at];if(fresh[0]){fresh[0].name=old.name;fresh[0].on=true;pool[pool.indexOf(old)]=fresh[0];}}else if(!many)fresh.forEach(o=>{o.on=true;});
  sync();if(many)picking=true;else await build(my,sig);if(run!==my)return;
  busy=null;ac=null;paint();if(at==null&&win)win.querySelector('.obody').scrollTop=0;
  if(bad)toast(bad===1?'תמונה אחת לא נפתחה':'לא נפתחו '+bad+' תמונות');else if(over)toast('אפשר להעלות עד '+POOL+' תמונות');}
// מכין את התמונות שנבחרו: פותח אותן ומסדר פנים. תמונה שכבר סודרה לא נעשית שוב
async function build(my,sig){for(const o of items){await ensure(o);if(run!==my)return;}await findFaces(items.filter(o=>!o.faces&&!o.man),my,sig);}
async function picked1(){if(busy||!items.length)return;picking=false;const my=++run;ac=new AbortController();step('🙂 שם את הפנים באמצע…',.5);await build(my,ac.signal);if(run!==my)return;busy=null;ac=null;paint();const b=win&&win.querySelector('.obody');if(b)b.scrollTop=0;}
// הפנים רצות במכשיר. תקלה ברשת או בטלפון חלש = חיתוך בלי פנים, והמשחק מוכן בכל מקרה
async function findFaces(L,my,signal){noFaces=false;if(!L.length)return;
  try{step('🙂 שם את הפנים באמצע…',.5);await loadAI();
    for(let i=0;i<L.length;i++){step('🙂 מסדר תמונה '+(i+1)+' מתוך '+L.length,.5+.5*i/L.length);
      const F=await withTimeout(AIImage.detectFaces(L[i].f.img,{signal}),i?30000:90000,'timeout');if(run!==my)return;L[i].faces=F;}}
  catch(e){if(run!==my)return;console.warn('easy faces',e);noFaces=true;}
  L.forEach(place);}
async function retryFaces(){if(busy)return;const my=++run;ac=new AbortController();await build(my,ac.signal);if(run!==my)return;busy=null;ac=null;paint();}
let slow=false,slowT=0;
function step(t,p,read){if(!busy){slow=false;clearTimeout(slowT);slowT=setTimeout(()=>{slow=true;},15000);}
  const first=!busy;busy={t,p};if(!win)return;if(first||!win.querySelector('.ezwait'))paint();const w=win.querySelector('.ezwait');w.querySelector('span').textContent=t;w.querySelector('i').style.width=Math.round(p*100)+'%';w.querySelector('.ezskip').hidden=!slow||!!read;}

// ── ציור: אותו קלף בדיוק כמו בהדפסה ──
const M2=()=>Object.assign({},MM,LOOK),dim=()=>({w:MM.size,h:MM.size,shape:LOOK.shape,r:MM.r});
function drawItem(c,it){const x=c.getContext('2d'),k=c.width/it.w;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.scale(k,k);x.save();x.clip(pathOf(it.pts));it.draw(x,k);x.restore();}
function draw(c,o){drawItem(c,photoCard(dim(),{img:{img:o.f.img,sq:o.sq},name:o.name,symIdx:null},MM.front,mmOpt(M2())));}
function redraw(){if(!win)return;cancelAnimationFrame(raf);const L=[...win.querySelectorAll('canvas[data-i]')];let n=0;const go=()=>{for(let q=0;q<4&&n<L.length;q++,n++){const o=items[+L[n].dataset.i];if(o)draw(L[n],o);}if(n<L.length)raf=requestAnimationFrame(go);};go();
  const b=win.querySelector('canvas.ezb');if(b)drawItem(b,backItem(dim(),MM.back));}

// ── החלון ──
const picker=(multi,cb)=>el('input',{type:'file',accept:IMG_ACC.split(',')[0],multiple:multi?'':undefined,hidden:'','aria-label':'בחירת תמונות',on:{change:e=>{const f=[...e.target.files];e.target.value='';cb(f);}}});
const pairs=n=>n===1?'זוג אחד':n+' זוגות';
const price=()=>picked()==='home'?'חינם':saleP(deckPrice(items.length*2),'memory')+' ₪';
function card(o,i){const w=warn(o),W=el('p',{class:'ezw1'},w?'⚠️ '+w:''),box=el('div',{class:'ezc'+(w?' warn':'')});W.hidden=!w;
  const c=el('canvas',{width:320,height:320,'data-i':i});
  const inp=el('input',{type:'text',value:o.name,maxlength:24,placeholder:'שם (לא חובה)','aria-label':'שם לתמונה '+(i+1),enterkeyhint:'next',on:{input:e=>{o.name=e.target.value.trim();place(o);draw(c,o);},
    keydown:e=>{if(e.key!=='Enter')return;const L=[...win.querySelectorAll('.ezc input[type=text]')],n=L[L.indexOf(e.target)+1];if(n)n.focus();else e.target.blur();}}});
  box.append(el('button',{type:'button',class:'ezp','data-open':i,'aria-label':'לשנות תמונה '+(i+1)+(w?'. '+w:''),on:{click:()=>{ed=i;paint();}}},c),W,inp);return box;}
function editor(i){const o=items[i],c=el('canvas',{width:640,height:640,tabindex:'0',role:'img','aria-label':'גוררים את התמונה עם האצבע, או עם החיצים במקלדת'}),P=new Map();let pinch=0,q=0;
  const paintC=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;draw(c,o);});};
  const move=(dx,dy)=>{const[W,H]=WH(o),S=Math.min(W,H)*o.sq.s,r=c.getBoundingClientRect().width||1;o.sq.x-=dx/r*S/W;o.sq.y-=dy/r*S/H;o.man=true;clampSq(o);paintC();},zoom=f=>{o.sq.s/=f;o.man=true;clampSq(o);paintC();};
  const dist=()=>{const[a,b]=[...P.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  c.addEventListener('pointerdown',e=>{P.set(e.pointerId,{x:e.clientX,y:e.clientY});try{c.setPointerCapture(e.pointerId);}catch(x){}if(P.size===2)pinch=dist();});
  c.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(P.size===1)move(dx,dy);else if(P.size===2){const d=dist();if(pinch>0&&d>0)zoom(d/pinch);pinch=d;}});
  const end=e=>P.delete(e.pointerId);c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
  c.addEventListener('keydown',e=>{const k={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(k){e.preventDefault();move(...k);}});
  const inp=picker(false,f=>{if(f.length){ed=null;add(f,i);}}),B=(t,f,cls='ghost',a)=>el('button',{type:'button',class:'btn '+cls,'aria-label':a,on:{click:f}},t);
  requestAnimationFrame(()=>draw(c,o));
  return el('div',{class:'ezed'},el('p',{class:'ezt'},'גוררים את התמונה עם האצבע'),c,
    el('div',{class:'ezrow'},B('➖ להקטין',()=>zoom(1/1.12)),B('➕ להגדיל',()=>zoom(1.12))),
    el('div',{class:'ezrow'},B('🔄 להחליף תמונה',()=>inp.click()),B('🗑 למחוק',()=>del(i)),inp));}
function back(){const o=items[ed],i=ed;if(o&&o.man)o.seen=true;ed=null;paint();const b=win.querySelector('[data-open="'+i+'"]');if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'center'});}} // מי שהזיז תמונה כבר ראה אותה — הסימון יורד
function del(i){const o=items[i];o.on=false;sync();ed=null;clearTimeout(undoT);undo={o};undoT=setTimeout(()=>{undo=null;const u=win&&win.querySelector('.ezundo');if(u)u.remove();},10000);paint();const b=win.querySelector('.ezundo button');if(b)b.focus();}
function unDel(){const u=undo;if(!u)return;clearTimeout(undoT);undo=null;u.o.on=true;sync();paint();}
// ── לבחור מתוך הרבה תמונות ──
const pickInfo=()=>el('div',{'aria-live':'polite'},el('b',{},'נבחרו '+items.length+' מתוך '+pool.length),el('div',{},items.length?price():''));
function pickView(){const inp=picker(true,f=>add(f)),n=pool.length;
  const tick=(o,b)=>{if(!o.on&&items.length>=MAX){toast('אפשר עד '+MAX+' תמונות במשחק');return;}o.on=!o.on;sync();b.setAttribute('aria-pressed',String(o.on));foot();};
  const foot=()=>{const F=win.querySelector('.ezfoot');F.firstChild.replaceWith(pickInfo());F.querySelector('.btn').disabled=!items.length;const c=win.querySelector('.ezclear');c.hidden=!items.length;};
  const all=on=>{pool.forEach(o=>{o.on=on;});sync();paint();};
  return[el('p',{class:'ezt'},'לוחצים על התמונות שרוצים במשחק'),el('p',{class:'hint'},'כל תמונה היא זוג קלפים. אפשר לבחור עד '+MAX+'.'),
    el('div',{class:'ezrow'},n<=MAX?el('button',{type:'button',class:'btn ghost',on:{click:()=>all(true)}},'לבחור את כולן'):null,el('button',{type:'button',class:'btn ghost ezclear',hidden:items.length?undefined:'',on:{click:()=>all(false)}},'לנקות בחירה')),
    el('div',{class:'ezpick'},pool.map((o,i)=>{const b=el('button',{type:'button','aria-pressed':String(o.on),'aria-label':'לבחור תמונה '+(i+1)},el('img',{src:o.z?o.z.th:o.f.img.src||thumbCanvas(o.f.img,THUMB).toDataURL(),alt:'',loading:'lazy'}));b.addEventListener('click',()=>tick(o,b));return b;})),
    n<POOL?el('button',{type:'button',class:'btn ghost',on:{click:()=>inp.click()}},'📷 להוסיף תמונות'):null,inp];}

function paint(){if(!win)return;const old=win.querySelector('.obody'),top=old&&old.dataset.v==='grid'&&!picking?old.scrollTop:+win.dataset.top||0;win.dataset.top=top;win.replaceChildren();const n=items.length,pt=old&&old.dataset.v==='pick'?old.scrollTop:0;let body,foot=null,view='grid';
  if(busy){view='wait';body=[el('div',{class:'ezwait'},el('span',{'aria-live':'polite'},busy.t),el('div',{class:'ezbar','aria-hidden':'true'},el('i',{style:'width:'+Math.round(busy.p*100)+'%'})),
      el('button',{type:'button',class:'btn ghost ezskip',hidden:'',on:{click:()=>{if(ac)ac.abort();}}},'להמשיך בלי לחכות'))];}
  else if(ed!=null&&items[ed]){view='edit';body=[editor(ed)];foot=el('button',{type:'button',class:'btn gold',on:{click:back}},'✓ סיימתי');}
  else if(picking&&pool.length){view='pick';body=pickView();foot=[pickInfo(),el('button',{type:'button',class:'btn gold',disabled:items.length?undefined:'',on:{click:picked1}},'✓ ממשיכים')];}
  else{const inp=picker(true,f=>add(f)),w=items.filter(warn).length;
    body=!n?[el('p',{class:'ezt'},'בוחרים את כל התמונות ביחד. אנחנו נעצב את המשחק.'),el('button',{type:'button',class:'btn gold shbig',on:{click:()=>inp.click()}},'📷 לבחור תמונות'),inp,
        el('p',{class:'hint'},'כל תמונה היא זוג קלפים. הכי כיף עם '+GOOD+' תמונות או יותר.'),el('p',{class:'hint'},'יש לכם הרבה תמונות? מעלים עד '+POOL+' ובוחרים מתוכן.'),el('p',{class:'hint'},'🔒 התמונות נשארות במכשיר שלכם עד ששולחים הזמנה.')]
      :[el('p',{class:'ezt'},'המשחק שלכם מוכן! 🎉'),el('p',{class:'hint'},'לא טוב? לוחצים על התמונה ומשנים.'),
        w?el('p',{class:'ezt',style:'color:#7A4A00;font-size:1rem'},w===1?'⚠️ תמונה אחת מסומנת. כדאי לבדוק אותה.':'⚠️ '+w+' תמונות מסומנות. כדאי לבדוק אותן.'):null,
        noFaces?el('div',{class:'ezundo'},el('span',{},'לא הצלחנו לחפש פנים. כדאי לבדוק את התמונות.'),el('button',{type:'button',class:'btn ghost',on:{click:retryFaces}},'🔄 לנסות שוב')):null,
        undo?el('div',{class:'ezundo',role:'status'},el('span',{},'התמונה נמחקה'),el('button',{type:'button',class:'btn ghost',on:{click:unDel}},'↶ להחזיר')):null,
        el('div',{class:'ezgrid'},items.map(card),el('div',{class:'ezback'},el('canvas',{class:'ezb',width:320,height:320,role:'img','aria-label':'הגב של הקלפים'}),el('b',{},'הגב של הקלפים'))),
        n<GOOD?el('p',{class:'hint'},'הכי כיף עם '+GOOD+' תמונות או יותר.'):null,
        el('button',{type:'button',class:'btn ghost',on:{click:()=>inp.click()}},'📷 להוסיף תמונות'),inp,
        pool.length>n?el('button',{type:'button',class:'btn ghost',on:{click:()=>{picking=true;paint();}}},'🖼️ לבחור תמונות אחרות'):null];
    if(!n&&undo)body.unshift(el('div',{class:'ezundo',role:'status'},el('span',{},'התמונה נמחקה'),el('button',{type:'button',class:'btn ghost',on:{click:unDel}},'↶ להחזיר')));
    if(n)foot=[el('div',{},el('b',{},pairs(n)),el('div',{},price())),el('button',{type:'button',class:'btn gold',on:{click:approve}},'✓ מאשרים')];}
  const B=el('div',{class:'obody','data-v':view},body.filter(Boolean));
  win.append(el('div',{class:'fsheet'},el('div',{class:'fhead'},el('h2',{},'✨ תעצבו לי'),el('span',{style:'flex:1'}),el('button',{type:'button','aria-label':'סגירה',on:{click:()=>view==='edit'?back():view==='pick'&&items.length?picked1():close()}},'✕')),B,foot?el('div',{class:'ezfoot'},foot):null));
  if(view==='grid')B.scrollTop=top;else if(view==='pick')B.scrollTop=pt;redraw();}

const esc=e=>{if(e.key!=='Escape'||!win)return;e.stopPropagation();if(ed!=null)back();else if(picking&&!busy&&items.length)picked1();else close();};
// כפתור "חזרה" של הטלפון: מהעריכה — לכל התמונות; מכל התמונות — סוגר את החלון, ולא יוצא מהאתר
addEventListener('popstate',e=>{if(swallow){swallow--;e.stopImmediatePropagation();if(onBack)onBack();return;}if(!win)return;e.stopImmediatePropagation();if(ed!=null||picking&&!busy&&items.length){ed!=null?back():picked1();try{history.pushState({easy:1},'');}catch(x){}}else close(true);},true);
function open(){if(win)return;ret=document.activeElement;
  const N=mmNames();
  if(okd&&items.length===MM.images.length&&items.every((o,i)=>o.f===MM.images[i]))items.forEach((o,i)=>{o.name=N[i]||'';}); // חזרו אחרי אישור: גם התמונות שלא נבחרו עדיין כאן
  else if(okd||!pool.length){pool=MM.images.map((f,i)=>({z:null,f,on:true,faces:null,sq:f.sq?{...f.sq}:{x:.5,y:.5,s:1},man:!!f.sq,name:N[i]||'',seen:!!f.sq}));sync();}
  okd=false;picking=pool.length>0&&(!items.length||items.some(o=>!o.f));
  ed=null;win=el('div',{class:'fmodal ezw',id:'easyModal',role:'dialog','aria-modal':'true','aria-label':'תעצבו לי'});document.body.append(win);document.body.style.overflow='hidden';document.addEventListener('keydown',esc,true);
  try{history.pushState({easy:1},'');}catch(e){}
  paint();const b=win.querySelector('.shbig')||win.querySelector('.fhead button');if(b)b.focus({preventScroll:true});loadFont(LOOK.font).then(redraw);
  if(!picking&&items.some(o=>!o.man&&!o.faces))retryFaces(); // תמונות שכבר הועלו בעורך הרגיל
  try{aiTrack('easy-open','memory');}catch(e){}}
function close(fromPop){if(!win)return;run++;if(ac)ac.abort();ac=null;busy=null;clearTimeout(slowT);const keep=pool.length;win.remove();win=null;ed=null;undo=null;document.removeEventListener('keydown',esc,true);document.body.style.overflow='';
  if(!fromPop&&history.state&&history.state.easy){swallow++;history.back();}
  if(ret&&ret.isConnected)ret.focus({preventScroll:true});if(keep)toast('עוד לא אישרתם. לחיצה על "תעצבו לי" ממשיכה מכאן');}
async function approve(){if(!items.length||busy)return;const L=items;
  Object.assign(MM,LOOK,{images:L.map(o=>{o.f.sq={...o.sq};o.f._stored=false;return o.f;}),names:L.map(o=>o.name).join('\n'),nameRows:true});
  run++;try{aiTrack('easy-ok',String(L.length));}catch(e){}
  const u=()=>{try{const x=new URL(location.href);if(x.searchParams.has('easy')){x.searchParams.delete('easy');history.replaceState(history.state,'',x);}}catch(e){}};
  const st=history.state&&history.state.easy;win.remove();win=null;ed=null;undo=null;okd=true;document.removeEventListener('keydown',esc,true);
  if(st){swallow++;history.back();await new Promise(ok=>{onBack=ok;setTimeout(ok,600);});onBack=null;}
  u();document.body.style.overflow='';const z=WZ.memory;if(z)z.step=Math.max(0,(z.n||1)-1);rebuild();
  await withTimeout(loadFont(LOOK.font),6000,'font').catch(()=>{});openOrder();}
window.studioEasy={open,plan};
})();
