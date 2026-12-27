/* S-224: ⚡ הרבה מוצרים מהר — מנהל בלבד (בקשת הושעיה 29/11: "לשפוך הרבה תמונות בתצוגה של הכוסות ולסדר אותם בצורה מהירה להדפסה מהירה של הרבה כוסות וסגנונות שונים").
   נטען בלחיצה בלבד מתוך studio/index.html (bulkOpen). עובד על אותם מנועים של המוצר שעל המסך: ספל (MG, mugArt) ומתנות (SB, subArt — ספל אמייל, בקבוק, מחזיק…).
   כל תמונה = כרטיס עם סגנון, כיתוב, כמות והזזה. הציור: מחליפים לרגע את MG/SB במצב של הכרטיס (סינכרוני), מציירים ומחזירים — המסך לא משתנה. זה אותו דפוס של sublBatch.
   יציאה: גליל JPG לכל חומר (כמו "הורדה ידנית", sublPack + sublRollJPG + sublFilesWin) או ישר לשרשרת ההדפסה (print_jobs, כמו pjQueueRolls).
   הקנבסים בגודל אמיתי נוצרים רק לחלק הגליל שמכינים עכשיו ומשתחררים מיד — כך גם 100 ספלים לא ממלאים את הזיכרון. */
(function(){
const BK=window.BK||(window.BK={pid:'',tiles:[],style:'full',font:'Secular One',color:'#14294D',outline:'#FFFFFF',seq:0});
const STY={full:['🖼️','מלא'],fit:['⬜','במרכז'],twice:['👯','פעמיים'],tpl:['📐','כמו העיצוב שלי']};
const isMugPid=()=>BK.pid==='mug';
const rootOf=()=>isMugPid()?MG:SB;
const dims=()=>{if(isMugPid()){const M=mugType();return{W:MUG_W,H:M.ph,wrap:true};}const it=subItem();return{W:it.w,H:it.h,wrap:!!it.mug||it.w/it.h>1.6,it};};
const unitOf=n=>{const u=isMugPid()||dims().it.mug?['ספל','ספלים']:dims().it.unit||['יחידה','יחידות'];return n===1?u[0]:u[1];}; // S-281: פד/פדים
const prodName=()=>isMugPid()?mugType().label:subItem().name.split(' (')[0];
const tplOk=()=>{const r=rootOf();return Array.isArray(r.layers)&&r.layers.some(L=>L.k==='img');};
const styles=()=>Object.keys(STY).filter(k=>(k!=='twice'||dims().wrap)&&(k!=='tpl'||tplOk()));
const lid=()=>'B'+(++BK.seq).toString(36)+Math.random().toString(36).slice(2,5);
const aspect=f=>f&&f.img?natW(f.img)/natH(f.img):1;

// השכבות של כרטיס אחד — נבנות מחדש מהסגנון בכל ציור, כך שהחלפת סגנון לא מאבדת כלום
function tileState(t){const r=rootOf(),{W,H}=dims(),a=aspect(t.f),z=t.z||1,dx=t.dx||0,dy=t.dy||0,src=phId(t.f),imgs=[t.f],L=[];let style=t.style;
  if(style==='tpl'&&!tplOk())style='full';if(style==='twice'&&!dims().wrap)style='full';
  const txt=(o={})=>t.text?{id:lid(),k:'text',text:t.text,font:BK.font,color:BK.color,outline:BK.outline,x:W/2,y:H*.84,fs:Math.max(4,H*.13),rot:0,...o}:null;
  if(style==='tpl'){const T=JSON.parse(JSON.stringify(r.layers)),i0=T.findIndex(x=>x.k==='img');let textDone=!t.text;
    T.forEach((x,i)=>{x.id=lid();if(x.k==='img'){if(i===i0){x.src=src;x.w=(x.w||W)*z;x.x+=dx;x.y+=dy;}else{const f=(r.img||[]).find(q=>phId(q)===x.src);if(f&&!imgs.includes(f))imgs.push(f);}}
      else if(x.k==='text'&&!textDone){x.text=t.text;textDone=true;}});
    if(!textDone)T.push(txt());L.push(...T.filter(Boolean));}
  else if(style==='twice'){const w=Math.min(W*.46,H*.88*a)*z;[.25,.75].forEach(k=>L.push({id:lid(),k:'img',src,x:W*k+dx,y:H/2+dy,w,rot:0}));const tx=txt({y:H*.9,fs:Math.max(4,H*.1)});if(tx)L.push(tx);}
  else if(style==='fit'){const w=Math.min(W*.96,H*.9*a)*z;L.push({id:lid(),k:'img',src,x:W/2+dx,y:H/2+dy,w,rot:0});const tx=txt();if(tx)L.push(tx);}
  else{const w=Math.max(W,H*a)*z;L.push({id:lid(),k:'img',src,x:W/2+dx,y:H/2+dy,w,rot:0});const tx=txt();if(tx)L.push(tx);}
  L.forEach(x=>{if(x.k==='img')x.si=imgs.findIndex(f=>phId(f)===x.src);});
  const st=Object.assign({},r,{img:imgs,layers:L,grp:{on:false,kids:[],images:[]},qty:Math.max(1,t.qty|0||1)});if(!isMugPid()){st.lw=W;st.lh=H;}return st;}
// מריץ fn כשהמוצר שעל המסך הוא הכרטיס — ומחזיר הכול מיד (סינכרוני; גם אם נזרקה שגיאה)
function withTile(t,fn){const mug=isMugPid(),keep=mug?MG:SB,c0=cur,p=PRODUCTS.find(x=>x.id===BK.pid);const st=tileState(t);
  if(mug)MG=st;else SB=st;if(p)cur=p;try{return fn();}finally{if(mug)MG=keep;else SB=keep;cur=c0;}}
function drawTile(t,cv){const{W,H,it}=dims(),k=cv.width/W,x=cv.getContext('2d');cv.height=Math.round(H*k);
  x.setTransform(1,0,0,1,0,0);x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.save();x.scale(k,k);
  const rect=isMugPid()||it.mug;
  try{withTile(t,()=>{x.save();if(rect){x.beginPath();x.rect(0,0,W,H);x.clip();}else x.clip(pathOf(subPts(it)));if(isMugPid())mugArt(x);else subArt(x,it);x.restore();});}catch(e){console.error('bulk draw',e);}
  x.strokeStyle='rgba(20,41,77,.35)';x.lineWidth=.6/k;x.setLineDash([3/k,2/k]);if(isMugPid()||it.mug){x.strokeRect(0,0,W,H);x.beginPath();x.moveTo(W/2,0);x.lineTo(W/2,H);x.stroke();}else x.stroke(pathOf(subPts(it)));x.restore();}

const css=`.bkw .fsheet{max-width:1180px;height:94vh;max-height:94vh}
.bkw .obody{grid-template-columns:1fr}
.bkbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.bkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.bkt{border:1px solid var(--line);border-radius:12px;padding:8px;display:grid;gap:6px;background:#fff}
.bkt canvas{width:100%;height:auto;border-radius:6px;touch-action:none;cursor:grab;background:#fff;box-shadow:0 0 0 1px #E3E8EE}
.bkt .seg button{padding:4px 8px;min-height:36px;font-size:.85rem}
.bkt input[type=text]{width:100%;min-height:40px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;font:inherit}
.bkrow{display:flex;gap:4px;align-items:center;flex-wrap:wrap}.bkrow .btn{min-height:40px;padding:4px 10px}
.bkq{min-width:2.2em;text-align:center;font-weight:700}
.bkdrop{border:2px dashed #9AA5B1;border-radius:12px;padding:18px;text-align:center;color:var(--muted)}
.bkw.drag .bkdrop{border-color:#E8B500;background:#FFF8DC;color:#14294D}
.bkfoot{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.bkfoot .btn{min-height:48px}`;
if(!document.getElementById('bkCss'))document.head.append(el('style',{id:'bkCss'},css));

let win=null;
function open(pid){BK.pid=pid==='mug'?'mug':'subl';if(BK.pidSeen&&BK.pidSeen!==BK.pid)BK.tiles=[];BK.pidSeen=BK.pid;if(!styles().includes(BK.style))BK.style='full';
  if(win)win.remove();win=el('div',{class:'fmodal bkw',id:'bulkWin',role:'dialog','aria-modal':'true','aria-label':'הרבה מוצרים מהר'});document.body.append(win);loadFont(BK.font);paint();
  ['dragenter','dragover'].forEach(ev=>win.addEventListener(ev,e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){e.preventDefault();win.classList.add('drag');}}));
  win.addEventListener('dragleave',e=>{if(e.target===win||!win.contains(e.relatedTarget))win.classList.remove('drag');});
  win.addEventListener('drop',e=>{e.preventDefault();win.classList.remove('drag');if(e.dataTransfer&&e.dataTransfer.files.length)addFiles(e.dataTransfer.files);});
  document.fonts.ready.then(()=>redrawAll());}
function close(){if(win){win.remove();win=null;}}
async function addFiles(files){const add=await readImages(files,200);add.forEach(f=>BK.tiles.push({id:lid(),f,style:BK.style,text:'',qty:1,z:1,dx:0,dy:0}));if(add.length){paint();toast('נוספו '+add.length+(add.length===1?' תמונה':' תמונות'));}}
const totalQty=()=>BK.tiles.reduce((a,t)=>a+Math.max(1,t.qty|0||1),0);
function redrawAll(){if(!win)return;win.querySelectorAll('canvas[data-bk]').forEach(c=>{const t=BK.tiles.find(x=>x.id===c.dataset.bk);if(t)drawTile(t,c);});}
function sumText(){const n=totalQty();return BK.tiles.length?BK.tiles.length+(BK.tiles.length===1?' תמונה':' תמונות')+' · '+n+' '+unitOf(n):'עוד אין תמונות';}
function segOf(get,set,list){return el('div',{class:'seg',role:'group'},...list.map(([v,t])=>el('button',{type:'button','aria-pressed':String(get()===v),on:{click:e=>{set(v);[...e.currentTarget.parentNode.children].forEach(b=>b.setAttribute('aria-pressed',String(b===e.currentTarget)));}}},t)));}

function paint(){if(!win)return;const sc=win.querySelector('.obody'),top=sc?sc.scrollTop:0;win.innerHTML='';
  const inp=el('input',{type:'file',accept:'image/*,application/pdf,.pdf',multiple:'',hidden:'','aria-label':'בחירת תמונות',on:{change:async e=>{await addFiles(e.target.files);e.target.value='';}}});
  const sum=el('b',{id:'bkSum','aria-live':'polite'},sumText());
  const fonts=(typeof fontList==='function'?fontList():[]).slice(0,60);
  const fontSel=el('select',{'aria-label':'פונט לכיתובים',on:{change:e=>{BK.font=e.target.value;loadFont(BK.font);document.fonts.ready.then(redrawAll);}}},...(fonts.length?fonts:[{f:BK.font,he:BK.font}]).map(r=>el('option',{value:r.f,selected:r.f===fam(BK.font)?'':undefined},r.he||r.f)));
  const color=el('input',{type:'color',value:BK.color,style:'width:48px;min-width:48px;height:40px;padding:2px;flex:none','aria-label':'צבע הכיתוב',on:{input:e=>{BK.color=e.target.value;redrawAll();}}});
  const allText=el('input',{type:'text',placeholder:'כיתוב אחד לכולם (לא חובה)','aria-label':'כיתוב לכל הכרטיסים',style:'min-height:40px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;font:inherit;flex:1;min-width:10em'});
  const head=el('div',{class:'fhead'},el('h2',{},'⚡ הרבה '+(isMugPid()?'ספלים':(dims().it.unit||[0,'מוצרים'])[1])+' מהר'),el('span',{class:'hint'},'🔒 מנהל'),el('span',{style:'flex:1'}),el('button',{type:'button','aria-label':'סגירה',on:{click:close}},'✕'));
  const body=el('div',{class:'obody'},
    el('div',{class:'bkbar'},el('b',{},(isMugPid()?'☕ ':'🎁 ')+prodName()),
      isMugPid()?segOf(()=>MG.type,v=>{MG.type=v;paint();rerender();},Object.entries(MUGS).map(([k,v])=>[k,v.label])):el('span',{class:'hint'},'(מוצר אחר — בוחרים במסך הרגיל ופותחים שוב)'),
      el('span',{class:'hint'},'שטח הדפסה '+(dims().W/10)+'×'+(dims().H/10)+' ס"מ')),
    el('div',{class:'bkdrop'},el('p',{},'גוררים לכאן הרבה תמונות מהמחשב — או'),el('button',{type:'button',class:'btn gold shbig',on:{click:()=>inp.click()}},'📷 לבחור תמונות'),inp,
      el('p',{class:'hint'},'כל תמונה = מוצר. גוררים את התמונה בכרטיס כדי להזיז, − + לגודל.')),
    el('div',{class:'bkbar'},el('span',{},'סגנון לכולם:'),segOf(()=>BK.style,v=>{BK.style=v;BK.tiles.forEach(t=>t.style=v);paint();},styles().map(k=>[k,STY[k].join(' ')])),
      el('button',{type:'button',class:'btn ghost',title:'כל כרטיס בסגנון אחר, לפי הסדר',on:{click:()=>{const s=styles();BK.tiles.forEach((t,i)=>t.style=s[i%s.length]);paint();}}},'🔀 לערבב סגנונות')),
    tplOk()?null:el('p',{class:'hint'},'📐 "כמו העיצוב שלי" מופיע כשיש במסך הרגיל עיצוב עם תמונה — כאן מחליפים רק את התמונה (והכיתוב הראשון), והשאר נשאר.'),
    el('div',{class:'bkbar'},el('span',{},'כיתובים:'),fontSel,color,segOf(()=>BK.outline,v=>{BK.outline=v;redrawAll();},[['none','בלי קו'],['#FFFFFF','קו לבן'],['#14294D','קו כהה']])),
    el('div',{class:'bkbar'},allText,el('button',{type:'button',class:'btn ghost',on:{click:()=>{BK.tiles.forEach(t=>t.text=allText.value.trim());paint();}}},'✏️ לשים בכולם')),
    el('div',{class:'bkgrid'},...BK.tiles.map(tileCard)));
  const foot=el('div',{class:'bkfoot'},sum,el('span',{style:'flex:1'}),
    BK.tiles.length?el('button',{type:'button',class:'btn ghost',on:{click:()=>{if(confirmClear())paint();}}},'🧹 לנקות הכול'):null,
    el('button',{type:'button',class:'btn gold',disabled:BK.tiles.length?undefined:'',on:{click:()=>makeRolls(false)}},'⬇️ קובץ לגליל'),
    el('button',{type:'button',class:'btn',disabled:BK.tiles.length&&sb?undefined:'',on:{click:()=>save()}},'📋 לשמור את כולם בהזמנות'),
    el('button',{type:'button',class:'btn',disabled:BK.tiles.length&&sb?undefined:'',on:{click:()=>queueReview()}},'🖨️ לשלוח לשרשרת ההדפסה'));
  win.append(el('div',{class:'fsheet'},head,body,foot));win.hidden=false;const nb=win.querySelector('.obody');if(nb)nb.scrollTop=top;redrawAll();}
function confirmClear(){if(!BK.tiles.length)return false;if(!window.confirm('למחוק את כל '+BK.tiles.length+' התמונות מהחלון?'))return false;BK.tiles=[];return true;}
function upSum(){const s=win&&win.querySelector('#bkSum');if(s)s.textContent=sumText();}

function tileCard(t,i){const cv=el('canvas',{width:520,height:260,'data-bk':t.id,role:'img','aria-label':'תצוגה '+(i+1)+' — גוררים להזזה'});
  const redraw=()=>drawTile(t,cv);let drag=null,raf=0;
  cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,dx:t.dx||0,dy:t.dy||0};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';});
  cv.addEventListener('pointermove',e=>{if(!drag)return;const k=dims().W/cv.getBoundingClientRect().width;t.dx=drag.dx+(e.clientX-drag.x)*k;t.dy=drag.dy+(e.clientY-drag.y)*k;if(!raf)raf=requestAnimationFrame(()=>{raf=0;redraw();});});
  const end=()=>{drag=null;cv.style.cursor='';};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
  const q=el('span',{class:'bkq','aria-live':'polite'},String(t.qty));
  const setQ=v=>{t.qty=Math.max(1,Math.min(99,v));q.textContent=String(t.qty);upSum();};
  const zoom=k=>{t.z=Math.max(.3,Math.min(4,(t.z||1)*k));redraw();};
  const txt=el('input',{type:'text',value:t.text||'',placeholder:'כיתוב / שם (לא חובה)','aria-label':'כיתוב לתמונה '+(i+1),on:{input:e=>{t.text=e.target.value;redraw();}}});
  return el('div',{class:'bkt'},cv,
    segOf(()=>t.style,v=>{t.style=v;t.z=1;t.dx=0;t.dy=0;redraw();},styles().map(k=>[k,STY[k][0]+' '+STY[k][1]])),txt,
    el('div',{class:'bkrow'},el('button',{type:'button',class:'btn ghost','aria-label':'להקטין',on:{click:()=>zoom(1/1.12)}},'−'),el('button',{type:'button',class:'btn ghost','aria-label':'להגדיל',on:{click:()=>zoom(1.12)}},'+'),
      el('button',{type:'button',class:'btn ghost','aria-label':'להחזיר למקום',title:'להחזיר למקום',on:{click:()=>{t.z=1;t.dx=0;t.dy=0;redraw();}}},'↺'),el('span',{style:'flex:1'}),
      el('span',{class:'hint'},'כמה:'),el('button',{type:'button',class:'btn ghost','aria-label':'פחות',on:{click:()=>setQ((t.qty|0)-1)}},'−'),q,el('button',{type:'button',class:'btn ghost','aria-label':'יותר',on:{click:()=>setQ((t.qty|0)+1)}},'+')),
    el('div',{class:'bkrow'},el('button',{type:'button',class:'btn ghost',title:'עוד כרטיס עם אותה תמונה — לסגנון אחר',on:{click:()=>{BK.tiles.splice(BK.tiles.indexOf(t)+1,0,{...t,id:lid(),qty:1});paint();}}},'⧉ שכפול'),el('span',{style:'flex:1'}),
      el('button',{type:'button',class:'btn ghost','aria-label':'הסרת התמונה '+(i+1),on:{click:()=>{BK.tiles=BK.tiles.filter(x=>x!==t);paint();}}},'🗑️')));}

// גליל לכל חומר. יחידה = כרטיס (כל העותקים שלו אותו ציור). הקנבס בגודל אמיתי נוצר רק לחלק הגליל שמכינים עכשיו.
async function makeRolls(queue){if(!BK.tiles.length||SUBL.busy)return;if(queue&&!window.jspdf){toast('ספריית ה-PDF לא נטענה — צריך חיבור לאינטרנט');return;}
  if(queue&&!window.confirm('לשלוח '+totalQty()+' '+unitOf(totalQty())+' לשרשרת ההדפסה? המחשב שליד המדפסת ידפיס אותם לבד.'))return;
  const mir0=SUBL.mirror;if(queue)SUBL.mirror=false; /* לתור — בלי מראה, כמו sublBatch: הדרייבר הופך לפי המדפסת של החומר */
  const fonts=new Set([BK.font]);BK.tiles.forEach(t=>{if(t.style==='tpl')(rootOf().layers||[]).forEach(L=>{if(L.k==='text')fonts.add(L.font);});});
  await Promise.all([...fonts].map(f=>loadFont(f)));await document.fonts.ready;
  const{W,H}=dims(),B=isMugPid()?0:sublBleedOf(subItem()),paper=!SUBL_PAPER[SUBL.paper][2]?SUBL.paper:'r35',sw=SUBL_PAPER[paper][1],stamp=new Date().toISOString().slice(5,16).replace(/[-:T]/g,''),items=[],fail=[],files=[],sent=[];
  BK.tiles.forEach((t,i)=>{try{const r=withTile(t,()=>({n:isMugPid()?mugPieces().length:subPieces().length,mat:pjMatNow()}));const d=isMugPid()?{w:W+2*B,h:H+2*B}:pressFitDims(W+2*B,H+2*B,W,H); /* S-283: בגבולות המכבש השטוח, כמו sublPiecesNow */for(let k=0;k<r.n;k++)items.push({w:d.w,h:d.h,code:'Q'+(i+1),tid:t.id,mat:r.mat});}catch(e){console.error(e);fail.push('Q'+(i+1));}});
  const render=t=>withTile(t,()=>{const r=sublPiecesNow();return r&&r[0]&&r[0].c;}); // ציור אחד בגודל אמיתי (300dpi + בליד), כולל מראה אם מסומן
  sublBusy(true,'מכין '+items.length+(isMugPid()?' ספלים':' יחידות')+' לגליל…');
  try{const byMat={};items.forEach(it=>{(byMat[it.mat]=byMat[it.mat]||[]).push(it);});
    for(const mat of Object.keys(byMat)){const P=sublPack(byMat[mat],sw);if(P.skipped.length)fail.push(P.skipped.length+' רחבים מהגליל');
      for(let k=0;k<P.parts.length;k++){const g=P.parts[k],cvs={};
        try{for(const q of g.slots){if(!cvs[q.tid]){const t=BK.tiles.find(x=>x.id===q.tid);cvs[q.tid]=t&&render(t);}q.c=cvs[q.tid];}
          const ok=g.slots.filter(q=>q.c);if(!ok.length)continue;
          const label=(PJ_MAT[mat]||mat)+(P.parts.length>1?' · חלק '+(k+1):'')+' · '+ok.length+(isMugPid()?' ספלים':' יחידות')+' · '+sw/10+'×'+(+(g.ph/10).toFixed(1))+' ס"מ';
          const name=`${mat}-quick-${stamp}-${ok.length}x-${paper}-${sw/10}x${+(g.ph/10).toFixed(1)}cm${P.parts.length>1?'-part'+(k+1):''}.jpg`;
          if(queue){const Q=sublQueuePdf(sw,g.ph,ok);if(!Q){fail.push(label+' (גדול מדי)');continue;}
            const path=`batch/${new Date().toISOString().slice(0,16).replace(/[-:T]/g,'')}-quick-${mat}${P.parts.length>1?'-'+(k+1):''}-w${Q.w}.pdf`;
            const{error:ue}=await withTimeout(sb.storage.from('studio-orders').upload(path,Q.blob,{contentType:'application/pdf',upsert:true}),60000,'timeout');if(ue)throw new Error('העלאה: '+ue.message);
            const{error:je}=await withTimeout(sb.from('print_jobs').insert({file:path,code:'מהיר '+ok.length+(isMugPid()?' ספלים':' יחידות')+' · '+sw/10+'×'+(g.ph/10).toFixed(0)+' ס"מ',material:mat,order_ids:[],copies:1}),20000,'timeout');if(je)throw new Error(je.message);
            sent.push(label);}
          else{const b=await sublRollJPG(sw,g.ph,ok,name,true);if(b)files.push({b,name,label});else fail.push(label+' (גדול מדי)');}}
        finally{Object.values(cvs).forEach(c=>{if(c)c.width=c.height=0;});}
        await new Promise(r=>setTimeout(r,30));}}}
  catch(e){console.error(e);toast('⚠ '+e.message);}
  finally{sublBusy(false);SUBL.mirror=mir0;}
  const tail=fail.length?' · לא נכנסו: '+fail.join(', '):'';
  if(queue){if(sent.length)toast('🖨️ נשלח לתור: '+sent.join(' · ')+tail);return;}
  if(!files.length){toast('הקובץ לא נוצר'+tail);return;}
  if(files.length===1){download(files[0].b,files[0].name);toast('הקובץ ירד ✓ '+files[0].label+tail);return;}
  sublFilesWin(files,sumText()+tail);}

// S-293 (בקשת הושעיה 16/12): לשרשרת ההדפסה דרך "🧻 בדיקה לפני הדפסה" — כמו בשאר המוצרים.
// כל כרטיס מצויר פעם אחת ב-sublPiecesNow (אותו מסלול של "🖨️ להדפיס עכשיו": PRINT_POLICY, גלישה/לבן/סימנים, PRESS), וכל העותקים שלו חולקים את הקנבס.
// הרבה כרטיסים שונים = הרבה קנבסים בגודל אמיתי בזיכרון — מעל BK_REVIEW_MAX נשארים במסלול הישיר (גליל-גליל, בלי בדיקה).
const BK_REVIEW_MAX=40;
async function queueReview(){if(!BK.tiles.length||SUBL.busy)return;if(!window.jspdf){toast('ספריית ה-PDF לא נטענה — צריך חיבור לאינטרנט');return;}
  if(BK.tiles.length>BK_REVIEW_MAX){toast('יותר מ-'+BK_REVIEW_MAX+' תמונות — שולח ישר, בלי חלון הבדיקה');return makeRolls(true);}
  const fonts=new Set([BK.font]);BK.tiles.forEach(t=>{if(t.style==='tpl')(rootOf().layers||[]).forEach(L=>{if(L.k==='text')fonts.add(L.font);});});
  await Promise.all([...fonts].map(f=>loadFont(f)));await document.fonts.ready;
  const mir0=SUBL.mirror,items=[],fail=[],name=prodName();SUBL.mirror=false; /* לתור — בלי מראה: הדרייבר הופך לבד */
  sublBusy(true,'מכין '+totalQty()+' '+unitOf(totalQty())+' לבדיקה…');
  try{for(let i=0;i<BK.tiles.length;i++){const t=BK.tiles[i];
      try{const r=withTile(t,()=>{const p=sublPiecesNow();return p&&{p,mat:pjMatNow()};});if(!r||!r.p.length)throw new Error('empty');
        r.p.forEach(x=>items.push({...x,code:'⚡ '+name+' '+(i+1)+(t.text?' · '+t.text.slice(0,14):''),oid:null,mat:r.mat}));}
      catch(e){console.error('bulk queue',e);fail.push('תמונה '+(i+1));}
      if(i%4===3)await new Promise(r=>setTimeout(r,0));}}
  finally{SUBL.mirror=mir0;sublBusy(false);}
  if(!items.length){toast('לא הצלחתי להכין'+(fail.length?': '+fail.join(', '):''));return;}
  if(fail.length)toast('⚠ לא נכנסו: '+fail.join(', '));
  await pjQueueRolls(items,fail);}

// S-306 (בקשת הושעיה 22/12): "📋 לשמור את כולם בהזמנות" — הזמנה לכל כרטיס, עם הכמות שלו. שם מסמנים כמה → גליל אחד.
// MG/SB ו-cur מוחלפים בזמן השמירה (מסך "שומר…" חוסם נגיעות) ומוחזרים בסוף. התמונה של ההזמנה = הכרטיס עצמו (לא התלת־ממד שעל המסך).
function saveJobs(){const mug=isMugPid(),name=prodName(),type=mug?MG.type:SB.item+'|'+(SB.variant||'');
  return BK.tiles.map((t,i)=>({tile:t,name:name+' '+(i+1)+(t.text?' · '+t.text.slice(0,14):''),sig:JSON.stringify([type,phId(t.f),t.style,t.text,t.qty,t.z,t.dx,t.dy,BK.font,BK.color,BK.outline,t.style==='tpl'?rootOf().layers:0]),
    run:async nm=>{const cv=document.createElement('canvas');cv.width=1000;drawTile(t,cv);const pv=await new Promise(r=>cv.toBlob(r,'image/jpeg',.85));
      const st=tileState(t),keep=mug?MG:SB,c0=cur;if(mug)MG=st;else SB=st;cur=PRODUCTS.find(x=>x.id===BK.pid);
      try{return await pjSaveNow(nm,{root:mug?'MG':'SB',pv,live:false});}finally{if(mug)MG=keep;else SB=keep;cur=c0;}}}));}
async function save(){if(!BK.tiles.length)return;const fonts=new Set([BK.font]);BK.tiles.forEach(t=>{if(t.style==='tpl')(rootOf().layers||[]).forEach(L=>{if(L.k==='text')fonts.add(L.font);});});
  await Promise.all([...fonts].map(f=>loadFont(f)));await document.fonts.ready;await pjSaveMany(saveJobs(),isMugPid()?'ספלים לבית ספר':'מתנות לצוות');}

window.bulkWin={save,saveJobs,open,close,paint,addFiles,tileState,withTile,makeRolls,queueReview};
})();
