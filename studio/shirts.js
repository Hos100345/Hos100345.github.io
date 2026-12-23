/* S-305: 👕 הרבה חולצות מהר — מנהל בלבד (בקשת הושעיה 22/12: "לשים את התמונה ולקבוע את הגודל בלי למקם, לעשות כמה חולצות במקביל ולשחק עם הגודל לפי גודל החולצה").
   נטען בלחיצה בלבד מתוך studio/index.html (shirtsOpen). כל תמונה = כרטיס: סוג הדפסה (חזה/אמצע/גדול) + שורה לכל מידת חולצה עם רוחב בס"מ וכמות.
   הרוחב בא לבד מהטבלה SH_STD לפי מידת החולצה; − + למעלה משנים את כל המידות יחד, ובשורה — רק את המידה הזו. אין מיקום: ההדפסה יוצאת לבד, והמקום על החולצה נקבע במכבש.
   S-307: לכל חולצה שני צדדים (t.front / t.back, כל אחד {f,p,place,k} או null) — בוחרים תמונה וגודל לכל צד, מהמכשיר או מהתמונות שכבר בחלון. בלי סידור ידני (בקשת הושעיה 23/12).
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
const SIDES=['front','back'],sideHe=sd=>sd==='back'?'🔙 גב':'👕 קדימה',wKey=sd=>sd==='back'?'bw':'w';
const face=(f,place)=>({f,p:prep(f),place:place||ST.place,k:1});
function mkTile(f,o={}){return{id:newId(),front:f?face(f):null,back:null,side:'front',sel:0,rows:[{size:'L',qty:1,w:null,bw:null}],...o};}
const used=t=>SIDES.filter(sd=>t[sd]);
// מריץ fn כאילו החולצה היא במידה ובצד האלה (סינכרוני, מחזיר מיד — כמו withTile ב-bulk.js)
const withSize=(t,r,sd,fn)=>{const keep=SH;SH=Object.assign({},SH,{size:r.size,sleeve:'short',side:sd});try{return fn();}finally{SH=keep;}};
const maxW=(t,r,sd)=>withSize(t,r,sd,()=>{const Z=shZone();return Math.min(330,Z.x1-Z.x0,380/t[sd].p.ar);}); // רוחב החולצה, הגליל והמכבש
const rowW=(t,r,sd='front')=>Math.max(15,Math.min(maxW(t,r,sd),r[wKey(sd)]!=null?r[wKey(sd)]:shStdW(t[sd].place,r.size,t[sd].p.ar)*t[sd].k));
// שדות העורך (SH_SIDE_KEYS) של צד אחד. art = התמונה בלי שוליים שקופים
function sideState(t,r,sd,art,w){const F=t[sd];if(!F)return shSideDefaults();
  const f=art||F.f,st=Object.assign(shSideDefaults(),{img:[f],iw:w});
  withSize(t,r,sd,()=>{const S=shSpot(),ch=F.place==='chest'&&S.chest;if(ch){st.ix=S.cx-w/2;st.iy=S.cy;}
    if(w<30){st.img=[];st.xi=[f];st.ex=[{id:shXId(),k:'img',src:phId(f),x:ch?S.cx:0,y:(ch?S.cy:S.my)+w*F.p.ar/2,w,rot:0}];st.ix=st.iy=null;}}); /* התמונה הראשית לא יורדת מתחת ל-3 ס"מ, תוספת כן */
  return st;}
// חולצה שלמה כמו שהעורך הרגיל וההזמנות מכירים (SH), לשורות באותו גודל הדפסה
function tileSH(t,rows,arts,ws){const r=rows[0],z=SH_TONES.melange.sizes,tone=SH.tone==='melange'&&rows.every(x=>z.includes(x.size))?'melange':'white';
  const st=Object.assign({},SH,sideState(t,r,'front',arts.front,ws.front),{tone,v:3,step:4,mirror:false,side:'front',alt:sideState(t,r,'back',arts.back,ws.back),size:r.size,sleeve:'short',order:rows.map(x=>({size:x.size,sleeve:'short',qty:x.qty})),osel:0});delete st._ws;return st;}
const count=()=>ST.tiles.reduce((a,t)=>a+used(t).length*t.rows.reduce((b,r)=>b+r.qty,0),0),shirtsN=()=>ST.tiles.reduce((a,t)=>a+(used(t).length?t.rows.reduce((b,r)=>b+r.qty,0):0),0);
const sumT=()=>{const n=shirtsN(),c=count();return n?n+(n===1?' חולצה':' חולצות')+(c!==n?' · '+c+' הדפסות':''):'עוד אין תמונות';};

function draw(t,cv){const r=t.rows[t.sel]||t.rows[0],sd=t.side,F=t[sd],W=cv.width,H=cv.height,x=cv.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  withSize(t,r,sd,()=>{const S=shSpot(),pts=shOutline(sd==='back'),sc=Math.min(W/1000,H/930); // קנה מידה קבוע — מידה קטנה נראית קטנה
    x.save();x.translate(W/2,H*.02+(1.24-shKind().k)*300*sc);x.scale(sc,sc);x.fillStyle=shTone().edit;x.strokeStyle='#B8AF9F';x.lineWidth=2/sc;x.fill(pathOf(pts));x.stroke(pathOf(pts));
    if(F){x.save();x.clip(pathOf(pts));const w=rowW(t,r,sd),h=w*F.p.ar,ch=F.place==='chest'&&S.chest;shMul(x,y=>y.drawImage(F.p.view,(ch?S.cx:0)-w/2,ch?S.cy:S.my,w,h));x.restore();}
    x.restore();});}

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
.shwpick{display:flex;flex-wrap:wrap;gap:6px}.shwpick button{width:64px;height:64px;padding:3px;border:1px solid var(--line);border-radius:9px;background:#F3EEE4;cursor:pointer}.shwpick canvas{width:100%;height:100%;object-fit:contain;background:none}
.shwfoot{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}`;
if(!document.getElementById('shwCss'))document.head.append(el('style',{id:'shwCss'},css));

let win=null;
const B=(t,f,label,cls)=>el('button',{type:'button',class:cls,'aria-label':label||undefined,on:{click:f}},t);
function open(){if(win)win.remove();win=el('div',{class:'fmodal shw',id:'shirtsWin',role:'dialog','aria-modal':'true','aria-label':'הרבה חולצות מהר'});document.body.append(win);
  if(!ST.tiles.length&&SIDES.some(sd=>withSide(sd,()=>SH.img[0]))){const t=mkTile(null);SIDES.forEach(sd=>withSide(sd,()=>{if(SH.img[0])t[sd]=face(SH.img[0],'big');}));t.side=t.front?'front':'back';ST.tiles.push(t);} // התמונות שכבר על החולצה נכנסות לבד
  const files=e=>e.dataTransfer&&[...e.dataTransfer.types].includes('Files');
  ['dragenter','dragover'].forEach(v=>win.addEventListener(v,e=>{if(files(e)){e.preventDefault();win.classList.add('drag');}}));
  win.addEventListener('dragleave',e=>{if(!win.contains(e.relatedTarget))win.classList.remove('drag');});
  win.addEventListener('drop',e=>{e.preventDefault();win.classList.remove('drag');if(e.dataTransfer.files.length)add(e.dataTransfer.files);});
  win.addEventListener('keydown',e=>{if(e.key==='Escape')close();});paint();const c=win.querySelector('.fhead button');if(c)c.focus();}
function close(){if(win){win.remove();win=null;}}
async function add(files){const a=await readImages(files,60,4000);if(!a.length)return;const like=ST.tiles[ST.tiles.length-1];a.forEach(f=>ST.tiles.push(mkTile(f,like?{rows:like.rows.map(r=>({size:r.size,qty:r.qty,w:null,bw:null}))}:{})));paint();}
const addSel=(label,has,on)=>{const s=el('select',{'aria-label':label,on:{change:e=>{const v=e.target.value;if(v)on(v);}}},el('option',{value:''},label),
  el('optgroup',{label:'מבוגרים'},SH_ADULT.filter(z=>!has(z)).map(z=>el('option',{value:z},z))),el('optgroup',{label:'ילדים — לפי גיל'},SH_KIDS.filter(z=>!has(z)).map(z=>el('option',{value:z},szName(z)))));return s;};
const addRow=(t,z)=>{if(t.rows.some(r=>r.size===z))return;t.rows.push({size:z,qty:1,w:null,bw:null});t.rows.sort((a,b)=>ALL.indexOf(a.size)-ALL.indexOf(b.size));t.sel=t.rows.findIndex(r=>r.size===z);};
const reset=(t,sd)=>{if(t[sd])t[sd].k=1;t.rows.forEach(r=>r[wKey(sd)]=null);};
const placeSeg=(get,set,back)=>el('div',{class:'seg',role:'group','aria-label':'סוג ההדפסה'},PLACES.filter(q=>!back||q[0]!=='chest').map(([v,n])=>el('button',{type:'button','aria-pressed':String(get()===v),on:{click:()=>set(v)}},n)));

function paint(){if(!win)return;const sc=win.querySelector('.obody'),top=sc?sc.scrollTop:0,n=count();win.innerHTML='';
  const inp=el('input',{type:'file',accept:IMG_ACC,multiple:'',hidden:'',on:{change:async e=>{const f=[...e.target.files];e.target.value='';await add(f);}}});
  const backInp=el('input',{type:'file',accept:IMG_ACC,hidden:'',on:{change:async e=>{const f=[...e.target.files];e.target.value='';const a=await readImages(f,1,4000);if(!a[0])return;const p=prep(a[0]);ST.tiles.forEach(t=>{t.back={f:a[0],p,place:'big',k:1};t.side='back';reset(t,'back');});paint();toast('🔙 הגב נוסף לכל החולצות');}}});
  const body=el('div',{class:'obody'},
    el('div',{class:'shwdrop'},B('📷 להוסיף תמונות',()=>inp.click(),'','btn gold shbig'),inp,el('p',{class:'hint'},'כל תמונה = חולצה. בכל חולצה אפשר לשים תמונה גם בגב, ולבחור לה תמונה אחרת.')),
    ST.tiles.length>1?el('div',{class:'shwbar'},el('b',{},'לכל התמונות:'),placeSeg(()=>ST.tiles.every(t=>!t.front||t.front.place===ST.place)?ST.place:'',v=>{ST.place=v;ST.tiles.forEach(t=>{if(!t.front)return;t.front.place=v;reset(t,'front');});paint();}),
      addSel('➕ מידה לכולן',z=>ST.tiles.every(t=>t.rows.some(r=>r.size===z)),z=>{ST.tiles.forEach(t=>addRow(t,z));paint();}),B('🔙 אותו גב לכולן',()=>{if(!ST.tiles.some(t=>t.back)||confirm('יש כבר חולצות עם גב. להחליף לכולן?'))backInp.click();},'','btn ghost'),backInp):null,
    el('div',{class:'shwgrid'},ST.tiles.map(card)));
  const foot=el('div',{class:'shwfoot'},el('b',{role:'status',id:'shwSum'},sumT()),el('span',{style:'flex:1'}),
    el('button',{type:'button',class:'btn ghost',disabled:n?undefined:'',on:{click:()=>out(false)}},'⬇️ קובץ לגליל'),
    el('button',{type:'button',class:'btn',disabled:n&&sb?undefined:'',on:{click:()=>save()}},'📋 לשמור את כולן בהזמנות'),
    el('button',{type:'button',class:'btn gold',disabled:n&&sb?undefined:'',on:{click:()=>out(true)}},'🖨️ לשלוח להדפסה'));
  win.append(el('div',{class:'fsheet'},el('div',{class:'fhead'},el('h2',{},'⚡ הרבה חולצות מהר'),el('span',{style:'flex:1'}),B('✕',close,'סגירה')),body,foot));body.scrollTop=top;}

function card(t,i){const cv=el('canvas',{width:640,height:600,role:'img'}),rowsBox=el('div',{style:'display:grid;gap:6px'}),sd=t.side,F=t[sd],key=wKey(sd);
  const tabs=el('div',{class:'seg',role:'group','aria-label':'איזה צד של חולצה '+(i+1)},SIDES.map(v=>el('button',{type:'button','aria-pressed':String(sd===v),on:{click:()=>{t.side=v;t.pick=false;paint();}}},sideHe(v)+(t[v]&&v!==sd?' ●':''))));
  const show=()=>{const r=t.rows[t.sel],w=F&&rowW(t,r,sd);cv.setAttribute('aria-label','חולצה '+szName(r.size)+', '+(sd==='back'?'גב':'קדימה')+(F?', הדפסה '+cm(w)+' על '+cm(w*F.p.ar)+' ס"מ':', בלי הדפסה'));draw(t,cv);};
  const sum=()=>{const s=win.querySelector('#shwSum');if(s)s.textContent=sumT();};
  const rows=()=>{rowsBox.innerHTML='';t.rows.forEach((r,j)=>{const w=F&&rowW(t,r,sd),mx=F&&maxW(t,r,sd),set=mm=>{t.sel=j;r[key]=Math.max(15,Math.min(mx,mm));rows();},nm=szName(r.size);
      rowsBox.append(el('div',{class:'shwr'+(j===t.sel?' on':''),'data-size':r.size},el('button',{type:'button',class:'nm','aria-pressed':String(j===t.sel),'aria-label':'להראות מידה '+nm,on:{click:()=>{t.sel=j;rows();}}},nm),
        F?el('span',{class:'g'},B('−',()=>set(rowW(t,r,sd)-5),'להקטין במידה '+nm),el('input',{type:'number',min:'1.5',max:String(cm(mx)),step:'.5',inputmode:'decimal',value:cm(w),'aria-label':'רוחב בס"מ, מידה '+nm,on:{change:e=>{const v=parseFloat(e.target.value);v>0?set(v*10):rows();}}}),B('+',()=>set(rowW(t,r,sd)+5),'להגדיל במידה '+nm),
        el('span',{class:'hint'},'×'+cm(w*F.p.ar)+' ס"מ')):null,el('span',{class:'g'},el('span',{class:'hint'},'כמה:'),
        B('−',()=>{r.qty=Math.max(1,r.qty-1);rows();sum();},'פחות חולצות '+nm),el('span',{class:'q','aria-label':'כמות'},String(r.qty)),B('+',()=>{r.qty=Math.min(99,r.qty+1);rows();sum();},'עוד חולצות '+nm)),el('span',{style:'flex:1'}),
        t.rows.length>1?B('🗑',()=>{t.rows.splice(j,1);t.sel=Math.min(t.sel,t.rows.length-1);paint();},'להוריד מידה '+nm):null));});
    // חדות: פחות מ-120 נקודות לאינץ' בהדפסה הכי גדולה
    low.hidden=!F||F.p.px/(Math.max(...t.rows.map(r=>rowW(t,r,sd)))/25.4)>=120;show();};
  const low=el('p',{class:'hint',style:'color:#B42318;font-weight:600'},'התמונה לא חדה מספיק לגודל הזה');
  const all=f=>{F.k=Math.max(.3,Math.min(2,F.k*f));t.rows.forEach(r=>{if(r[key]!=null)r[key]=Math.max(15,Math.min(maxW(t,r,sd),r[key]*f));});rows();};
  const put=f=>{t[sd]=face(f,F?F.place:sd==='back'?'big':ST.place);reset(t,sd);t.pick=false;paint();};
  const picker=()=>{const inp=el('input',{type:'file',accept:IMG_ACC,hidden:'',on:{change:async e=>{const a=await readImages([...e.target.files],1,4000);if(a[0])put(a[0]);}}}),seen=new Set(),pics=[];
    ST.tiles.forEach(q=>SIDES.forEach(v=>{const G=q[v];if(G&&G!==F&&!seen.has(phId(G.f))){seen.add(phId(G.f));pics.push(G);}}));
    return[B('📷 '+(F?'תמונה חדשה':'תמונה '+(sd==='back'?'לגב':'לקדימה')),()=>inp.click(),'','btn gold'),inp,pics.length?el('p',{class:'hint'},'או תמונה שכבר כאן:'):null,
      pics.length?el('div',{class:'shwpick'},pics.slice(0,12).map((G,n)=>{const c=el('canvas',{width:120,height:120}),k=Math.min(112/G.p.view.width,112/G.p.view.height),w=G.p.view.width*k,h=G.p.view.height*k;c.getContext('2d').drawImage(G.p.view,(120-w)/2,(120-h)/2,w,h);return el('button',{type:'button','aria-label':'לשים כאן תמונה '+(n+1),on:{click:()=>put(G.f)}},c);})):null];};
  const box=el('div',{class:'shwt'},tabs,cv,...(F?[B(t.pick?'✕ להשאיר את התמונה':'🖼️ להחליף תמונה',()=>{t.pick=!t.pick;paint();},'להחליף תמונה, חולצה '+(i+1),'btn ghost'),...(t.pick?picker():[]),placeSeg(()=>F.place,v=>{F.place=v;reset(t,sd);paint();},sd==='back')]:picker()),
    F?el('div',{class:'shwbar'},el('span',{},'כל המידות:'),B('−',()=>all(1/1.05),'להקטין בכל המידות','sq'),B('+',()=>all(1.05),'להגדיל בכל המידות','sq'),B('↺ מומלץ',()=>{reset(t,sd);rows();},'לחזור לגודל המומלץ לפי המידה','btn ghost')):null,
    rowsBox,low,
    el('div',{class:'shwbar'},addSel('➕ עוד מידה',z=>t.rows.some(r=>r.size===z),z=>{addRow(t,z);paint();}),
      F?B('✂️ חיתוך',()=>edit(t,sd),'חיתוך והסרת רקע, תמונה '+(i+1),'btn ghost'):null,
      F&&used(t).length>1?B(sd==='back'?'✕ בלי גב':'✕ בלי קדימה',()=>{t[sd]=null;reset(t,sd);paint();},'','btn ghost'):null,B('🗑️',()=>{ST.tiles=ST.tiles.filter(x=>x!==t);paint();},'להסיר את החולצה '+(i+1),'btn ghost')));
  rows();return box;}
// עורך התמונה יושב באותה שכבה — מחביאים את החלון עד שהוא נסגר
function edit(t,sd){const F=t[sd];const back=()=>{if(win)win.hidden=false;};win.hidden=true;openImageEditor(F.f,o=>{if(o&&o[0]){F.f=o[0];F.p=prep(F.f);}back();paint();},{onClose:back});}

// קנבס אחד לכל (צד, מידה, רוחב); כל העותקים חולקים אותו. עד 10 הדפסות שונות 300dpi, מעל — 200 (כמו קובץ ההזמנה של הלקוח)
async function out(queue){if(!count()||SUBL.busy)return;if(queue&&!window.jspdf){toast('ספריית ה-PDF לא נטענה — צריך חיבור לאינטרנט');return;}
  const n=ST.tiles.reduce((a,t)=>a+used(t).length*t.rows.length,0);
  if(n>MAX_PRINTS){toast('יותר מדי הדפסות שונות בבת אחת ('+n+'). שולחים עד '+MAX_PRINTS+' בכל פעם');return;}
  const pp=(n>10?200:300)/25.4,items=[],mir0=SUBL.mirror;SUBL.mirror=false; /* בלי מראה — המדפסת הופכת לבד */sublBusy(true,'מכין '+count()+' הדפסות…');
  try{for(let i=0;i<ST.tiles.length;i++){const t=ST.tiles[i];for(const sd of used(t)){const F=t[sd],a=fullArt(F.f);
      for(const r of t.rows){const w=rowW(t,r,sd),h=w*F.p.ar,c=document.createElement('canvas');c.width=Math.round(w*pp);c.height=Math.round(h*pp);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(a,0,0,c.width,c.height);
        const b=sd==='back'?' גב':'',one=pjPiece({c,w,h},{press:true,free:true,tag:'חולצה '+szName(r.size)+b}),code='👕 חולצה '+(i+1)+b+' · '+szName(r.size)+' · '+cm(w)+' ס"מ';for(let q=0;q<r.qty;q++)items.push({...one,code,oid:null,mat:'fabric'});}
      a.width=a.height=0;await new Promise(z=>setTimeout(z,0));}}}
  catch(e){console.error(e);toast('⚠ לא הצלחתי להכין את הקובץ: '+e.message);return;}
  finally{SUBL.mirror=mir0;sublBusy(false);}
  if(queue)await pjQueueRolls(items,[]);else await sublBatch([],{items});}

/* S-306: "📋 לשמור את כולן בהזמנות" — הזמנה לכל חולצה ולכל גודל הדפסה (מידות עם אותם גדלים יחד; חזה — כל מידה לבד, כי המקום תלוי במידה), כדי שבהזמנה תהיה מידה אחת ברורה.
   ה-SH וה-cur מוחלפים בזמן השמירה (מסך "שומר…" חוסם נגיעות) ומוחזרים בסוף. */
// התמונה בלי שוליים שקופים (המידה = החלק הנראה)
const trimmed=f=>{const a=fullArt(f);if(a.width===natW(f.img)&&a.height===natH(f.img)){a.width=a.height=0;return f;}return{id:newImgId(),img:a,name:f.name||'',edited:true};};
function groups(t){const m=new Map(),own=SIDES.some(sd=>t[sd]&&t[sd].place==='chest');t.rows.forEach(r=>{const ws={};used(t).forEach(sd=>ws[sd]=Math.round(Math.min(SH_MAX.w,rowW(t,r,sd),SH_MAX.h/t[sd].p.ar)*10)/10);
  const k=JSON.stringify([ws,own?r.size:'']);if(!m.has(k))m.set(k,{ws,rows:[]});m.get(k).rows.push(r);});return[...m.values()];} // עורך החולצה וקובץ ה-A3: עד 29.7×40
function saveJobs(){return ST.tiles.flatMap((t,i)=>used(t).length?groups(t).map(g=>({tile:t,sig:JSON.stringify([used(t).map(sd=>[sd,phId(t[sd].f),t[sd].place]),SH.tone,g.ws,g.rows.map(r=>[r.size,r.qty])]),
  name:'חולצה '+(i+1)+' · '+g.rows.map(r=>szName(r.size)).join(', ')+' · '+used(t).map(sd=>(sd==='back'?'גב ':'')+cm(g.ws[sd])).join(' + ')+' ס"מ',
  run:async name=>{const arts={};used(t).forEach(sd=>{arts[sd]=trimmed(t[sd].f);});const keep=SH,c0=cur;SH=tileSH(t,g.rows,arts,g.ws);cur=PRODUCTS.find(x=>x.id==='tshirt');
    try{return await pjSaveNow(name,{root:'SH',live:false});}finally{SH=keep;cur=c0;used(t).forEach(sd=>{if(arts[sd]&&arts[sd]!==t[sd].f)arts[sd].img.width=arts[sd].img.height=0;});}}})):[]);}
async function save(){if(count())await pjSaveMany(saveJobs(),'חולצות לכיתה');}

window.shirtsWin={save,saveJobs,tileSH,groups,open,close,add,paint,rowW,out,st:ST};
})();
