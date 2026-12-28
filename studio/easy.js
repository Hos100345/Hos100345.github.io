/* S-340: ✨ תעצבו לי — משחק זיכרון שהמערכת מעצבת לבד. נטען בלחיצה מתוך studio/index.html (easyOpen), או מהקישור ?p=memory&easy=1.
   הלקוחה בוחרת את כל התמונות ביחד, המערכת חותכת כל אחת לריבוע שממלא את הקלף (בלי למתוח) ושמה את הפנים באמצע, ומראה את המשחק המוכן.
   שום דבר לא נכנס למשחק שעל המסך עד "✓ מאשרים". הקלפים כאן מצוירים באותו photoCard של קובץ ההדפסה, אז מה שרואים = מה שמודפס.
   החיתוך נשמר ליד התמונה (f.sq) והמקור נשאר שלם. */
(function(){
'use strict';
const MAX=MM_MAX,POOL=MM_MAX,SIDE=1600,THUMB=480,GOOD=8; // MAX = זוגות במשחק, POOL = תמונות שאפשר להעלות. העלו יותר מ-MAX? המערכת בוחרת לבד (S-342)
const LOOK={capPos:'over',capSize:85,capFrame:'plate',capFrameColor:'#14294D',capBg:'#FFFFFF',color:'#14294D',capOutline:false}; // המראה המוכן של השמות, כשלא בחרו אחר בעורך המלא
const css=`.ezw .fsheet{max-width:900px;height:94vh;max-height:94vh}.ezw .obody{grid-template-columns:minmax(0,1fr);flex:1;min-height:0}
.ezw .ezt{font-size:1.15rem;margin:0;color:var(--navy);font-weight:700}
.ezw .ezh{line-height:1.7;margin:0;font-size:1rem}
.ezw .shbig{min-height:64px;font-size:1.2rem}
.ezw .fhead .ezfull{width:auto;min-height:44px;padding:6px 12px;font-size:.95rem}
.ezsv{color:#1B6B33;font-weight:700}
.ezw a.shbig{display:flex;align-items:center;justify-content:center;text-decoration:none}
.ezgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
.ezc{display:grid;gap:6px;min-width:0;align-content:start}
.ezc .ezp{position:relative;border:0;background:none;padding:0;cursor:pointer;display:block;width:100%}
.ezc canvas,.ezback canvas{width:100%;height:auto;display:block;filter:drop-shadow(0 1px 3px rgba(20,41,77,.35))}
.ezc.warn .ezp{outline:3px solid #E8A33D;outline-offset:3px;border-radius:12px}
.ezc .ezw1{font-size:.95rem;font-weight:700;color:#7A4A00;margin:0}
.ezc input{text-align:center;font-size:1rem}
.ezpick{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.ezpick button{position:relative;border:4px solid transparent;border-radius:12px;padding:0;background:#E3E8EE;aspect-ratio:1;overflow:hidden;cursor:pointer}
.ezpick img{position:absolute;max-width:none;display:block}
.ezpick button{direction:ltr}.ezpick button[aria-pressed=true]{border-color:#1F8A3B}.ezpick button[aria-pressed=true]::after{content:"✓";position:absolute;top:4px;inset-inline-start:4px;width:30px;height:30px;border-radius:50%;background:#1F8A3B;color:#fff;font-size:20px;font-weight:700;line-height:30px;text-align:center}
.ezcv{position:relative}.ezc .ezx{position:absolute;top:0;inset-inline-end:0;width:48px;height:48px;border:0;background:none;padding:0;display:grid;place-items:center;cursor:pointer}
.ezx::before{content:"✕";width:36px;height:36px;border-radius:50%;background:#fff;color:#B3261E;font-size:20px;font-weight:700;line-height:36px;text-align:center;box-shadow:0 1px 4px rgba(20,41,77,.5)}
.ezback{display:grid;gap:6px;text-align:center;align-content:start}
.ezed{display:grid;gap:10px;justify-items:center}.ezed canvas{width:min(100%,46vh,420px);height:auto;touch-action:none;cursor:grab;filter:drop-shadow(0 1px 4px rgba(20,41,77,.4))}
.ezrow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;width:100%}.ezrow .btn{min-height:52px;font-size:1.05rem}
.ezfoot{border-top:1px solid var(--line);padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;background:#fff}.ezfoot .btn{min-height:56px;font-size:1.15rem;flex:1;max-width:320px}
.ezbar{height:14px;border-radius:7px;background:#E3E8EE;overflow:hidden}.ezbar i{display:block;height:100%;background:var(--c-primary,#E8A33D);transition:width .2s}
.ezwait{display:grid;gap:12px;text-align:center;padding:40px 6px;font-size:1.2rem;font-weight:700;color:var(--navy)}
.ezundo{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#EEF4FF;border-radius:10px;padding:6px 10px}.fsheet>.ezundo{border-radius:0;padding:6px 14px}`;
if(!document.getElementById('ezCss'))document.head.append(el('style',{id:'ezCss'},css));
// pool = כל מה שהועלה; items = מה שנכנס למשחק (o.on); o.nw = עוד לא הוחלט עליה. תמונה שלא נכנסה מחזיקה רק קובץ דחוס ותמונה קטנה, כדי ש-200 תמונות לא יכבידו על הטלפון
let look=null,base=[],baseD='';
let pool=[],picking=false,spare=[],okd=false,link=null,linkBad='',made=null;const sync=()=>{items=pool.filter(o=>o.on);};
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
const WH=o=>o.f?[natW(o.f.img),natH(o.f.img)]:[o.z.W,o.z.H];
function clampSq(o){const[W,H]=WH(o),q=o.sq;q.s=Math.max(.2,Math.min(1,q.s));const S=Math.min(W,H)*q.s;q.x=Math.max(S/2/W,Math.min(1-S/2/W,q.x));q.y=Math.max(S/2/H,Math.min(1-S/2/H,q.y));}
// מה כדאי לבדוק בקלף הזה (null = הכול טוב)
function warn(o){const[W,H]=WH(o),S=Math.min(W,H)*o.sq.s;if(o.seen)return null;
  if(o.faces&&o.faces.length){const l=o.sq.x*W-S/2,t=o.sq.y*H-S/2;if(mainFaces(o.faces).some(b=>b.x<l-b.w*.12||b.x+b.w>l+S+b.w*.12||b.y<t-b.h*.12||b.y+b.h>t+S+b.h*.12))return 'לא כולם נכנסו לקלף';}
  if(S*25.4/(look||MM).size<150)return 'תמונה קטנה, אולי לא תצא חדה';
  return null;}
function place(o){if(o.man)return;const[W,H]=WH(o);o.sq=plan(W,H,o.faces,!!o.name);}

// ── תמונות ──
const toBlob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(new Error('toBlob')),t,q));
async function shrink(r){const im=r.img,W=natW(im),H=natH(im),k=Math.min(1,SIDE/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const orig=k===1&&!(im instanceof HTMLCanvasElement)&&r.file?await plainJpeg(r.file):null;
  if(im instanceof HTMLCanvasElement)im.width=im.height=0;else if(/^blob:/.test(im.src))URL.revokeObjectURL(im.src); // קנבסים ששוכחים לשחרר ממלאים את הזיכרון של טלפון
  const png=!orig&&canvasHasAlpha(c),blob=orig||await toBlob(c,png?'image/png':'image/jpeg',.92),t=thumb(c);
  const look=measure(t),tb=await toBlob(t,'image/jpeg',.8),th=URL.createObjectURL(tb);t.width=t.height=0;
  return{c,z:{blob,tb,th,png,name:r.name||'',W:c.width,H:c.height,...look}};}
// חדות (שונות של לפלסיאן) וטביעת אצבע 8×8 לזיהוי צילומים כמעט זהים
function measure(t){const w=t.width,h=t.height,g=gray(t,w,h);let n=0,a=0,b=0;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,v=4*g[i]-g[i-1]-g[i+1]-g[i-w]-g[i+w];n++;a+=v;b+=v*v;}
  const m=gray(t,9,8),hash=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++)hash.push(m[y*9+x]>m[y*9+x+1]?1:0);return{sharp:n?b/n-(a/n)**2:0,hash};}
function gray(src,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(src,0,0,w,h);const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);for(let i=0;i<g.length;i++)g[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;c.width=c.height=0;return g;}
const alike=(a,b)=>{let d=0;for(let i=0;i<64;i++)d+=a.z.hash[i]!==b.z.hash[i];return d<=6;};
// נכנסות כולן, ואם אין מקום לכולן המערכת בוחרת: קודם מה שיוצא טוב בריבוע, חד ועם פנים. צילומים כמעט זהים נכנסים רק אם נשאר מקום
function choose(){const N=pool.filter(o=>o.nw),room=MAX-pool.filter(o=>o.on).length;N.forEach(o=>{o.nw=false;});
  if(N.length<=room)N.forEach(o=>{o.on=true;});
  else{const S=N.map(o=>o.z.sharp).sort((a,b)=>a-b),mid=S[S.length>>1];
    const L=N.map((o,i)=>({o,v:(warn(o)?-2:0)+(o.z.sharp<mid*.15?-3:0)+(o.faces&&o.faces.length?1:0),t:i*.618034%1})).sort((a,b)=>b.v-a.v||a.t-b.t); // t מפזר את הבחירה על כל ההעלאה ולא רק על ההתחלה
    const got=pool.filter(o=>o.on&&o.z),rest=[];let left=room;
    for(const{o}of L){if(left<=0)break;if(got.some(g=>alike(g,o)))rest.push(o);else{o.on=true;got.push(o);left--;}}
    for(const o of rest){if(left<=0)break;o.on=true;left--;}}
  sync();}
// תמונה מוואטסאפ כבר קטנה ודחוסה: שומרים את הקובץ כמו שהוא. עם Exif (סיבוב, מיקום) — מציירים מחדש
async function plainJpeg(f){const b=await f.arrayBuffer(),u=new Uint8Array(b);if(u[0]!==255||u[1]!==216)return null;for(let i=2;i<Math.min(u.length,65536)-3;i++)if(u[i]===69&&u[i+1]===120&&u[i+2]===105&&u[i+3]===102)return null;return b.byteLength<9e5?new Blob([b],{type:'image/jpeg'}):null;}
const fresh1=z=>({z,f:null,on:false,nw:true,faces:null,sq:{x:.5,y:.5,s:1},man:false,name:'',seen:false});
async function ensure(o){if(!o.f)o.f={img:await blobToImg(o.z.blob),name:o.z.name,edited:o.z.png,_blob:o.z.blob,up:1};const tb=o.z&&o.z.tb||o.tb;if(tb&&o.pvOf!==o.f.img)try{o.pv=await blobToImg(tb);o.pvOf=o.f.img;}catch(e){}}
// הפנים נמצאות מיד כשהתמונה נפתחת, לפני שהמערכת בוחרת. תקלה ברשת או בטלפון חלש = חיתוך בלי פנים, והמשחק מוכן בכל מקרה
async function add(files,at=null){let fs=[...files];if(!fs.length||busy)return;const room=at!=null?1:POOL-pool.length;if(room<=0){toast('אפשר להעלות עד '+POOL+' תמונות');return;}
  const over=fs.length>room;fs=fs.slice(0,room);const my=++run,n=fs.length;let bad=0,ai=true,one=null;ac=new AbortController();const sig=ac.signal;noFaces=false;picking=false;
  for(let i=0;i<n;i++){const say=read=>step('🙂 מסדר תמונה '+(i+1)+' מתוך '+n,.95*i/n,read);say(true);let c=null;
    try{const r=await withTimeout(readOneImage(fs[i],SIDE),45000,'timeout'),k=await withTimeout(shrink({...r,file:fs[i]}),30000,'timeout');c=k.c;if(run!==my)return;const o=fresh1(k.z);
      if(ai)try{say(false);await loadAI();const F=await withTimeout(AIImage.detectFaces(c,{signal:sig}),i?30000:90000,'timeout');if(run!==my)return;o.faces=F;}
        catch(e){if(run!==my)return;console.warn('easy faces',e);ai=false;noFaces=true;}
      if(at!=null)o.name=items[at].name;place(o);if(at==null)pool.push(o);else one=o;} // נכנס מיד: מי שסוגר באמצע לא מאבד את מה שכבר נפתח
    catch(e){if(run!==my)return;console.warn('easy photo',fs[i].name,e);bad++;}
    finally{if(c)c.width=c.height=0;}}
  if(one){one.on=true;one.nw=false;pool[pool.indexOf(items[at])]=one;}
  await finish(my);if(run!==my)return;if(at==null&&win)win.querySelector('.obody').scrollTop=0;
  if(bad)toast(bad===1?'תמונה אחת לא נפתחה':'לא נפתחו '+bad+' תמונות');else if(over)toast('אפשר להעלות עד '+POOL+' תמונות');}
async function finish(my){choose();for(const o of items){if(!o.f)step('✨ בונה את המשחק…',.97,true);await ensure(o);if(run!==my)return;}busy=null;ac=null;clearTimeout(slowT);paint();}
const resume=()=>finish(++run);
async function findFaces(L,my,signal){noFaces=false;if(!L.length)return;
  try{for(let i=0;i<L.length;i++){step('🙂 מסדר תמונה '+(i+1)+' מתוך '+L.length,i/L.length);await loadAI();
      const F=await withTimeout(AIImage.detectFaces(L[i].f.img,{signal}),i?30000:90000,'timeout');if(run!==my)return;L[i].faces=F;}}
  catch(e){if(run!==my)return;console.warn('easy faces',e);noFaces=true;}
  L.forEach(place);}
async function retryFaces(){if(busy)return;const my=++run;ac=new AbortController();await findFaces(items.filter(o=>!o.faces&&!o.man),my,ac.signal);if(run!==my)return;busy=null;ac=null;paint();}
let slow=false,slowT=0;
function step(t,p,read){clearTimeout(slowT);slow=false;if(!read)slowT=setTimeout(()=>{slow=true;const b=win&&win.querySelector('.ezskip');if(b)b.hidden=false;},15000); // רק כשתמונה אחת באמת נתקעת
  const first=!busy;busy={t,p};if(!win)return;if(first||!win.querySelector('.ezwait'))paint();const w=win.querySelector('.ezwait');w.querySelector('span').textContent=t;w.querySelector('i').style.width=Math.round(p*100)+'%';w.querySelector('.ezskip').hidden=true;}

// ── ציור: אותו קלף בדיוק כמו בהדפסה ──
const M2=()=>Object.assign({},MM,look),dim=()=>{const ar=look.shape==='custom'?mmCutAr():1,S=look.size;return{w:ar>=1?S:S*ar,h:ar>=1?S/ar:S,shape:look.shape,r:look.r};};
function drawItem(c,it){const x=c.getContext('2d'),k=c.width/it.w;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.scale(k,k);x.save();x.clip(pathOf(it.pts));it.draw(x,k);x.restore();}
function fitC(c){const d=dim(),h=Math.round(c.width*d.h/d.w);if(c.height!==h)c.height=h;}
// הקלפים הקטנים מצוירים מתמונה קטנה: 60 תמונות מלאות פתוחות יחד הפילו את הדף באייפון
function draw(c,o){fitC(c);const big=c.width>400;if(!big&&(!o.pv||o.pvOf!==o.f.img)){o.pv=thumb(o.f.img);o.pvOf=o.f.img;}drawItem(c,photoCard(dim(),{img:{img:big?o.f.img:o.pv,sq:o.sq},name:look.mode==='same'?o.name:'',symIdx:null},look.front,mmOpt(M2())));}
const shop=()=>mmShop();
function redraw(){if(!win)return;cancelAnimationFrame(raf);const L=[...win.querySelectorAll('canvas[data-i]')];let n=0;const go=()=>{for(let q=0;q<4&&n<L.length;q++,n++){const o=items[+L[n].dataset.i];if(o)draw(L[n],o);}if(n<L.length)raf=requestAnimationFrame(go);};go();
  const b=win.querySelector('canvas.ezb');if(b){fitC(b);drawItem(b,backItem(dim(),look.back));}}

// ── החלון ──
const picker=(multi,cb)=>el('input',{type:'file',accept:IMG_ACC.split(',')[0],multiple:multi?'':undefined,hidden:'','aria-label':'בחירת תמונות',on:{change:e=>{const f=[...e.target.files];e.target.value='';cb(f);}}});
const pairs=n=>n===1?'זוג אחד':n+' זוגות';
const sheets=()=>{const d=dim();return memSheets(items.length*2,d.w,d.h);},sheetsT=()=>{const s=sheets();return s===1?'נייר אחד':s+' ניירות';};
const price=()=>picked()==='home'?'חינם':saleP(memPrice(sheets()),'memory')+' ₪';
function card(o,i){const w=warn(o),W=el('p',{class:'ezw1'},w?'⚠️ '+w:''),box=el('div',{class:'ezc'+(w?' warn':'')});W.hidden=!w;
  const c=o.cv||(o.cv=el('canvas',{width:320,height:320}));c.dataset.i=i; // אותו קנבס בכל ציור מחדש, כדי שהורדת תמונה לא תהבהב
  const inp=el('input',{type:'text',value:o.name,maxlength:24,placeholder:'שם (לא חובה)','aria-label':'שם לתמונה '+(i+1),enterkeyhint:'next',on:{input:e=>{o.name=e.target.value.trim();place(o);draw(c,o);later();},
    keydown:e=>{if(e.key!=='Enter')return;const L=[...win.querySelectorAll('.ezc input[type=text]')],n=L[L.indexOf(e.target)+1];if(n)n.focus();else e.target.blur();}}});
  box.append(el('div',{class:'ezcv'},el('button',{type:'button',class:'ezp','data-open':i,'aria-label':'לשנות תמונה '+(i+1)+(w?'. '+w:''),on:{click:()=>{ed=i;paint();}}},c),el('button',{type:'button',class:'ezx','aria-label':'להוריד תמונה '+(i+1),on:{click:()=>del(i)}})),W,inp);return box;}
function editor(i){const o=items[i],c=el('canvas',{width:640,height:640,tabindex:'0',role:'img','aria-label':'גוררים את התמונה עם האצבע, או עם החיצים במקלדת'}),P=new Map();let pinch=0,q=0;
  const paintC=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;draw(c,o);});later();};
  const move=(dx,dy)=>{const[W,H]=WH(o),S=Math.min(W,H)*o.sq.s,R=c.getBoundingClientRect(),r=Math.max(R.width,R.height)||1;o.sq.x-=dx/r*S/W;o.sq.y-=dy/r*S/H;o.man=true;clampSq(o);paintC();},zoom=f=>{o.sq.s/=f;o.man=true;clampSq(o);paintC();};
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
function del(i){const o=items[i];o.on=false;o.cv=o.pv=o.pvOf=null;sync();ed=null;clearTimeout(undoT);undo={o};undoT=setTimeout(()=>{undo=null;const u=win&&win.querySelector('.ezundo');if(u)u.remove();},10000);paint();const b=win.querySelector('.ezundo button');if(b)b.focus();}
function unDel(){const u=undo;if(!u)return;clearTimeout(undoT);undo=null;u.o.on=true;sync();paint();}
// ── התמונות שלא נכנסו: לחיצה מוסיפה. רשות, המשחק כבר מוכן ──
const more=()=>pool.length-items.length;
function openSpare(){spare=pool.filter(o=>!o.on);picking=true;paint();win.querySelector('.obody').scrollTop=0;}
async function shutSpare(){if(busy)return;picking=false;await resume();}
function thumb(src){const W=src.naturalWidth||src.width,H=src.naturalHeight||src.height,q=THUMB/Math.max(W,H),t=document.createElement('canvas');t.width=Math.max(1,Math.round(W*q));t.height=Math.max(1,Math.round(H*q));const x=t.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,t.width,t.height);x.drawImage(src,0,0,t.width,t.height);return t;}
function crop(o){const[W,H]=WH(o),S=Math.min(W,H)*o.sq.s,P=v=>(v*100).toFixed(2)+'%';return el('img',{src:o.z?o.z.th:thumb(o.f.img).toDataURL(),alt:'',style:'width:'+P(W/S)+';height:'+P(H/S)+';left:'+P(.5-o.sq.x*W/S)+';top:'+P(.5-o.sq.y*H/S)});}
function spareView(){const tick=(o,b)=>{if(!o.on&&items.length>=MAX){toast('יש כבר '+MAX+' תמונות במשחק. קודם מורידים תמונה.');return;}o.on=!o.on;sync();b.setAttribute('aria-pressed',String(o.on));win.querySelector('.ezfoot').firstChild.replaceWith(sum());};
  return[el('p',{class:'ezt'},'לוחצים על תמונה, והיא נכנסת למשחק'),
    el('div',{class:'ezpick'},spare.map((o,i)=>{const b=el('button',{type:'button','aria-pressed':String(o.on),'aria-label':'להוסיף תמונה '+(i+1)},crop(o));b.addEventListener('click',()=>tick(o,b));return b;}))];}
const sum=()=>el('div',{'aria-live':'polite'},el('b',{},pairs(items.length)),items.length&&picked()!=='home'?el('small',{style:'display:block'},sheetsT()):'',el('div',{},items.length?price():''));

// ── S-343: קישור ללקוחה. המנהל מעלה את התמונות שהיא שלחה, והיא פותחת קישור שהכול כבר בפנים ──
// הקבצים ב-studio-orders/batch/easy/ (באקט פרטי, רק מנהל מעלה), והקישור נושא חתימה לשבועיים אחרי ה-# — כך הוא לא נשלח לשרת האתר ולא ל"שלחו לחבר"
const BKT='studio-orders',DIR='batch/easy',DAYS=14,PART=18e6;
async function sweep(){try{const{data}=await withTimeout(sb.storage.from(BKT).list(DIR,{limit:1000}),20000,'timeout'),old=(data||[]).filter(f=>f.created_at&&Date.now()-Date.parse(f.created_at)>(DAYS+1)*864e5).map(f=>DIR+'/'+f.name);if(old.length)await withTimeout(sb.storage.from(BKT).remove(old),20000,'timeout');}catch(e){console.warn('easy sweep',e);}}
// העיצוב שנוסע עם הקישור. בלי הגב: מה שמגיע ללקוחה מודפס אצלנו, בלי גב
const linkLook=()=>{const d=JSON.parse(JSON.stringify(look));delete d.back;delete d.backs;return d;};
async function putPart(name,z){const path=DIR+'/'+name,blob=await z.generateAsync({type:'blob'});const{error}=await withTimeout(sb.storage.from(BKT).upload(path,blob,{contentType:'application/zip',upsert:false}),180000,'timeout');if(error)throw new Error(error.message);
  const{data,error:e}=await withTimeout(sb.storage.from(BKT).createSignedUrl(path,DAYS*86400),20000,'timeout');if(e||!data)throw new Error('sign');return new URL(data.signedUrl,SB_URL).searchParams.get('token');}
async function makeLink(){if(busy||!items.length)return;if(!window.JSZip||!sb){toast('צריך חיבור לאינטרנט');return;}
  const my=++run,id=crypto.randomUUID(),n=pool.length,meta=[],zips=[];let z=null,sz=0;ac=null;
  try{step('🔗 מכין קישור…',.03,true);sweep();
    for(let i=0;i<n;i++){const o=pool[i],b=o.z?o.z.blob:(o.f._blob||(o.f._blob=await imgBlob(o.f))),k=o.z||{};if(!z||sz+b.size>PART){z=new JSZip();zips.push(z);sz=0;}sz+=b.size;const file=i+(b.type==='image/png'?'.png':'.jpg');z.file(file,b,{compression:'STORE'});
      meta.push({p:zips.length-1,file,on:o.on?1:0,name:o.name,sq:o.sq,man:o.man?1:0,seen:o.seen?1:0,faces:o.faces,sharp:k.sharp||0,hash:k.hash||null});}
    const parts=[];for(let i=1;i<zips.length;i++){step('⬆️ מעלה תמונות…',.05+.9*(i-1)/zips.length,true);parts.push(await putPart(id+'-'+i+'.zip',zips[i]));if(run!==my)return;}
    zips[0].file('easy.json',JSON.stringify({v:1,shape:look.shape,look:linkLook(),parts,items:meta}));step('⬆️ מעלה תמונות…',.05+.9*(zips.length-1)/zips.length,true);const tok=await putPart(id+'.zip',zips[0]);if(run!==my)return;
    made='https://www.hoshaya.co.il/studio/?p=memory&easy=1#z='+tok+'&k='+id+'&e=1'; // הסוף הקבוע: חתימה יכולה להסתיים ב-"-", ווואטסאפ היה חותך אותו מהקישור
    try{aiTrack('easy-link',String(n));}catch(e){}}
  catch(e){if(run!==my)return;console.error(e);toast('הקישור לא נוצר. בדקו שאתם מחוברים כמנהל ונסו שוב.');}
  busy=null;clearTimeout(slowT);paint();}
function linkView(){const txt='שלום! 😊 משחק הזיכרון עם התמונות ששלחת מוכן לבדיקה.\nנכנסים לקישור, מורידים עם ✕ תמונות שלא רוצים, ולוחצים "מאשרים":\n'+made+'\nהקישור פתוח לשבועיים.';
  return[el('p',{class:'ezt'},'✓ הקישור ללקוחה מוכן'),el('p',{class:'hint'},'התמונות שלה כבר בפנים. הקישור פתוח לשבועיים. כל מי שמקבל אותו רואה את התמונות.'),
    el('a',{class:'btn gold shbig',href:'https://wa.me/?text='+encodeURIComponent(txt),target:'_blank',rel:'noopener'},'🟢 לשלוח בוואטסאפ'),
    el('button',{type:'button',class:'btn ghost',on:{click:async()=>{try{await navigator.clipboard.writeText(txt);toast('✓ הועתק');}catch(e){toast('ההעתקה לא הצליחה');}}}},'📋 להעתיק הודעה עם הקישור')];}
async function getPart(name,tok){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),180000);try{const q=await fetch(SB_URL+'/storage/v1/object/sign/'+BKT+'/'+DIR+'/'+name+'.zip?token='+encodeURIComponent(tok),{signal:c.signal});if(!q.ok)throw new Error(q.status>=500?'network':'expired');return await JSZip.loadAsync(await q.blob());}finally{clearTimeout(t);}}
async function loadLink(){const{tok,id}=link,my=++run;linkBad='';const say=p=>step('📷 מביא את התמונות שלכם…',p,true);
  try{if(!window.JSZip)throw new Error('network');say(.05);const z0=await getPart(id,tok);if(run!==my)return;const m=JSON.parse(await z0.file('easy.json').async('string')),Z=[z0];
    for(const t of m.parts){say(.05+.4*Z.length/(m.parts.length+1));Z.push(await getPart(id+'-'+Z.length,t));if(run!==my)return;}
    const L=[];for(let i=0;i<m.items.length;i++){const q=m.items[i];say(.45+.5*i/m.items.length);const f=Z[q.p].file(q.file);if(!f)continue;
      const png=/\.png$/.test(q.file),blob=new Blob([await f.async('arraybuffer')],{type:png?'image/png':'image/jpeg'});let img;try{img=await withTimeout(blobToImg(blob),15000,'decode');}catch(e){continue;}if(run!==my)return;
      const W=natW(img),H=natH(img),t=thumb(img),tb=await toBlob(t,'image/jpeg',.8),th=URL.createObjectURL(tb);t.width=t.height=0;
      const o=fresh1({blob,tb,th,png,name:'',W,H,sharp:q.sharp,hash:q.hash||Array(64).fill(0)});Object.assign(o,{on:!!q.on,nw:false,name:String(q.name||''),sq:q.sq,man:!!q.man,seen:!!q.seen,faces:q.faces});
      URL.revokeObjectURL(img.src);img.src='';if(o.on)await ensure(o);if(run!==my)return;L.push(o);}
    if(!L.length)throw new Error('expired');pool=L;poolLk=id;look=lookFor(MM_DEF); // מתחילים נקי ולא ממה שהיה בטלפון של הלקוחה
    if(m.look)KEYS.forEach(k=>{if(k in m.look&&typeof m.look[k]===typeof look[k])look[k]=m.look[k];});else look.shape=m.shape; // קישור מלפני S-345: רק הפינות
    fixShop(look);loadFont(look.font).then(redraw);sync();okd=false;try{aiTrack('easy-link-open',String(L.length));}catch(e){}}
  catch(e){if(run!==my)return;console.warn('easy link',e);linkBad=e.message==='expired'?'expired':'network';}
  busy=null;clearTimeout(slowT);paint();}
const badView=()=>linkBad==='expired'?[el('p',{class:'ezt'},'הקישור כבר לא פעיל'),el('p',{},'כתבו לנו, ונשלח לכם קישור חדש.'),el('a',{class:'btn gold shbig',href:'https://wa.me/'+ORDER_WA,target:'_blank',rel:'noopener'},'🟢 לכתוב לנו בוואטסאפ')]
  :[el('p',{class:'ezt'},'התמונות לא הגיעו'),el('p',{},'בדקו את החיבור לאינטרנט ונסו שוב.'),el('button',{type:'button',class:'btn gold shbig',on:{click:loadLink}},'🔄 לנסות שוב')];

function paint(){if(!win)return;const old=win.querySelector('.obody'),top=old&&old.dataset.v==='grid'&&!picking?old.scrollTop:+win.dataset.top||0;win.dataset.top=top;win.replaceChildren();const n=items.length,pt=old&&old.dataset.v==='pick'?old.scrollTop:0;let body,foot=null,view='grid';
  if(busy){view='wait';body=[el('div',{class:'ezwait'},el('span',{'aria-live':'polite'},busy.t),el('div',{class:'ezbar','aria-hidden':'true'},el('i',{style:'width:'+Math.round(busy.p*100)+'%'})),
      el('button',{type:'button',class:'btn ghost ezskip',hidden:slow?undefined:'',on:{click:()=>{if(ac)ac.abort();}}},'להמשיך בלי לחכות'))];}
  else if(linkBad){view='bad';body=badView();}
  else if(made){view='link';body=linkView();foot=el('button',{type:'button',class:'btn gold',on:{click:()=>{made=null;paint();}}},'✓ סיימתי');}
  else if(ed!=null&&items[ed]){view='edit';body=[editor(ed)];foot=el('button',{type:'button',class:'btn gold',on:{click:back}},'✓ סיימתי');}
  else if(picking){view='pick';body=spareView();foot=[sum(),el('button',{type:'button',class:'btn gold',on:{click:shutSpare}},'✓ סיימתי')];}
  else{const inp=picker(true,f=>add(f)),w=items.filter(warn).length;
    body=!n?[el('p',{class:'ezt'},'בוחרים את כל התמונות ביחד. אנחנו נעצב את המשחק.'),el('button',{type:'button',class:'btn gold shbig',on:{click:()=>inp.click()}},'📷 לבחור תמונות'),inp,
        el('p',{class:'hint'},'כל תמונה היא זוג קלפים. הכי כיף עם '+GOOD+' תמונות או יותר.'),el('p',{class:'hint'},'אפשר להעלות עד '+POOL+' תמונות'),el('p',{class:'hint'},'🔒 התמונות נשארות במכשיר שלכם עד ששולחים הזמנה.')]
      :[el('p',{class:'ezt'},'המשחק שלכם מוכן! 🎉'),el('div',{class:'hint ezh'},more()?el('div',{},'נכנסו '+n+' תמונות מתוך '+pool.length+'.'):'',el('div',{},'לא רוצים תמונה? לוחצים על ✕ והיא יורדת.'),el('div',{},'רוצים לשנות? לוחצים על התמונה.'),el('div',{class:'ezsv',hidden:savedOK?undefined:''},'✓ נשמר במכשיר הזה. אפשר לצאת ולחזור.')),
        w?el('p',{class:'ezt',style:'color:#7A4A00;font-size:1rem'},w===1?'⚠️ תמונה אחת מסומנת. כדאי לבדוק אותה.':'⚠️ '+w+' תמונות מסומנות. כדאי לבדוק אותן.'):null,
        MM_CORNERS.some(c=>c[0]===look.shape)?el('div',{class:'seg',role:'group','aria-label':'צורת הפינות'},MM_CORNERS.map(([v,t])=>el('button',{type:'button','aria-pressed':String(look.shape===v),on:{click:()=>{look.shape=v;paint();}}},t))):null,
        isAdmin?el('button',{type:'button',class:'btn ghost',on:{click:makeLink}},'🔗 קישור ללקוחה (מנהל)'):null,
        noFaces?el('div',{class:'ezundo'},el('span',{},'לא הצלחנו לחפש פנים. כדאי לבדוק את התמונות.'),el('button',{type:'button',class:'btn ghost',on:{click:retryFaces}},'🔄 לנסות שוב')):null,
        el('div',{class:'ezgrid'},items.map(card),!look.backs?'':el('div',{class:'ezback'},el('canvas',{class:'ezb',width:320,height:320,role:'img','aria-label':'הגב של הקלפים'}),el('b',{},'הגב של הקלפים'))),
        n<GOOD?el('p',{class:'hint'},'הכי כיף עם '+GOOD+' תמונות או יותר.'):null,
        el('button',{type:'button',class:'btn ghost',on:{click:()=>inp.click()}},'📷 להוסיף תמונות'),inp];
    if(more())body.push(el('button',{type:'button',class:'btn ghost',on:{click:openSpare}},'🖼️ לראות תמונות שלא נכנסו ('+more()+')'));
    if(n)foot=[sum(),el('button',{type:'button',class:'btn gold',on:{click:approve}},'✓ מאשרים')];}
  const B=el('div',{class:'obody','data-v':view},body.filter(Boolean));
  win.append(el('div',{class:'fsheet'},el('div',{class:'fhead'},el('h2',{},'✨ תעצבו לי'),el('span',{style:'flex:1'}),view==='grid'?el('button',{type:'button',class:'btn ghost ezfull',on:{click:toFull}},'⚙️ לעורך המלא'):'',el('button',{type:'button','aria-label':'סגירה',on:{click:()=>view==='edit'?back():view==='pick'?shutSpare():view==='link'?(made=null,paint()):close()}},'✕')),B,undo&&view==='grid'?el('div',{class:'ezundo',role:'status'},el('span',{},'התמונה ירדה מהמשחק'),el('button',{type:'button',class:'btn ghost',on:{click:unDel}},'↶ להחזיר')):'',foot?el('div',{class:'ezfoot'},foot):null));
  if(view==='grid')B.scrollTop=top;else if(view==='pick')B.scrollTop=pt;redraw();if(!busy&&!linkBad)later();}

const esc=e=>{if(e.key!=='Escape'||!win)return;e.stopPropagation();if(ed!=null)back();else if(picking&&!busy)shutSpare();else close();};
// כפתור "חזרה" של הטלפון: מהעריכה — לכל התמונות; מכל התמונות — סוגר את החלון, ולא יוצא מהאתר
addEventListener('popstate',e=>{if(swallow){swallow--;e.stopImmediatePropagation();if(onBack)onBack();return;}if(!win)return;e.stopImmediatePropagation();if(ed!=null||picking&&!busy){ed!=null?back():shutSpare();try{history.pushState({easy:1},'');}catch(x){}}else close(true);},true);
// ── S-346: שום דבר לא הולך לאיבוד. לקוחה עבדה 8 דקות, הדף נטען מחדש, והכול "נעלם" ──
// כל שינוי נשמר במסד נפרד (studio-easy): התמונות פעם אחת, והסידור בכל שינוי. MM נשמר כרגיל, אבל רק אחרי אישור.
let _edb=null,poolLk='',before=null,tried=false,saveOff=false,savedOK=false,saveT=0,saving=null,again=false,dirty=false,stamp=0;
function edb(){if(_edb)return _edb;_edb=withTimeout(new Promise((ok,no)=>{const r=indexedDB.open('studio-easy',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');
    r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();_edb=null;};ok(r.result);};r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('idb blocked'));}),5000,'easy idb');_edb.catch(()=>{_edb=null;});return _edb;}
const etx=(mode,fn)=>edb().then(d=>withTimeout(new Promise((ok,no)=>{const tx=d.transaction('d',mode),r=fn(tx.objectStore('d'));tx.oncomplete=()=>ok(r&&r.result);tx.onerror=tx.onabort=()=>no(tx.error);}),15000,'easy tx'));
const ids=L=>L.map(f=>f.id||(f.id=newImgId())).join();
function later(){if(!tried||saveOff)return;dirty=true;clearTimeout(saveT);saveT=setTimeout(save,400);}
function save(){clearTimeout(saveT);if(!tried||saveOff||!dirty||!pool.length||!look)return;if(saving){again=true;return saving;}
  return saving=(async()=>{do{again=dirty=false;
      for(const o of [...pool]){const b=o.z?o.z.blob:(o.f._blob||(o.f._blob=await imgBlob(o.f)));if(o.sb===b)continue;const id=newImgId();if(!o.z&&!o.tb&&o.pv instanceof HTMLCanvasElement)o.tb=await toBlob(o.pv,'image/jpeg',.8);await etx('readwrite',s=>s.put({b,tb:o.z?o.z.tb:o.tb||null},'i'+id));o.sid=id;o.sb=b;}
      const L=pool.filter(o=>o.sid),t=Date.now()+Math.random(),m={v:1,t,ok:okd,stale:okd&&!_imgReady,link:poolLk,look,base:ids(base),before,D:baseD,items:L.map(o=>({sid:o.sid,fid:o.f&&o.f.id||'',on:o.on,nw:o.nw,name:o.name,sq:o.sq,man:o.man,seen:o.seen,faces:o.faces,z:o.z?{png:o.z.png,name:o.z.name,W:o.z.W,H:o.z.H,sharp:o.z.sharp,hash:o.z.hash}:null}))},live=new Set(L.map(o=>'i'+o.sid));
      let other=false;await etx('readwrite',s=>{const g=s.get('m');g.onsuccess=()=>{if(g.result&&g.result.t!==stamp){other=true;return;}s.put(m,'m');const k=s.getAllKeys();k.onsuccess=()=>k.result.forEach(x=>{if(x!=='m'&&!live.has(x))s.delete(x);});};});
      if(other){saveOff=true;throw new Error('newer draft in another tab');}stamp=t;
      try{m.ok?localStorage.removeItem('easy_draft'):localStorage.setItem('easy_draft','1');}catch(e){}
    }while(again);
    savedOK=true;const h=win&&win.querySelector('.ezsv');if(h)h.hidden=false;if(!win)easyBoxFresh();})().catch(e=>{console.warn('easy save',e);savedOK=false;const h=win&&win.querySelector('.ezsv');if(h)h.hidden=true;}).finally(()=>{saving=null;});}
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)return save();
  if(!tried||!stamp||CART.busy)return;etx('readonly',s=>s.get('m')).then(m=>{if(m&&m.t!==stamp){saveOff=true;location.reload();}}).catch(()=>{});}); // המשיכו בחלון אחר (כל לחיצה על הקישור בוואטסאפ פותחת חלון חדש): מביאים משם // בטלפון הדף נזרק מהזיכרון בלי אזהרה
// פעם אחת בביקור: מחזירים את מה שהיה. קריאה שנכשלה = לא שומרים בביקור הזה, כדי לא לדרוס עבודה שאולי עוד שם
async function restore(lk,okLk){const my=++run;await loadImages();let m,R={};
  try{m=await etx('readonly',s=>s.get('m'));if(m&&m.items.length&&(!lk||m.link===lk.id||okLk))await etx('readonly',s=>{m.items.forEach(q=>{const x=s.get('i'+q.sid);x.onsuccess=()=>{if(x.result)R[q.sid]=x.result;};});});else{if(m)stamp=m.t;m=null;}}
  catch(e){console.warn('easy restore',e);saveOff=true;m=null;}
  if(run!==my)return false;if(!m){tried=true;return true;}
  stamp=m.t;const mm=new Map(MM.images.map(f=>[f.id,f])),L=[];let edited=false;
  for(let i=0;i<m.items.length;i++){const q=m.items[i],x=R[q.sid];if(!x)continue;step('📷 מביא את התמונות שלכם…',i/m.items.length,true);
    let f=mm.get(q.fid)||null;if(f&&f._blob&&f._blob.size!==x.b.size){edited=true;continue;} // נערכה בעורך המלא: לוקחים אותה משם
    if(!f&&(q.on||!q.z))try{f={id:q.fid||undefined,img:await withTimeout(blobToImg(x.b),15000,'decode'),name:q.z?q.z.name:'',edited:x.b.type==='image/png',_blob:x.b,up:1};}catch(e){continue;}
    if(run!==my)return false;
    const{z,sid,fid,...o}=q;L.push({...o,sid,tb:x.tb,sb:q.z?x.b:f._blob||x.b,f,im:m.ok&&f?f.img:undefined,z:z?{...z,blob:x.b,tb:x.tb,th:URL.createObjectURL(x.tb||x.b)}:null});if(f)await ensure(L[L.length-1]);}
  if(L.length){pool=L;poolLk=m.link||'';link=poolLk?{id:poolLk}:null;look=m.look;sync();const now=ids(MM.images);
    if(L.length<m.items.length&&!edited){saveOff=true;toast('חלק מהתמונות לא נפתחו. הן עדיין שמורות. סגרו את הדף ופתחו אותו שוב.');} // תמונה בטיוטה לא נפתחה: לא דורסים
    if(L.length===m.items.length&&now===m.base&&!_imgPartial){base=[...MM.images];baseD=m.D;okd=m.ok;}
    else if(!MM.images.length||_imgPartial||m.stale||m.ok&&now===m.before){base=[...MM.images];baseD=JSON.stringify(designOf(MM));okd=false;pool.forEach(o=>{o.im=undefined;});} // אישרו, והדף נסגר לפני שהעורך המלא הספיק לשמור
    else base=[null];} // התמונות השתנו בעורך המלא: open() לוקח משם
  tried=true;return true;}

// ── S-345: עורך פשוט ↔ עורך מלא. העיצוב תמיד בא מהעורך המלא (MM) וחוזר אליו; כאן רק מסדרים תמונות ──
const KEYS=['size','r','shape','front','back','backs','mode','fit','font','color','capSize','capPos','capFrame','capFrameColor','capBg','capOutline','capOutlineColor'],CAP=['color','capSize','capPos','capFrame','capFrameColor','capBg','capOutline','capOutlineColor'];
const designOf=o=>Object.fromEntries(KEYS.map(k=>[k,o[k]]));
// מה שהלקוח שינה בעורך המלא נשאר. מה שלא נגע בו מקבל את המראה המוכן (LOOK). הכיתוב הוא קבוצה אחת: צבע לבן שבחר עם תווית לבנה שלנו = שם שלא רואים
function lookFor(M){const d=designOf(M),diff=k=>JSON.stringify(M[k])!==JSON.stringify(MM_DEF[k]),framed=diff('front');
  if(!M.easyOn){if(CAP.some(diff))d.capPos=mmCapPos(M);else CAP.forEach(k=>{if(k in LOOK)d[k]=LOOK[k];});}
  if((d.fit||'whole')==='whole')d.fit=framed?'fill':'full'; // כאן התמונה תמיד ממלאת את הקלף; בחרו מסגרת או רקע? משאירים להם מקום
  return fixShop(d);}
function fixShop(d){if(shop()){d.backs=false;if(!MM_CORNERS.some(c=>c[0]===d.shape))d.shape='rounded';}return d;}
// התמונות השתנו בעורך המלא: לוקחים אותן משם, ומה שהיה כאן ולא נכנס נשאר ב"תמונות שלא נכנסו"
function fromFull(N){const old=new Map(pool.filter(o=>o.f&&(!o.im||o.f.img===o.im)).map(o=>[o.f,o])),on=MM.images.slice(0,MAX).map((f,i)=>{const o=old.get(f)||{z:null,f,im:f.img,nw:false,faces:null,sq:f.sq?{...f.sq}:{x:.5,y:.5,s:1},man:!!f.sq,seen:!!f.sq};o.on=true;o.name=N[i]||'';return o;});
  const rest=pool.filter(o=>!on.includes(o)&&!(o.f&&MM.images.includes(o.f)));rest.forEach(o=>{o.on=false;o.nw=false;});pool=[...on,...rest];sync();}
async function open(){if(win)return;ret=document.activeElement;const h=new URLSearchParams(location.hash.slice(1)),lk=/^[0-9a-f-]{36}$/.test(h.get('k')||'')&&h.get('z')?{id:h.get('k'),tok:h.get('z')}:null;let okLk=false;try{okLk=!!lk&&localStorage.getItem('easy_ok')===lk.id;}catch(e){}
  ed=null;picking=false;made=null;linkBad='';win=el('div',{class:'fmodal ezw',id:'easyModal',role:'dialog','aria-modal':'true','aria-label':'תעצבו לי'});document.body.append(win);document.body.style.overflow='hidden';document.addEventListener('keydown',esc,true);
  try{history.pushState({easy:1},'');}catch(e){}
  if(!tried){step('📷 מביא את התמונות שלכם…',0,true);if(!await restore(lk,okLk))return;busy=null;clearTimeout(slowT);}
  const N=mmNames(),D=JSON.stringify(designOf(MM)),same=pool.length>0&&base.length===MM.images.length&&base.every((f,i)=>f===MM.images[i])&&items.every(o=>!o.f||!o.im||o.f.img===o.im);
  if(!same)fromFull(N);else if(okd)items.forEach((o,i)=>{o.name=N[i]||'';});
  if(!look||okd||D!==baseD)look=lookFor(MM); // סגרו בלי לאשר ולא נגעו בעורך המלא? גם הפינות שנבחרו כאן נשארות
  fixShop(look);base=[...MM.images];ids(base);baseD=D;okd=false;let fromLink=false;
  if(MM.nameRows&&String(MM.names).split('\n').length>MM.images.length)okLk=false; // שורת שם לכל תמונה: פחות תמונות משורות = תמונות שאבדו לפני v3.32, אז מביאים שוב מהקישור
  if(lk&&!(link&&link.id===lk.id)&&!(MM.images.length&&okLk)){link=lk;fromLink=true;}
  if(!fromLink)paint();const b=win.querySelector('.shbig')||win.querySelector('.fhead button');if(b)b.focus({preventScroll:true});loadFont(look.font).then(redraw);
  if(fromLink)loadLink();else if(pool.some(o=>o.nw)||items.some(o=>!o.f))resume();else if(items.some(o=>!o.man&&!o.faces))retryFaces(); // תמונות שכבר הועלו בעורך הרגיל
  try{aiTrack('easy-open','memory');}catch(e){}}
function close(fromPop){if(!win)return;save();run++;if(ac)ac.abort();ac=null;busy=null;clearTimeout(slowT);const keep=pool.length;if(link&&poolLk!==link.id)link=poolLk?{id:poolLk}:null;win.remove();win=null;ed=null;undo=null;document.removeEventListener('keydown',esc,true);document.body.style.overflow='';
  if(!fromPop&&history.state&&history.state.easy){swallow++;history.back();}
  if(ret&&ret.isConnected)ret.focus({preventScroll:true});if(keep)toast('עוד לא אישרתם. אפשר להמשיך מכאן אחר כך.');}
// מה שכאן עובר לעורך המלא: התמונות, החיתוך, השמות והעיצוב
async function commit(){before=ids(base);Object.assign(MM,look,{easyOn:true});if(items.length||MM.images.length)Object.assign(MM,{images:items.map(o=>{o.f.sq={...o.sq};o.f._stored=false;o.im=o.f.img;return o.f;}),names:items.map(o=>o.name).join('\n'),nameRows:true});
  base=[...MM.images];ids(base);baseD=JSON.stringify(designOf(MM));run++;
  const u=()=>{try{const x=new URL(location.href);if(x.searchParams.has('easy')){x.searchParams.delete('easy');if(link&&/[#&]z=/.test(x.hash)){x.hash='';try{localStorage.setItem('easy_ok',link.id);}catch(e){}} // נכנסה שוב לקישור אחרי שאישרה: רואה את מה שאישרה
      history.replaceState(history.state,'',x);}}catch(e){}};
  const st=history.state&&history.state.easy;win.remove();win=null;ed=null;undo=null;okd=true;dirty=true;save();pool.forEach(o=>{if(o.cv)o.cv.width=0;o.cv=null;});document.removeEventListener('keydown',esc,true);
  if(st){swallow++;history.back();await new Promise(ok=>{onBack=ok;setTimeout(ok,600);});onBack=null;}
  u();document.body.style.overflow='';}
async function toFull(){if(busy)return;try{aiTrack('easy-full',String(items.length));}catch(e){}await commit();try{history.replaceState(null,'');}catch(e){}rebuild();window.scrollTo(0,0);loadFont(MM.font).then(()=>rerender()).catch(()=>{});}
async function approve(){if(!items.length||busy)return;try{aiTrack('easy-ok',String(items.length));}catch(e){}await commit();const z=WZ.memory;if(z)z.step=Math.max(0,(z.n||1)-1);rebuild();
  try{history.replaceState({easy:1},'');}catch(e){} // הדף נטען מחדש באמצע ההזמנה? חוזרים לתמונות
  await withTimeout(loadFont(MM.font),6000,'font').catch(()=>{});openOrder();EZ_BACK=true;}
window.studioEasy={off:()=>{saveOff=true;},open,plan,refresh:()=>{if(win&&!busy&&ed==null&&!picking)paint();}};
})();
