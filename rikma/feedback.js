/* S-367: הרוקמת שולחת להושעיה קובץ DST ותמונה של מה שיצא, כדי לתקן את התוכנה; הושעיה רואה את זה בסטודיו, מצב מנהל.
   עם קוד משתמש (rikma_key, מהדף rikma/): כל הורדת קובץ נשמרת לבד, והרוקמת רק מוסיפה צילום לאותה עבודה. ניסיונות שלא הורדו לא נשמרים, וגם לא התמונה המקורית.
   נטען מ-studio/rikma.js (לא בדף של הלקוח). הכלים (el, sec, toast…) מהדף שמארח. השרת: supabase/functions/rikma-feedback. שינוי כאן = להעלות ?v= ב-rikma.js */
window.RikmaFeed=(()=>{
'use strict';
const URL_='https://sccivxenkyzxolpraexf.supabase.co/functions/v1/rikma-feedback',KEY='sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz';
const F={file:null,photos:[],note:'',orig:false,busy:false,sent:0,err:'',open:false},PAL=['#1f3d73','#b5342c','#d9a521','#2f7d4f','#7d244c','#4a4a4a','#e08a3c','#5b9bd5','#8a5fb0','#a8763e'];
const ERR={too_many:'נשלחו היום הרבה קבצים. אפשר לנסות שוב מחר.',file_size:'הקובץ גדול מדי.',bad_dst:'זה לא קובץ DST.',too_big:'התמונות גדולות מדי. שלחו פחות תמונות.',not_admin:'צריך להיכנס כמנהל.',bad_key:'הקוד לא פעיל. צאו והיכנסו שוב עם הקוד.',too_many_codes:'היו הרבה ניסיונות. נסו שוב בעוד רבע שעה.',four:'אפשר עד 4 תמונות לעבודה.'};
const key=()=>{try{return localStorage.getItem('rikma_key')||'';}catch(e){return'';}};
async function call(body,tok,k){const r=await withTimeout(fetch(URL_,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY,...(tok?{Authorization:'Bearer '+tok}:{}),...(k?{'x-rikma-key':k}:{})},body:JSON.stringify(body)}),90000,'time'),j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error(j.error||'net');return j;}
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
// ── שמירה אוטומטית ועבודות של הרוקמת ──
const M={items:null,busy:false,err:'',open:null,save:'',last:null,up:''};
async function mine(){if(M.busy)return;M.busy=true;M.err='';try{M.items=(await call({action:'mine'},null,key())).items;}catch(e){console.warn('rikma mine',e);M.err=ERR[e.message]||'הרשימה לא נטענה. בדקו את האינטרנט.';}finally{M.busy=false;rebuild();}}
async function push(body){M.save='busy';M.last=body;rebuild();try{await call(body,null,key());M.save='ok';M.last=null;await mine();}catch(e){console.warn('rikma save',e);M.save=ERR[e.message]||'הקובץ ירד, אבל לא נשמר אצל הושעיה. בדקו את האינטרנט.';rebuild();}}
// נקרא מההורדה עצמה. הכול נלקח מיד, כי הרקמה על המסך יכולה להשתנות בזמן השליחה
async function auto(R,ctx,file){if(!key()||!R.res)return;const info={...ctx.info(),file},dst=new Blob([R.res.file]);try{const sim=await jpg(R.cv,1200);await push({action:'save',version:String(ctx.ver),info,file:await b64(dst),sim:await b64(sim)});}catch(e){console.warn(e);}}
function autoNote(B){if(!key())return el('p',{class:'hint'},'רוצים שהעבודה תישמר לבד? ',el('a',{href:new URL('./',location.href.replace(/dst\/.*$/,'')).href,target:'_top'},'נכנסים עם הקוד'),'.');
  const s=M.save;return el('p',{class:'hint',role:'status'},!s?'💾 כשמורידים, הקובץ ותמונת הרקמה נשמרים לבד אצל הושעיה. התמונה המקורית לא נשמרת.':s==='busy'?'💾 שומר…':s==='ok'?'✓ נשמר. אחרי הרקמה מוסיפים צילום ב"📷 העבודות שלי", למטה.':'⚠ '+s,s&&s!=='busy'&&s!=='ok'&&M.last?el('span',{style:'display:block;margin-top:6px'},B('לשמור שוב',()=>push(M.last),false)):null);}
async function addTo(it,files){if(M.up)return;const left=4-it.photos.length;if(files.length>left)toast('אפשר עד 4 תמונות לעבודה');M.up=it.id;rebuild();
  try{const ph=[];for(const f of files.slice(0,left)){const a=await readImages([f],1,1800);if(a.length)ph.push(await b64(await jpg(a[0].img,1800)));}if(ph.length){await call({action:'photo',id:it.id,photos:ph},null,key());toast('✓ הצילום נשלח להושעיה');await mine();}}
  catch(e){console.warn('rikma photo',e);toast(ERR[e.message]||'הצילום לא נשלח. בדקו את האינטרנט ונסו שוב.');}finally{M.up='';rebuild();}}
async function noteTo(it){try{await call({action:'photo',id:it.id,note:it.note||''},null,key());toast('✓ נשמר');}catch(e){toast(ERR[e.message]||'לא נשמר. נסו שוב.');}}
function works(B){if(!key())return null;if(!M.items&&!M.busy&&!M.err)setTimeout(mine);
  const n=(M.items||[]).filter(i=>!i.photos.length).length,img=(u,t)=>el('figure',{style:'margin:0'},el('img',{src:u,alt:t,loading:'lazy',style:'width:100%;border-radius:8px;display:block'}),el('figcaption',{class:'hint'},t));
  const card=it=>{const up=M.up===it.id,ta=el('textarea',{rows:2,maxlength:1500,dir:'auto','aria-label':'הערה לעבודה '+it.num,placeholder:'לא חובה. למשל: בפינות יצא פחות חוט',on:{input:e=>{it.note=e.target.value;}}});ta.value=it.note||'';
    return el('div',{class:'rkpics'},el('h3',{},'עבודה '+it.num+(it.name?' · '+it.name.replace(/\.dst$/i,''):'')),el('p',{class:'hint'},new Date(it.at).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'})+(it.w?` · ${(it.w/10).toFixed(1)} על ${(it.h/10).toFixed(1)} ס״מ`:'')),
      el('div',{class:'rkpick'},it.sim?img(it.sim,'מה האתר הראה'):null,it.photos.map((u,i)=>img(u,'מה יצא'+(it.photos.length>1?' '+(i+1):'')))),
      up?el('p',{class:'hint',role:'status'},'שולח את הצילום…'):it.photos.length<4?el('label',{class:'btn'+(it.photos.length?' ghost':''),style:'display:inline-flex;align-items:center;cursor:pointer;position:relative;overflow:hidden'},it.photos.length?'📷 עוד צילום':'📷 להוסיף צילום של מה שיצא',el('input',{type:'file',accept:IMG_ACC,multiple:'','aria-label':'להוסיף צילום לעבודה '+it.num,style:'position:absolute;inset:0;opacity:0;font-size:40px;cursor:pointer',on:{change:e=>{const l=[...e.target.files];e.target.value='';if(l.length)addTo(it,l);}}})):null,
      it.photos.length?el('div',{},el('p',{style:'color:#1B6B3A;font-weight:700;margin:6px 0'},'✓ הצילום אצל הושעיה'),ta,B('לשמור הערה',()=>noteTo(it),false)):null);};
  const d=el('details',{class:'sec',style:'margin-top:12px',open:(M.open==null?n>0:M.open)?'':undefined},el('summary',{},'📷 העבודות שלי'+(n?' · '+n+' מחכות לצילום':'')),el('div',{class:'body'},el('p',{class:'hint'},'כל קובץ שהורדתם נשמר כאן. אחרי שרקמתם, מוסיפים צילום של מה שיצא. אפשר גם מהטלפון, עם אותו קוד.'),
    M.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+M.err):null,M.busy&&!M.items?el('p',{class:'hint',role:'status'},'טוען…'):null,M.items&&!M.items.length?el('p',{class:'hint'},'עוד לא הורדתם קובץ.'):null,...(M.items||[]).map(card),M.err?B('לנסות שוב',mine,false):null));
  d.addEventListener('toggle',()=>{if(d.isConnected)M.open=d.open;});return d;}
function box(R,B,ctx){const f=F.file,scr=!f&&!!R.res&&!R.busy,small=c=>{c.setAttribute('aria-hidden','true');return el('div',{class:'rkth'},c);};
  const thumb=(im,i)=>{const c=im._t||(im._t=(()=>{const t=document.createElement('canvas'),k=Math.min(1,300/Math.max(natW(im),natH(im)));t.width=natW(im)*k;t.height=natH(im)*k;t.getContext('2d').drawImage(im,0,0,t.width,t.height);return t;})());return el('div',{},small(c),B('✕ להסיר תמונה '+(i+1),()=>{F.photos.splice(i,1);rebuild();},false));};
  const note=el('textarea',{rows:3,maxlength:1500,dir:'auto',placeholder:'למשל: בפינות יצא פחות חוט','aria-label':'מה יצא טוב ומה לתקן',on:{input:e=>{F.note=e.target.value;}}});note.value=F.note;
  const d=el('details',{class:'sec',style:'margin-top:12px',open:F.open?'':undefined},el('summary',{},key()?'📤 לשלוח קובץ אחר':'📤 לשלוח להושעיה מה שיצא'),el('div',{class:'body'},el('p',{class:'hint'},'רקמתם? שלחו את הקובץ ותמונה של מה שיצא. ככה משפרים את התוכנה.'),
    F.sent?el('p',{role:'status',style:'color:#1B6B3A;font-weight:700;margin:0'},'✓ נשלח, תודה! זו שליחה מספר '+F.sent+'.'):null,
    el('b',{class:'rklb'},'הקובץ'),f?el('div',{},small(f.c),el('p',{class:'hint'},'📎 '+f.name+(f.ver?' · גרסה '+f.ver:'')),B('✕ להסיר את הקובץ',()=>{F.file=null;rebuild();},false)):el('p',{class:'hint'},scr?'יישלח הקובץ שעכשיו על המסך. רקמתם קובץ אחר? בחרו אותו:':'בחרו את קובץ ה-DST שרקמתם:'),
    f?null:el('input',{type:'file',accept:'.dst,.DST,application/octet-stream','aria-label':'בחירת קובץ DST',on:{change:e=>pickDst(e.target.files[0])}}),
    el('b',{class:'rklb'},'תמונה של הרקמה על הבד'),F.photos.length?el('div',{class:'rkpick'},F.photos.map(thumb)):null,
    F.photos.length<4?el('input',{type:'file',accept:IMG_ACC,multiple:'','aria-label':'תמונות של הרקמה על הבד',on:{change:e=>{const l=[...e.target.files];e.target.value='';addPhotos(l);}}}):null,
    el('p',{class:'hint'},'הכי עוזר: תמונה אחת של הכול, ואחת מקרוב של מה שלא יצא טוב.'),el('b',{class:'rklb'},'מה יצא טוב ומה לתקן?'),note,
    scr&&R.mode==='pic'&&R.img?el('label',{class:'hint',style:'display:flex;gap:8px;align-items:center;min-height:44px'},el('input',{type:'checkbox',checked:F.orig?'':undefined,on:{change:e=>{F.orig=e.target.checked;}}}),'לשלוח גם את התמונה המקורית, כדי שאפשר יהיה לנסות עליה את התיקון'):null,
    F.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+F.err):null,F.busy?el('p',{class:'hint',role:'status'},'שולח…'):el('div',{class:'inline'},B('📤 לשלוח',()=>send(R,ctx)))));d.addEventListener('toggle',()=>{F.open=d.open;});return d;}
// ── אצל הושעיה, בסטודיו ──
const I={items:null,busy:false,err:'',open:false,all:false};
const token=async()=>{const{data}=await sb.auth.getSession();return data&&data.session&&data.session.access_token;};
async function load(){if(I.busy)return;I.busy=true;I.err='';rebuild();try{const t=await token();if(!t)throw new Error('not_admin');I.items=(await call({action:'list'},t)).items;}catch(e){console.warn('rikma feedback',e);I.err=ERR[e.message]||'לא נטען. בדקו את האינטרנט ונסו שוב.';}finally{I.busy=false;rebuild();}}
async function mark(it,done){try{await call({action:'done',id:it.id,done},await token());it.done=done;rebuild();}catch(e){toast('לא נשמר. נסו שוב.');}}
async function getDst(it){try{const r=await withTimeout(fetch(it.dst),30000,'time');if(!r.ok)throw new Error('net');download(await r.blob(),'rikma-'+it.num+'.dst');}catch(e){toast('הקובץ לא ירד. לחצו על "לרענן" ונסו שוב.');}}
function inbox(B){const pic=(u,t)=>u?el('a',{href:u,target:'_blank',rel:'noopener',style:'display:grid;gap:4px;color:inherit'},el('img',{src:u,alt:t,loading:'lazy',style:'width:100%;border-radius:8px'}),el('small',{},t)):null;
  const card=it=>el('div',{class:'rkpics'},el('h3',{},'עבודה '+it.num+(it.info.text||it.info.file?' · '+(it.info.text||it.info.file.replace(/\.dst$/i,'')):'')+(it.done?' · ✓ טופל':'')),el('p',{class:'hint'},new Date(it.at).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'})+' · '+(it.version?'גרסה '+it.version:'גרסה לא ידועה')+(it.info.w?` · ${(it.info.w/10).toFixed(1)} על ${(it.info.h/10).toFixed(1)} ס״מ`:'')),
    it.note?el('p',{style:'margin:0;white-space:pre-wrap;overflow-wrap:anywhere'},it.note):null,el('div',{class:'rkpick'},pic(it.sim,'מה האתר הראה'),it.photos.map((u,i)=>pic(u,'מה יצא'+(it.photos.length>1?' '+(i+1):''))),pic(it.orig,'התמונה המקורית')),it.photos.length?null:el('p',{class:'hint'},'⏳ מחכה לצילום של הרוקמת'),
    el('div',{class:'inline'},it.dst?B('⬇️ קובץ DST',()=>getDst(it),false):null,B(it.done?'להחזיר ללא טופל':'✓ טופל',()=>mark(it,!it.done),false)));
  const all=I.items||[],got=all.filter(i=>i.photos.length||!i.auto),wait=all.length-got.length;
  const d=el('details',{class:'sec',open:I.open?'':undefined},el('summary',{},'📥 תוצאות שהרוקמת שלחה'),el('div',{class:'body'},I.busy?el('p',{class:'hint',role:'status'},'טוען…'):null,I.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+I.err):null,
    I.items&&!got.length?el('p',{class:'hint'},'עוד אין צילומים.'):null,...(I.all?all:got).map(card),I.busy?null:el('div',{class:'inline'},B('🔄 לרענן',load,false),wait?B(I.all?'רק עם צילום':'עוד '+wait+' מחכות לצילום',()=>{I.all=!I.all;rebuild();},false):null)));
  d.addEventListener('toggle',()=>{I.open=d.open;if(d.open&&!I.items&&!I.busy&&!I.err)load();});return d;}
return{box,inbox,works,auto,autoNote,F,M};
})();
