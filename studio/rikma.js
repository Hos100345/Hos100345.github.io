/* S-352: 🧵 רקמה — המסך. נטען מתוך studio/index.html (rkReady, מנהל בלבד) וגם מ-rikma/dst/index.html (W-120, דף לרוקמת; שינוי כאן = להעלות ?v= בשניהם) ומשתמש בכלים שלו: el, sec, toast, readImages, download, rebuild.
   כל שינוי מריץ את המנוע מחדש ב-Worker, והתצוגה מצוירת מקובץ ה-DST עצמו. שום דבר לא נשלח לשרת. */
window.RikmaUI=(()=>{
'use strict';
const ENGINE=new URL('../rikma/digitize.js?v=1',document.currentScript.src).href; // הקובץ נטען גם מ-/rikma/dst/
const HOOP=[200,300],MAXCOL=10,MAXCM=30;
const FONTS=[['Fredoka',600],['Rubik',700],['Varela Round',400],['Secular One',400],['Suez One',400]];
const R={mode:'pic',img:null,name:'',font:0,cm:18,colors:0,fabric:'towel',cloth:'#ece3d2',border:true,offHex:null,thr:{},crop:null,res:null,cv:null,busy:false,err:'',job:0};
document.head.append(el('style',{},'.rkp .btn{min-height:44px;min-width:44px;border:2px solid #0A2A5C}.rkp .btn.ghost{border-color:#7C8CA3}.rkp .btn[aria-pressed=true]{background:#0A2A5C;color:#fff}.rkp .rkgo{background:#0A2A5C;color:#fff}.rkp input[type=color]{width:52px;min-width:52px;height:44px;padding:2px;flex:none}.rkp input[type=text],.rkp input[type=number]{min-height:44px;min-width:0;flex:1;border:1px solid #6B7A90;border-radius:8px;padding:6px 10px;font:inherit}.rkp input[type=text]{width:0}.rkp input[type=number]{flex:none}.rkp input[type=file]{min-height:44px;max-width:100%}.rkp .rkrow{display:flex;gap:8px;align-items:center;margin:6px 0}.rkp .rkrow .btn{flex:none;padding:8px 10px;white-space:nowrap}.rkp p.hint{margin:6px 0}.rkp .rkrow>.hint:nth-child(2){flex:1}.rkp input[type=checkbox]{width:24px;height:24px}'));
let W=null,tmr=0,link=null;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const nameOf=x=>{const[r,g,b]=rgb(x).map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,c=M-m;if(c<.1)return l>.88?'לבן':l<.16?'שחור':l>.6?'אפור בהיר':'אפור';if(l<.09)return'שחור';
  const h=60*(M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4),t=c/(1-Math.abs(2*l-1));if(l>.87&&h>20&&h<75)return'שמנת';
  if(h<14||h>=345)return l<.25?'בורדו':l>.68?'ורוד':'אדום';if(h<42)return l<.42||l<.48&&t<.75||t<.45&&l<.6?(l>.36?'חום בהיר':'חום'):l>.7?'גוון עור':'כתום';if(h<68)return l<.36?'זית':t<.6&&l<.6?'זהב':'צהוב';if(h<165)return l<.24?'ירוק כהה':l>.55?'ירוק בהיר':'ירוק';if(h<190)return'טורקיז';if(h<255)return l<.24?'כחול כהה':l>.6?'תכלת':'כחול';if(h<290)return'סגול';return'ורוד';};
const thread=h=>R.thr[h]||{hex:h,name:nameOf(h)};
const minutes=r=>Math.max(1,Math.round(r.d.stitches/650+r.trims*.1+r.used.length*.5));

async function raster(rough){ // → {rgba,w,h,mm} ברוחב המבוקש
  const mmW=R.cm*10,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let w,h,mm;
  if(R.mode==='name'){
    const [f,wt]=FONTS[R.font],t=R.name.trim().split('\n').map(s=>s.trim()).filter(Boolean),font=s=>`${wt} ${s}px "${f}"`;
    if(!link){link=el('link',{rel:'stylesheet',href:'https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Rubik:wght@700&family=Secular+One&family=Suez+One&family=Varela+Round&display=swap'});await withTimeout(new Promise((ok,no)=>{link.onload=ok;link.onerror=no;document.head.append(link);}),12000,'font').catch(()=>{link=null;throw new Error('font');});}
    await withTimeout(document.fonts.load(font(100),t.join('')),12000,'font');
    x.font=font(100);x.direction='rtl';const ms=t.map(s=>x.measureText(s)),tw=Math.max(...ms.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight)),A=Math.max(...ms.map(m=>m.actualBoundingBoxAscent)),D=Math.max(...ms.map(m=>m.actualBoundingBoxDescent)),lh=(A+D)*1.25,th=A+D+lh*(t.length-1);
    mm=Math.max(.1,Math.max(mmW,mmW*th/tw)/1400);const k=mmW/mm/tw,p=8;w=Math.round(tw*k)+2*p;h=Math.round(th*k)+2*p;c.width=w;c.height=h;
    x.font=font(100*k);x.direction='rtl';x.textAlign='left';x.fillStyle='#1666c0';t.forEach((s,i)=>{const m=ms[i],lw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;x.fillText(s,p+(tw-lw)/2*k+textLeft(x,s),p+(A+lh*i)*k);});
  }else{
    const iw=natW(R.img),ih=natH(R.img),q=R.crop||[0,0,1,1],sw=(q[2]-q[0])*iw,sh=(q[3]-q[1])*ih,mmR=mmW/(R.crop?R.crop[4]:1);
    mm=Math.max(.1,Math.max(mmR,mmR*sh/sw)/(rough?450:1400));w=Math.round(mmR/mm);h=Math.max(20,Math.round(w*sh/sw));c.width=w;c.height=h;x.imageSmoothingQuality='high';x.drawImage(R.img,q[0]*iw,q[1]*ih,sw,sh,0,0,w,h);}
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
    for(let turn=0;turn<3;turn++){const g=await raster(!R.crop);if(id!==R.job)return;const mmW=g.w*g.mm,mmH=g.h*g.mm;
      r=await engine({...g,id,colors:R.mode==='name'?1:R.colors,fabric:R.fabric,border:R.border,offHex:R.mode==='name'?[]:R.offHex,text:R.mode==='name'});if(id!==R.job)return;
      if(R.mode==='name')break;
      if(R.crop){const real=(r.box[2]-r.box[0])/(R.cm*10);if(Math.abs(real-1)<.015)break;R.crop[4]*=real;continue;}
      // הרוחב שביקשו הוא של הרקמה, לא של התמונה עם השוליים: חותכים את השוליים ומריצים שוב
      const b=r.box,fw=(b[2]-b[0])/mmW;R.offHex=r.off.map(i=>r.pal[i].hex);const px=mmW*.02,a=[Math.max(0,(b[0]-px)/mmW),Math.max(0,(b[1]-px)/mmH),Math.min(1,(b[2]+px)/mmW),Math.min(1,(b[3]+px)/mmH)];R.crop=[...a,fw/(a[2]-a[0])];}
    r.d=DST.parse(r.file);R.res=r;paint();
  }catch(e){if(id!==R.job)return;console.warn('rikma',e);R.res=R.cv=null;R.err=e.message==='empty'?'לא נשאר מה לרקום. נסו תמונה אחרת, או סמנו יותר צבעים.':e.message==='font'||e.message==='load'?'לא נטען. בדקו את האינטרנט ונסו שוב.':'לא הצליח עם התמונה הזאת. נסו תמונה פשוטה יותר או רקמה קטנה יותר.';}
  finally{if(id===R.job){R.busy=false;rebuild();}}
}
const hexes=()=>R.res.used.map(k=>thread(R.res.pal[k].hex).hex);
function paint(){const c=document.createElement('canvas');DST.draw(c,R.res.d,hexes(),1500,R.cloth);R.cv=c;}
function warns(r){const o=[],a=Math.min(r.d.w,r.d.h),b=Math.max(r.d.w,r.d.h);
  if(a>HOOP[0]||b>HOOP[1])o.push('הרקמה גדולה מהחישוק (20 על 30 ס״מ). הקטינו אותה.');
  if(r.used.length>MAXCOL)o.push('יש יותר מ-10 צבעים. הורידו צבעים.');
  if(r.lost>.025)o.push('חלק מהפרטים דקים מדי לחוט ונעלמו. אפשר להגדיל את הרקמה.');
  if(R.mode==='pic'&&r.trims>240)o.push('התמונה מפורטת מאוד. לוגו או ציור פשוט יוצאים יפה יותר מצילום.');if(minutes(r)>60)o.push('זו עבודה ארוכה במכונה. רקמה קטנה יותר, או צבע שנשאר בד, יקצרו אותה.');return o;}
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
    const src=R.mode==='pic'?[el('input',{type:'file',accept:IMG_ACC,'aria-label':'בחירת תמונה לרקמה',on:{change:ev=>{const fl=[...ev.target.files];ev.target.value='';readImages(fl,1,2400).then(a=>{if(!a.length)return;R.img=a[0].img;R.crop=R.offHex=null;R.colors=0;R.thr={};R.res=R.cv=null;make();});}}}),
        el('p',{class:'hint'},'הכי יפה: לוגו, ציור או איור עם צבעים ברורים. פנים מצילום לא יוצאות טוב.')]
      :[(()=>{const t=el('textarea',{rows:2,dir:'auto',maxlength:60,placeholder:'למשל: הושעיה','aria-label':'השם או הכיתוב',style:'font-size:1.2rem',on:{input:e=>{R.name=e.target.value;},change:()=>make()}});t.value=R.name;return t;})(),
        el('div',{class:'inline',role:'group','aria-label':'גופן'},FONTS.map(([f],i)=>{const b=B('אבג '+(i+1),()=>{R.font=i;make();},R.font===i);b.style.fontFamily='"'+f+'"';return b;})),el('div',{class:'inline'},B('להכין',make))];
    const what=sec('מה לרקום?',true,pick('מה לרקום','mode',[['pic','🖼️ תמונה'],['name','✍️ שם או כיתוב']],()=>{R.res=R.cv=null;R.job++;R.busy=false;ready()?make():rebuild();}),...src,
      R.busy?el('p',{class:'hint',role:'status'},'🧵 מכין את הרקמה… כמה שניות.'):null,R.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+R.err):null);
    if(!R.res)return[el('div',{class:'rkp'},what)];
    const r=R.res,cm=v=>{v=Math.max(2,Math.min(MAXCM,Math.round(v*2)/2||12));if(v===R.cm)return;R.cm=v;const i=document.getElementById('rkcm');if(i)i.value=v;later();};
    const size=sec('גודל ובד',true,el('div',{class:'inline'},B('−',()=>cm(R.cm-1),false),el('label',{for:'rkcm'},'רוחב בס״מ'),el('input',{id:'rkcm',type:'number',inputmode:'decimal',min:2,max:MAXCM,step:.5,value:R.cm,style:'width:90px',on:{change:e=>cm(+e.target.value)}}),B('+',()=>cm(R.cm+1),false)),
      el('p',{class:'hint'},`יוצא ${(r.d.w/10).toFixed(1)} על ${(r.d.h/10).toFixed(1)} ס״מ · ${r.d.stitches.toLocaleString('he-IL')} תפרים · בערך ${minutes(r)} דקות במכונה`),
      ...warns(r).map(t=>el('p',{class:'hint',role:'alert',style:'color:#8A5A00;font-weight:700'},'⚠ '+t)),
      pick('סוג הבד','fabric',[['towel','מגבת או חלוק'],['smooth','בד חלק']],make),
      el('label',{class:'inline'},'צבע הבד בתצוגה ',el('input',{type:'color',value:R.cloth,on:{change:e=>{R.cloth=e.target.value;paint();rebuild();}}})));
    const off=new Set(r.off),row=k=>{const h=r.pal[k].hex,t=thread(h),on=!off.has(k),set=p=>{R.thr[h]={...thread(h),...p};paint();rebuild();};
      return el('div',{class:'rkrow'},on?el('span',{class:'hint'},(r.used.indexOf(k)+1||'')+'.'):null,el('input',{type:'color',value:t.hex,disabled:on?undefined:'','aria-label':'צבע החוט',on:{change:e=>set({hex:e.target.value,name:nameOf(e.target.value)})}}),
        on?el('input',{type:'text',maxlength:40,value:t.name,'aria-label':'שם או מספר החוט',on:{change:e=>set({name:e.target.value.trim()||nameOf(t.hex)})}}):el('span',{class:'hint'},t.name+' · נשאר בד'),
        R.mode==='pic'?B(on?'לא לרקום':'לרקום',()=>{const o=new Set(off);on?o.add(k):o.delete(k);if(o.size>=r.pal.length){toast('חייב להישאר צבע אחד');return;}R.offHex=[...o].map(i=>r.pal[i].hex);R.crop=[0,0,1,1,1];make();},false):null);};
    const cols=sec('חוטים, לפי סדר הרקמה',true,...r.used.map(row),...r.off.map(row),
      R.mode==='pic'?el('div',{class:'inline'},B('פחות צבעים',()=>{const n=r.pal.length-1;if(n<1)return;R.colors=n;R.offHex=null;R.crop=null;make();},false),B('יותר צבעים',()=>{if(r.pal.length>=12)return;R.colors=r.pal.length+1;R.offHex=null;R.crop=null;make();},false)):null,
      el('label',{class:'hint',style:'display:flex;gap:8px;align-items:center'},el('input',{type:'checkbox',checked:R.border?'':undefined,on:{change:e=>{R.border=e.target.checked;make();}}}),'קו רקום מסביב לשטחים גדולים'));
    const out=sec('הקובץ',true,el('div',{class:'inline'},B('⬇️ קובץ למכונה (DST)',save),B('תמונה של הרקמה',savePic,false)),el('p',{class:'hint'},'קובץ DST לא שומר צבעים. את החוטים בוחרים במכונה, לפי הסדר שלמעלה. לפני עבודה ללקוח כדאי לרקום פעם אחת לניסיון.'));
    return[el('div',{class:'rkp'},what,size,cols,out)];}
};
})();
