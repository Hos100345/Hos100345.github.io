/* S-305: 👕 הרבה חולצות מהר — מנהל בלבד (בקשת הושעיה 22/12: "לשים את התמונה ולקבוע את הגודל בלי למקם, לעשות כמה חולצות במקביל ולשחק עם הגודל לפי גודל החולצה").
   נטען בלחיצה בלבד מתוך studio/index.html (shirtsOpen). כל תמונה = כרטיס: סוג הדפסה (חזה/אמצע/גדול) + שורה לכל מידת חולצה עם רוחב בס"מ וכמות.
   הרוחב בא לבד מהטבלה SH_STD לפי מידת החולצה; − + למעלה משנים את כל המידות יחד, ובשורה — רק את המידה הזו. אין מיקום: ההדפסה יוצאת לבד, והמקום על החולצה נקבע במכבש.
   יציאה: אותם מסלולים של שאר הסטודיו — pjQueueRolls (עם "🧻 בדיקה לפני הדפסה") או sublBatch (הורדת גליל). */
(function(){
const ST=window.SHQ||(window.SHQ={tiles:[],place:'big',seq:0});
const PLACES=[['chest','♥ חזה'],['mid','🎯 אמצע'],['big','👕 גדול']];
const ALL=SH_KIDS.concat(SH_ADULT),MAX_PRINTS=24; // כל הדפסה שונה = קנבס בגודל אמיתי בזיכרון
const szName=z=>SH_KIDS.includes(z)?'גיל '+z:z,cm=v=>+(v/10).toFixed(1);
const newId=()=>'T'+(++ST.seq);
// השוליים השקופים לא נחשבים בגודל (כמו בעורך התמונות, S-301): המידה = החלק הנראה
function prep(f){const c=document.createElement('canvas'),k=Math.min(1,4000/Math.max(natW(f.img),natH(f.img)));c.width=Math.round(natW(f.img)*k);c.height=Math.round(natH(f.img)*k);c.getContext('2d').drawImage(f.img,0,0,c.width,c.height);
  const a=phAlphaCrop(c),s=Math.min(1,500/Math.max(a.width,a.height)),v=document.createElement('canvas');v.width=Math.max(1,Math.round(a.width*s));v.height=Math.max(1,Math.round(a.height*s));v.getContext('2d').drawImage(a,0,0,v.width,v.height);
  const r={ar:a.height/a.width,px:a.width,view:v};c.width=c.height=0;if(a!==c)a.width=a.height=0;return r;}
function fullArt(f){const c=document.createElement('canvas'),k=Math.min(1,4000/Math.max(natW(f.img),natH(f.img)));c.width=Math.round(natW(f.img)*k);c.height=Math.round(natH(f.img)*k);c.getContext('2d').drawImage(f.img,0,0,c.width,c.height);const a=phAlphaCrop(c);if(a!==c)c.width=c.height=0;return a;}
function mkTile(f,o={}){return{id:newId(),f,p:prep(f),place:ST.place,k:1,sel:0,rows:[{size:'L',qty:1,w:null}],...o};}
// מריץ fn כאילו מידת החולצה היא size (סינכרוני, מחזיר מיד — כמו withTile ב-bulk.js)
function withSize(size,fn){const keep=SH;SH=Object.assign({},SH,{size,sleeve:'short',side:'front'});try{return fn();}finally{SH=keep;}}
const maxW=(t,size)=>withSize(size,()=>{const Z=shZone();return Math.min(330,Z.x1-Z.x0,380/t.p.ar);}); // רוחב החולצה, הגליל והמכבש
const rowW=(t,r)=>Math.max(15,Math.min(maxW(t,r.size),r.w!=null?r.w:shStdW(t.place,r.size,t.p.ar)*t.k));
const count=()=>ST.tiles.reduce((a,t)=>a+t.rows.reduce((b,r)=>b+r.qty,0),0);

function draw(t,cv){const r=t.rows[t.sel]||t.rows[0],W=cv.width,H=cv.height,x=cv.getContext('2d'),w=rowW(t,r),h=w*t.p.ar;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  withSize(r.size,()=>{const S=shSpot(),pts=shOutline(false),sc=Math.min(W/1000,H/930),ch=t.place==='chest'; // קנה מידה קבוע — מידה קטנה נראית קטנה
    x.save();x.translate(W/2,H*.02+(1.24-shKind().k)*300*sc);x.scale(sc,sc);x.fillStyle=shTone().edit;x.strokeStyle='#B8AF9F';x.lineWidth=2/sc;x.fill(pathOf(pts));x.stroke(pathOf(pts));
    x.save();x.clip(pathOf(pts));shMul(x,y=>y.drawImage(t.p.view,(ch?S.cx:0)-w/2,ch?S.cy:S.my,w,h));x.restore();x.restore();});}

const css=`.shw .fsheet{max-width:1180px;height:94vh;max-height:94vh}.shw .obody{grid-template-columns:1fr}
.shwbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.shwgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:12px}
.shwt{border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;gap:8px;background:#fff;align-content:start}
.shwt canvas{width:100%;height:auto;border-radius:8px;background:#F3EEE4}
.shwr{display:flex;gap:5px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:10px;padding:5px}.shwr.on{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold-soft)}
.shw button{min-height:44px}.shwr button,.shwbar .sq{min-width:40px;border:1px solid var(--line);border-radius:9px;background:#fff;font:inherit;font-weight:700;cursor:pointer}
.shwr .g{display:inline-flex;gap:5px;align-items:center;white-space:nowrap}.shwr .nm{min-width:64px}.shwr.on .nm{background:#14294D;color:#fff}.shwr input{width:4.2em;min-height:44px;text-align:center;font:inherit;font-weight:700;border:1px solid var(--line);border-radius:9px}
.shwr .q{min-width:1.6em;text-align:center;font-weight:700}.shw select{min-height:44px;font:inherit;border:1px solid var(--line);border-radius:9px;background:#fff;padding:0 8px}
.shw.drag .shwdrop{border-color:#E8B500;background:#FFF8DC}.shwdrop{border:2px dashed #9AA5B1;border-radius:12px;padding:14px;text-align:center}
.shwfoot{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}`;
if(!document.getElementById('shwCss'))document.head.append(el('style',{id:'shwCss'},css));

let win=null;
const B=(t,f,label,cls)=>el('button',{type:'button',class:cls,'aria-label':label||undefined,on:{click:f}},t);
function open(){if(win)win.remove();win=el('div',{class:'fmodal shw',id:'shirtsWin',role:'dialog','aria-modal':'true','aria-label':'הרבה חולצות מהר'});document.body.append(win);
  if(!ST.tiles.length&&SH.img[0])ST.tiles.push(mkTile(SH.img[0])); // התמונה שכבר על החולצה נכנסת לבד
  const files=e=>e.dataTransfer&&[...e.dataTransfer.types].includes('Files');
  ['dragenter','dragover'].forEach(v=>win.addEventListener(v,e=>{if(files(e)){e.preventDefault();win.classList.add('drag');}}));
  win.addEventListener('dragleave',e=>{if(!win.contains(e.relatedTarget))win.classList.remove('drag');});
  win.addEventListener('drop',e=>{e.preventDefault();win.classList.remove('drag');if(e.dataTransfer.files.length)add(e.dataTransfer.files);});
  win.addEventListener('keydown',e=>{if(e.key==='Escape')close();});paint();const c=win.querySelector('.fhead button');if(c)c.focus();}
function close(){if(win){win.remove();win=null;}}
async function add(files){const a=await readImages(files,60,4000);if(!a.length)return;const like=ST.tiles[ST.tiles.length-1];a.forEach(f=>ST.tiles.push(mkTile(f,like?{rows:like.rows.map(r=>({size:r.size,qty:r.qty,w:null}))}:{})));paint();}
const addSel=(label,has,on)=>{const s=el('select',{'aria-label':label,on:{change:e=>{const v=e.target.value;if(v)on(v);}}},el('option',{value:''},label),
  el('optgroup',{label:'מבוגרים'},SH_ADULT.filter(z=>!has(z)).map(z=>el('option',{value:z},z))),el('optgroup',{label:'ילדים — לפי גיל'},SH_KIDS.filter(z=>!has(z)).map(z=>el('option',{value:z},szName(z)))));return s;};
const addRow=(t,z)=>{if(t.rows.some(r=>r.size===z))return;t.rows.push({size:z,qty:1,w:null});t.rows.sort((a,b)=>ALL.indexOf(a.size)-ALL.indexOf(b.size));t.sel=t.rows.findIndex(r=>r.size===z);};
const placeSeg=(get,set)=>el('div',{class:'seg',role:'group','aria-label':'סוג ההדפסה'},PLACES.map(([v,n])=>el('button',{type:'button','aria-pressed':String(get()===v),on:{click:()=>set(v)}},n)));

function paint(){if(!win)return;const sc=win.querySelector('.obody'),top=sc?sc.scrollTop:0,n=count();win.innerHTML='';
  const inp=el('input',{type:'file',accept:IMG_ACC,multiple:'',hidden:'',on:{change:async e=>{const f=[...e.target.files];e.target.value='';await add(f);}}});
  const body=el('div',{class:'obody'},
    el('div',{class:'shwdrop'},B('📷 להוסיף תמונות',()=>inp.click(),'','btn gold shbig'),inp,el('p',{class:'hint'},'אפשר כמה תמונות יחד. רק גודל — את המקום על החולצה קובעים במכבש.')),
    ST.tiles.length>1?el('div',{class:'shwbar'},el('b',{},'לכל התמונות:'),placeSeg(()=>ST.tiles.every(t=>t.place===ST.place)?ST.place:'',v=>{ST.place=v;ST.tiles.forEach(t=>{t.place=v;t.k=1;t.rows.forEach(r=>r.w=null);});paint();}),
      addSel('➕ מידה לכולן',z=>ST.tiles.every(t=>t.rows.some(r=>r.size===z)),z=>{ST.tiles.forEach(t=>addRow(t,z));paint();})):null,
    el('div',{class:'shwgrid'},ST.tiles.map(card)));
  const foot=el('div',{class:'shwfoot'},el('b',{role:'status',id:'shwSum'},n?n+(n===1?' הדפסה':' הדפסות'):'עוד אין תמונות'),el('span',{style:'flex:1'}),
    el('button',{type:'button',class:'btn ghost',disabled:n?undefined:'',on:{click:()=>out(false)}},'⬇️ קובץ לגליל'),
    el('button',{type:'button',class:'btn',disabled:n&&sb?undefined:'',on:{click:()=>save()}},'📋 לשמור את כולן בהזמנות'),
    el('button',{type:'button',class:'btn gold',disabled:n&&sb?undefined:'',on:{click:()=>out(true)}},'🖨️ לשלוח להדפסה'));
  win.append(el('div',{class:'fsheet'},el('div',{class:'fhead'},el('h2',{},'⚡ הרבה חולצות מהר'),el('span',{style:'flex:1'}),B('✕',close,'סגירה')),body,foot));body.scrollTop=top;}

function card(t,i){const cv=el('canvas',{width:640,height:600,role:'img'}),rowsBox=el('div',{style:'display:grid;gap:6px'});
  const show=()=>{const r=t.rows[t.sel],w=rowW(t,r);cv.setAttribute('aria-label','חולצה '+szName(r.size)+' עם הדפסה '+cm(w)+' על '+cm(w*t.p.ar)+' ס"מ');draw(t,cv);};
  const sum=()=>{const s=win.querySelector('#shwSum'),n=count();if(s)s.textContent=n+(n===1?' הדפסה':' הדפסות');};
  const rows=()=>{rowsBox.innerHTML='';t.rows.forEach((r,j)=>{const w=rowW(t,r),set=mm=>{t.sel=j;r.w=Math.max(15,Math.min(maxW(t,r.size),mm));rows();},nm=szName(r.size);
      rowsBox.append(el('div',{class:'shwr'+(j===t.sel?' on':''),'data-size':r.size},el('button',{type:'button',class:'nm','aria-pressed':String(j===t.sel),'aria-label':'להראות מידה '+nm,on:{click:()=>{t.sel=j;rows();}}},nm),
        el('span',{class:'g'},B('−',()=>set(rowW(t,r)-5),'להקטין במידה '+nm),el('input',{type:'number',min:'1.5',max:String(cm(maxW(t,r.size))),step:'.5',inputmode:'decimal',value:cm(w),'aria-label':'רוחב בס"מ, מידה '+nm,on:{change:e=>{const v=parseFloat(e.target.value);v>0?set(v*10):rows();}}}),B('+',()=>set(rowW(t,r)+5),'להגדיל במידה '+nm),
        el('span',{class:'hint'},'×'+cm(w*t.p.ar)+' ס"מ')),el('span',{class:'g'},el('span',{class:'hint'},'כמה:'),
        B('−',()=>{r.qty=Math.max(1,r.qty-1);rows();sum();},'פחות חולצות '+nm),el('span',{class:'q','aria-label':'כמות'},String(r.qty)),B('+',()=>{r.qty=Math.min(99,r.qty+1);rows();sum();},'עוד חולצות '+nm)),el('span',{style:'flex:1'}),
        t.rows.length>1?B('🗑',()=>{t.rows.splice(j,1);t.sel=Math.min(t.sel,t.rows.length-1);paint();},'להוריד מידה '+nm):null));});
    // חדות: פחות מ-120 נקודות לאינץ' בהדפסה הכי גדולה
    const big=Math.max(...t.rows.map(r=>rowW(t,r)));low.hidden=t.p.px/(big/25.4)>=120;show();};
  const low=el('p',{class:'hint',style:'color:#B42318;font-weight:600'},'התמונה לא חדה מספיק לגודל הזה');
  const all=f=>{t.k=Math.max(.3,Math.min(2,t.k*f));t.rows.forEach(r=>{if(r.w!=null)r.w=Math.max(15,Math.min(maxW(t,r.size),r.w*f));});rows();};
  const box=el('div',{class:'shwt'},cv,placeSeg(()=>t.place,v=>{t.place=v;t.k=1;t.rows.forEach(r=>r.w=null);paint();}),
    el('div',{class:'shwbar'},el('span',{},'כל המידות:'),B('−',()=>all(1/1.05),'להקטין בכל המידות','sq'),B('+',()=>all(1.05),'להגדיל בכל המידות','sq'),B('↺ מומלץ',()=>{t.k=1;t.rows.forEach(r=>r.w=null);rows();},'לחזור לגודל המומלץ לפי המידה','btn ghost')),
    rowsBox,low,
    el('div',{class:'shwbar'},addSel('➕ עוד מידה',z=>t.rows.some(r=>r.size===z),z=>{addRow(t,z);paint();}),
      B('✂️ חיתוך',()=>edit(t),'חיתוך והסרת רקע, תמונה '+(i+1),'btn ghost'),B('🗑️',()=>{ST.tiles=ST.tiles.filter(x=>x!==t);paint();},'להסיר את התמונה '+(i+1),'btn ghost')));
  rows();return box;}
// עורך התמונה יושב באותה שכבה — מחביאים את החלון עד שהוא נסגר
function edit(t){const back=()=>{if(win)win.hidden=false;};win.hidden=true;openImageEditor(t.f,o=>{if(o&&o[0]){t.f=o[0];t.p=prep(t.f);}back();paint();},{onClose:back});}

// קנבס אחד לכל (תמונה, רוחב); כל העותקים חולקים אותו. עד 10 הדפסות שונות 300dpi, מעל — 200 (כמו קובץ ההזמנה של הלקוח)
async function out(queue){if(!count()||SUBL.busy)return;if(queue&&!window.jspdf){toast('ספריית ה-PDF לא נטענה — צריך חיבור לאינטרנט');return;}
  const keys=new Set(ST.tiles.flatMap(t=>t.rows.map(r=>t.id+'|'+Math.round(rowW(t,r)*10)+'|'+r.size)));
  if(keys.size>MAX_PRINTS){toast('יותר מדי גדלים שונים בבת אחת ('+keys.size+'). שולחים עד '+MAX_PRINTS+' בכל פעם');return;}
  const dpi=keys.size>10?200:300,items=[],mir0=SUBL.mirror;SUBL.mirror=false; /* בלי מראה — המדפסת הופכת לבד */sublBusy(true,'מכין '+count()+' הדפסות…');
  try{for(let i=0;i<ST.tiles.length;i++){const t=ST.tiles[i],a=fullArt(t.f);
      for(const r of t.rows){const w=rowW(t,r),h=w*t.p.ar,pp=dpi/25.4,c=document.createElement('canvas');c.width=Math.round(w*pp);c.height=Math.round(h*pp);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(a,0,0,c.width,c.height);
        const one=pjPiece({c,w,h},{press:true,free:true,tag:'חולצה '+szName(r.size)}),code='👕 תמונה '+(i+1)+' · '+szName(r.size)+' · '+cm(w)+' ס"מ';for(let q=0;q<r.qty;q++)items.push({...one,code,oid:null,mat:'fabric'});}
      a.width=a.height=0;await new Promise(z=>setTimeout(z,0));}}
  catch(e){console.error(e);toast('⚠ לא הצלחתי להכין את הקובץ: '+e.message);return;}
  finally{SUBL.mirror=mir0;sublBusy(false);}
  if(queue)await pjQueueRolls(items,[]);else await sublBatch([],{items});}

/* S-306: "📋 לשמור את כולן בהזמנות" — הזמנה לכל תמונה ולכל גודל הדפסה (מידות עם אותו רוחב יחד, חוץ מחזה: שם המקום תלוי במידה), כדי שבהזמנה תהיה מידה אחת ברורה.
   ה-SH וה-cur מוחלפים בזמן השמירה (מסך "שומר…" חוסם נגיעות) ומוחזרים בסוף. */
function orderState(t,g,f){const w=g.w,size=g.rows[0].size,z=SH_TONES.melange.sizes,tone=SH.tone==='melange'&&g.rows.every(r=>z.includes(r.size))?'melange':'white';
  const st=Object.assign({},SH,shSideDefaults(),{tone,img:[f],v:3,step:4,mirror:false,side:'front',alt:shSideDefaults(),size,sleeve:'short',order:g.rows.map(r=>({size:r.size,sleeve:'short',qty:r.qty})),osel:0,iw:w});delete st._ws;
  if(t.place==='chest')withSize(size,()=>{const S=shSpot();st.ix=S.cx-w/2;st.iy=S.cy;});
  if(w<30){const top=st.iy!=null?st.iy:withSize(size,()=>shSpot().my);st.img=[];st.xi=[f];st.ex=[{id:shXId(),k:'img',src:phId(f),x:st.ix!=null?st.ix+w/2:0,y:top+w*t.p.ar/2,w,rot:0}];st.ix=st.iy=null;} /* התמונה הראשית לא יורדת מתחת ל-3 ס"מ, תוספת כן */
  return st;}
function groups(t){const m=new Map();t.rows.forEach(r=>{const w=Math.round(Math.min(SH_MAX.w,rowW(t,r),SH_MAX.h/t.p.ar)*10)/10,k=t.place==='chest'?w+'|'+r.size:String(w);if(!m.has(k))m.set(k,{w,rows:[]});m.get(k).rows.push(r);});return[...m.values()];} // עורך החולצה וקובץ ה-A3: עד 29.7×40
function saveJobs(){return ST.tiles.flatMap((t,i)=>groups(t).map(g=>({tile:t,sig:JSON.stringify([phId(t.f),t.place,SH.tone,g.w,g.rows.map(r=>[r.size,r.qty])]),name:'תמונה '+(i+1)+' · '+g.rows.map(r=>szName(r.size)).join(', ')+' · '+cm(g.w)+' ס"מ',
  run:async name=>{const a=fullArt(t.f),f={id:newImgId(),img:a,name:t.f.name||'',edited:canvasHasAlpha(a)},keep=SH,c0=cur;SH=orderState(t,g,f);cur=PRODUCTS.find(x=>x.id==='tshirt');
    try{return await pjSaveNow(name,{root:'SH',live:false});}finally{SH=keep;cur=c0;a.width=a.height=0;}}})));}
async function save(){if(count())await pjSaveMany(saveJobs(),'חולצות לכיתה');}

window.shirtsWin={save,saveJobs,orderState,groups,open,close,add,paint,rowW,out,st:ST};
})();
