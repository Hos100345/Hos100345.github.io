/* S-368: הזמנת רקמה. הלקוח (דף rikma/shop/): פרטים, כמות, איסוף או משלוח, ושליחה. הושעיה (סטודיו, מצב מנהל): רשימת ההזמנות והעברה לרוקמת.
   המחיר והאם המכירה פתוחה נקבעים בשרת (supabase/functions/rikma-order), לא כאן. נטען מ-studio/rikma.js; שינוי = להעלות שם ?v= */
window.RikmaOrder=(()=>{
'use strict';
const API='https://sccivxenkyzxolpraexf.supabase.co/functions/v1/rikma-order',KEY='sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz',WA='972505918734';
const S={name:'',phone:'',email:'',how:'whatsapp',del:'',city:'',street:'',house:'',zip:'',color:'',note:'',qty:1,busy:false,err:'',done:null};
try{const c=JSON.parse(localStorage.getItem('studio.customer')||'{}');S.name=c.name||'';S.phone=c.phone||'';S.email=c.email||'';if(c.how==='phone'||c.how==='email')S.how=c.how;}catch(e){}
const ERR={closed:'ההזמנות של הרקמה עוד לא נפתחו. אפשר לכתוב לנו בוואטסאפ.',too_many:'נשלחו היום הרבה הזמנות. אפשר לכתוב לנו בוואטסאפ.',invalid_phone:'בדקו את מספר הטלפון.',invalid_email:'בדקו את המייל.',invalid_address:'חסרים פרטים בכתובת.',no_name:'כתבו את השם שלכם.',not_admin:'צריך להיכנס כמנהל.',price:'המחיר התעדכן. רעננו את הדף ונסו שוב.'};
async function call(body,tok){const r=await withTimeout(fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY,...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify(body)}),90000,'time'),j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error(j.error||'net');return j;}
const b64=async blob=>{const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);};
const jpg=(src,max)=>{const w=natW(src),h=natH(src),k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(src,0,0,c.width,c.height);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('jpg')),'image/jpeg',.88));};
function check(){if(S.name.trim().length<2)return['no_name','name'];if(S.how==='email'){if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(S.email.trim()))return['invalid_email','email'];}else if(!/^(0|972)5\d{8}$/.test(S.phone.replace(/\D/g,'')))return['invalid_phone','phone'];
  if(!S.del)return['del','del'];if(S.del==='ship'&&(S.city.trim().length<2||S.street.trim().length<2||!S.house.trim()))return['invalid_address',S.city.trim().length<2?'city':S.street.trim().length<2?'street':'house'];return null;}
async function send(R,ctx){if(S.busy)return;const bad=check();if(bad){S.err=bad[0]==='del'?'בחרו איך לקבל את ההזמנה.':ERR[bad[0]];rebuild();const q=document.querySelector('[data-o="'+bad[1]+'"]');if(q)q.focus();return;}
  S.busy=true;S.err='';rebuild();
  try{const it=ctx.it,n=Math.max(1,S.qty),body={action:'send',product:it.id,qty:n,price:it.p*n,name:S.name.trim(),phone:S.how==='email'?'':S.phone.trim(),email:S.how==='email'?S.email.trim():'',how:S.how,delivery:S.del,address:S.del==='ship'?{city:S.city.trim(),street:S.street.trim(),house:S.house.trim(),zip:S.zip.trim()}:null,color:S.color.trim(),note:S.note.trim(),version:String(ctx.ver),info:ctx.info()};
    body.file=await b64(new Blob([R.res.file]));body.sim=await b64(await jpg(R.cv,1400));const sh=await ctx.shot();if(sh)body.shot=await b64(await jpg(sh,1200));if(R.mode==='pic'&&R.img)body.orig=await b64(await jpg(R.img,1800));
    const j=window.RIKMA_PREVIEW?{num:0,price:body.price}:await call(body);S.done={num:j.num,price:j.price,slow:ctx.minutes>60};try{localStorage.setItem('studio.customer',JSON.stringify({name:S.name,phone:S.phone,email:S.email,how:S.how}));}catch(e){}
  }catch(e){console.warn('rikma order',e);S.err=ERR[e.message]||'לא נשלח. בדקו את האינטרנט ונסו שוב. מה שמילאתם נשאר כאן.';}
  finally{S.busy=false;rebuild();}}
function box(R,B,ctx){const it=ctx.it,total=it.p*S.qty;
  if(S.done){const d=S.done;return sec('ההזמנה נשלחה ✓',true,el('p',{role:'status',class:'rko-ok'},window.RIKMA_PREVIEW?'זה דף ניסיון, ולכן שום דבר לא נשלח. ככה הלקוח יראה את הסוף.':'קיבלנו! מספר ההזמנה שלכם: '+d.num),el('p',{class:'rko-sum'},it.n+(S.qty>1?' × '+S.qty:'')+' · '+d.price+' ₪'),
    el('p',{class:'hint'},(S.how==='phone'?'נתקשר אליכם':S.how==='email'?'נכתוב לכם במייל':'נכתוב לכם בוואטסאפ')+' לאשר את הצבע'+(d.slow?', המחיר':'')+' ואת התשלום. מתחילים לרקום רק אחרי שאישרתם.'),el('div',{class:'inline'},B('להזמין עוד מוצר',()=>{S.done=null;S.qty=1;rebuild();},false)));}
  const f=(k,label,at={},area)=>{const i=el(area?'textarea':'input',{type:area?undefined:'text','data-o':k,maxlength:120,...at,on:{input:e=>{S[k]=e.target.value;}}});i.value=S[k];return el('label',{class:'rko-f'},el('span',{},label),i);};
  const grp=(label,k,opts)=>el('div',{class:'rko-g',role:'group','aria-label':label},el('b',{},label),el('div',{class:'inline'},opts.map(([v,t],i)=>{const b=B(t,()=>{S[k]=v;S.err='';rebuild();},S[k]===v);if(!i)b.dataset.o=k;return b;})));
  return sec('מזמינים',true,el('p',{class:'rko-sum'},el('b',{},it.n),' · ',el('b',{},total+' ₪')),
    el('div',{class:'rkstep',role:'group','aria-label':'כמה'},el('span',{},'כמה?'),B('−',()=>{if(S.qty>1){S.qty--;rebuild();}},false),el('output',{dir:'ltr'},S.qty),B('+',()=>{if(S.qty<20){S.qty++;rebuild();}},false)),
    f('color','באיזה צבע המוצר? (לא חובה)',{placeholder:'למשל: לבן'}),f('name','השם שלכם',{autocomplete:'name'}),
    grp('איך נוח שנדבר?','how',[['whatsapp','💬 וואטסאפ'],['phone','📞 טלפון'],['email','✉️ מייל']]),S.how==='email'?f('email','המייל שלכם',{type:'email',dir:'ltr',autocomplete:'email',inputmode:'email'}):f('phone','מספר הטלפון שלכם',{type:'tel',dir:'ltr',autocomplete:'tel',inputmode:'tel'}),
    grp('איך לקבל את ההזמנה?','del',[['pickup','🏠 איסוף ממצפה יריחו, חינם'],['ship','🚚 משלוח']]),
    S.del==='ship'?el('div',{class:'rko-a'},f('city','יישוב',{autocomplete:'address-level2'}),f('street','רחוב',{autocomplete:'address-line1'}),f('house','מספר בית',{maxlength:10}),f('zip','מיקוד (לא חובה)',{inputmode:'numeric',maxlength:7}),el('p',{class:'hint'},'המשלוח בתוספת תשלום. את המחיר נגיד לכם לפני שמתחילים.')):null,
    f('note','הערה (לא חובה)',{rows:2,maxlength:500},true),ctx.minutes>60?el('p',{class:'hint',role:'note'},'זו רקמה גדולה עם הרבה תפרים. נאשר איתכם את המחיר לפני שמתחילים.'):null,
    S.err?el('p',{class:'rko-err',role:'alert'},'⚠ '+S.err):null,S.busy?el('p',{class:'hint',role:'status'},'שולח את ההזמנה…'):el('div',{class:'inline'},B('לשלוח הזמנה · '+total+' ₪',()=>send(R,ctx))),
    el('p',{class:'hint'},'עוד לא משלמים. התמונה שלכם נשלחת אלינו רק בלחיצה הזאת.'),el('p',{class:'hint'},el('a',{href:'https://wa.me/'+WA,target:'_blank',rel:'noopener'},'יש שאלה? כתבו לנו בוואטסאפ')));}
// ── הושעיה ──
const I={items:null,open:false,busy:false,err:''},ST={new:'חדשה',sent:'אצל הרוקמת',done:'מוכנה',closed:'נסגרה'};
const token=async()=>{const{data}=await sb.auth.getSession();return data&&data.session&&data.session.access_token;};
async function load(){if(I.busy)return;I.busy=true;I.err='';rebuild();try{const t=await token();if(!t)throw new Error('not_admin');I.items=(await call({action:'list'},t)).items;}catch(e){console.warn('rikma order',e);I.err=ERR[e.message]||'לא נטען. בדקו את האינטרנט ולחצו "לרענן".';}finally{I.busy=false;rebuild();}}
async function act(body){try{const j=await call(body,await token());I.items=null;if(j.job)toast('✓ עבר לרוקמת, עבודה '+j.job);load();}catch(e){toast(ERR[e.message]||'לא נשמר. נסו שוב.');}}
async function getDst(it){try{const r=await withTimeout(fetch(it.dst),30000,'time');if(!r.ok)throw new Error('net');download(await r.blob(),'rikma-order-'+it.num+'.dst');}catch(e){toast('הקובץ לא ירד. לחצו "לרענן" ונסו שוב.');}}
function inbox(B){const pic=(u,t)=>u?el('a',{href:u,target:'_blank',rel:'noopener',style:'display:grid;gap:4px;color:inherit'},el('img',{src:u,alt:t,loading:'lazy',style:'width:100%;border-radius:8px'}),el('small',{},t)):null;
  const card=it=>{const P=window.RikmaProducts&&RikmaProducts.by(it.product),tel=(it.phone||'').replace(/^0/,'972');return el('div',{class:'rkpics'},el('h3',{},'הזמנה '+it.num+' · '+(ST[it.status]||it.status)),el('p',{style:'margin:0'},el('b',{},(P?P.n:it.product)+(it.qty>1?' × '+it.qty:'')+' · '+it.price+' ₪'),el('br'),it.name+' · ',it.phone?el('span',{dir:'ltr'},it.phone):it.email),
    el('p',{class:'hint'},[new Date(it.at).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'}),it.color&&'צבע: '+it.color,it.delivery==='ship'?'משלוח: '+[it.address&&it.address.street,it.address&&it.address.house,it.address&&it.address.city].filter(Boolean).join(' '):'איסוף עצמי'].filter(Boolean).join(' · ')),it.note?el('p',{style:'margin:0;white-space:pre-wrap;overflow-wrap:anywhere'},it.note):null,
    el('div',{class:'rkpick'},pic(it.shot,'מה שהלקוח ראה'),pic(it.sim,'הרקמה'),pic(it.orig,'התמונה המקורית')),
    el('div',{class:'inline'},it.phone?el('a',{class:'btn ghost',style:'text-decoration:none',href:'https://wa.me/'+tel,target:'_blank',rel:'noopener'},'💬 וואטסאפ ללקוח'):null,it.dst?B('⬇️ קובץ DST',()=>getDst(it),false):null,it.status==='new'?B('🧵 להעביר לרוקמת',()=>act({action:'forward',id:it.id,product:P?P.n:it.product}),false):null,
      it.status==='sent'?B('✓ מוכנה',()=>act({action:'status',id:it.id,status:'done'}),false):null,it.status!=='closed'?B('לסגור',()=>act({action:'status',id:it.id,status:'closed'}),false):B('לפתוח שוב',()=>act({action:'status',id:it.id,status:'new'}),false)));};
  const d=el('details',{class:'sec',open:I.open?'':undefined},el('summary',{},'🛍️ הזמנות רקמה מלקוחות'),el('div',{class:'body'},I.busy?el('p',{class:'hint',role:'status'},'טוען…'):null,I.err?el('p',{class:'hint',role:'alert',style:'color:#b91c1c'},'⚠ '+I.err):null,
    I.items&&!I.items.length?el('p',{class:'hint'},'עוד אין הזמנות.'):null,...(I.items||[]).map(card),el('p',{class:'hint'},'לרוקמת עוברים רק המוצר, הרקמה והקובץ. בלי שם, טלפון או כתובת של הלקוח.'),I.busy?null:el('div',{class:'inline'},B('🔄 לרענן',load,false))));
  d.addEventListener('toggle',()=>{I.open=d.open;if(d.open&&!I.items&&!I.busy&&!I.err)load();});return d;}
return{box,inbox,S};
})();
