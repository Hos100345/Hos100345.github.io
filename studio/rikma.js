/* S-352: 🧵 רקמה — המסך. נטען מתוך studio/index.html (rkReady, מנהל בלבד) וגם מ-rikma/page.js (הדפים rikma/dst לרוקמת ו-rikma/try ללקוח; שינוי כאן = להעלות ?v= בשני המקומות) ומשתמש בכלים שלו: el, sec, toast, readImages, download, rebuild.
   כל שינוי מריץ את המנוע מחדש ב-Worker, והתצוגה מצוירת מקובץ ה-DST עצמו. שום דבר לא נשלח לשרת. */
window.RikmaUI=(()=>{
'use strict';
const ENGINE=new URL('../rikma/digitize.js?v=5',document.currentScript.src).href; // הקובץ נטען גם מ-/rikma/dst/
const HOOP=[200,300],MAXCOL=10,MAXCM=30;
// הפונטים: אותו מאגר כמו בכל האתר (js/hebrew-fonts.js), בלי "אפקטים" — הם נרקמים כהרבה נקודות וחיתוכים (נבדק 29/12)
const LIB=(f,v)=>new URL('../js/'+f+'?v='+v,ENGINE).href, FCAT=[['friendly','ידידותי ועגול'],['daily','רגיל'],['display','כותרות'],['serif','קלאסי'],['hand','כתב יד']];
const DET=[[1,'כל הפרטים'],[5,'רגיל'],[14,'רק הגדולים']];
const R={mode:'pic',img:null,name:'',font:'Fredoka',fcat:'friendly',thick:0,cut:null,con:0,bri:0,sat:0,detail:0,wait:'',cm:18,colors:0,fabric:'towel',cloth:'#ece3d2',border:true,offHex:null,thr:{},tune:{con:0,bri:0,sat:0,warm:0},raw:false,kind:'',alts:{},style:{},order:null,base:1,pull:1,lineW:1,lines:1,simple:false,page:false,picked:false,look:0,crop:null,res:null,cv:null,busy:false,err:'',job:0};
document.head.append(el('style',{},'.rkp .btn{min-height:44px;min-width:44px;border:2px solid #0A2A5C}.rkp .btn.ghost{border-color:#7C8CA3}.rkp .btn[aria-pressed=true]{background:#0A2A5C;color:#fff}.rkp .rkgo{background:#0A2A5C;color:#fff}.rkp input[type=color]{width:52px;min-width:52px;height:44px;padding:2px;flex:none}.rkp input[type=text],.rkp input[type=number]{min-height:44px;min-width:0;flex:1;border:1px solid #6B7A90;border-radius:8px;padding:6px 10px;font:inherit}.rkp input[type=text]{width:0}.rkp input[type=number]{flex:none}.rkp input[type=file]{min-height:44px;max-width:100%}.rkp .rkrow{display:flex;gap:8px;align-items:center;margin:6px 0}.rkp .rkrow .btn{flex:none;padding:8px 10px;white-space:nowrap}.rkp p.hint{margin:6px 0}.rkp .rkrow>.hint:nth-child(2){flex:1}.rkp .rkstep{display:flex;gap:8px;align-items:center;margin:6px 0}.rkp .rkstep span{flex:1}.rkp .rkstep output{min-width:52px;text-align:center;font-weight:700}.rkp .rkfonts{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;margin:10px 0}.rkp .rkfonts .btn{display:grid;gap:2px;justify-items:center;padding:8px 4px;overflow:hidden}.rkp .rkfonts span{font-size:1.5rem;line-height:1.3;white-space:nowrap}.rkp .rkfonts small{font-weight:400;font-size:.82rem}.rkp .rkpics{display:grid;gap:8px;border-top:1px solid #CFE4F4;padding-top:10px}.rkp h3{margin:0;font-size:1.05rem;color:#0A2A5C}.rkp .rklb{font-weight:700;margin-top:4px}.rkp .rker canvas{max-height:none!important;width:100%;touch-action:none;cursor:crosshair}.rkp .rkth canvas{display:block;max-width:100%;max-height:170px;border-radius:8px;background:repeating-conic-gradient(#fff 0 25%,#E1E7EE 0 50%) 0 0/16px 16px}.rkp .rkpick{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px}.rkp .rkpick .btn{display:grid;align-content:start;gap:4px;padding:5px;justify-items:center;font-size:.95rem;line-height:1.25}.rkp .rkpick canvas,.rkp .rkpick i{width:100%;aspect-ratio:1;object-fit:contain;border-radius:7px;background:#ece3d2;display:grid;place-items:center;font-style:normal;color:#4A4233;font-weight:500}.rkp .rkpick small{font-weight:400;font-size:.82rem}.rkp input[type=checkbox]{width:24px;height:24px}.rkp select{min-height:44px;font:inherit;border:1px solid #6B7A90;border-radius:8px;padding:6px 8px;background:#fff;color:inherit;flex:1;min-width:0}.rkp .rkfold{border:1px solid #CFE4F4;border-radius:10px;margin:0 0 6px}.rkp .rkfold summary{min-height:44px;padding:9px 12px;cursor:pointer;font:600 1rem/1.5 inherit;color:#0A2A5C}.rkp .rkfold>div{padding:0 12px 10px;display:grid;gap:8px}.rkp .rkfold label{display:flex;gap:8px;align-items:center}.rkp .rkfold label span{width:84px;flex:none}.rkp .rkbig{grid-template-columns:repeat(3,minmax(0,1fr))}.rkp .rkbig .btn{font-size:1rem}'));
let W=null,tmr=0,ac=null,painted={},libP={};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const nameOf=x=>{const[r,g,b]=rgb(x).map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,c=M-m;if(c<.1)return l>.88?'לבן':l<.16?'שחור':l>.6?'אפור בהיר':l<.35?'אפור כהה':'אפור';if(l<.09)return'שחור';
  const h=60*(M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4),t=c/(1-Math.abs(2*l-1));if(l>.87&&h>20&&h<75)return'שמנת';
  if((h<14||h>=345)&&t<.38)return l>.5?'ורוד עתיק':'חום';if(h<14||h>=345)return l<.25?'בורדו':l>.68?'ורוד':'אדום';if(h<42)return l<.42||l<.48&&t<.75||t<.45&&l<.6?(l>.36?'חום בהיר':'חום'):l>.7?'גוון עור':'כתום';if(h<68)return l<.36?'זית':t<.6&&l<.6?'זהב':'צהוב';if(h<165)return l<.24?'ירוק כהה':l>.55?'ירוק בהיר':'ירוק';if(h<190)return'טורקיז';if(h<255)return l<.24?'כחול כהה':l>.6?'תכלת':'כחול';if(h<290)return'סגול';return'ורוד';};
// משחק עם הרקמה עצמה: משנה רק את צבעי החוטים, לא את התפרים. חוט שנבחר ביד (R.thr) לא זז
const LOOK=[['חזק וחי',1,0,2,0],['רך ועדין',-2,2,-2,0],['חם',0,0,1,3],['קר',0,0,0,-3],['ישן',0,1,-3,3],['שחור לבן',1,0,-5,0]]; // שם, ניגודיות, תאורה, חוזק צבע, חם/קר
const tuned=h=>{const t=R.tune;if(R.mode!=='pic'||!(t.con||t.bri||t.sat||t.warm))return h;const c=rgb(h),g=.299*c[0]+.587*c[1]+.114*c[2],s=t.sat<0?1+t.sat*.2:1+t.sat*.28,k=1+t.con*(t.con<0?.12:.16),w=t.warm*9;
  return'#'+c.map((v,q)=>Math.max(0,Math.min(255,Math.round((g+(v-g)*s+[w,w*.25,-w][q]-128)*k+128+t.bri*15))).toString(16).padStart(2,'0')).join('');};
const thread=h=>{if(R.thr[h])return R.thr[h];const x=tuned(h);return{hex:x,name:nameOf(x)};};
const played=()=>Object.values(R.tune).some(Boolean)||Object.keys(R.thr).length>0;
const same=()=>{const a=hexes().map(rgb);return a.some((p,i)=>a.some((q,j)=>j>i&&Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<16));};
const minutes=r=>Math.max(1,Math.round(r.d.stitches/650+r.trims*.1+r.used.length*.5));

function lib(g,file,v){if(window[g])return Promise.resolve();return libP[g]||(libP[g]=withTimeout(new Promise((ok,no)=>{const e=document.createElement('script');e.src=LIB(file,v);e.onload=ok;e.onerror=()=>no(new Error('load'));document.head.append(e);}),20000,'load').catch(e=>{delete libP[g];throw e;}));}
// התמונה אחרי הסרת רקע ← ציור שמן ← בהירות/ניגודיות/צבע. עד 1400 פיקסל: יותר מזה המנוע לא רואה
// ציור השמן נעשה לבד, ולא מוזכר ללקוח (הושעיה 29/12). לוגו ואיור שטוח נשארים כמו שהם: שמן מטשטש שם אותיות קטנות
async function picture(){const src=R.cut||R.img,key=R.cut?'c':'o';let c=painted[key];
  if(!c){const k=Math.min(1,1400/Math.max(natW(src),natH(src)));c=document.createElement('canvas');c.width=Math.max(1,Math.round(natW(src)*k));c.height=Math.max(1,Math.round(natH(src)*k));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,c.width,c.height);
    const flat=isFlat(c),was=painted;R.auto=flat?1:5;if(!R.detail)R.detail=R.auto;let ok=true;
    if(!flat){const f=await faces(src);if(f.length)c=evenSkin(c,f.map(b=>['x','y','w','h'].map(q=>b[q]*c.width/natW(src))));}
    if(!flat)try{await lib('PaintStyles','paint-styles.js',1);c=(await withTimeout(PaintStyles.render(c,{style:'oil_painting',strength:.6,size:900}),90000,'time')).canvas;}catch(e){console.warn('rikma',e);ok=false;} // בלי הציור עדיין יש רקמה
    if(ok&&was===painted)painted[key]=c;}
  return adjust(c);}
// פנים: מוצאים אותן במכשיר (YuNet, אותו כלי כמו בעריכת תמונה), ומיישרים את האור על העור. בלי זה צד מואר יוצא בחוט אחר, והפנים נחתכות לשניים
// לא נטען או לאט? ממשיכים בלי
async function faces(src){if(!painted.faces){const was=painted;let f=[];try{await lib('AIImage','ai-image.js',3);f=(await withTimeout(AIImage.detectFaces(src),15000,'faces')).slice(0,12);if(!ac)AIImage.cancelAll();}catch(e){console.warn('rikma faces',e);}if(was!==painted)return f;painted.faces=f;}return painted.faces;}
function evenSkin(c,fs){const x=c.getContext('2d',{willReadFrequently:true}),W=c.width,H=c.height,im=x.getImageData(0,0,W,H),d=im.data,S=(v,a,b)=>{v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v);};
  const ycc=i=>{const r=d[i],g=d[i+1],b=d[i+2],y=.299*r+.587*g+.114*b;return[y,(b-y)*.564,(r-y)*.713];},mid=a=>a.sort((p,q)=>p-q)[a.length>>1];
  for(const[X,Y,w,h]of fs){const cx=X+w/2,cy=Y+h/2,A=w*.56,B=h*.56,P=[[],[],[]];
    for(let y=Math.max(0,cy-B*.6|0);y<Math.min(H,cy+B*.6);y+=2)for(let q=Math.max(0,cx-A*.6|0);q<Math.min(W,cx+A*.6);q+=2){const v=ycc((y*W+q)*4);for(let k=0;k<3;k++)P[k].push(v[k]);}
    if(P[0].length<20)continue;const m=P.map(mid);if(m[2]<2)continue; // תמונה בשחור לבן: אין גוון עור ליישר
    for(let y=Math.max(0,cy-B|0);y<Math.min(H,cy+B);y++)for(let q=Math.max(0,cx-A|0);q<Math.min(W,cx+A);q++){const e=Math.hypot((q-cx)/A,(y-cy)/B);if(e>=1)continue;const i=(y*W+q)*4;if(d[i+3]<128)continue;const v=ycc(i);
      let t=S(1-e,0,.18)*S(v[0],m[0]-62,m[0]-28)*(1-S(v[2]-m[2],8,17)); // תווים כהים ושפתיים נשארים
      if(v[0]>m[0]+12&&v[2]<m[2]*.35&&y>cy+B*.15&&Math.abs(q-cx)<A*.6)t=0; // שיניים
      if(!t)continue;const Yn=v[0]+(m[0]-v[0])*.78*t,b=v[1]+(m[1]-v[1])*.75*t,r=v[2]+(m[2]-v[2])*.75*t,R1=Yn+r/.713,B1=Yn+b/.564;d[i]=R1;d[i+2]=B1;d[i+1]=(Yn-.299*R1-.114*B1)/.587;}}
  const o=document.createElement('canvas');o.width=W;o.height=H;o.getContext('2d').putImageData(im,0,0);return o;}
function isFlat(c){const k=Math.min(1,500/Math.max(c.width,c.height)),w=Math.max(2,Math.round(c.width*k)),h=Math.max(2,Math.round(c.height*k)),o=document.createElement('canvas');o.width=w;o.height=h;const x=o.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0,w,h);const d=x.getImageData(0,0,w,h).data;let n=0,t=0;
  for(let y=0;y<h-1;y++)for(let q=0;q<w-1;q++){const i=(y*w+q)*4,a=i+4,b=i+w*4;if(d[i+3]<250||d[a+3]<250||d[b+3]<250)continue;t++;let m=0;for(let z=0;z<3;z++)m=Math.max(m,Math.abs(d[i+z]-d[a+z]),Math.abs(d[i+z]-d[b+z]));if(m<=2)n++;}
  return t>0&&n/t>.62;}
function adjust(c){if(!R.con&&!R.bri&&!R.sat)return c;const o=document.createElement('canvas');o.width=c.width;o.height=c.height;const x=o.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0);const im=x.getImageData(0,0,o.width,o.height),d=im.data,k=R.con<0?1+R.con*.12:1+R.con*.22,b=R.bri*14,s=R.sat<0?1+R.sat*.2:1+R.sat*.25;
  for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];for(let q=0;q<3;q++)d[i+q]=((g+(d[i+q]-g)*s)-128)*k+128+b;}x.putImageData(im,0,0);return o;}
async function cutBg(mode){if(ac){ac.abort();return;}const my=ac=new AbortController(),img=R.img;R.err='';R.wait='מוריד את הכלי. בפעם הראשונה זה לוקח קצת זמן.';rebuild();
  const say=t=>{R.wait=t;const e=document.getElementById('rkwait');if(e)e.textContent=t;};let bad='';
  try{await lib('AIImage','ai-image.js',3);const o=await AIImage.removeBg(img,{mode,signal:my.signal,onProgress:p=>say(p.phase==='download'?'מוריד את הכלי: '+Math.min(99,Math.round(p.loaded/p.total*100))+'%':'מסיר את הרקע…')});if(R.img!==img)return;let c=o.canvas;if(R.erased&&R.cut){const n=document.createElement('canvas');n.width=c.width;n.height=c.height;const x=n.getContext('2d');x.drawImage(c,0,0);x.globalCompositeOperation='destination-in';x.drawImage(R.cut,0,0,n.width,n.height);c=n;}R.cut=c;painted={};fresh();}
  catch(e){if(e.name!=='AbortError'){console.warn('rikma',e);bad='הרקע לא הוסר. בדקו את האינטרנט ונסו שוב.';}}
  finally{if(ac===my){ac=null;R.wait='';if(bad)R.err=bad;rebuild();}}
  if(R.cut&&!bad&&R.img===img&&!my.signal.aborted)make();}
// מחק: מעבירים אצבע על התמונה. עובדים על עותק, ובסוף הוא מחליף את התמונה
let er=null;
function eraser(){R.job++;R.busy=false;er=brush(R.cut||R.img,'התמונה. מעבירים אצבע או עכבר כדי למחוק');rebuild();}
function brush(src,label){const k=Math.min(1,1400/Math.max(natW(src),natH(src))),c=document.createElement('canvas');c.width=Math.round(natW(src)*k);c.height=Math.round(natH(src)*k);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,0,0,c.width,c.height);
  c.setAttribute('role','img');c.setAttribute('aria-label',label);const E={c,size:2,undo:[],last:null};
  const at=e=>{const b=c.getBoundingClientRect();return[(e.clientX-b.left)*c.width/b.width,(e.clientY-b.top)*c.height/b.height,c.width/b.width];};
  const rub=e=>{const p=at(e),l=E.last||p;x.save();x.globalCompositeOperation=E.add?'source-over':'destination-out';x.strokeStyle='#d0021b';x.lineCap=x.lineJoin='round';x.lineWidth=E.add?3.5*c.width/720:[10,24,52][E.size-1]*p[2];x.beginPath();x.moveTo(l[0],l[1]);x.lineTo(p[0]+.01,p[1]);x.stroke();x.restore();E.last=p;};
  c.addEventListener('pointerdown',e=>{if(E.last)return;e.preventDefault();E.undo.push(x.getImageData(0,0,c.width,c.height));if(E.undo.length>6)E.undo.shift();try{c.setPointerCapture(e.pointerId);}catch(_){}E.id=e.pointerId;rub(e);});
  c.addEventListener('pointermove',e=>{if(E.last&&e.pointerId===E.id)rub(e);});for(const t of['pointerup','pointercancel'])c.addEventListener(t,e=>{if(e.pointerId===E.id)E.last=null;});
  E.back=()=>{const i=E.undo.pop();if(i)x.putImageData(i,0,0);else toast('אין מה לבטל');};return E;}
// לתקן את הקווים ביד: מוסיפים קו או מוחקים, מעל התמונה
async function lineEdit(){if(R.fixing)return;R.fixing=true;R.job++;R.busy=false;R.err='';rebuild();try{const L=await sketch(),E=brush(L,'הקווים של הרקמה, מעל התמונה. מעבירים אצבע או עכבר');E.line=true;E.add=true;er=E;}catch(e){console.warn('rikma',e);R.err='הקווים לא נטענו. נסו שוב.';}finally{R.fixing=false;rebuild();if(!er&&R.res)extras(R.job);}}
function lineBox(B,title){const c=er.c,b=R.cut||R.img,bg=document.createElement('canvas');bg.width=c.width;bg.height=c.height;const x=bg.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,bg.width,bg.height);x.globalAlpha=.45;x.drawImage(b,0,0,bg.width,bg.height);
  c.style.backgroundImage=`url(${er.bg||(er.bg=bg.toDataURL('image/jpeg',.8))})`;c.style.backgroundSize='100% 100%';
  return sec(title,true,el('p',{class:'hint'},er.add?'מציירים קו עם האצבע. קו חדש הוא אדום כאן, וברקמה הוא בצבע של שאר הקווים.':'מעבירים אצבע על קו שלא רוצים.'),el('div',{class:'rkth rker'},c),
    el('div',{class:'inline',role:'group','aria-label':'מה לעשות'},B('✏️ להוסיף קו',()=>{er.add=true;rebuild();},!!er.add),B('🧽 למחוק קו',()=>{er.add=false;rebuild();},!er.add)),
    el('div',{class:'inline'},B('✓ סיימתי',()=>{const c=er.c,did=er.undo.length;er=null;if(!did){rebuild();extras(R.job);return;}c.removeAttribute('style');painted[lineKey()]=c;R.drawn=true;R.crop=null;if(!KIND[R.kind][1].line)R.kind='pencil';make();}),B('↩ בטל',()=>er.back(),false),B('לצאת בלי לשנות',()=>{er=null;rebuild();extras(R.job);},false)));}
// כמה קווים, ותיקון ביד. מוצג ללקוח וגם לרוקמת
function linesBox(B,title){if(er&&er.line)return lineBox(B,title);
  return sec(title,true,el('div',{class:'inline',role:'group','aria-label':'כמה קווים'},[[0,'מעט קווים'],[1,'רגיל'],[2,'הרבה קווים']].map(([v,t])=>B(t,()=>{if(R.lines===v)return;if(R.drawn)toast('הקווים שתוקנו ביד התחלפו בחדשים');R.lines=v;R.drawn=false;delete painted.cline;delete painted.oline;make();},R.lines===v))),
    el('div',{class:'inline'},B(R.fixing?'רגע…':'✏️ להוסיף או למחוק קו ביד',lineEdit,false)));}
const fresh=()=>{R.drawn=false;R.crop=R.offHex=null;}; // תמונה השתנתה: מחפשים מחדש מה הבד ואיפה הקצה
// רווחים שייסגרו על הבד: מרחיבים את האותיות קצת ובודקים אם חלקים נדבקו או חורים נעלמו
function tight(g){const q=Math.max(1,Math.round(.25/g.mm)),w=Math.ceil(g.w/q),h=Math.ceil(g.h/q),m=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(g.rgba[(Math.min(g.h-1,y*q)*g.w+Math.min(g.w-1,x*q))*4+3]>127)m[y*w+x]=1;
  const count=(M,v)=>{const s=new Uint8Array(w*h);let n=0;for(let a=0;a<M.length;a++){if(M[a]!==v||s[a])continue;let c=0;const st=[a];s[a]=1;while(st.length){const i=st.pop(),x=i%w;c++;for(const j of[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<M.length&&M[j]===v&&!s[j]){s[j]=1;st.push(j);}}if(c>3)n++;}return n;};
  const D=Uint8Array.from(m,(v,i)=>v||(i%w&&m[i-1])||(i%w<w-1&&m[i+1])||m[i-w]||m[i+w]?1:0);return count(D,1)<count(m,1)||count(D,0)<count(m,0);}

async function raster(crop,line){ // → {rgba,w,h,mm} ברוחב המבוקש
  const mmW=R.cm*10,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let w,h,mm;
  if(R.mode==='name'){
    await lib('HebrewFonts','hebrew-fonts.js',1).catch(()=>{throw new Error('font');});await withTimeout(HebrewFonts.load(R.font),12000,'font').catch(()=>{throw new Error('font');});
    const f=R.font,wt=HebrewFonts.hasBold(f)?700:400,t=R.name.trim().split('\n').map(s=>s.trim()).filter(Boolean),font=s=>`${wt} ${s}px "${f}"`,tk=R.thick*.3; // tk = עיבוי במ"מ לכל צד
    await withTimeout(document.fonts.load(font(100),t.join('')),12000,'font');
    x.font=font(100);x.direction='rtl';const ms=t.map(s=>x.measureText(s)),tw=Math.max(...ms.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight)),A=Math.max(...ms.map(m=>m.actualBoundingBoxAscent)),D=Math.max(...ms.map(m=>m.actualBoundingBoxDescent)),lh=(A+D)*1.25,th=A+D+lh*(t.length-1);
    mm=Math.max(.1,Math.max(mmW,mmW*th/tw)/1400);const k=Math.max(5,mmW-2*tk)/mm/tw,p=8+Math.ceil(tk/mm);w=Math.round(tw*k)+2*p;h=Math.round(th*k)+2*p;c.width=w;c.height=h;
    x.font=font(100*k);x.direction='rtl';x.textAlign='left';x.fillStyle=x.strokeStyle='#1666c0';x.lineJoin=x.lineCap='round';x.lineWidth=2*tk/mm;t.forEach((s,i)=>{const m=ms[i],lw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;const X=p+(tw-lw)/2*k+textLeft(x,s),Y=p+(A+lh*i)*k;x.fillText(s,X,Y);if(tk)x.strokeText(s,X,Y);});
  }else{
    const pic=await picture(),iw=pic.width,ih=pic.height,q=crop||[0,0,1,1],sw=(q[2]-q[0])*iw,sh=(q[3]-q[1])*ih,mmR=mmW/(crop?crop[4]:1);
    mm=Math.max(.1,Math.max(mmR,mmR*sh/sw)/(crop?1400:450));w=Math.round(mmR/mm);h=Math.max(20,Math.round(w*sh/sw));c.width=w;c.height=h;x.imageSmoothingQuality='high';x.drawImage(pic,q[0]*iw,q[1]*ih,sw,sh,0,0,w,h);}
  const o={rgba:x.getImageData(0,0,w,h).data,w,h,mm};
  if(line&&R.mode==='pic'){const L=await sketch(),q=crop||[0,0,1,1];x.clearRect(0,0,w,h);x.drawImage(L,q[0]*L.width,q[1]*L.height,(q[2]-q[0])*L.width,(q[3]-q[1])*L.height,0,0,w,h);const d=x.getImageData(0,0,w,h).data,m=o.line=new Uint8Array(w*h);for(let i=0;i<m.length;i++)m[i]=d[i*4+3]>127?(d[i*4]>90?2:1):0;}
  return o;
}
// ציור הקווים: נעשה ב-Worker (sketch במנוע) מהתמונה עצמה, לפני ציור השמן. הקו = אלפא. קו שנוסף ביד = אדום, ונשאר תמיד
const lineKey=()=>(R.cut?'c':'o')+'line';
async function sketch(){const key=lineKey();if(painted[key])return painted[key];await picture();const src=R.cut||R.img,was=painted,k=720/Math.max(natW(src),natH(src)),w=Math.max(8,Math.round(natW(src)*k)),h=Math.max(8,Math.round(natH(src)*k)),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(src,0,0,w,h);const g=x.getImageData(0,0,w,h),a=(await engine({sketch:true,level:R.lines,rgba:g.data,w,h})).alpha,im=x.createImageData(w,h);for(let i=0;i<a.length;i++)im.data[i*4+3]=a[i];x.putImageData(im,0,0);if(was===painted)painted[key]=c;return c;}
const textLeft=(x,s)=>x.measureText(s).actualBoundingBoxLeft; // הטקסט מתחיל בדיוק בקצה
function engine(msg){return new Promise((ok,no)=>{if(W)W.terminate();W=new Worker(ENGINE);const w=W,t=setTimeout(()=>{w.terminate();if(W===w)W=null;no(new Error('time'));},90000);
  const end=()=>{clearTimeout(t);w.terminate();if(W===w)W=null;};
  w.onmessage=e=>{end();if(e.data.error){if(e.data.detail)console.warn('rikma',e.data.detail);no(new Error(e.data.error));}else ok(e.data);};w.onerror=e=>{end();no(new Error('load'));};
  w.postMessage(msg,msg.line?[msg.rgba.buffer,msg.line.buffer]:[msg.rgba.buffer]);});}
const ready=()=>R.mode==='pic'?!!R.img:!!R.name.trim();
function later(){clearTimeout(tmr);tmr=setTimeout(make,450);}
// שלוש דרכים להפוך את אותה תמונה לתפרים. הנוכחית מוכנה ראשונה, והאחרות ברקע
const KIND={pencil:['עם קו עיפרון',{colors:0,line:'pencil'}],black:['עם קו שחור',{colors:0,line:'black'}],main:['כמו בתמונה',{colors:0}],only:['רק קווים',{colors:0,line:'black',only:true}],few:['מעט חוטים',{colors:4,detail:14}],full:['גם הרקע רקום',{colors:0,offHex:[]}]};
async function compute(P,id){let r;
  for(let turn=0;turn<3;turn++){const g=await raster(P.crop,P.line);if(id!==R.job)return null;const mmW=g.w*g.mm,mmH=g.h*g.mm,name=R.mode==='name',close=name&&tight(g);
    r=await engine({...g,lineKind:P.line,lineHex:P.line==='pencil'&&R.auto!==1&&!P.only?'#6a564a':undefined,only:P.only,id,colors:name?1:P.colors,fabric:R.fabric,border:R.border,offHex:name?[]:P.offHex,text:name,photo:!name&&R.auto!==1,detail:P.detail||R.detail||5,styles:R.style,order:R.order,base:R.base,pull:R.pull,lineW:R.lineW});if(id!==R.job)return null;r.tight=close;
    if(name)break;
    if(P.crop){const real=(r.box[2]-r.box[0])/(R.cm*10);if(Math.abs(real-1)<.015)break;P.crop[4]*=real;continue;}
    // הרוחב שביקשו הוא של הרקמה, לא של התמונה עם השוליים: חותכים את השוליים ומריצים שוב
    const b=r.box,fw=(b[2]-b[0])/mmW;P.offHex=r.off.map(i=>r.pal[i].hex);const px=mmW*.02,a=[Math.max(0,(b[0]-px)/mmW),Math.max(0,(b[1]-px)/mmH),Math.min(1,(b[2]+px)/mmW),Math.min(1,(b[3]+px)/mmH)];P.crop=[...a,fw/(a[2]-a[0])];}
  r.d=DST.parse(r.file);return r;}
// ללקוח: שלוש גרסאות בלבד. אם אחת לא הצליחה, הבאה בתור נכנסת במקומה
const TRIO=()=>(R.auto===1?['main','pencil','black','few']:['pencil','black','only','few','main']).filter(k=>k===R.kind||!R.alts[k]||R.alts[k].r).slice(0,3);
const kinds=()=>R.simple?TRIO():Object.keys(KIND).filter(k=>k==='only'?R.auto!==1||R.kind==='only':k!=='full'||R.kind==='full'||R.alts.full||R.res&&R.res.off.length);
async function extras(id){await new Promise(ok=>setTimeout(ok,900));
  for(;;){if(id!==R.job)return;const k=kinds().find(k=>k!==R.kind&&!R.alts[k]);if(!k)return;const same=k!=='full'&&R.kind!=='full',P={detail:0,offHex:same?R.offHex:null,crop:same&&R.crop?[...R.crop]:null,...KIND[k][1]};let r;try{r=await compute(P,id);if(!r)return;}catch(e){r=null;}
    if(id!==R.job)return;if(k!==R.kind)R.alts[k]={r,P};rebuild();}}
function choose(k){if(k!==R.kind){const a=R.alts[k];if(!a||!a.r)return;R.alts[R.kind]={r:R.res,P:{...KIND[R.kind][1],colors:R.colors,offHex:R.offHex,detail:R.detail,crop:R.crop}};R.kind=k;R.res=a.r;R.colors=a.P.colors;R.offHex=a.P.offHex;R.crop=a.P.crop;R.detail=a.P.detail||(R.auto||R.detail);}
  R.tune={con:0,bri:0,sat:0,warm:0};R.raw=false;paint();rebuild();}
async function make(){
  clearTimeout(tmr);const id=++R.job;R.err='';if(!ready()){R.res=R.cv=null;R.busy=false;rebuild();return;}
  R.busy=true;rebuild();
  try{R.alts={};if(R.mode==='pic'&&!R.kind){await picture();if(id!==R.job)return;R.kind=R.auto===1?'main':'pencil';}const P={...KIND[R.mode==='pic'?R.kind:'main'][1],crop:R.crop&&[...R.crop],offHex:R.offHex,colors:R.colors,detail:R.detail},r=await compute(P,id);if(!r)return;
    R.crop=P.crop;R.offHex=P.offHex;R.res=r;paint();if(R.mode==='pic')extras(id);
  }catch(e){if(id!==R.job)return;console.warn('rikma',e);R.res=R.cv=null;R.err=e.message==='empty'?'לא נשאר מה לרקום. נסו תמונה אחרת, או סמנו יותר צבעים.':e.message==='font'||e.message==='load'?'לא נטען. בדקו את האינטרנט ונסו שוב.':'לא הצליח עם התמונה הזאת. נסו תמונה פשוטה יותר או רקמה קטנה יותר.';}
  finally{if(id===R.job){R.busy=false;rebuild();}}
}
const hexes=()=>R.res.used.map(k=>thread(R.res.pal[k].hex).hex);
function paint(){const c=document.createElement('canvas');DST.draw(c,R.res.d,R.raw?R.res.used.map(k=>R.res.pal[k].hex):hexes(),1500,R.cloth);R.cv=c;}
// תמונות קטנות של הרקמה, מצוירות אחת אחרי השנייה כדי שהמסך לא ייתקע
const small=new WeakMap();let queue=[],busyT=0;
function thumb(r,tune,thr=R.thr,slot=0){ // slot: אותה תמונה בשני מקומות במסך צריכה שני קנבסים
  let m=small.get(r);if(!m)small.set(r,m={});const key=JSON.stringify([tune,thr,R.cloth,slot]);if(!m[key]){const c=m[key]=document.createElement('canvas');c.width=c.height=2;c.setAttribute('aria-hidden','true');
    const t0=tune,h0=thr;queue.push(()=>{if(R.res!==r&&!Object.values(R.alts).some(a=>a.r===r))return;const keep=R.tune,kt=R.thr;R.tune=t0;R.thr=h0;try{DST.draw(c,r.d,r.used.map(k=>thread(r.pal[k].hex).hex),260,R.cloth);}finally{R.tune=keep;R.thr=kt;}});
    if(!busyT){const run=()=>{const f=queue.shift();if(!f){busyT=0;return;}f();busyT=setTimeout(run,15);};busyT=setTimeout(run,30);}}
  return m[key];}
function warns(r){const o=[],a=Math.min(r.d.w,r.d.h),b=Math.max(r.d.w,r.d.h);
  if(a>HOOP[0]||b>HOOP[1])o.push('הרקמה גדולה מהחישוק (20 על 30 ס״מ). הקטינו אותה.');
  if(r.used.length>MAXCOL)o.push('יש יותר מ-10 צבעים. הורידו צבעים.');
  if(r.lost>.025)o.push('חלק מהפרטים דקים מדי לחוט ונעלמו. אפשר להגדיל את הרקמה.');
  if(r.tight)o.push('הרווחים בין חלקי האותיות קטנים, והם עלולים להיסגר על הבד. אפשר להגדיל, או לבחור פונט אחר.');if(R.mode==='pic'&&r.trims>160)o.push('יש הרבה נקודות קטנות, והמכונה תחתוך הרבה פעמים. כדאי לבחור "רק הגדולים" או להסיר רקע.');if(minutes(r)>60)o.push('זו עבודה ארוכה במכונה. רקמה קטנה יותר, או צבע שנשאר בד, יקצרו אותה.');return o;}
function save(){if(!R.res){toast(R.busy?'רגע, עוד מכין…':'קודם שמים תמונה או כותבים שם');return;}
  const f=(R.mode==='name'?'name':'picture')+'-'+Math.round(R.res.d.w/10)+'cm-'+new Date().toTimeString().slice(0,5).replace(':','')+'.dst';download(new Blob([R.res.file],{type:'application/octet-stream'}),f);toast('✓ הקובץ ירד: '+f);}
function savePic(){if(!R.cv)return;R.cv.toBlob(b=>b?download(b,'rikma.jpg'):toast('לא הצליח'),'image/jpeg',.92);}

// S-356: סוגי תפר, כיוון וצפיפות לכל חוט (הרוקמת)
const TYPES=[['','מילוי רגיל'],['satin','סאטן, מבריק'],['contour','לפי הצורה'],['circle','עיגולים'],['cross','איקסים'],['meander','קו מתפתל'],['fade','מעבר בין שני צבעים'],['plaid','משבצות, שני צבעים']],TWO=new Set(['fade','plaid']),FREE=new Set(['contour','circle','cross','meander']);
const ANG=[['','לבד'],['shape','לאורך הצורה'],[0,'שוכב ↔'],[90,'עומד ↕'],[135,'אלכסון ↗'],[45,'אלכסון ↘']],DENS=[['','רגיל'],[.8,'צפוף'],[1.3,'דליל'],[1.8,'דליל מאוד']],openF=new Set();
const other=h=>{const c=rgb(h),d=(c[0]*.3+c[1]*.59+c[2]*.11)>120;return'#'+c.map(v=>Math.round(d?v*.55:v+(255-v)*.55).toString(16).padStart(2,'0')).join('');}; // החוט השני: כהה או בהיר יותר. אפשר להחליף ברשימה
// ── הגרסה של הלקוח (rikma/try): תמונה ← 3 רקמות ← בוחרים ← עוד 2 דומות. בלי חוטים, דקות וקבצים ──
const NEAR=[[{con:0,bri:0,sat:0,warm:0},'','זו שבחרתם'],[{con:1,bri:0,sat:1,warm:0},'#7a4a2b','דומה 1'],[{con:-2,bri:2,sat:-2,warm:0},'#1f3d73','דומה 2']];
function near(i){const[t,c]=NEAR[i];if(R.kind!=='only')return[t,{}];return[NEAR[0][0],c?{[R.res.pal[R.res.used[0]].hex]:{hex:c,name:nameOf(c)}}:{}];}
const WA='972505918734'; // הוואטסאפ של עיצובישי, כמו בחנות. קישור לא יכול לצרף תמונה, לכן קודם שומרים ואז שולחים
const waText=()=>`שלום, הכנתי רקמה באתר.\nבחרתי: ${KIND[R.kind][0]}${R.look?', '+NEAR[R.look][2]:''}.\nמצורפות כאן שתי תמונות: הרקמה שבחרתי, והתמונה המקורית.`;
// בסטודיו בלבד: מצב לקוח (אותו מסך כמו rikma/try) או מצב מנהל
function modes(B){if(R.page)return null;const go=v=>{if(R.simple===v)return;R.simple=v;if(er)er=null;if(v&&R.mode==='name'){R.mode='pic';R.res=R.cv=null;R.job++;R.busy=false;if(R.img){make();return;}}rebuild();if(R.res&&!R.busy&&R.mode==='pic')extras(++R.job);};
  return el('div',{class:'inline',role:'group','aria-label':'איזה מצב',style:'margin-bottom:10px'},B('👤 מצב לקוח',()=>go(true),!!R.simple),B('🧵 מצב מנהל',()=>go(false),!R.simple));}
function simple(B,src,photo){const r=R.res,go=i=>{const[t,h]=near(i);R.look=i;R.tune={...t};R.thr={...h};paint();rebuild();};
  const tile=(name,pic,on,fn)=>el('button',{type:'button',class:on?'btn':'btn ghost','aria-pressed':String(on),disabled:fn?undefined:'',on:fn?{click:fn}:{}},pic,el('span',{},name));
  const box=(t,...k)=>el('div',{class:'rkpick rkbig',role:'group','aria-label':t},...k);
  const up=sec('1. שמים תמונה',true,...src,R.busy?el('p',{class:'hint',role:'status'},'🧵 מכין את הרקמות… לפעמים זה לוקח חצי דקה.'):null,R.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+R.err):null);
  const zero=NEAR[0][0],three=r?sec('2. בוחרים רקמה',true,box('שלוש גרסאות',kinds().map((k,i)=>{const here=k===R.kind,q=here?r:R.alts[k]&&R.alts[k].r;return tile('גרסה '+(i+1),q?thumb(q,zero,{}):el('i',{},'מכין…'),here&&R.picked,q?()=>{if(!here)choose(k);R.picked=true;go(0);}:null);}))):null;
  const two=r&&R.picked?sec('3. עוד שתיים דומות',true,box('גרסאות דומות',NEAR.map((n,i)=>{const[t,h]=near(i);return tile(n[2],thumb(r,t,h,1),R.look===i,()=>go(i));})),
    el('p',{class:'hint'},'זו הדמיה מהמחשב. על הבד זה יכול לצאת קצת אחרת.')):null;
  const lines=two&&KIND[R.kind][1].line?linesBox(B,'✏️ הקווים'):null;
  const send=two?sec('4. שולחים אלינו',true,el('div',{class:'inline'},B('⬇️ קודם שומרים את תמונת הרקמה',savePic)),el('div',{class:'inline'},el('a',{class:'btn rkgo',style:'text-decoration:none;display:inline-flex;align-items:center',target:'_blank',rel:'noopener',href:`https://wa.me/${WA}?text=${encodeURIComponent(waText())}`},'💬 ואז שולחים בוואטסאפ')),
    el('p',{class:'hint'},'בוואטסאפ מצרפים שתי תמונות: הרקמה ששמרתם, והתמונה המקורית.')):null;
  return[el('div',{class:'rkp'},modes(B),...(R.erasing?[er.line?linesBox(B,'✏️ לתקן את הקווים'):photo]:[up,three,two,lines,send,photo]))];}

return{
  R,download:save,
  build(){if(!R.cv)return{pages:[],summary:R.busy?'מכין את הרקמה…':'שימו תמונה או כתבו שם'};
    const c=R.cv,U={x:10,y:10,w:190,h:277},s=Math.min(U.w/c.width,U.h/c.height),w=c.width*s,h=c.height*s;
    return{pages:[{kind:'front',label:'הרקמה',cut:false,placed:[{X:U.x+(U.w-w)/2,Y:U.y,rot:0,item:{w,h,draw(x){x.drawImage(c,0,0,w,h);}}}]}],summary:R.busy?'מכין שוב…':`${(R.res.d.w/10).toFixed(1)} על ${(R.res.d.h/10).toFixed(1)} ס״מ`};},
  panel(){R.erasing=!!er&&R.mode==='pic';
    const B=(t,fn,on)=>el('button',{type:'button',class:on===undefined?'btn rkgo':on?'btn':'btn ghost','aria-pressed':on===true||on===0?'true':undefined,on:{click:fn}},t);
    const pick=(label,k,opts,fn)=>el('div',{class:'inline',role:'group','aria-label':label},opts.map(([v,t])=>B(t,()=>{if(R[k]===v)return;R[k]=v;fn();},R[k]===v)));
    const step=(label,k,min,max,fn,show)=>el('div',{class:'rkstep',role:'group','aria-label':label},el('span',{},label),B('−',()=>{if(R[k]>min){R[k]--;fn();}},false),el('output',{dir:'ltr'},show?show(R[k]):R[k]>0?'+'+R[k]:R[k]),B('+',()=>{if(R[k]<max){R[k]++;fn();}},false));
    const redo=()=>{fresh();rebuild();later();};
    const pics=()=>{if(er&&er.line)return null;const all=!R.simple,base=painted[R.cut?'c':'o'],th=base?adjust(base):null;if(th){th.setAttribute('role','img');th.setAttribute('aria-label','התמונה אחרי התיקונים');}
      if(er)return sec('📷 לשנות את התמונה',true,el('p',{class:'hint'},'מעבירים אצבע על מה שרוצים למחוק.'),el('div',{class:'rkth rker'},er.c),
        el('div',{class:'inline',role:'group','aria-label':'גודל המחק'},[[1,'קטן'],[2,'בינוני'],[3,'גדול']].map(([v,t])=>B(t,()=>{er.size=v;rebuild();},er.size===v))),
        el('div',{class:'inline'},B('✓ סיימתי',()=>{const c=er.c,did=er.undo.length;er=null;if(!did){rebuild();extras(R.job);return;}R.cut=c;R.erased=true;painted={};fresh();make();}),B('↩ בטל מחיקה',()=>er.back(),false),B('לצאת בלי למחוק',()=>{er=null;rebuild();extras(R.job);},false)));
      return sec('📷 לשנות את התמונה',true,th?el('div',{class:'rkth'},th):null,
        el('div',{class:'inline',role:'group','aria-label':'הסרת רקע'},ac?B('עצור',()=>ac&&ac.abort(),false):[B('✂️ להסיר רקע: אנשים',()=>cutBg('person'),false),B('✂️ להסיר רקע: חפץ',()=>cutBg('object'),false),B('🧽 מחק',eraser,false),R.cut?B('להחזיר את התמונה המלאה',()=>{R.cut=null;R.erased=false;painted={};fresh();make();},false):null]),
        R.wait?el('p',{class:'hint',role:'status',id:'rkwait'},R.wait):null,
        all?step('ניגודיות','con',-4,6,redo):null,all?step('בהירות','bri',-5,5,redo):null,all?step('עוצמת צבע','sat',-4,5,redo):null,
        all?el('span',{class:'rklb'},'כמה פרטים לרקום'):null,all&&pick('כמה פרטים לרקום','detail',DET,make));};
    const fontBox=()=>{if(!window.HebrewFonts){lib('HebrewFonts','hebrew-fonts.js',1).then(rebuild,()=>toast('הפונטים לא נטענו. בדקו את האינטרנט.'));return el('p',{class:'hint',role:'status'},'טוען פונטים…');}
      const word=(R.name.trim().split('\n')[0]||'שלום').slice(0,14),box=el('div',{class:'rkfonts',role:'group','aria-label':'פונט'},HebrewFonts.list(R.fcat).map(r=>{const w=el('span',{style:`font-family:"${r.f}",Arial;font-weight:${r.b?700:400}`},word);HebrewFonts.load(r.f).catch(()=>{b.hidden=true;});
        const b=el('button',{type:'button',class:'btn '+(R.font===r.f?'':'ghost'),'aria-pressed':String(R.font===r.f),on:{click:()=>{R.font=r.f;ready()?make():rebuild();}}},w,el('small',{},r.he));return b;}));
      return el('div',{},el('div',{class:'inline',role:'group','aria-label':'סוג פונט'},FCAT.map(([c,t])=>B(t,()=>{R.fcat=c;rebuild();},R.fcat===c))),box,step('עובי האותיות','thick',0,6,()=>{rebuild();later();},v=>v?'+'+v:'רגיל'));};
    const src=R.mode==='pic'?[el('input',{type:'file',accept:IMG_ACC,'aria-label':'בחירת תמונה לרקמה',on:{change:ev=>{const fl=[...ev.target.files];ev.target.value='';readImages(fl,1,2400).then(a=>{if(!a.length)return;if(ac)ac.abort();R.img=a[0].img;er=null;R.erased=false;R.cut=null;painted={};R.con=R.bri=R.sat=0;R.detail=0;R.kind='';R.alts={};R.style={};R.order=null;R.picked=false;R.look=0;R.lines=1;fresh();R.colors=0;R.thr={};R.tune={con:0,bri:0,sat:0,warm:0};R.raw=false;R.res=R.cv=null;make();});}}}),
        el('p',{class:'hint'},'הכי יפה: תמונה ברורה, לוגו או איור. בצילום של אנשים כדאי להסיר רקע.')]
      :[(()=>{const t=el('textarea',{rows:2,dir:'auto',maxlength:60,placeholder:'למשל: הושעיה','aria-label':'השם או הכיתוב',style:'font-size:1.2rem',on:{input:e=>{R.name=e.target.value;},change:()=>make()}});t.value=R.name;return t;})(),
        fontBox(),el('div',{class:'inline'},B('להכין',make))];
    const what=sec('מה לרקום?',true,pick('מה לרקום','mode',[['pic','🖼️ תמונה'],['name','✍️ שם או כיתוב']],()=>{R.res=R.cv=null;R.job++;R.busy=false;ready()?make():rebuild();}),...src,
      R.busy?el('p',{class:'hint',role:'status'},'🧵 מכין את הרקמה… לפעמים זה לוקח חצי דקה.'):null,R.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+R.err):null);
    if(R.simple)return simple(B,src,R.img?pics():null);
    const photo=R.mode==='pic'&&R.img?pics():null;if(!R.res)return[el('div',{class:'rkp'},modes(B),what,photo)];
    const r=R.res,cm=v=>{v=Math.max(2,Math.min(MAXCM,Math.round(v*2)/2||12));if(v===R.cm)return;R.cm=v;const i=document.getElementById('rkcm');if(i)i.value=v;later();};
    const size=sec('גודל ובד',true,el('div',{class:'inline'},B('−',()=>cm(R.cm-1),false),el('label',{for:'rkcm'},'רוחב בס״מ'),el('input',{id:'rkcm',type:'number',inputmode:'decimal',min:2,max:MAXCM,step:.5,value:R.cm,style:'width:90px',on:{change:e=>cm(+e.target.value)}}),B('+',()=>cm(R.cm+1),false)),
      el('p',{class:'hint'},`יוצא ${(r.d.w/10).toFixed(1)} על ${(r.d.h/10).toFixed(1)} ס״מ · ${r.d.stitches.toLocaleString('he-IL')} תפרים · בערך ${minutes(r)} דקות במכונה`),
      ...warns(r).map(t=>el('p',{class:'hint',role:'alert',style:'color:#8A5A00;font-weight:700'},'⚠ '+t)),
      pick('סוג הבד','fabric',[['towel','מגבת או חלוק'],['smooth','בד חלק']],make),
      el('label',{class:'inline'},'צבע הבד בתצוגה ',el('input',{type:'color',value:R.cloth,on:{change:e=>{R.cloth=e.target.value;paint();rebuild();}}})));
    const fold=(key,title,...kids)=>{const d=el('details',{class:'rkfold',open:openF.has(key)?'':undefined},el('summary',{},title),el('div',{},...kids));d.addEventListener('toggle',()=>d.open?openF.add(key):openF.delete(key));return d;};
    const sel=(label,opts,val,fn)=>{const q=el('select',{on:{change:e=>fn(e.target.value)}},opts.map(([v,t])=>el('option',{value:v,selected:String(v)===String(val??'')?'':undefined},t)));return el('label',{},el('span',{},label),q);};
    const setStyle=(hs,p)=>{for(const h of hs){const z={...R.style[h],...p};for(const k in z)if(z[k]===''||z[k]==null)delete z[k];if(TWO.has(z.type)&&!z.hex2)z.hex2=other(h);R.style[h]=z;}make();};
    const num=v=>v===''||v==='shape'?v:+v,mainHex=r.used.filter(k=>!r.pal[k].line).map(k=>r.pal[k].hex);
    const stitchBox=k=>{const h=r.pal[k].hex,z=R.style[h]||{},i=mainHex.indexOf(h),move=d=>{const o=mainHex.slice();[o[i],o[i+d]]=[o[i+d],o[i]];R.order=o;make();};
      return fold(h,'🪡 '+(TYPES.find(t=>t[0]===(z.type||''))[1])+' · לשינוי',sel('סוג תפר',TYPES,z.type,v=>setStyle([h],{type:v})),FREE.has(z.type)?null:sel('כיוון',ANG,z.angle,v=>setStyle([h],{angle:num(v)})),sel('צפיפות',DENS,z.dens,v=>setStyle([h],{dens:num(v)})),
        mainHex.length>1?el('div',{class:'inline'},i>0?B('⬆ לרקום קודם',()=>move(-1),false):null,i<mainHex.length-1?B('⬇ לרקום אחר כך',()=>move(1),false):null):null);};
    const nCol=r.pal.filter(p=>!p.line).length,off=new Set(r.off),row=k=>{const h=r.pal[k].hex,t=thread(h),on=!off.has(k),set=p=>{R.thr[h]={...thread(h),...p};R.raw=false;paint();rebuild();};
      const line=el('div',{class:'rkrow'},on?el('span',{class:'hint'},(r.used.indexOf(k)+1||'')+'.'):null,el('input',{type:'color',value:t.hex,disabled:on?undefined:'','aria-label':'צבע החוט',on:{change:e=>set({hex:e.target.value,name:nameOf(e.target.value)})}}),
        on?el('input',{type:'text',maxlength:40,value:t.name,'aria-label':'שם או מספר החוט',on:{change:e=>set({name:e.target.value.trim()||nameOf(t.hex)})}}):el('span',{class:'hint'},t.name+' · נשאר בד'),
        R.mode==='pic'&&!r.pal[k].line?B(on?'לא לרקום':'לרקום',()=>{const o=new Set(off);on?o.add(k):o.delete(k);if(o.size>=nCol){toast('חייב להישאר צבע אחד');return;}R.offHex=[...o].map(i=>r.pal[i].hex);R.crop=[0,0,1,1,1];make();},false):null);return on&&!r.pal[k].line?el('div',{},line,stitchBox(k)):line;};
    const show=()=>{R.raw=false;paint();rebuild();},T=R.tune,tw=(label,k)=>el('div',{class:'rkstep',role:'group','aria-label':label},el('span',{},label),B('−',()=>{if(T[k]>-5){T[k]--;show();}},false),el('output',{dir:'ltr'},T[k]>0?'+'+T[k]:T[k]),B('+',()=>{if(T[k]<5){T[k]++;show();}},false));
    const play=R.mode==='pic'?sec('🎨 לשחק בצבעי הרקמה',true,el('p',{class:'hint'},'כאן משתנים רק צבעי החוטים. התפרים נשארים אותו דבר, ורואים את השינוי מיד.'),
      tw('תאורה','bri'),tw('חוזק הצבע','sat'),tw('ניגודיות','con'),tw('חם או קר','warm'),
      played()?el('div',{class:'inline'},B(R.raw?'👁 לחזור לשינוי שלי':'👁 לראות איך היה לפני',()=>{R.raw=!R.raw;paint();rebuild();},R.raw),B('להחזיר הכול',()=>{Object.assign(T,{con:0,bri:0,sat:0,warm:0});R.thr={};show();},false)):null,
      same()?el('p',{class:'hint',role:'alert',style:'color:#8A5A00;font-weight:700'},'⚠ יש חוטים שיוצאים כמעט באותו צבע, ופרטים עלולים להיעלם. כדאי להחזיר קצת.'):null,
      el('p',{class:'hint'},'להחלפת חוט אחד: לוחצים על הצבע שלו ברשימת החוטים למטה.')):null;
    const zero={con:0,bri:0,sat:0,warm:0},eq=t=>Object.keys(zero).every(k=>T[k]===t[k]);
    const tile=(name,pic,on,fn,note)=>el('button',{type:'button',class:on?'btn':'btn ghost','aria-pressed':String(on),disabled:fn?undefined:'',on:fn?{click:fn}:{}},pic,el('span',{},name),note?el('small',{},note):null);
    const gallery=R.mode==='pic'?sec('🧵 בחרו איך הרקמה תיראה',true,el('div',{class:'rkpick',role:'group','aria-label':'אפשרויות לרקמה'},
      kinds().map(k=>{const here=k===R.kind,a=here?{r}:R.alts[k],q=a&&a.r;if(a&&!q)return null;return tile(KIND[k][0],q?thumb(q,zero):el('i',{},'מכין…'),here&&eq(zero),q?()=>choose(k):null,q?`${q.used.length===1?'חוט אחד':q.used.length+' חוטים'} · ${minutes(q)} דק׳`:null);}),
      LOOK.map(([t,con,bri,sat,warm])=>{const z={con,bri,sat,warm};return tile(t,thumb(r,z),eq(z),()=>{Object.assign(T,z);show();});}))):null;
    const cols=sec('חוטים, לפי סדר הרקמה',true,...r.used.map(row),...r.off.map(row),
      R.mode==='pic'&&R.kind!=='only'?el('div',{class:'inline'},B('פחות צבעים',()=>{const n=nCol-1;if(n<1)return;R.colors=n;R.order=R.offHex=null;R.crop=null;make();},false),B('יותר צבעים',()=>{if(nCol>=12)return;R.colors=nCol+1;R.order=R.offHex=null;R.crop=null;make();},false)):null,
      el('label',{class:'hint',style:'display:flex;gap:8px;align-items:center'},el('input',{type:'checkbox',checked:R.border?'':undefined,on:{change:e=>{R.border=e.target.checked;make();}}}),'קו רקום מסביב לשטחים גדולים'),
      R.kind==='only'&&R.mode==='pic'?null:el('p',{class:'hint'},'בחלקים צרים מ-5 מ״מ נשאר תפר סאטן, כי תפר אחר לא ייראה שם.'));
    const adv=sec('⚙️ לכל הרקמה',true,el('div',{class:'rkfold',style:'border:0'},el('div',{style:'padding:0'},
      mainHex.length?sel('סוג תפר',[['*','לכל חוט בנפרד'],...TYPES.map(([v,t])=>[v||'0',t])],mainHex.every(h=>((R.style[h]||{}).type||'')===((R.style[mainHex[0]]||{}).type||''))?((R.style[mainHex[0]]||{}).type||'0'):'*',v=>{if(v!=='*')setStyle(mainHex,{type:v==='0'?'':v});}):null,
      sel('בסיס',[[0,'בלי תפרי בסיס'],[1,'רגיל'],[2,'חזק, לבד עבה']],R.base,v=>{R.base=+v;make();}),
      sel('הרחבה',[[1,'רגילה'],[1.6,'יותר, לבד שמתכווץ'],[2.2,'הרבה']],R.pull,v=>{R.pull=+v;make();}),
      R.mode==='pic'&&KIND[R.kind]&&KIND[R.kind][1].line?sel('עובי הקו',[[1,'עדין'],[1.4,'עבה']],R.lineW,v=>{R.lineW=+v;make();}):null,
      Object.values(R.style).some(z=>Object.keys(z).length)||R.order||R.base!==1||R.pull!==1||R.lineW!==1?el('div',{class:'inline'},B('להחזיר הכול לרגיל',()=>{R.style={};R.order=null;R.base=R.pull=R.lineW=1;make();},false)):null)));
    const out=sec('הקובץ',true,el('div',{class:'inline'},B('⬇️ קובץ למכונה (DST)',save),B('תמונה של הרקמה',savePic,false)),el('p',{class:'hint'},'קובץ DST לא שומר צבעים. את החוטים בוחרים במכונה, לפי הסדר שלמעלה. לפני עבודה ללקוח כדאי לרקום פעם אחת לניסיון.'));
    return[el('div',{class:'rkp'},modes(B),what,gallery,R.mode==='pic'?linesBox(B,'✏️ הקווים'):null,photo,play,size,cols,adv,out)];}
};
})();
