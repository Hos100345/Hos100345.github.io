/* S-352: 🧵 רקמה — המסך. נטען מתוך studio/index.html (rkReady, מנהל בלבד) וגם מ-rikma/dst/index.html (W-120, דף לרוקמת; שינוי כאן = להעלות ?v= בשניהם) ומשתמש בכלים שלו: el, sec, toast, readImages, download, rebuild.
   כל שינוי מריץ את המנוע מחדש ב-Worker, והתצוגה מצוירת מקובץ ה-DST עצמו. שום דבר לא נשלח לשרת. */
window.RikmaUI=(()=>{
'use strict';
const ENGINE=new URL('../rikma/digitize.js?v=2',document.currentScript.src).href; // הקובץ נטען גם מ-/rikma/dst/
const HOOP=[200,300],MAXCOL=10,MAXCM=30;
// הפונטים: אותו מאגר כמו בכל האתר (js/hebrew-fonts.js), בלי "אפקטים" — הם נרקמים כהרבה נקודות וחיתוכים (נבדק 29/12)
const LIB=(f,v)=>new URL('../js/'+f+'?v='+v,ENGINE).href, FCAT=[['friendly','ידידותי ועגול'],['daily','רגיל'],['display','כותרות'],['serif','קלאסי'],['hand','כתב יד']];
const STY=[['','ללא'],['oil_painting','🖼️ ציור שמן'],['acrylic','🎨 אקריליק'],['watercolor','💧 צבעי מים']], DET=[[1,'כל הפרטים'],[5,'רגיל'],[14,'רק הגדולים']];
const R={mode:'pic',img:null,name:'',font:'Fredoka',fcat:'friendly',thick:0,cut:null,style:'',con:0,bri:0,sat:0,detail:1,wait:'',cm:18,colors:0,fabric:'towel',cloth:'#ece3d2',border:true,offHex:null,thr:{},tune:{con:0,bri:0,sat:0,warm:0},raw:false,crop:null,res:null,cv:null,busy:false,err:'',job:0};
document.head.append(el('style',{},'.rkp .btn{min-height:44px;min-width:44px;border:2px solid #0A2A5C}.rkp .btn.ghost{border-color:#7C8CA3}.rkp .btn[aria-pressed=true]{background:#0A2A5C;color:#fff}.rkp .rkgo{background:#0A2A5C;color:#fff}.rkp input[type=color]{width:52px;min-width:52px;height:44px;padding:2px;flex:none}.rkp input[type=text],.rkp input[type=number]{min-height:44px;min-width:0;flex:1;border:1px solid #6B7A90;border-radius:8px;padding:6px 10px;font:inherit}.rkp input[type=text]{width:0}.rkp input[type=number]{flex:none}.rkp input[type=file]{min-height:44px;max-width:100%}.rkp .rkrow{display:flex;gap:8px;align-items:center;margin:6px 0}.rkp .rkrow .btn{flex:none;padding:8px 10px;white-space:nowrap}.rkp p.hint{margin:6px 0}.rkp .rkrow>.hint:nth-child(2){flex:1}.rkp .rkstep{display:flex;gap:8px;align-items:center;margin:6px 0}.rkp .rkstep span{flex:1}.rkp .rkstep output{min-width:52px;text-align:center;font-weight:700}.rkp .rkfonts{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;margin:10px 0}.rkp .rkfonts .btn{display:grid;gap:2px;justify-items:center;padding:8px 4px;overflow:hidden}.rkp .rkfonts span{font-size:1.5rem;line-height:1.3;white-space:nowrap}.rkp .rkfonts small{font-weight:400;font-size:.82rem}.rkp .rkpics{display:grid;gap:8px;border-top:1px solid #CFE4F4;padding-top:10px}.rkp h3{margin:0;font-size:1.05rem;color:#0A2A5C}.rkp .rklb{font-weight:700;margin-top:4px}.rkp .rkth canvas{display:block;max-width:100%;max-height:170px;border-radius:8px;background:repeating-conic-gradient(#fff 0 25%,#E1E7EE 0 50%) 0 0/16px 16px}.rkp input[type=checkbox]{width:24px;height:24px}'));
let W=null,tmr=0,ac=null,painted={},libP={};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const nameOf=x=>{const[r,g,b]=rgb(x).map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,c=M-m;if(c<.1)return l>.88?'לבן':l<.16?'שחור':l>.6?'אפור בהיר':l<.35?'אפור כהה':'אפור';if(l<.09)return'שחור';
  const h=60*(M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4),t=c/(1-Math.abs(2*l-1));if(l>.87&&h>20&&h<75)return'שמנת';
  if((h<14||h>=345)&&t<.38)return l>.5?'ורוד עתיק':'חום';if(h<14||h>=345)return l<.25?'בורדו':l>.68?'ורוד':'אדום';if(h<42)return l<.42||l<.48&&t<.75||t<.45&&l<.6?(l>.36?'חום בהיר':'חום'):l>.7?'גוון עור':'כתום';if(h<68)return l<.36?'זית':t<.6&&l<.6?'זהב':'צהוב';if(h<165)return l<.24?'ירוק כהה':l>.55?'ירוק בהיר':'ירוק';if(h<190)return'טורקיז';if(h<255)return l<.24?'כחול כהה':l>.6?'תכלת':'כחול';if(h<290)return'סגול';return'ורוד';};
// משחק עם הרקמה עצמה: משנה רק את צבעי החוטים, לא את התפרים. חוט שנבחר ביד (R.thr) לא זז
const LOOK=[['המקור',0,0,0,0],['חזק וחי',1,0,2,0],['רך ועדין',-2,2,-2,0],['חם',0,0,1,3],['קר',0,0,0,-3],['ישן',0,1,-3,3],['שחור לבן',1,0,-5,0]]; // שם, ניגודיות, תאורה, חוזק צבע, חם/קר
const tuned=h=>{const t=R.tune;if(R.mode!=='pic'||!(t.con||t.bri||t.sat||t.warm))return h;const c=rgb(h),g=.299*c[0]+.587*c[1]+.114*c[2],s=t.sat<0?1+t.sat*.2:1+t.sat*.28,k=1+t.con*(t.con<0?.12:.16),w=t.warm*9;
  return'#'+c.map((v,q)=>Math.max(0,Math.min(255,Math.round((g+(v-g)*s+[w,w*.25,-w][q]-128)*k+128+t.bri*15))).toString(16).padStart(2,'0')).join('');};
const thread=h=>{if(R.thr[h])return R.thr[h];const x=tuned(h);return{hex:x,name:nameOf(x)};};
const played=()=>Object.values(R.tune).some(Boolean)||Object.keys(R.thr).length>0;
const same=()=>{const a=hexes().map(rgb);return a.some((p,i)=>a.some((q,j)=>j>i&&Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<16));};
const minutes=r=>Math.max(1,Math.round(r.d.stitches/650+r.trims*.1+r.used.length*.5));

function lib(g,file,v){if(window[g])return Promise.resolve();return libP[g]||(libP[g]=withTimeout(new Promise((ok,no)=>{const e=document.createElement('script');e.src=LIB(file,v);e.onload=ok;e.onerror=()=>no(new Error('load'));document.head.append(e);}),20000,'load').catch(e=>{delete libP[g];throw e;}));}
// התמונה אחרי הסרת רקע ← סגנון ציור ← בהירות/ניגודיות/צבע. עד 1400 פיקסל: יותר מזה המנוע לא רואה
async function picture(){const src=R.cut||R.img,key=(R.cut?'c':'o')+R.style;
  if(!painted[key]){const k=Math.min(1,1400/Math.max(natW(src),natH(src)));let c=document.createElement('canvas');c.width=Math.max(1,Math.round(natW(src)*k));c.height=Math.max(1,Math.round(natH(src)*k));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,c.width,c.height);
    if(R.style){await lib('PaintStyles','paint-styles.js',1);c=(await withTimeout(PaintStyles.render(c,{style:R.style,strength:.6,size:900}),90000,'time')).canvas;}painted[key]=c;}
  return adjust(painted[key]);}
function adjust(c){if(!R.con&&!R.bri&&!R.sat)return c;const o=document.createElement('canvas');o.width=c.width;o.height=c.height;const x=o.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0);const im=x.getImageData(0,0,o.width,o.height),d=im.data,k=R.con<0?1+R.con*.12:1+R.con*.22,b=R.bri*14,s=R.sat<0?1+R.sat*.2:1+R.sat*.25;
  for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];for(let q=0;q<3;q++)d[i+q]=((g+(d[i+q]-g)*s)-128)*k+128+b;}x.putImageData(im,0,0);return o;}
async function cutBg(mode){if(ac){ac.abort();return;}const my=ac=new AbortController(),img=R.img;R.err='';R.wait='מוריד את הכלי. בפעם הראשונה זה לוקח קצת זמן.';rebuild();
  const say=t=>{R.wait=t;const e=document.getElementById('rkwait');if(e)e.textContent=t;};let bad='';
  try{await lib('AIImage','ai-image.js',3);const o=await AIImage.removeBg(img,{mode,signal:my.signal,onProgress:p=>say(p.phase==='download'?'מוריד את הכלי: '+Math.min(99,Math.round(p.loaded/p.total*100))+'%':'מסיר את הרקע…')});if(R.img!==img)return;R.cut=o.canvas;painted={};fresh();}
  catch(e){if(e.name!=='AbortError'){console.warn('rikma',e);bad='הרקע לא הוסר. בדקו את האינטרנט ונסו שוב.';}}
  finally{if(ac===my){ac=null;R.wait='';if(bad)R.err=bad;rebuild();}}
  if(R.cut&&!bad&&R.img===img&&!my.signal.aborted)make();}
const fresh=()=>{R.crop=R.offHex=null;}; // תמונה השתנתה: מחפשים מחדש מה הבד ואיפה הקצה
// רווחים שייסגרו על הבד: מרחיבים את האותיות קצת ובודקים אם חלקים נדבקו או חורים נעלמו
function tight(g){const q=Math.max(1,Math.round(.25/g.mm)),w=Math.ceil(g.w/q),h=Math.ceil(g.h/q),m=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(g.rgba[(Math.min(g.h-1,y*q)*g.w+Math.min(g.w-1,x*q))*4+3]>127)m[y*w+x]=1;
  const count=(M,v)=>{const s=new Uint8Array(w*h);let n=0;for(let a=0;a<M.length;a++){if(M[a]!==v||s[a])continue;let c=0;const st=[a];s[a]=1;while(st.length){const i=st.pop(),x=i%w;c++;for(const j of[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<M.length&&M[j]===v&&!s[j]){s[j]=1;st.push(j);}}if(c>3)n++;}return n;};
  const D=Uint8Array.from(m,(v,i)=>v||(i%w&&m[i-1])||(i%w<w-1&&m[i+1])||m[i-w]||m[i+w]?1:0);return count(D,1)<count(m,1)||count(D,0)<count(m,0);}

async function raster(rough){ // → {rgba,w,h,mm} ברוחב המבוקש
  const mmW=R.cm*10,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let w,h,mm;
  if(R.mode==='name'){
    await lib('HebrewFonts','hebrew-fonts.js',1).catch(()=>{throw new Error('font');});await withTimeout(HebrewFonts.load(R.font),12000,'font').catch(()=>{throw new Error('font');});
    const f=R.font,wt=HebrewFonts.hasBold(f)?700:400,t=R.name.trim().split('\n').map(s=>s.trim()).filter(Boolean),font=s=>`${wt} ${s}px "${f}"`,tk=R.thick*.3; // tk = עיבוי במ"מ לכל צד
    await withTimeout(document.fonts.load(font(100),t.join('')),12000,'font');
    x.font=font(100);x.direction='rtl';const ms=t.map(s=>x.measureText(s)),tw=Math.max(...ms.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight)),A=Math.max(...ms.map(m=>m.actualBoundingBoxAscent)),D=Math.max(...ms.map(m=>m.actualBoundingBoxDescent)),lh=(A+D)*1.25,th=A+D+lh*(t.length-1);
    mm=Math.max(.1,Math.max(mmW,mmW*th/tw)/1400);const k=Math.max(5,mmW-2*tk)/mm/tw,p=8+Math.ceil(tk/mm);w=Math.round(tw*k)+2*p;h=Math.round(th*k)+2*p;c.width=w;c.height=h;
    x.font=font(100*k);x.direction='rtl';x.textAlign='left';x.fillStyle=x.strokeStyle='#1666c0';x.lineJoin=x.lineCap='round';x.lineWidth=2*tk/mm;t.forEach((s,i)=>{const m=ms[i],lw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;const X=p+(tw-lw)/2*k+textLeft(x,s),Y=p+(A+lh*i)*k;x.fillText(s,X,Y);if(tk)x.strokeText(s,X,Y);});
  }else{
    const pic=await picture(),iw=pic.width,ih=pic.height,q=R.crop||[0,0,1,1],sw=(q[2]-q[0])*iw,sh=(q[3]-q[1])*ih,mmR=mmW/(R.crop?R.crop[4]:1);
    mm=Math.max(.1,Math.max(mmR,mmR*sh/sw)/(rough?450:1400));w=Math.round(mmR/mm);h=Math.max(20,Math.round(w*sh/sw));c.width=w;c.height=h;x.imageSmoothingQuality='high';x.drawImage(pic,q[0]*iw,q[1]*ih,sw,sh,0,0,w,h);}
  return{rgba:x.getImageData(0,0,w,h).data,w,h,mm};
}
const textLeft=(x,s)=>x.measureText(s).actualBoundingBoxLeft; // הטקסט מתחיל בדיוק בקצה
function engine(msg){return new Promise((ok,no)=>{if(W)W.terminate();W=new Worker(ENGINE);const w=W,t=setTimeout(()=>{w.terminate();if(W===w)W=null;no(new Error('time'));},90000);
  const end=()=>{clearTimeout(t);w.terminate();if(W===w)W=null;};
  w.onmessage=e=>{end();if(e.data.error){if(e.data.detail)console.warn('rikma',e.data.detail);no(new Error(e.data.error));}else ok(e.data);};w.onerror=e=>{end();no(new Error('load'));};
  w.postMessage(msg,[msg.rgba.buffer]);});}
const ready=()=>R.mode==='pic'?!!R.img:!!R.name.trim();
function later(){clearTimeout(tmr);tmr=setTimeout(make,450);}
async function make(){
  clearTimeout(tmr);const id=++R.job;R.err='';if(!ready()){R.res=R.cv=null;R.busy=false;rebuild();return;}
  R.busy=true;rebuild();
  try{let r;
    for(let turn=0;turn<3;turn++){const g=await raster(!R.crop);if(id!==R.job)return;const mmW=g.w*g.mm,mmH=g.h*g.mm,close=R.mode==='name'&&tight(g);
      r=await engine({...g,id,colors:R.mode==='name'?1:R.colors,fabric:R.fabric,border:R.border,offHex:R.mode==='name'?[]:R.offHex,text:R.mode==='name',detail:R.detail});if(id!==R.job)return;r.tight=close;
      if(R.mode==='name')break;
      if(R.crop){const real=(r.box[2]-r.box[0])/(R.cm*10);if(Math.abs(real-1)<.015)break;R.crop[4]*=real;continue;}
      // הרוחב שביקשו הוא של הרקמה, לא של התמונה עם השוליים: חותכים את השוליים ומריצים שוב
      const b=r.box,fw=(b[2]-b[0])/mmW;R.offHex=r.off.map(i=>r.pal[i].hex);const px=mmW*.02,a=[Math.max(0,(b[0]-px)/mmW),Math.max(0,(b[1]-px)/mmH),Math.min(1,(b[2]+px)/mmW),Math.min(1,(b[3]+px)/mmH)];R.crop=[...a,fw/(a[2]-a[0])];}
    r.d=DST.parse(r.file);R.res=r;paint();
  }catch(e){if(id!==R.job)return;console.warn('rikma',e);R.res=R.cv=null;R.err=e.message==='empty'?'לא נשאר מה לרקום. נסו תמונה אחרת, או סמנו יותר צבעים.':e.message==='font'||e.message==='load'?'לא נטען. בדקו את האינטרנט ונסו שוב.':'לא הצליח עם התמונה הזאת. נסו תמונה פשוטה יותר או רקמה קטנה יותר.';}
  finally{if(id===R.job){R.busy=false;rebuild();}}
}
const hexes=()=>R.res.used.map(k=>thread(R.res.pal[k].hex).hex);
function paint(){const c=document.createElement('canvas');DST.draw(c,R.res.d,R.raw?R.res.used.map(k=>R.res.pal[k].hex):hexes(),1500,R.cloth);R.cv=c;}
function warns(r){const o=[],a=Math.min(r.d.w,r.d.h),b=Math.max(r.d.w,r.d.h);
  if(a>HOOP[0]||b>HOOP[1])o.push('הרקמה גדולה מהחישוק (20 על 30 ס״מ). הקטינו אותה.');
  if(r.used.length>MAXCOL)o.push('יש יותר מ-10 צבעים. הורידו צבעים.');
  if(r.lost>.025)o.push('חלק מהפרטים דקים מדי לחוט ונעלמו. אפשר להגדיל את הרקמה.');
  if(r.tight)o.push('הרווחים בין חלקי האותיות קטנים, והם עלולים להיסגר על הבד. אפשר להגדיל, או לבחור פונט אחר.');if(R.mode==='pic'&&r.trims>160)o.push('יש הרבה נקודות קטנות, והמכונה תחתוך הרבה פעמים. כדאי לבחור "רק הגדולים" או להסיר רקע.');if(minutes(r)>60)o.push('זו עבודה ארוכה במכונה. רקמה קטנה יותר, או צבע שנשאר בד, יקצרו אותה.');return o;}
function save(){if(!R.res){toast(R.busy?'רגע, עוד מכין…':'קודם שמים תמונה או כותבים שם');return;}
  const f=(R.mode==='name'?'name':'picture')+'-'+Math.round(R.res.d.w/10)+'cm-'+new Date().toTimeString().slice(0,5).replace(':','')+'.dst';download(new Blob([R.res.file],{type:'application/octet-stream'}),f);toast('✓ הקובץ ירד: '+f);}
function savePic(){if(!R.cv)return;R.cv.toBlob(b=>b?download(b,'rikma.jpg'):toast('לא הצליח'),'image/jpeg',.92);}

return{
  R,download:save,
  build(){if(!R.cv)return{pages:[],summary:R.busy?'מכין את הרקמה…':'שימו תמונה או כתבו שם'};
    const c=R.cv,U={x:10,y:10,w:190,h:277},s=Math.min(U.w/c.width,U.h/c.height),w=c.width*s,h=c.height*s;
    return{pages:[{kind:'front',label:'הרקמה',cut:false,placed:[{X:U.x+(U.w-w)/2,Y:U.y,rot:0,item:{w,h,draw(x){x.drawImage(c,0,0,w,h);}}}]}],summary:R.busy?'מכין שוב…':`${(R.res.d.w/10).toFixed(1)} על ${(R.res.d.h/10).toFixed(1)} ס״מ`};},
  panel(){
    const B=(t,fn,on)=>el('button',{type:'button',class:on===undefined?'btn rkgo':on?'btn':'btn ghost','aria-pressed':on===true||on===0?'true':undefined,on:{click:fn}},t);
    const pick=(label,k,opts,fn)=>el('div',{class:'inline',role:'group','aria-label':label},opts.map(([v,t])=>B(t,()=>{if(R[k]===v)return;R[k]=v;fn();},R[k]===v)));
    const step=(label,k,min,max,fn,show)=>el('div',{class:'rkstep',role:'group','aria-label':label},el('span',{},label),B('−',()=>{if(R[k]>min){R[k]--;fn();}},false),el('output',{dir:'ltr'},show?show(R[k]):R[k]>0?'+'+R[k]:R[k]),B('+',()=>{if(R[k]<max){R[k]++;fn();}},false));
    const redo=()=>{fresh();rebuild();later();};
    const pics=()=>{const base=painted[(R.cut?'c':'o')+R.style],th=base?adjust(base):null;if(th){th.setAttribute('role','img');th.setAttribute('aria-label','התמונה אחרי התיקונים');}
      return el('div',{class:'rkpics'},el('h3',{},'התמונה, לפני שהיא הופכת לתפרים'),th?el('div',{class:'rkth'},th):null,
        el('div',{class:'inline',role:'group','aria-label':'הסרת רקע'},ac?B('עצור',()=>ac&&ac.abort(),false):[B('✂️ להסיר רקע: אנשים',()=>cutBg('person'),false),B('✂️ להסיר רקע: חפץ',()=>cutBg('object'),false),R.cut?B('להחזיר רקע',()=>{R.cut=null;painted={};fresh();make();},false):null]),
        R.wait?el('p',{class:'hint',role:'status',id:'rkwait'},R.wait):null,
        step('ניגודיות','con',-4,6,redo),step('בהירות','bri',-5,5,redo),step('עוצמת צבע','sat',-4,5,redo),
        el('span',{class:'rklb'},'סגנון ציור'),pick('סגנון ציור','style',STY,()=>{if(R.style&&R.detail===1)R.detail=5;fresh();make();}),
        el('span',{class:'rklb'},'כמה פרטים לרקום'),pick('כמה פרטים לרקום','detail',DET,make));};
    const fontBox=()=>{if(!window.HebrewFonts){lib('HebrewFonts','hebrew-fonts.js',1).then(rebuild,()=>toast('הפונטים לא נטענו. בדקו את האינטרנט.'));return el('p',{class:'hint',role:'status'},'טוען פונטים…');}
      const word=(R.name.trim().split('\n')[0]||'שלום').slice(0,14),box=el('div',{class:'rkfonts',role:'group','aria-label':'פונט'},HebrewFonts.list(R.fcat).map(r=>{const w=el('span',{style:`font-family:"${r.f}",Arial;font-weight:${r.b?700:400}`},word);HebrewFonts.load(r.f).catch(()=>{b.hidden=true;});
        const b=el('button',{type:'button',class:'btn '+(R.font===r.f?'':'ghost'),'aria-pressed':String(R.font===r.f),on:{click:()=>{R.font=r.f;ready()?make():rebuild();}}},w,el('small',{},r.he));return b;}));
      return el('div',{},el('div',{class:'inline',role:'group','aria-label':'סוג פונט'},FCAT.map(([c,t])=>B(t,()=>{R.fcat=c;rebuild();},R.fcat===c))),box,step('עובי האותיות','thick',0,6,()=>{rebuild();later();},v=>v?'+'+v:'רגיל'));};
    const src=R.mode==='pic'?[el('input',{type:'file',accept:IMG_ACC,'aria-label':'בחירת תמונה לרקמה',on:{change:ev=>{const fl=[...ev.target.files];ev.target.value='';readImages(fl,1,2400).then(a=>{if(!a.length)return;if(ac)ac.abort();R.img=a[0].img;R.cut=null;painted={};R.style='';R.con=R.bri=R.sat=0;R.detail=1;fresh();R.colors=0;R.thr={};R.tune={con:0,bri:0,sat:0,warm:0};R.raw=false;R.res=R.cv=null;make();});}}}),
        el('p',{class:'hint'},'הכי יפה: לוגו, ציור או איור עם צבעים ברורים. בצילום של אנשים כדאי להסיר רקע ולבחור "ציור שמן".'),R.img?pics():null]
      :[(()=>{const t=el('textarea',{rows:2,dir:'auto',maxlength:60,placeholder:'למשל: הושעיה','aria-label':'השם או הכיתוב',style:'font-size:1.2rem',on:{input:e=>{R.name=e.target.value;},change:()=>make()}});t.value=R.name;return t;})(),
        fontBox(),el('div',{class:'inline'},B('להכין',make))];
    const what=sec('מה לרקום?',true,pick('מה לרקום','mode',[['pic','🖼️ תמונה'],['name','✍️ שם או כיתוב']],()=>{R.res=R.cv=null;R.job++;R.busy=false;ready()?make():rebuild();}),...src,
      R.busy?el('p',{class:'hint',role:'status'},'🧵 מכין את הרקמה… לפעמים זה לוקח חצי דקה.'):null,R.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+R.err):null);
    if(!R.res)return[el('div',{class:'rkp'},what)];
    const r=R.res,cm=v=>{v=Math.max(2,Math.min(MAXCM,Math.round(v*2)/2||12));if(v===R.cm)return;R.cm=v;const i=document.getElementById('rkcm');if(i)i.value=v;later();};
    const size=sec('גודל ובד',true,el('div',{class:'inline'},B('−',()=>cm(R.cm-1),false),el('label',{for:'rkcm'},'רוחב בס״מ'),el('input',{id:'rkcm',type:'number',inputmode:'decimal',min:2,max:MAXCM,step:.5,value:R.cm,style:'width:90px',on:{change:e=>cm(+e.target.value)}}),B('+',()=>cm(R.cm+1),false)),
      el('p',{class:'hint'},`יוצא ${(r.d.w/10).toFixed(1)} על ${(r.d.h/10).toFixed(1)} ס״מ · ${r.d.stitches.toLocaleString('he-IL')} תפרים · בערך ${minutes(r)} דקות במכונה`),
      ...warns(r).map(t=>el('p',{class:'hint',role:'alert',style:'color:#8A5A00;font-weight:700'},'⚠ '+t)),
      pick('סוג הבד','fabric',[['towel','מגבת או חלוק'],['smooth','בד חלק']],make),
      el('label',{class:'inline'},'צבע הבד בתצוגה ',el('input',{type:'color',value:R.cloth,on:{change:e=>{R.cloth=e.target.value;paint();rebuild();}}})));
    const off=new Set(r.off),row=k=>{const h=r.pal[k].hex,t=thread(h),on=!off.has(k),set=p=>{R.thr[h]={...thread(h),...p};R.raw=false;paint();rebuild();};
      return el('div',{class:'rkrow'},on?el('span',{class:'hint'},(r.used.indexOf(k)+1||'')+'.'):null,el('input',{type:'color',value:t.hex,disabled:on?undefined:'','aria-label':'צבע החוט',on:{change:e=>set({hex:e.target.value,name:nameOf(e.target.value)})}}),
        on?el('input',{type:'text',maxlength:40,value:t.name,'aria-label':'שם או מספר החוט',on:{change:e=>set({name:e.target.value.trim()||nameOf(t.hex)})}}):el('span',{class:'hint'},t.name+' · נשאר בד'),
        R.mode==='pic'?B(on?'לא לרקום':'לרקום',()=>{const o=new Set(off);on?o.add(k):o.delete(k);if(o.size>=r.pal.length){toast('חייב להישאר צבע אחד');return;}R.offHex=[...o].map(i=>r.pal[i].hex);R.crop=[0,0,1,1,1];make();},false):null);};
    const show=()=>{R.raw=false;paint();rebuild();},T=R.tune,tw=(label,k)=>el('div',{class:'rkstep',role:'group','aria-label':label},el('span',{},label),B('−',()=>{if(T[k]>-5){T[k]--;show();}},false),el('output',{dir:'ltr'},T[k]>0?'+'+T[k]:T[k]),B('+',()=>{if(T[k]<5){T[k]++;show();}},false));
    const play=R.mode==='pic'?sec('🎨 לשחק עם הרקמה',true,el('p',{class:'hint'},'כאן משתנים רק צבעי החוטים. התפרים נשארים אותו דבר, ורואים את השינוי מיד.'),
      el('div',{class:'inline',role:'group','aria-label':'מראה מוכן'},LOOK.map(([t,con,bri,sat,warm])=>B(t,()=>{Object.assign(T,{con,bri,sat,warm});show();},T.con===con&&T.bri===bri&&T.sat===sat&&T.warm===warm))),
      tw('תאורה','bri'),tw('חוזק הצבע','sat'),tw('ניגודיות','con'),tw('חם או קר','warm'),
      played()?el('div',{class:'inline'},B(R.raw?'👁 לחזור לשינוי שלי':'👁 לראות איך היה לפני',()=>{R.raw=!R.raw;paint();rebuild();},R.raw),B('להחזיר הכול',()=>{Object.assign(T,{con:0,bri:0,sat:0,warm:0});R.thr={};show();},false)):null,
      same()?el('p',{class:'hint',role:'alert',style:'color:#8A5A00;font-weight:700'},'⚠ יש חוטים שיוצאים כמעט באותו צבע, ופרטים עלולים להיעלם. כדאי להחזיר קצת.'):null,
      el('p',{class:'hint'},'להחלפת חוט אחד: לוחצים על הצבע שלו ברשימת החוטים למטה.')):null;
    const cols=sec('חוטים, לפי סדר הרקמה',true,...r.used.map(row),...r.off.map(row),
      R.mode==='pic'?el('div',{class:'inline'},B('פחות צבעים',()=>{const n=r.pal.length-1;if(n<1)return;R.colors=n;R.offHex=null;R.crop=null;make();},false),B('יותר צבעים',()=>{if(r.pal.length>=12)return;R.colors=r.pal.length+1;R.offHex=null;R.crop=null;make();},false)):null,
      el('label',{class:'hint',style:'display:flex;gap:8px;align-items:center'},el('input',{type:'checkbox',checked:R.border?'':undefined,on:{change:e=>{R.border=e.target.checked;make();}}}),'קו רקום מסביב לשטחים גדולים'));
    const out=sec('הקובץ',true,el('div',{class:'inline'},B('⬇️ קובץ למכונה (DST)',save),B('תמונה של הרקמה',savePic,false)),el('p',{class:'hint'},'קובץ DST לא שומר צבעים. את החוטים בוחרים במכונה, לפי הסדר שלמעלה. לפני עבודה ללקוח כדאי לרקום פעם אחת לניסיון.'));
    return[el('div',{class:'rkp'},what,play,size,cols,out)];}
};
})();
