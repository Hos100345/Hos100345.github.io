/* S-367: הרוקמת שולחת להושעיה קובץ DST ותמונה של מה שיצא, כדי לתקן את התוכנה; הושעיה רואה את זה בסטודיו, מצב מנהל.
   נטען מ-studio/rikma.js (לא בדף של הלקוח). הכלים (el, sec, toast…) מהדף שמארח. השרת: supabase/functions/rikma-feedback. שינוי כאן = להעלות ?v= ב-rikma.js */
window.RikmaFeed=(()=>{
'use strict';
const URL_='https://sccivxenkyzxolpraexf.supabase.co/functions/v1/rikma-feedback',KEY='sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz';
const F={file:null,photos:[],note:'',orig:false,busy:false,sent:0,err:'',open:false},PAL=['#1f3d73','#b5342c','#d9a521','#2f7d4f','#7d244c','#4a4a4a','#e08a3c','#5b9bd5','#8a5fb0','#a8763e'];
const ERR={too_many:'נשלחו היום הרבה קבצים. אפשר לנסות שוב מחר.',file_size:'הקובץ גדול מדי.',bad_dst:'זה לא קובץ DST.',too_big:'התמונות גדולות מדי. שלחו פחות תמונות.',not_admin:'צריך להיכנס כמנהל.'};
async function call(body,tok){const r=await withTimeout(fetch(URL_,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY,...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify(body)}),90000,'time'),j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error(j.error||'net');return j;}
const b64=async blob=>{const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);};
const jpg=(src,max)=>{const w=natW(src),h=natH(src),k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(src,0,0,c.width,c.height);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('pic')),'image/jpeg',.86));};
// הגרסה כתובת בתוך הקובץ (LA:rikma-12). קובץ ישן יותר: לא ידוע
const verOf=u=>(/rikma-(\d+)/.exec(String.fromCharCode(...u.subarray(0,20)))||[])[1]||'';
async function pickDst(f){if(!f)return;try{const u=new Uint8Array(await f.arrayBuffer()),d=DST.parse(u),c=document.createElement('canvas');DST.draw(c,d,Array.from({length:d.colors},(_,i)=>PAL[i%PAL.length]),900,'#ece3d2');F.file={name:f.name,u,d,c,ver:verOf(u)};F.err='';}catch(e){F.err='זה לא קובץ DST. בחרו את הקובץ ששמרתם מהתוכנה.';}rebuild();}
async function addPhotos(files){for(const f of files){if(F.photos.length>=4){toast('אפשר עד 4 תמונות');break;}const a=await readImages([f],1,1800);if(a.length)F.photos.push(a[0].img);}rebuild();}
async function send(R,ctx){if(F.busy)return;const f=F.file;if(!f&&!R.res&&!F.photos.length){toast('בחרו קובץ או תמונה');return;}
  F.busy=true;F.err='';rebuild();
  try{const d=f?f.d:R.res&&R.res.d,info={from:f?'file':'screen',...(d?{w:+d.w.toFixed(1),h:+d.h.toFixed(1),stitches:d.stitches,colors:d.colors}:{}),...(f?{name:f.name.slice(0,80)}:R.res?ctx.info():{})};
    const body={action:'send',version:f?f.ver:R.res?String(ctx.ver):'',note:F.note,info,photos:[]};
    if(f||R.res){body.file=await b64(new Blob([f?f.u:R.res.file]));body.sim=await b64(await jpg(f?f.c:R.cv,1400));}
    if(!f&&F.orig&&R.mode==='pic'&&R.img)body.orig=await b64(await jpg(R.img,1800));
    for(const p of F.photos)body.photos.push(await b64(await jpg(p,1800)));
    F.sent=(await call(body)).num;F.file=null;F.photos=[];F.note='';F.orig=false;
  }catch(e){console.warn('rikma feedback',e);F.err=ERR[e.message]||'לא נשלח. בדקו את האינטרנט ונסו שוב. מה שמילאתם נשאר כאן.';}
  finally{F.busy=false;rebuild();}}
function box(R,B,ctx){const f=F.file,scr=!f&&!!R.res&&!R.busy,small=c=>{c.setAttribute('aria-hidden','true');return el('div',{class:'rkth'},c);};
  const thumb=(im,i)=>{const c=im._t||(im._t=(()=>{const t=document.createElement('canvas'),k=Math.min(1,300/Math.max(natW(im),natH(im)));t.width=natW(im)*k;t.height=natH(im)*k;t.getContext('2d').drawImage(im,0,0,t.width,t.height);return t;})());return el('div',{},small(c),B('✕ להסיר תמונה '+(i+1),()=>{F.photos.splice(i,1);rebuild();},false));};
  const note=el('textarea',{rows:3,maxlength:1500,dir:'auto',placeholder:'למשל: בפינות יצא פחות חוט','aria-label':'מה יצא טוב ומה לתקן',on:{input:e=>{F.note=e.target.value;}}});note.value=F.note;
  const d=el('details',{class:'sec',style:'margin-top:12px',open:F.open?'':undefined},el('summary',{},'📤 לשלוח להושעיה מה שיצא'),el('div',{class:'body'},el('p',{class:'hint'},'רקמתם? שלחו את הקובץ ותמונה של מה שיצא. ככה משפרים את התוכנה.'),
    F.sent?el('p',{role:'status',style:'color:#1B6B3A;font-weight:700;margin:0'},'✓ נשלח, תודה! זו שליחה מספר '+F.sent+'.'):null,
    el('b',{class:'rklb'},'הקובץ'),f?el('div',{},small(f.c),el('p',{class:'hint'},'📎 '+f.name+(f.ver?' · גרסה '+f.ver:'')),B('✕ להסיר את הקובץ',()=>{F.file=null;rebuild();},false)):el('p',{class:'hint'},scr?'יישלח הקובץ שעכשיו על המסך. רקמתם קובץ אחר? בחרו אותו:':'בחרו את קובץ ה-DST שרקמתם:'),
    f?null:el('input',{type:'file',accept:'.dst,.DST,application/octet-stream','aria-label':'בחירת קובץ DST',on:{change:e=>pickDst(e.target.files[0])}}),
    el('b',{class:'rklb'},'תמונה של הרקמה על הבד'),F.photos.length?el('div',{class:'rkpick'},F.photos.map(thumb)):null,
    F.photos.length<4?el('input',{type:'file',accept:IMG_ACC,multiple:'','aria-label':'תמונות של הרקמה על הבד',on:{change:e=>{const l=[...e.target.files];e.target.value='';addPhotos(l);}}}):null,
    el('p',{class:'hint'},'הכי עוזר: תמונה אחת של הכול, ואחת מקרוב של מה שלא יצא טוב.'),el('b',{class:'rklb'},'מה יצא טוב ומה לתקן?'),note,
    scr&&R.mode==='pic'&&R.img?el('label',{class:'hint',style:'display:flex;gap:8px;align-items:center;min-height:44px'},el('input',{type:'checkbox',checked:F.orig?'':undefined,on:{change:e=>{F.orig=e.target.checked;}}}),'לשלוח גם את התמונה המקורית, כדי שאפשר יהיה לנסות עליה את התיקון'):null,
    F.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+F.err):null,F.busy?el('p',{class:'hint',role:'status'},'שולח…'):el('div',{class:'inline'},B('📤 לשלוח',()=>send(R,ctx)))));d.addEventListener('toggle',()=>{F.open=d.open;});return d;}
// ── אצל הושעיה, בסטודיו ──
const I={items:null,busy:false,err:'',open:false};
const token=async()=>{const{data}=await sb.auth.getSession();return data&&data.session&&data.session.access_token;};
async function load(){if(I.busy)return;I.busy=true;I.err='';rebuild();try{const t=await token();if(!t)throw new Error('not_admin');I.items=(await call({action:'list'},t)).items;}catch(e){console.warn('rikma feedback',e);I.err=ERR[e.message]||'לא נטען. בדקו את האינטרנט ונסו שוב.';}finally{I.busy=false;rebuild();}}
async function mark(it,done){try{await call({action:'done',id:it.id,done},await token());it.done=done;rebuild();}catch(e){toast('לא נשמר. נסו שוב.');}}
async function getDst(it){try{const r=await withTimeout(fetch(it.dst),30000,'time');if(!r.ok)throw new Error('net');download(await r.blob(),'rikma-'+it.num+'.dst');}catch(e){toast('הקובץ לא ירד. לחצו על "לרענן" ונסו שוב.');}}
function inbox(B){const pic=(u,t)=>u?el('a',{href:u,target:'_blank',rel:'noopener',style:'display:grid;gap:4px;color:inherit'},el('img',{src:u,alt:t,loading:'lazy',style:'width:100%;border-radius:8px'}),el('small',{},t)):null;
  const card=it=>el('div',{class:'rkpics'},el('h3',{},'שליחה '+it.num+(it.done?' · ✓ טופל':'')),el('p',{class:'hint'},new Date(it.at).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'})+' · '+(it.version?'גרסה '+it.version:'גרסה לא ידועה')+(it.info.w?` · ${(it.info.w/10).toFixed(1)} על ${(it.info.h/10).toFixed(1)} ס״מ`:'')),
    it.note?el('p',{style:'margin:0;white-space:pre-wrap;overflow-wrap:anywhere'},it.note):null,el('div',{class:'rkpick'},it.photos.map((u,i)=>pic(u,'על הבד '+(i+1))),pic(it.sim,'במחשב'),pic(it.orig,'התמונה המקורית')),
    el('div',{class:'inline'},it.dst?B('⬇️ קובץ DST',()=>getDst(it),false):null,B(it.done?'להחזיר ללא טופל':'✓ טופל',()=>mark(it,!it.done),false)));
  const d=el('details',{class:'sec',open:I.open?'':undefined},el('summary',{},'📥 תוצאות שהרוקמת שלחה'),el('div',{class:'body'},I.busy?el('p',{class:'hint',role:'status'},'טוען…'):null,I.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+I.err):null,
    I.items&&!I.items.length?el('p',{class:'hint'},'עוד לא נשלח כלום.'):null,...(I.items||[]).map(card),I.busy?null:el('div',{class:'inline'},B('🔄 לרענן',load,false))));
  d.addEventListener('toggle',()=>{I.open=d.open;if(d.open&&!I.items&&!I.busy&&!I.err)load();});return d;}
return{box,inbox,F};
})();
