/* S-330: ✨ סגנון AI — הלקוח מעלה תמונה, בוחר סגנון, ו-Gemini מצייר פעם אחת רק את האנשים (Edge Function photo-style).
   הושעיה 25/12: "אני רוצה שזה יהיה בנוי על קוד שרק את הציור יעשה ואז יהיה את המשחקים בקוד".
   לכן: רק draw() עולה כסף. הסרת הירוק, הדהייה למטה, הפרחים והכוכבים, הרקע וההזזה — הכול בדפדפן, בלי עלות.
   ציור שכבר נעשה נשמר בזיכרון (DONE) לפי תמונה+סגנון: פתיחה חוזרת של החלון לא מציירת שוב.
   הסגנונות מגיעים מהשרת (ai_tasks.photo_style.params.styles). סגנון חדש: שורה בשרת + תמונה style-ai/<id>.webp + השם במילוני השפות.
   נטען בלחיצה בלבד מתוך studio/index.html (styleAiOpen), אחרי ideas.js (משם addBlob). */
(function(){
'use strict';
const DONE=new Map(); // phId|style → Promise<{cut,edges}>
const API=SB_URL+'/functions/v1/photo-style';
// S-333: 3 ציורים חינם לכל מכשיר, ואז קוד מהושעיה. הספירה בשרת; כאן רק מזהה אקראי של הדפדפן והקוד שהוקלד
const LS={get:k=>{try{return localStorage.getItem(k)||'';}catch(e){return'';}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch(e){}}};
let _dev='';const device=()=>_dev||(_dev=LS.get('studio.styleDev')||(()=>{const a=crypto.getRandomValues(new Uint8Array(16)),v=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');LS.set('studio.styleDev',v);return v;})());
let CODE=LS.get('studio.styleCode');const setCode=v=>{CODE=v;LS.set('studio.styleCode',v);};
const WA='https://wa.me/972505918734?text='+encodeURIComponent('שלום, אני רוצה קוד לעוד ציורים בסגנון AI 🎨');
async function call(body){if(!isAdmin&&(body.action==='info'||body.action==='draw'))body=Object.assign({device:device()},CODE?{code:CODE}:{},body);
  const h={'Content-Type':'application/json',apikey:SB_KEY};
  if(isAdmin&&sb){const {data}=await sb.auth.getSession(),tok=data&&data.session&&data.session.access_token;if(tok)h.Authorization='Bearer '+tok;}
  let r;try{r=await withTimeout(fetch(API,{method:'POST',headers:h,body:JSON.stringify(body)}),body.action==='draw'?135000:15000,'timeout');}
  catch(e){throw new Error(e&&e.message==='timeout'?'הציור לקח יותר מדי זמן. נסו שוב':'אין חיבור לאינטרנט. בדקו ונסו שוב');}
  const j=await r.json().catch(()=>({}));if(!r.ok||j.error)throw Object.assign(new Error(j.error||'הציור לא הצליח. נסו שוב בעוד רגע'),{left:j.left,why:j.why});return j;}

// ── מה שולחים: עד 1536 פיקסלים, JPEG, רקע לבן מתחת לשקיפות. היחס הקרוב ביותר ממה שהמודל תומך
const RATIOS=['1:1','2:3','3:2','3:4','4:3','4:5','5:4','9:16','16:9'];
function pack(img){const W=natW(img),H=natH(img),k=Math.min(1,1536/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
  const d=s=>{const [a,b]=s.split(':');return Math.abs(Math.log(W/H/(a/b)));};
  return{image:c.toDataURL('image/jpeg',.9),aspect:RATIOS.reduce((a,b)=>d(b)<d(a)?b:a)};}

// ── הסרת הירוק. רק מה שקרוב לרקע הירוק עצמו נעשה שקוף, כך שבגד ירוק או עלה נשארים שלמים
function cutGreen(img){const W=natW(img),H=natH(img),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
  const id=x.getImageData(0,0,W,H),d=id.data,N=W*H;
  let n=0,g=0,kr=0,kg=0,kb=0;const samp=i=>{i*=4;n++;if(d[i+1]>150&&d[i+1]-Math.max(d[i],d[i+2])>90){g++;kr+=d[i];kg+=d[i+1];kb+=d[i+2];}};
  for(let i=0;i<W;i+=3){samp(i);samp((H-1)*W+i);}for(let j=0;j<H;j+=3){samp(j*W);samp(j*W+W-1);}
  if(g/n<.2)return null; // המודל לא צייר רקע ירוק
  kr/=g;kg/=g;kb/=g;const K=kg-Math.max(kr,kb),R=Math.max(3,Math.round(W/480)),D=new Uint8Array(N);
  for(let i=0,p=0;i<N;i++,p+=4)D[i]=d[p+1]-Math.max(d[p],d[p+2])>.8*K?0:R+1;
  // מרחק מהרקע (עד R), בשני מעברים
  for(let j=0;j<H;j++)for(let i=0,q=j*W;i<W;i++,q++){let v=D[q];if(!v)continue;if(i&&D[q-1]+1<v)v=D[q-1]+1;if(j&&D[q-W]+1<v)v=D[q-W]+1;D[q]=v;}
  for(let j=H-1;j>=0;j--)for(let i=W-1,q=j*W+i;i>=0;i--,q--){let v=D[q];if(!v)continue;if(i<W-1&&D[q+1]+1<v)v=D[q+1]+1;if(j<H-1&&D[q+W]+1<v)v=D[q+W]+1;D[q]=v;}
  // שוליים מטושטשים ושערות (ירוק מעורבב): מתרחבים מהקצה פנימה רק דרך פיקסלים שהירוק שלהם בהיר או רווי מדי לעלה או לבגד
  const mix=new Uint8Array(N),grow=q=>{const p=q*4,e=(d[p+1]-Math.max(d[p],d[p+2]))/K;return e>.42||(e>.12&&d[p+1]>185);};
  let Q=[];for(let q=0;q<N;q++)if(D[q]&&D[q]<=R&&grow(q)){mix[q]=1;Q.push(q);}
  for(let step=0;Q.length&&step<W/40;step++){const nx=[];for(const q of Q){const i=q%W;for(const t of [i?q-1:-1,i<W-1?q+1:-1,q-W,q+W])if(t>=0&&t<N&&D[t]&&!mix[t]&&grow(t)){mix[t]=1;nx.push(t);}}Q=nx;}
  let x0=W,y0=H,x1=-1,y1=-1;
  for(let q=0,p=0;q<N;q++,p+=4){if(!D[q]){d[p+3]=0;continue;}
    if(D[q]<=R||mix[q]){const m=Math.max(d[p],d[p+2]),e=(d[p+1]-m)/K,a=mix[q]?1-Math.max(0,Math.min(1,(e-.04)/.86)):1-Math.max(0,Math.min(1,(e-.2)/.6));
      if(a<.04){d[p+3]=0;continue;}
      if(e>.05){const t=Math.min(.95,Math.max(0,e));d[p]=(d[p]-kr*t)/(1-t);d[p+2]=(d[p+2]-kb*t)/(1-t);d[p+1]=Math.min((d[p+1]-kg*t)/(1-t),Math.max(d[p]*.93,d[p+2]));} // בלי שוליים ירוקים
      d[p+3]=a*255;}
    if(d[p+3]>40){const i=q%W,j=(q/W)|0;if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j;}}
  if(x1<0||(x1-x0)*(y1-y0)<N*.02)return null;x.putImageData(id,0,0);
  const w=x1-x0+1,h=y1-y0+1,o=document.createElement('canvas');o.width=w;o.height=h;o.getContext('2d').drawImage(c,-x0,-y0);
  const col=(X)=>{let s=0;for(let j=0;j<H;j+=4)if(d[(j*W+X)*4+3]>128)s++;return s*4/H>.08;};
  let bs=0;for(let i=0;i<W;i+=4)if(d[((H-2)*W+i)*4+3]>128)bs++;
  c.width=c.height=0;return{cut:o,edges:{b:bs*4/w>.12,l:x0<3&&col(1),r:x1>W-4&&col(W-2)}};}

// ── הציור (עולה כסף). אותה תמונה באותו סגנון — פעם אחת בלבד
function draw(f,style){const k=phId(f)+'|'+style;if(DONE.has(k))return DONE.get(k);
  const p=(async()=>{const j=await call(Object.assign({action:'draw',style},pack(f.img)));
    const im=await withTimeout(new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('img'));i.src=j.image;}),30000,'timeout');
    const r=cutGreen(im);if(!r)throw Object.assign(new Error('הציור יצא בלי אנשים ברורים. נסו תמונה שרואים בה טוב את הפנים'),{left:j.left});
    return{cut:r.cut,edges:r.edges,left:j.left};})();
  DONE.set(k,p);p.catch(()=>DONE.delete(k));return p;}

// ── קישוטים מצוירים בקוד: פרחים, עלים, לבבות וכוכבים בצבעי מים עם קו חום דק
const INK='#8A6450';
function rnd(s){return()=>{s=Math.imul(s^s>>>15,2246822519)+1|0;return((s^s>>>13)>>>0)/4294967296;};}
function wash(x,c1,c2,r){const g=x.createRadialGradient(0,0,r*.1,0,0,r);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;}
function flower(x,X,Y,r,rot,c){x.save();x.translate(X,Y);x.rotate(rot);x.lineWidth=r*.045;x.strokeStyle=INK;x.lineJoin='round';
  for(let i=0;i<5;i++){x.save();x.rotate(i*Math.PI*2/5);x.beginPath();x.moveTo(0,0);x.bezierCurveTo(-r*.75,-r*.35,-r*.55,-r*1.08,-r*.1,-r*.95);x.quadraticCurveTo(0,-r*.84,r*.1,-r*.95);x.bezierCurveTo(r*.55,-r*1.08,r*.75,-r*.35,0,0);wash(x,c[0],c[1],r);x.fill();x.stroke();
    x.globalAlpha=.35;x.beginPath();x.moveTo(0,-r*.25);x.lineTo(0,-r*.6);x.stroke();x.restore();}
  x.fillStyle='#F2C75C';x.beginPath();x.arc(0,0,r*.2,0,7);x.fill();x.stroke();x.fillStyle='#C98B3A';for(let i=0;i<8;i++){x.beginPath();x.arc(Math.cos(i*.785)*r*.27,Math.sin(i*.785)*r*.27,r*.035,0,7);x.fill();}x.restore();}
function leaf(x,X,Y,l,rot,c){x.save();x.translate(X,Y);x.rotate(rot);x.beginPath();x.moveTo(0,0);x.bezierCurveTo(l*.3,-l*.34,l*.75,-l*.24,l,0);x.bezierCurveTo(l*.75,l*.24,l*.3,l*.34,0,0);
  const g=x.createLinearGradient(0,-l*.2,l,l*.2);g.addColorStop(0,c[0]);g.addColorStop(1,c[1]);x.fillStyle=g;x.fill();x.lineWidth=l*.035;x.strokeStyle='#6F7F63';x.stroke();x.globalAlpha=.55;x.beginPath();x.moveTo(l*.06,0);x.lineTo(l*.85,0);x.stroke();x.restore();}
const LEAF=[['#B9CBA8','#8FAE8B'],['#CBD3A6','#A3B78A'],['#A9C4B4','#83A898']];
// ענף: עקומה עם עלים משני הצדדים, ובקצה פירות קטנים
function branch(x,X,Y,l,rot,bend,R){x.save();x.translate(X,Y);x.rotate(rot);const P=t=>[l*t,bend*l*Math.sin(t*Math.PI*.6)];x.strokeStyle='#8A9A74';x.lineWidth=l*.013;x.lineCap='round';x.beginPath();for(let t=0;t<=1.001;t+=.05){const p=P(t);x.lineTo(p[0],p[1]);}x.stroke();
  for(let i=1;i<7;i++){const t=i/7.2,p=P(t),q=P(t+.02),a=Math.atan2(q[1]-p[1],q[0]-p[0]);leaf(x,p[0],p[1],l*(.25-.012*i),a+(i%2?-.85:.85)+(R()-.5)*.2,LEAF[(R()*3)|0]);}
  const e=P(1);x.strokeStyle=INK;x.lineWidth=l*.008;[[0,0],[-.05,-.07],[-.06,.06]].forEach(([a,b])=>{x.beginPath();x.arc(e[0]+a*l,e[1]+b*l,l*.03,0,7);x.fillStyle='#EE9FA6';x.fill();x.stroke();});x.restore();}
function heart(x,X,Y,r,rot,c){x.save();x.translate(X,Y);x.rotate(rot);x.beginPath();x.moveTo(0,r*.9);x.bezierCurveTo(-r*1.5,-r*.1,-r*.7,-r*1.3,0,-r*.45);x.bezierCurveTo(r*.7,-r*1.3,r*1.5,-r*.1,0,r*.9);wash(x,'#FBC9CF',c||'#EE8E9C',r*1.3);x.fill();x.lineWidth=r*.09;x.strokeStyle='#C96F7D';x.stroke();x.restore();}
function star(x,X,Y,r){x.save();x.translate(X,Y);x.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2-Math.PI/2;x[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);x.quadraticCurveTo(0,0,Math.cos(a+Math.PI/2)*r,Math.sin(a+Math.PI/2)*r);}x.closePath();x.fillStyle='#F6D27A';x.fill();x.lineWidth=r*.07;x.strokeStyle='#C79A45';x.stroke();x.restore();}
const dot=(x,X,Y,r)=>{x.fillStyle='#EDBE6A';x.beginPath();x.arc(X,Y,r,0,7);x.fill();};
const PINK=['#FFF1F0','#F3AEB6'],LILAC=['#F6F0FF','#C3AEDD'],PEACH=['#FFF4E8','#F5BE9B'];

// ── דהייה רכה היכן שהצילום חתך את הגוף (בדרך כלל למטה): שוליים גליים כמו צבעי מים, לא קו ישר
function fade(cut,E){const w=cut.width,h=cut.height,o=document.createElement('canvas');o.width=w;o.height=h;const x=o.getContext('2d');x.drawImage(cut,0,0);x.globalCompositeOperation='destination-out';
  const side=(len,dep,rect)=>{const R=rnd(7),p=[R()*6,R()*6,R()*6],st=Math.max(1,Math.round(len/1200));
    for(let a=0;a<len;a+=st){const u=a/len,wv=.5+.5*(Math.sin(u*9+p[0])*.5+Math.sin(u*21+p[1])*.3+Math.sin(u*47+p[2])*.2),L=dep*(.6+.4*wv),g=rect(a,st,L);[[0,1],[.15,.97],[.4,.72],[.7,.26],[.88,.06],[1,0]].forEach(([t,o])=>g.addColorStop(t,'rgba(0,0,0,'+o+')'));x.fillStyle=g;x.fillRect(...g.r);}};
  const G=(x1,y1,x2,y2,r)=>Object.assign(x.createLinearGradient(x1,y1,x2,y2),{r});
  if(E.b)side(w,h*.15,(a,t,L)=>G(0,h,0,h-L,[a,h-L,t,L]));
  if(E.l)side(h,w*.08,(a,t,L)=>G(0,0,L,0,[0,a,L,t]));
  if(E.r)side(h,w*.08,(a,t,L)=>G(w,0,w-L,0,[w-L,a,L,t]));return o;}

// ── התמונה המוכנה: האנשים + המראה שנבחר. שקוף מסביב, כך שכל רקע מתאים
const LOOKS=[['none','בלי קישוט'],['flowers','🌸 פרחים'],['stars','⭐ כוכבים ולבבות']];
function compose(res,look,soft,max){const E=res.edges,src=soft&&(E.b||E.l||E.r)?fade(res.cut,E):res.cut,w=src.width,h=src.height;
  const px=look==='none'?0:Math.round(Math.max(w,h)*.15),pt=look==='none'?0:Math.round(h*.2),pb=look==='none'?0:Math.round(h*.05),W=w+2*px,H=h+pt+pb,k=Math.min(1,(max||2400)/Math.max(W,H));
  const c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);const x=c.getContext('2d');x.scale(k,k);x.imageSmoothingQuality='high';
  const S=Math.min(W,H),R=rnd(11),pw=v=>Math.sign(v)*Math.pow(Math.abs(v),.55),at=(a,m)=>[W/2+pw(Math.cos(a))*(W/2-S*m),H/2+pw(Math.sin(a))*(H/2-S*m)],D=Math.PI/180;
  if(look==='flowers'){ // מאחור: קשת פרחים
    let p=at(222*D,.17);branch(x,p[0],p[1],S*.36,-12*D,-.14,R);branch(x,p[0],p[1],S*.32,104*D,.12,R);flower(x,p[0],p[1],S*.115,.2,PINK);
    p=at(318*D,.17);branch(x,p[0],p[1],S*.32,192*D,.14,R);branch(x,p[0],p[1],S*.3,76*D,-.12,R);flower(x,p[0],p[1],S*.095,.7,LILAC);
    p=at(4*D,.1);branch(x,p[0],p[1],S*.22,80*D,-.1,R);flower(x,p[0],p[1],S*.062,.1,PEACH);p=at(176*D,.1);branch(x,p[0],p[1],S*.22,100*D,.1,R);flower(x,p[0],p[1],S*.062,.5,PINK);}
  if(look!=='none'){[[198,.06,.03],[256,.07,.042],[288,.06,.034],[342,.06,.03]].forEach(([a,m,r])=>{const p=at(a*D,m);star(x,p[0],p[1],S*r);});
    [[188,.07,.03,-.3],[350,.07,.03,.25],[272,.08,.028,.1]].forEach(([a,m,r,t])=>{const p=at(a*D,m);heart(x,p[0],p[1],S*r,t);});[[212,.03],[240,.03],[268,.03],[300,.03],[330,.03],[352,.02]].forEach(([a,m])=>{const p=at(a*D,m);dot(x,p[0],p[1],S*.007);});}
  if(look==='stars'){[[226,.1,.05],[312,.1,.055],[170,.05,.035],[12,.05,.04]].forEach(([a,m,r])=>{const p=at(a*D,m);star(x,p[0],p[1],S*r);});
    [[238,.13,.034,-.2],[326,.09,.036,.3],[158,.05,.028,-.3],[24,.05,.03,.2]].forEach(([a,m,r,t])=>{const p=at(a*D,m);heart(x,p[0],p[1],S*r,t);});}
  x.drawImage(src,px,pt);
  if(look==='flowers'){ // מלפנים: זר בכל פינה למטה, מכסה את המקום שבו הגוף נחתך
    const y=H-S*.12,l=px+w*.06,r=W-px-w*.06;branch(x,l,y,S*.27,14*D,.1,R);branch(x,l,y,S*.2,190*D,-.1,R);branch(x,l,y,S*.2,250*D,.1,R);flower(x,l,y,S*.1,.1,PINK);flower(x,l-S*.055,y-S*.13,S*.045,.6,PEACH);
    branch(x,r,y,S*.27,166*D,-.1,R);branch(x,r,y,S*.2,-10*D,.1,R);branch(x,r,y,S*.2,290*D,-.1,R);flower(x,r,y,S*.09,.4,PEACH);flower(x,r+S*.05,y-S*.12,S*.042,.2,LILAC);}
  return c;}

const NM=pid=>pid==='kc'?'המחזיק':pid==='mug'?'הספל':pid==='tshirt'?'החולצה':'המתנה';
const imgsOf=pid=>pid==='kc'?KC.photo||[]:pid==='mug'?MG.img||[]:pid==='tshirt'?SH.img||[]:SB.img||[];
let INFO=null;const LAST={};

function open(pid){const old=document.getElementById('styleModal');if(old)old.remove();const ret=document.activeElement;
  const onP=imgsOf(pid).filter(f=>!f.aiStyle&&!f.libId);let src=onP[onP.length-1]||LAST[pid]||null,style=null,look='none',soft=true,res=null,seq=0;
  const close=()=>{seq++;m.remove();document.removeEventListener('keydown',esc,true);if(ret&&ret.isConnected)ret.focus({preventScroll:true});};
  const esc=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};
  const btn=(t,fn,cls)=>el('button',{type:'button',class:cls||'btn ghost',on:{click:fn}},t);
  const body=el('div',{class:'obody stai'}),live=el('p',{class:'hint stmsg','aria-live':'polite'});
  const fileIn=el('input',{type:'file',accept:IMG_ACC,hidden:'','aria-label':'בחירת תמונה',on:{change:async e=>{const a=await readImages(e.target.files,1,2400);e.target.value='';if(!a[0])return;src=LAST[pid]=a[0];res=null;pick();}}});
  const err=t=>{live.textContent='⚠️ '+t;live.classList.add('err');},msg=t=>{live.textContent=t||'';live.classList.remove('err');};
  const canGo=()=>src&&style&&INFO&&INFO.open&&(INFO.left==null||INFO.left>0||DONE.has(phId(src)+'|'+style));

  // 1. תמונה וסגנון
  function pick(){const my=++seq;res=null;msg('');
    const cv=el('canvas',{class:'stsrc','aria-hidden':'true'});if(src){const k=Math.min(1,520/Math.max(natW(src.img),natH(src.img)));cv.width=Math.round(natW(src.img)*k);cv.height=Math.round(natH(src.img)*k);cv.getContext('2d').drawImage(src.img,0,0,cv.width,cv.height);}
    const cards=el('div',{class:'stcards',role:'group','aria-label':'בחירת סגנון'}),go=btn('✨ לצייר!',run,'btn gold shbig'),left=el('p',{class:'hint'}),more=el('div',{class:'stmore',hidden:''});
    const paint=()=>{if(my!==seq)return;const L=(INFO&&INFO.styles)||[];if(!style&&L[0])style=L[0].id;cards.replaceChildren(...L.map(s=>el('button',{type:'button','aria-pressed':String(s.id===style),on:{click:()=>{style=s.id;paint();}}},el('img',{src:'style-ai/'+s.id+'.webp?v=1',alt:'',width:240,height:180}),el('b',{},s.he))));
      go.disabled=!canGo();const n=INFO&&INFO.left,out=INFO&&INFO.open&&n===0;left.hidden=!INFO||n==null||out;left.textContent=n>1?'נשארו לכם '+n+' ציורים':n===1?'נשאר לכם ציור אחד':'';
      go.hidden=!!out&&!canGo();more.hidden=!out;if(out&&!more.firstChild)moreBox(more);};
    body.replaceChildren(...[el('p',{class:'stq'},'1. בוחרים תמונה'),src?cv:null,btn(src?'📷 תמונה אחרת':'📷 לבחור תמונה',()=>fileIn.click(),src?'btn ghost':'btn gold shbig'),
      el('p',{class:'stq'},'2. בוחרים סגנון'),cards,el('p',{class:'stpriv'},'🔒 כדי לצייר, התמונה נשלחת לשירות AI חיצוני. אנחנו לא שומרים אותה.'),go,left,more,live,isAdmin?btn('🎟️ קודים ללקוחות',codes):null,fileIn].filter(Boolean));paint();
    if(!INFO){msg('טוען…');}
    call({action:'info'}).then(j=>{INFO=j;const bad=j.code&&!j.left;if(bad&&CODE){setCode('');if(my===seq){pick();err(j.why==='code_end'?'הקוד נגמר':'הקוד לא תקין');}return;}if(my!==seq)return;if(!live.classList.contains('err'))msg('');if(!j.open)err(j.error||'הציור סגור כרגע. נסו שוב מאוחר יותר');paint();}).catch(e=>{if(my!==seq)return;err(e.message);if(!body.querySelector('.stre'))body.append(btn('🔄 נסו שוב',pick,'btn ghost stre'));});}

  // נגמרו הציורים: קוד מהושעיה
  function moreBox(box){const inp=el('input',{type:'text',dir:'ltr',class:'stcode',autocomplete:'off',autocapitalize:'characters',placeholder:'הקוד','aria-label':'הקוד',maxlength:12,on:{keydown:e=>{if(e.key==='Enter')use();}}}),ok=btn('אישור',use,'btn gold');
    async function use(){const v=inp.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(v.length<4){err('כתבו את הקוד');inp.focus();return;}
      ok.disabled=true;msg('בודק…');const my=seq;try{const j=await call({action:'info',code:v});if(j.code&&j.left>0){setCode(v);INFO=j;aiTrack('style-ai-code',v);if(my===seq){pick();toast('✓ הקוד עובד');}return;}if(my===seq)err(j.why==='code_end'?'הקוד נגמר':'הקוד לא תקין');}
      catch(e){if(my===seq)err(e.message);}ok.disabled=false;}
    box.append(el('p',{class:'stq'},INFO.why==='busy'?'נגמרו הציורים להיום. אפשר לחזור מחר.':'סיימתם את הציורים החינמיים.'),el('p',{class:'stpriv'},'רוצים עוד? בקשו מאיתנו קוד.'),
      el('a',{class:'btn ghost',href:WA,target:'_blank',rel:'noopener'},'🟢 לבקש קוד בוואטסאפ'),el('div',{class:'inline'},inp,ok));}

  // 2. מצייר
  function run(){if(!canGo())return;const my=++seq,f=src,s=style,t0=performance.now(),paid=!DONE.has(phId(f)+'|'+s);msg('');
    const t=el('p',{class:'stq','aria-live':'polite'},'🎨 מצייר את התמונה…');
    body.replaceChildren(t,el('div',{class:'labar busy'},el('div',{class:'lafill'})),el('p',{class:'hint'},'זה לוקח בערך חצי דקה. לא סוגרים את החלון.'),fileIn);
    draw(f,s).then(r=>{if(paid){if(INFO&&r.left!=null)INFO.left=r.left;aiTrack('style-ai',pid+' · '+s+' · '+Math.round(performance.now()-t0)+'ms');}if(my!==seq)return;res=r;look='none';soft=true;result();},
      e=>{if(INFO&&e.left!=null){INFO.left=e.left;INFO.why=e.why||INFO.why;}if(e.why==='code_end')setCode('');aiTrack('style-ai-fail',pid+' · '+s+' · '+String(e.message).slice(0,80));if(my!==seq)return;pick();err(e.message);});}

  // 3. התוצאה — מכאן הכול בקוד, חינם
  function result(){++seq;msg('');const cv=el('canvas',{class:'stout',role:'img','aria-label':'הציור המוכן'}),E=res.edges,cutOff=E.b||E.l||E.r;
    const show=()=>{const c=compose(res,look,soft,900);cv.width=c.width;cv.height=c.height;cv.getContext('2d').drawImage(c,0,0);};
    const seg=(opts,cur,set,lb)=>{const g=el('div',{class:'seg',role:'group','aria-label':lb});const p=()=>g.replaceChildren(...opts.map(([v,t])=>el('button',{type:'button','aria-pressed':String(cur()===v),on:{click:()=>{set(v);p();show();}}},t)));p();return g;};
    const put=btn('✅ לשים על '+NM(pid),async()=>{put.disabled=true;put.textContent='⏳ רגע…';await place();},'btn gold shbig');
    body.replaceChildren(...[el('div',{class:'stoutw'},cv),seg(LOOKS,()=>look,v=>look=v,'קישוט מסביב'),
      cutOff?seg([[true,'קצה רך'],[false,'קצה ישר']],()=>soft,v=>soft=v,'הקצה של הציור'):null,
      el('p',{class:'hint'},'הסימן "עיצובישי" מופיע רק על המסך. במוצר המודפס הוא לא יהיה.'),
      put,pid==='tshirt'?null:el('p',{class:'hint'},'אחר כך בוחרים רקע.'),
      el('div',{class:'inline'},btn('🎨 סגנון אחר',pick),btn('📷 תמונה אחרת',()=>fileIn.click())),live,fileIn].filter(Boolean));show();}

  async function place(){const c=compose(res,look,soft,2400),b=await new Promise(ok=>c.toBlob(ok,'image/png'));c.width=c.height=0;if(!b){err('אין מספיק זיכרון במכשיר. סגרו לשוניות ונסו שוב');result();return;}
    const f=src,L=imgsOf(pid),i=L.indexOf(f);
    // הציור מחליף את הצילום שלו על המוצר (אחרת שניהם יושבים אחד על השני)
    const swap=v=>{if(pid==='mug')MG.img=v;else if(pid==='tshirt'){SH.img=v;}else SB.img=v;};
    if(i>=0&&pid!=='kc')swap(L.filter(q=>q!==f));
    if(i>=0&&pid==='kc'){ // במחזיקים השכבות מצביעות על מספר התמונה — מחליפים באותו מקום
      const [n]=await readImages([new File([b],'design.png',{type:'image/png'})],1,2000);if(!n){result();err('הציור לא נכנס למוצר. נסו שוב');return;}
      KC.photo=L.map((q,k)=>k===i?Object.assign(n,{name:(f.name||'תמונה')+' — ציור',aiStyle:style,aiSrc:[f]}):q);(KC.layers||[]).filter(l=>l.type==='photo'&&(l.pi==null?L.length===1:l.pi===i)).forEach(l=>kcWhole(l,n));rebuild();done();return;}
    let ok=false;try{ok=await window.studioIdeas.addBlob(pid,b,(f.name||'תמונה').replace(/\.[^.]+$/,'')+' — ציור',{aiStyle:style,aiSrc:[f]});}catch(e){console.warn('style place',e);}
    if(ok&&pid==='kc'){const l=(KC.layers||[]).find(q=>q.id===SE.sel),n=KC.photo[KC.photo.length-1];if(n)Object.assign(n,{aiStyle:style,aiSrc:[f]});if(l&&n)kcWhole(l,n);rebuild();}
    if(!ok){if(i>=0&&pid!=='kc'){swap(L);rebuild();}result();err('הציור לא נכנס למוצר. נסו שוב');return;}
    done();}
  // במחזיק: הציור כולו בפנים, בלי לחתוך ראשים (ברירת המחדל ממלאת את כל הצורה)
  function kcWhole(l,n){const W=KC_TARGET.w||KC.w||60,H=KC_TARGET.h||KC.h||60,a=natW(n.img)/natH(n.img),w=Math.min(W,H*a)*.92;Object.assign(l,{sw:w/W,sh:w/a/H,pr:0,x:.5,y:.42});
    const t=KC.layers.find(q=>q.type==='text'&&q.bind&&Math.abs(q.y-.5)<.12&&Math.abs(q.x-.5)<.01);if(t)Object.assign(t,{y:.76,sw:t.sw*.55,sh:t.sh*.55});} // השם יורד, כדי שלא יכסה פנים
  function done(){LAST[pid]=src;aiTrack('style-ai-use',pid+' · '+style+' · '+look);close();
    if(pid!=='tshirt')bgOpen(pid==='kc'?KCA:pid==='mug'?MG:SB,pid,'img');}

  const m=el('div',{class:'fmodal',id:'styleModal',style:'z-index:70',role:'dialog','aria-modal':'true','aria-label':'סגנון AI'},el('div',{class:'fsheet idsheet'},
    el('div',{class:'fhead'},el('h2',{},'✨ סגנון AI'),el('span',{style:'flex:1'}),el('button',{type:'button','aria-label':'סגירה',on:{click:close}},'✕')),body));
  document.addEventListener('keydown',esc,true);document.body.append(m);pick();m.querySelector('.fhead button').focus({preventScroll:true});}

// ── S-333: 🎟️ קודים ללקוחות (מנהל בלבד; השרת בודק). יוצרים, שולחים, רואים כמה נשאר ומבטלים
function codes(){const old=document.getElementById('styleCodes');if(old)old.remove();const ret=document.activeElement;
  const close=()=>{m.remove();document.removeEventListener('keydown',esc,true);if(ret&&ret.isConnected)ret.focus({preventScroll:true});},esc=e=>{if(e.key==='Escape'){e.stopPropagation();close();}};
  const B=(t,fn,cls)=>el('button',{type:'button',class:cls||'btn ghost',on:{click:fn}},t),live=el('p',{class:'hint stmsg','aria-live':'polite'}),list=el('div',{class:'stcl'}),fresh=el('div',{});
  const say=(t,bad)=>{live.textContent=t||'';live.classList.toggle('err',!!bad);};
  const text=(c,n)=>'שלום! הנה קוד ל-'+n+' ציורים בסגנון AI: '+c+'\nבסטודיו לוחצים "✨ סגנון AI" וכותבים את הקוד.\nhttps://www.hoshaya.co.il/store/';
  const send=(c,n)=>el('div',{class:'inline'},el('a',{class:'btn gold',href:'https://wa.me/?text='+encodeURIComponent(text(c,n)),target:'_blank',rel:'noopener'},'🟢 לשלוח בוואטסאפ'),B('📋 להעתיק',async()=>{try{await navigator.clipboard.writeText(c);toast('הקוד הועתק');}catch(e){toast(c);}}));
  let count=5;const seg=el('div',{class:'seg',role:'group','aria-label':'כמה ציורים'}),paintSeg=()=>seg.replaceChildren(...[3,5,10,20,40].map(n=>el('button',{type:'button','aria-pressed':String(n===count),on:{click:()=>{count=n;paintSeg();}}},String(n))));paintSeg();
  const name=el('input',{type:'text',maxlength:60,placeholder:'שם הלקוח','aria-label':'שם הלקוח',class:'stname'});
  const add=B('➕ ליצור קוד',async()=>{add.disabled=true;say('יוצר…');try{const j=await call({action:'code_new',count,note:name.value});say('');name.value='';fresh.replaceChildren(el('div',{class:'stfresh'},el('span',{},'הקוד החדש:'),el('b',{dir:'ltr'},j.code),send(j.code,j.count)));await load();}catch(e){say('⚠️ '+e.message,true);}add.disabled=false;},'btn gold shbig');
  const draw=L=>list.replaceChildren(...(L.length?L.map(c=>{const n=c.usage_limit-c.used;return el('div',{class:'stcr'+(c.active&&n>0?'':' off')},el('div',{},el('b',{dir:'ltr'},c.code),c.note?el('span',{},' · '+c.note):null,el('p',{class:'hint'},!c.active?'בוטל · השתמש ב-'+c.used+' מתוך '+c.usage_limit:n>0?'נשארו '+n+' מתוך '+c.usage_limit:'נגמר ('+c.usage_limit+')')),
      n>0?B(c.active?'✕ לבטל':'↩️ להחזיר',async()=>{say('שומר…');try{const j=await call({action:'code_set',code:c.code,active:!c.active});say('');draw(j.codes);}catch(e){say('⚠️ '+e.message,true);}}):null);}):[el('p',{class:'hint'},'עוד אין קודים')]));
  const load=async()=>{try{draw((await call({action:'code_list'})).codes);}catch(e){say('⚠️ '+e.message,true);}};
  const m=el('div',{class:'fmodal',id:'styleCodes',style:'z-index:75',role:'dialog','aria-modal':'true','aria-label':'קודים לציור AI'},el('div',{class:'fsheet idsheet'},el('div',{class:'fhead'},el('h2',{},'🎟️ קודים לציור AI'),el('span',{style:'flex:1'}),el('button',{type:'button','aria-label':'סגירה',on:{click:close}},'✕')),
    el('div',{class:'obody stai'},el('p',{class:'stq'},'כמה ציורים לתת?'),seg,name,add,fresh,live,el('p',{class:'stq'},'הקודים שנתתי'),list)));
  document.addEventListener('keydown',esc,true);document.body.append(m);m.querySelector('.fhead button').focus({preventScroll:true});load();}

window.studioStyle={open,codes,cutGreen,compose};
})();
