/* S-335: 🎒 לכל הגן — החלון עם כל הילדים. נטען בלחיצה מתוך studio/index.html (grpOpen). הציור, השמירה וההזמנה יושבים שם (grp…).
   הגננת בוחרת את כל התמונות ביחד, כותבת שם ליד כל אחת (או מדביקה רשימה), ורואה את כל המוצרים. גוררים תמונה כדי להזיז אותה בתוך החלון שלה.
   כל תמונה מוקטנת ל-1300 פיקסלים ונשמרת JPEG: 50 ילדים צריכים להיכנס בקובץ הזמנה אחד (עד 25MB בשרת). */
(function(){
'use strict';
const SIDE=1300,css=`.gkw .fsheet{max-width:1100px;height:94vh;max-height:94vh}.gkw .obody{grid-template-columns:minmax(0,1fr)}
.gkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.gkc{border:1px solid var(--line);border-radius:12px;padding:8px;display:grid;gap:6px;background:#fff;min-width:0;align-content:start}
.gkc canvas{width:100%;height:auto;border-radius:6px;cursor:grab;touch-action:none;box-shadow:0 0 0 1px #E3E8EE}
.gkc input{width:100%;min-width:0;min-height:44px;padding:6px 8px;border:1px solid #8794A6;border-radius:8px;font:inherit;text-align:center}
.gkc .gkr{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.gkc .gkr .btn{min-height:44px;min-width:0;padding:4px}
.gkw textarea{width:100%;font:inherit;padding:8px;border:1px solid #8794A6;border-radius:8px}
.gkfoot{border-top:1px solid var(--line);padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;background:#fff}.gkfoot .btn{min-height:48px}
.gkundo{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#EEF4FF;border-radius:10px;padding:6px 10px}`;
if(!document.getElementById('gkCss'))document.head.append(el('style',{id:'gkCss'},css));
let win=null,ret=null,undo=null,undoT=0,busy=false,raf=0;
const kids=()=>SB.grp.kids,unit=n=>n===1?'ילד אחד':n+' ילדים';
const price=()=>{const p=kids().length*(BLANK_PRICE['subl-'+SB.item]||0);return p>0?p+' ₪':'';};

function open(){if(win)win.remove();else ret=document.activeElement;
  win=el('div',{class:'fmodal gkw',id:'groupModal',role:'dialog','aria-modal':'true','aria-label':'הילדים שלי'});document.body.append(win);document.addEventListener('keydown',esc,true);
  SB.layers.filter(L=>L.k==='text').forEach(L=>loadFont(L.font));paint();const b=win.querySelector('.shbig');if(b)b.focus({preventScroll:true});document.fonts.ready.then(redraw);}
function close(){if(!win||busy)return;win.remove();win=null;undo=null;document.removeEventListener('keydown',esc,true);GRP_I=Math.max(0,Math.min(GRP_I,kids().length-1));rebuild();if(ret&&ret.isConnected)ret.focus({preventScroll:true});}
const esc=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};

// ── תמונות
const fromName=n=>{const t=String(n||'').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();return /^[\u05D0-\u05EA'"׳״ ]{2,20}$/.test(t)&&!/תמונה|צילום|מסך|וואטסאפ/.test(t)?t:'';}; // קובץ ששמו "נועה.jpg" — השם נכנס לבד
async function shrink(f){const im=f.img,c=document.createElement('canvas'),W=natW(im),H=natH(im),k=Math.min(1,SIDE/Math.max(W,H));c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const png=canvasHasAlpha(c),b=await new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(new Error('toBlob')),png?'image/png':'image/jpeg',.86));c.width=c.height=0;
  return{img:await blobToImg(b),name:f.name||'',edited:png,_blob:b};}
function place(k,f){const L=grpLayer();if(!L)return;const[w,h]=sgSize(L),iw=natW(f.img),ih=natH(f.img),s=Math.max(w/iw,h/ih),sl=(ih*s-h)/2;k.dy=sl>0?.35*sl/h:0;} // תמונה גבוהה: הפנים בדרך כלל למעלה
async function add(files){const fs=[...files],room=GRP_MAX-kids().length;if(!fs.length||busy)return;if(room<=0){toast('אפשר עד '+GRP_MAX+' ילדים');return;}
  busy=true;let ok=0,bad=0;const from=kids().length;
  try{for(const f of fs.slice(0,room)){toastStay('טוען תמונה '+(ok+bad+1)+' מתוך '+Math.min(fs.length,room)+'…');
      try{const r=await withTimeout(readOneImage(f,SIDE),45000,'timeout'),g=await withTimeout(shrink(r),30000,'timeout'),k={src:phId(g),name:fromName(f.name),z:1,dx:0,dy:0};place(k,g);SB.grp.images.push(g);kids().push(k);ok++;}catch(e){console.warn('kid photo',f.name,e);bad++;}}}
  finally{busy=false;toastDone();}
  if(ok&&!from)GRP_I=0;changed();if(!win)return;paint();
  if(bad)toast('לא נפתחו '+bad+' תמונות');else if(fs.length>room)toast('אפשר עד '+GRP_MAX+' ילדים');
  const n=win.querySelector('.gkc input[data-i="'+from+'"]');if(ok&&n)n.scrollIntoView({block:'center'});}
function changed(){sgEnsure();rerender();}
function remove(i){const k=kids()[i],f=grpImg(k);kids().splice(i,1);SB.grp.images=SB.grp.images.filter(x=>x!==f);clearTimeout(undoT);undo={k,f,i};undoT=setTimeout(()=>{undo=null;const u=win&&win.querySelector('.gkundo');if(u)u.remove();},10000);GRP_I=Math.max(0,Math.min(GRP_I,kids().length-1));changed();paint();const b=win.querySelector('.gkundo button');if(b)b.focus({preventScroll:true});}
function back(){const u=undo;if(!u)return;clearTimeout(undoT);undo=null;kids().splice(u.i,0,u.k);if(u.f)SB.grp.images.push(u.f);changed();paint();}

// ── פנים: הפרצוף הגדול בתמונה נכנס לאמצע החלון. רץ במכשיר (js/ai-image.js)
async function faces(){if(busy||!kids().length)return;const L=grpLayer();if(!L)return;busy=true;let n=0,i=0;const[w,h]=sgSize(L);
  try{toastStay('מכין את הכלי…');await loadAI();
    for(const k of kids()){i++;const f=grpImg(k);if(!f)continue;toastStay('מסדר פנים '+i+' מתוך '+kids().length+'…');
      const F=await withTimeout(AIImage.detectFaces(f.img),120000,'timeout');if(!F.length)continue;const b=F.reduce((a,c)=>c.w*c.h>a.w*a.h?c:a),iw=natW(f.img),ih=natH(f.img),s=Math.max(w/iw,h/ih);
      k.z=Math.max(1,Math.min(4,.5*h/(b.h*s)));k.dx=-(b.x+b.w/2-iw/2)*s*k.z/w;k.dy=-(b.y+b.h*.45-ih/2)*s*k.z/h;n++;}
    toastDone();toast(n===kids().length?'✓ הפנים באמצע אצל כולם':'✓ סידרתי '+n+' מתוך '+kids().length+'. את השאר גוררים ביד');}
  catch(e){console.error(e);toastDone();toast('לא הצלחתי לסדר פנים. אפשר לגרור ביד');}
  finally{busy=false;changed();redraw();}}

// ── ציור
function draw(c,i){const it=subItem(),W=c.width,H=Math.round(W*it.h/it.w);if(c.height!==H)c.height=H;const x=c.getContext('2d'),k=W/it.w;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);x.scale(k,k);x.save();x.clip(sgPath(it));grpAt(i,()=>subArt(x,it));x.restore();}
function redraw(){if(!win)return;cancelAnimationFrame(raf);const L=[...win.querySelectorAll('canvas[data-i]')];let n=0;const step=()=>{for(let q=0;q<4&&n<L.length;q++,n++)draw(L[n],+L[n].dataset.i);if(n<L.length)raf=requestAnimationFrame(step);};step();}
function card(k,i){const c=el('canvas',{width:300,height:300,'data-i':i,role:'img','aria-label':'תצוגה '+(i+1)});let D=null,r=0;
  c.addEventListener('pointerdown',e=>{const L=grpLayer();if(!L)return;const R=c.getBoundingClientRect(),[w,h]=sgSize(L),s=R.width/subItem().w,f=grpImg(k);if(!f)return;const a=Math.max(w/natW(f.img),h/natH(f.img))*(k.z||1),mx=Math.max(0,(natW(f.img)*a/w-1)/2),my=Math.max(0,(natH(f.img)*a/h-1)/2),cl=(v,m)=>Math.max(-m,Math.min(m,v));
    D={x:e.clientX,y:e.clientY,dx:cl(k.dx||0,mx),dy:cl(k.dy||0,my),w:w*s,h:h*s,mx,my,cl};c.setPointerCapture(e.pointerId);});
  c.addEventListener('pointermove',e=>{if(!D)return;k.dx=D.cl(D.dx+(e.clientX-D.x)/D.w,D.mx);k.dy=D.cl(D.dy+(e.clientY-D.y)/D.h,D.my);if(!r)r=requestAnimationFrame(()=>{r=0;draw(c,i);});});
  const end=()=>{if(D){D=null;changed();}};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
  const zoom=f=>{const z=Math.max(1,Math.min(5,(k.z||1)*f)),q=z/(k.z||1);k.z=z;k.dx=(k.dx||0)*q;k.dy=(k.dy||0)*q;draw(c,i);changed();},B=(t,a,f)=>el('button',{type:'button',class:'btn ghost','aria-label':a+' '+(i+1),on:{click:f}},t);
  const inp=el('input',{type:'text',value:k.name||'',maxlength:30,placeholder:'שם '+(i+1),'aria-label':'שם של ילד '+(i+1),'data-i':i,enterkeyhint:'next',on:{input:e=>{k.name=e.target.value.trim();draw(c,i);changed();},keydown:e=>{if(e.key!=='Enter')return;const n=win.querySelector('.gkc input[data-i="'+(i+1)+'"]');if(n){n.focus();n.select();}else e.target.blur();}}});
  return el('div',{class:'gkc'},c,inp,el('div',{class:'gkr'},B('−','להקטין תמונה',()=>zoom(1/1.15)),B('+','להגדיל תמונה',()=>zoom(1.15)),B('🗑','למחוק ילד',()=>remove(i))));}

let listOpen=false;
function names(){const t=el('textarea',{rows:5,'aria-label':'שמות, שם אחד בכל שורה',placeholder:'נועה\nאיתי\nתמר'});
  return el('div',{},el('p',{class:'hint'},'שם אחד בכל שורה, לפי הסדר של התמונות.'),t,el('button',{type:'button',class:'btn gold',on:{click:()=>{const N=lines(t.value);if(!N.length){t.focus();return;}
    kids().forEach((k,i)=>{if(N[i])k.name=N[i].slice(0,30);});listOpen=false;changed();paint();const d=N.length-kids().length;toast(!d?'✓ השמות נכנסו':d>0?'יש '+N.length+' שמות אבל רק '+kids().length+' תמונות':'חסרים עוד '+(-d)+' שמות');}}},'✓ לשים את השמות'));}
function paint(){if(!win)return;const old=win.querySelector('.obody'),top=old?old.scrollTop:0,n=kids().length;win.replaceChildren();
  const inp=el('input',{type:'file',accept:'image/*',multiple:'',hidden:'','aria-label':'בחירת תמונות של הילדים',on:{change:async e=>{const f=[...e.target.files];e.target.value='';await add(f);}}});
  const body=el('div',{class:'obody'},
    el('p',{},n?'כותבים שם מתחת לכל תמונה. גוררים תמונה כדי להזיז.':'בוחרים את כל התמונות ביחד. תמונה אחת לכל ילד.'),
    el('button',{type:'button',class:'btn shbig '+(n?'ghost':'gold'),on:{click:()=>inp.click()}},n?'📷 להוסיף ילדים':'📷 לבחור תמונות'),inp,
    n?el('div',{class:'inline'},el('button',{type:'button',class:'btn ghost','aria-expanded':String(listOpen),on:{click:()=>{listOpen=!listOpen;paint();const t=win.querySelector('textarea');if(t)t.focus();}}},'📝 יש לי רשימת שמות'),el('button',{type:'button',class:'btn ghost',on:{click:faces}},'🙂 לסדר פנים AI')):null,
    n&&listOpen?names():null,
    undo?el('div',{class:'gkundo',role:'status'},el('span',{},'התמונה נמחקה'),el('button',{type:'button',class:'btn ghost',on:{click:back}},'↶ להחזיר')):null,
    n?el('div',{class:'gkgrid'},kids().map(card)):null,
    el('p',{class:'hint'},'🔒 התמונות נשארות במכשיר שלכם עד ששולחים הזמנה.'));
  win.append(el('div',{class:'fsheet'},el('div',{class:'fhead'},el('h2',{},'🎒 הילדים שלי'),el('span',{style:'flex:1'}),el('button',{type:'button','aria-label':'סגירה',on:{click:close}},'✕')),body,
    n?el('div',{class:'gkfoot'},el('b',{'aria-live':'polite'},unit(n)+(price()?' · '+price():'')),el('button',{type:'button',class:'btn gold',on:{click:close}},'✓ סיימתי')):null));
  win.querySelector('.obody').scrollTop=top;redraw();}
window.studioGroup={open};
})();
