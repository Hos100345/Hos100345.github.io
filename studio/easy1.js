/* S-347: ✨ עורך פשוט לספלים ולמתנות, S-348: וגם לחולצה (?p=tshirt&easy=1: תמונות ב-SH.xi, העיצוב ב-SH.ex, או תמונה אחת ראשית ב-SH.img; תמיד החזית). נטען בלחיצה מתוך studio/index.html (easy1Open), או מהקישור ?p=mug&easy=1 / ?p=subl&item=<מזהה>&easy=1.
   הלקוח שם תמונה (עד 3) ואולי משפט, והמערכת מכינה 3 עיצובים. הוא לוחץ על אחד ומאשר.
   אין כאן עיצוב נפרד: מה שנבחר נכתב מיד לשכבות של המוצר (MG / SB), ולכן הוא נשמר לבד, והעורך המלא ממשיך ממנו.
   ez = {text, pick:'full'|'frame'|'big'|'own', sig (השכבות כפי שהשארנו אותן), item, own (עיצוב שנעשה בעורך המלא)}. */
(function(){
'use strict';
const MAXP=3,FONT='Secular One';
const css=`.ez1 .fsheet{max-width:1000px;height:94vh;max-height:94vh}.ez1 .obody{grid-template-columns:minmax(0,1fr);flex:1;min-height:0;align-content:start}
.ez1 .ezt{font-size:1.15rem;margin:0;color:var(--navy);font-weight:700}.ez1 .ezt[role=alert]{color:#7A4A00;font-size:1rem}
.ez1 .shbig{min-height:64px;font-size:1.2rem}.ez1 .fhead .ezfull{width:auto;min-height:44px;padding:6px 12px;font-size:.95rem}
.ez1p{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.ez1p>div{position:relative;width:88px;height:88px}.ez1p canvas{width:88px;height:88px;border-radius:12px;display:block}
.ez1p .x{position:absolute;top:-6px;inset-inline-end:-6px;width:48px;height:48px;border:0;background:none;padding:0;display:grid;place-items:center;cursor:pointer}
.ez1p .x::before{content:"✕";width:32px;height:32px;border-radius:50%;background:#fff;color:#B3261E;font-size:18px;font-weight:700;line-height:32px;text-align:center;box-shadow:0 1px 4px rgba(20,41,77,.5)}
.ez1p .btn{min-height:56px;width:auto;flex:1;min-width:150px}
.ez1 label.ez1x{display:grid;gap:6px;font-weight:700;color:var(--navy)}.ez1x input{min-height:52px;font-size:1.1rem;width:100%}
.ez1g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:14px}
.ez1d{position:relative;border:4px solid #D5DCE5;border-radius:16px;background:#fff;padding:8px;cursor:pointer;display:grid;gap:6px;justify-items:center;font:inherit;color:var(--navy)}
.ez1d canvas{width:100%;height:auto;display:block}.ez1d b{font-size:1.1rem;min-height:44px;display:flex;align-items:center;gap:6px}.ez1d i{font-style:normal}
.ez1d[aria-pressed=true]{border-color:#1F8A3B;background:#F1FAF3}.ez1d[aria-pressed=true] b{color:#1B6B33}
.ez1d.load canvas{opacity:.35}
.ez1 .ezfoot{border-top:1px solid var(--line);padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;background:#fff}.ez1 .ezfoot .btn{min-height:56px;font-size:1.15rem;flex:1;max-width:320px}
.ez1w{display:grid;gap:12px;text-align:center;padding:40px 6px;font-size:1.2rem;font-weight:700;color:var(--navy)}
.ez1s{display:grid;gap:10px;border:2px solid var(--line);border-radius:16px;padding:12px}.ez1s.need{border-color:#B3261E}.ez1r{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ez1r select{min-height:56px;font-size:1.1rem;flex:1 1 125px;min-width:0;width:auto}.ez1q{display:flex;align-items:center;gap:10px}.ez1q b{min-width:1.6em;text-align:center;font-size:1.2rem}.ez1r .btn{width:52px;min-height:52px;padding:0;font-size:1.3rem}.ez1s>.btn{min-height:52px}
.ez1sv{color:#1B6B33;font-weight:700}.ez1stage{position:fixed;left:-9999px;top:0;width:420px;height:360px;pointer-events:none}`;
if(!document.getElementById('ez1Css'))document.head.append(el('style',{id:'ez1Css'},css));
let win=null,ret=null,run=0,busy='',ac=null,swallow=0,onBack=null,D=[],textT=0,drawRun=0,st3=null,st3K='',faceBad=false,noFace=false;
const FC=new WeakMap(); // תמונה ← הפנים שנמצאו בה (0–1). לא נשמר: אחרי רענון מחפשים שוב
const isMug=()=>cur.id==='mug',isSh=()=>cur.id==='tshirt',R=()=>isMug()?MG:isSh()?SH:SB,lid=()=>'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const dims=()=>{if(isSh()){const w=SH_STD.big[SH.size]||SH_STD.big.L;return{W:w,H:w*1.2,wrap:false,pts:null,id:'tshirt'};}if(isMug()){const M=mugType();return{W:MUG_W,H:M.ph,wrap:true,pts:null,id:MG.type};}const it=subItem();return{W:it.w,H:it.h,wrap:!!it.mug,pts:it.mug?null:subPts(it),id:it.id,it};};
const FK=['img','xi','ex'];
const pics=()=>{if(!isSh())return R().img||[];const L=(SH.xi||[]).slice();(SH.img||[]).forEach(f=>{if(!L.some(x=>phId(x)===phId(f)))L.push(f);});return L;}; // חולצה: כל התמונות נשארות ב-xi, גם זו שמוצגת כראשית
const setPics=L=>{if(!isSh()){R().img=L;return;}SH.xi=L;SH.img=(SH.img||[]).filter(f=>L.includes(f));};
const pick=o=>{if(!isSh())return{layers:o.layers,bg:o.bg,bgt:o.bgt||'',kit:o.kit||''};const sd={img:(SH.img||[]).map(phId)};SH_SIDE_KEYS.forEach(k=>{if(!FK.includes(k))sd[k]=SH[k];});return{layers:SH.ex||[],sd};};
function put(o,q){const c=JSON.parse(JSON.stringify(q.layers));if(!isSh()){Object.assign(o,{layers:c,bg:q.bg,bgt:q.bgt,kit:q.kit});return;}
  const P=pics();Object.assign(SH,JSON.parse(JSON.stringify(q.sd)),{ex:c,xi:P,img:P.filter(f=>q.sd.img.includes(phId(f))),v:3});}
const srcs=q=>q.layers.filter(L=>L.k==='img').map(L=>L.src).concat(q.sd?q.sd.img:[]);
// חולצה: החתימה לא תלויה במידה שנבחרה (העיצוב גדל איתה), ולכן מתרגמים ל-L, ומשווים מספרים בסטייה קטנה
const sigOf=o=>{if(!isSh())return ezSig(o);const s=SH.size,a=SH_BKEYS.map(k=>SH[k]);SH.size='L';shRebase();try{return JSON.stringify(pick(SH));}finally{SH.size=s;SH_BKEYS.forEach((k,i)=>{SH[k]=a[i];});}};
const NUM=/-?\d+(\.\d+)?(e-?\d+)?/g,same=(a,b)=>{if(a===b)return true;if(!isSh()||!a||!b||a.replace(NUM,'#')!==b.replace(NUM,'#'))return false;const A=a.match(NUM)||[],B=b.match(NUM)||[];return A.every((v,i)=>Math.abs(v-B[i])<.3);};
const filled=o=>isSh()?!!(SH.img.length||SH.text||shExValid().length):(o.layers||[]).some(L=>L.k!=='text'||L.text);

// ── המקום הבטוח: המלבן הכי גדול שנכנס לצורה של המוצר (לב, עיגול, סינר, פותחן עם חור) ──
let safeK='',safeV=null;
function safeBox(d){if(!d.pts)return{x:d.W*.02,y:d.H*.06,w:d.W*.96,h:d.H*.88};if(safeK!==d.id)findSafe(d);const S=safeV,m=S.h*2.2;return S.w>m?{...S,x:S.x+(S.w-m)/2,w:m}:S;} // מוצר ארוך מאוד (סרגל, קערה): הכול ליד האמצע
function findSafe(d){
  const N=48,k=N/Math.max(d.W,d.H),w=Math.max(1,Math.round(d.W*k)),h=Math.max(1,Math.round(d.H*k)),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.scale(w/d.W,h/d.H);x.fill(pathOf(d.pts));
  const O=d.it&&d.it.opener&&window.OPENERS&&OPENERS[d.id];if(O){x.globalCompositeOperation='destination-out';(O.cut||[]).forEach(p=>x.fill(pathOf(p)));}
  const a=x.getImageData(0,0,w,h).data,up=new Array(w).fill(0);let best=null;
  for(let y=0;y<h;y++){for(let i=0;i<w;i++)up[i]=a[(y*w+i)*4+3]>200?up[i]+1:0;
    for(let i=0;i<w;i++){let m=1e9;for(let j=i;j<w&&(m=Math.min(m,up[j]))>0;j++){const W=j-i+1,v=Math.pow(W*m,.4)*Math.min(W,m)**1.2-Math.abs(i+W/2-w/2)*8;if(!best||v>best.v)best={v,x:i,y:y-m+1,w:W,h:m};}}}
  if(!best)best={x:0,y:0,w,h};const m=.05*Math.min(best.w,best.h),s=1/(w/d.W),t=1/(h/d.H);safeK=d.id;
  safeV={x:(best.x+m)*s,y:(best.y+m)*t,w:(best.w-2*m)*s,h:(best.h-2*m)*t};}

// ── צבעים מתוך התמונה: רקע בהיר ורקע כהה באותו גוון ──
function palette(im){const c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,24,24);const p=x.getImageData(0,0,24,24).data,H=new Float32Array(12);
  for(let i=0;i<p.length;i+=4){const r=p[i]/255,g=p[i+1]/255,b=p[i+2]/255,M=Math.max(r,g,b),m=Math.min(r,g,b),s=M-m;if(p[i+3]<200||s<.08)continue;let h=M===r?((g-b)/s+6)%6:M===g?(b-r)/s+2:(r-g)/s+4;h*=2;const skin=h<1.6&&s<.45;H[Math.floor(h)%12]+=s*(skin?.25:1);} // גוון עור לא קובע את הרקע
  let b=0;for(let i=1;i<12;i++)if(H[i]>H[b])b=i;const hue=H[b]>2?b*30+15:215,hex=(s,l)=>{const f=n=>{const k=(n+hue/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};return '#'+f(0)+f(8)+f(4);};
  return{light:hex(.5,.92),mid:hex(.6,hue>=40&&hue<=200?.4:.52),dark:hue>=40&&hue<=80?'#1E2F55':hex(.45,.24)}; // צהוב כהה נראה חום מלוכלך — כחול כהה במקומו
}

// ── פנים ──
const main=F=>{const m=Math.max(0,...F.map(b=>b.w));return F.filter(b=>b.w>=m*.4);};
function photo(f){const W=natW(f.img),H=natH(f.img),F=FC.get(f.img)||[],L=main(F);let u=null;
  if(L.length)u={x0:Math.min(...L.map(b=>b.x)),y0:Math.max(0,Math.min(...L.map(b=>b.y-b.h*.35))),x1:Math.max(...L.map(b=>b.x+b.w)),y1:Math.min(1,Math.max(...L.map(b=>b.y+b.h*1.12)))};
  return{f,src:phId(f),si:pics().indexOf(f),W,H,a:W/H,F,u};}
// חיתוך ביחס a שהפנים באמצע שלו. מתקרבים רק כשהפנים קטנות והתמונה עדיין תצא חדה
function mask(p,s,a,mm,round){const cw=Math.min(p.W,p.H*a),ch=cw/a;let z=1,fx=.5,fy=p.a<1?.44:.5;
  if(p.u){const uw=(p.u.x1-p.u.x0)*p.W,uh=(p.u.y1-p.u.y0)*p.H,pad=round?1.45:1.2;z=Math.max(uw*pad/cw,uh*pad/ch,.55,mm*220/25.4/cw);z=Math.min(1,z*1.12);fx=(p.u.x0+p.u.x1)/2;fy=(p.u.y0+p.u.y1)/2+(round?0:.02);}
  const hx=cw*z/2/p.W,hy=ch*z/2/p.H;fx=Math.max(hx,Math.min(1-hx,fx));fy=Math.max(hy,Math.min(1-hy,fy));return{s,a,fx,fy,z};}
const fits=(p,a,pad=1.05)=>{if(!p.u)return true;const cw=Math.min(p.W,p.H*a),ch=cw/a;return(p.u.x1-p.u.x0)*p.W*pad<=cw&&(p.u.y1-p.u.y0)*p.H*pad<=ch;};
const img=(p,x,y,w,m)=>({id:lid(),k:'img',src:p.src,si:p.si,x,y,w,rot:0,...(m?{m}:{})});
// תמונה במסגרת בתוך תא: היחס של התמונה עצמה, בגבולות סבירים, כדי שלא ייחתכו פנים
function framed(p,c,s,border){if(s==='heart'&&p.u){const m=mask(p,s,1,Math.min(c.w,c.h),true),h=Math.min(p.W,p.H)*m.z/p.H;if((p.u.y0-m.fy+h/2)/h<.12)s='circle';} // אין מקום מעל הראש: השקע של הלב היה חותך אותו
  let a=s==='rounded'?Math.max(.72,Math.min(1.4,p.a)):1;if(s!=='rounded'&&!fits(p,1,1.3)){s='rounded';a=Math.max(.72,Math.min(1.8,p.a));}
  const w=Math.min(c.w,c.h*a);return img(p,c.x+c.w/2,c.y+c.h/2,w,{...mask(p,s,a,w,s!=='rounded'),b:border});}
// משפט בתוך תא: עד 3 שורות, הכי גדול שנכנס
function words(t,c,color,o={}){if(!t)return[];const x=document.createElement('canvas').getContext('2d');x.font=`800 100px "${fam(FONT)}", Rubik, sans-serif`;const wd=t.split(/\s+/),wid=s=>x.measureText(s).width/100+.3;let best=null;
  for(let n=1;n<=Math.min(o.max||3,wd.length);n++){let lo=Math.max(...wd.map(wid)),hi=wid(t),L=null;const wrap=m=>{const r=[];wd.forEach(w=>{const k=r.length-1;if(k>=0&&wid(r[k]+' '+w)<=m)r[k]+=' '+w;else r.push(w);});return r;};
    for(let i=0;i<14;i++){const m=(lo+hi)/2;if(wrap(m).length<=n)hi=m;else lo=m;}L=wrap(hi+1e-3);const fs=Math.min(c.w/Math.max(...L.map(wid)),c.h/(L.length*1.25),o.cap||1e9);if(!best||fs>best.fs*1.08)best={fs,L};}
  const{fs,L}=best,y0=c.y+c.h/2-(L.length-1)*fs*.6;return L.map((s,i)=>({id:lid(),k:'text',text:s,font:FONT,color,outline:o.outline||'none',x:c.x+c.w/2,y:o.base?c.y+c.h-fs*.65-(L.length-1-i)*fs*1.2:y0+i*fs*1.2,fs,rot:0}));}

// ── חולצה: אין רקע, מדפיסים ישר על הבד. הכול במ"מ של החולצה: x מהאמצע, הקצה העליון 5 ס"מ מתחת לצווארון ──
function shDesigns(){const P=pics().map(photo),t=(SH.ez.text||'').trim(),n=P.length;if(!n)return[];const{W,H}=dims(),C=palette(P[0].f.img),bd=W*.016,top=shSpot().my,gap=W*.035;
  const none={...shSideDefaults(),img:[],base:SH.size};FK.forEach(k=>{if(k!=='img')delete none[k];});
  // שורות של תמונות: כל שורה בגובה שהתמונות שלה צריכות, והכול ביחד נכנס לגובה h
  const grid=(ar,g,h)=>{const wide=n===2&&P.every(p=>p.a>1.15),rows=wide?[1,1]:[[1],[2],[1,2],[2,2],[2,3]][n-1]||Array.from({length:Math.ceil(n/3)},(_,i)=>Math.min(3,n-i*3));let i=0,sum=0;
    const R2=rows.map(m=>{const q=P.slice(i,i+m),cw=(W-g*(m-1))/m,rh=Math.min(m===1&&n>1?W*.62:cw*1.4,Math.max(...q.map(p=>cw/ar(p,m))));i+=m;sum+=rh;return{q,m,cw,rh};}),k=Math.min(1,(h-g*(rows.length-1))/sum),out=[];let y=0;
    R2.forEach(r=>{const cw=r.cw*k,rh=r.rh*k,x0=-(cw*r.m+g*(r.m-1))/2;r.q.forEach((p,j)=>out.push([p,{x:x0+j*(cw+g),y,w:cw,h:rh}]));y+=rh+g;});return{out,h:y-g};};
  const say=(ink,y)=>{const L=words(t,{x:-W/2,y:0,w:W,h:W*.42},ink,{max:2,cap:W*.2});if(!L.length)return{L,h:0};const fs=L[0].fs,h=L.length*fs*1.2;L.forEach((l,i)=>{l.y=y+fs*.6+i*fs*1.2;});return{L,h};};
  const hp=t?H*.84:H*1.05,put1=(L,sd)=>({layers:L,sd:{...none,...sd}});
  const full=()=>{if(n===1){const p=P[0],w=Math.min(W,hp*p.a),h=w/p.a;return put1(say(C.dark,top+h+gap*.6).L,{img:[p.src],iw:w,ix:-w/2,iy:top});}
    const g=grid((p,m)=>m===1?1.6:m===2?.9:.8,W*.012,hp);return put1([...g.out.map(([p,c])=>img(p,c.x+c.w/2,top+c.y+c.h/2,c.w,mask(p,'rect',c.w/c.h,c.w))),...say(C.dark,top+g.h+gap*.6).L]);};
  const frames=(s,col,above)=>{const T=above?say(C.dark,top):null,y=top+bd+(T&&T.h?T.h+gap:0),g=grid(p=>s==='rounded'?Math.max(.72,Math.min(1.4,p.a)):1,W*.05,hp*.86);
    const L=g.out.map(([p,c])=>{const q=framed(p,{x:c.x+c.w*.03,y:y+c.y,w:c.w*.94,h:c.h},s,bd);q.m.c=col;return q;}),up=Math.min(...L.map(q=>q.y-q.w/q.m.a/2))-y;L.forEach(q=>{q.y-=up;});const b=Math.max(...L.map(q=>q.y+q.w/q.m.a/2));return put1([...L,...(T?T.L:say(C.dark,b+bd+gap*.8).L)]);};
  return[['full',full()],['frame',frames('rounded',C.dark,true)],['big',frames(t?'circle':'heart',C.mid)]].map(([id,q])=>({id,...q}));}

// ── שלושת העיצובים ──
function designs(){if(isSh())return shDesigns();const o=R(),d=dims(),{W,H,wrap}=d,P=(o.img||[]).map(photo),t=(o.ez.text||'').trim(),n=P.length;if(!n)return[];const S=safeBox(d),C=palette(P[0].f.img),E=3; // E = מעבר לקצה, לגלישת צבע
  const cells=(b,k,row)=>Array.from({length:k},(_,i)=>row?{x:b.x+b.w*i/k,y:b.y,w:b.w/k,h:b.h}:{x:b.x,y:b.y+b.h*i/k,w:b.w,h:b.h/k}),inset=(c,q)=>({x:c.x+c.w*q,y:c.y+c.h*q,w:c.w*(1-2*q),h:c.h*(1-2*q)});
  const bd=Math.min(W,H)*.014,shaped=!wrap&&d.it&&d.it.shape!=='rect'&&d.it.shape!=='rounded'&&d.it.shape!=='soft',echo=shaped&&n===1&&/^(heart|circle)$/.test(d.it.shape)&&!(d.it.opener)?d.it.shape:'';
  const full=()=>{const L=[];
    if(n===1&&(wrap?W/H>1.4&&P[0].a>=1.2:true)&&fits(P[0],(W+2*E)/(H+2*E))){const p=P[0],w=Math.max(W+2*E,(H+2*E)*p.a),h=w/p.a,cx=p.u?(p.u.x0+p.u.x1)/2:.5,cy=p.u?(p.u.y0+p.u.y1)/2:p.a<1?.44:.5,tx=S.x+S.w/2,ty=S.y+S.h*(t?.44:.5);
      L.push(img(p,Math.max(W+E-w/2,Math.min(w/2-E,tx-(cx-.5)*w)),Math.max(H+E-h/2,Math.min(h/2-E,ty-(cy-.5)*h)),w));}
    else if(n===1&&!wrap){const p=P[0],w=Math.min(W+2*E,(H+2*E)*p.a);L.push(shaped?framed(p,{...S,h:S.h*(t?.8:1)},'rounded',0):img(p,W/2,H/2,w,{s:'rect',a:p.a,fx:.5,fy:.5,z:1}));} // הפנים לא נכנסות במילוי מלא: כל התמונה, על רקע
    else{const Q=n===1?[P[0],P[0]]:P,row=wrap||W>=H,k=Q.length;Q.forEach((p,i)=>{const len=row?W:H,a0=i?len*i/k:-E,a1=i<k-1?len*(i+1)/k:len+E,w=row?a1-a0:W+2*E,h=row?H+2*E:a1-a0;L.push(img(p,row?(a0+a1)/2:W/2,row?H/2:(a0+a1)/2,w,mask(p,'rect',w/h,w)));});}
    const face=n===1&&P[0].u&&!L[0].m?(()=>{const h=L[0].w/P[0].a;return[L[0].y+(P[0].u.y0-.5)*h,L[0].y+(P[0].u.y1-.5)*h];})():null,th=S.h*(shaped?.32:.2),low=!face||face[1]<S.y+S.h-th*.8||face[0]<S.y+th*.8;
    const T=(x,w)=>words(t,{x,y:low?S.y+S.h-th:S.y,w,h:th},'#FFFFFF',{max:2,outline:C.dark,base:low,cap:S.h*(shaped?.2:.13)});
    if(wrap&&n===1&&L.length===2)[0,1].forEach(i=>L.push(...T(W*i/2+W*.08,W*.34)));else L.push(...T(S.x,S.w));
    return{layers:L,bg:C.light};};
  const frames=(s,bg,ink,border)=>{const L=[];
    if(wrap){const Q=n===1?[P[0],P[0]]:P;cells(S,Q.length,true).forEach((c,i)=>{const th=t?S.h*.26:0,q=Q.length<3?.12:.04;L.push(framed(Q[i],inset({...c,h:c.h-th},.04),s,border));if(t)L.push(...words(t,{x:c.x+c.w*q,y:c.y+c.h-th,w:c.w*(1-2*q),h:th},ink,{max:2}));});}
    else{const side=t&&S.w/S.h>1.7&&n===1,th=t&&!side?S.h*(shaped?.34:.24):0,b=side?{...S,w:S.w*.45}:{...S,h:S.h-th};const fit=row=>Math.min(...cells(b,n,row).map((c,i)=>Math.min(c.w,c.h*(s==='rounded'?P[i].a:1))));cells(b,n,fit(true)>=fit(false)).forEach((c,i)=>L.push(framed(P[i],inset(c,n>1?.04:.03),s,border)));
      if(t)L.push(...words(t,side?{x:S.x+S.w*.5,y:S.y,w:S.w*.5,h:S.h}:{x:S.x,y:S.y+S.h-th,w:S.w,h:th},ink,{max:side?3:2}));}
    return{layers:L,bg};};
  const big=()=>{const sh=t?'circle':'heart';
    if(wrap&&n===1&&t){const r=inset({x:0,y:S.y,w:W/2,h:S.h},.03);return{layers:[framed(P[0],r,'circle',bd),...words(t,{x:W*.58,y:H*.14,w:W*.34,h:H*.72},'#FFFFFF')],bg:C.dark};}
    if(!wrap&&n===1&&t&&S.w/S.h>1.7)return{layers:[framed(P[0],{...S,x:S.x+S.w*.55,w:S.w*.45},'circle',bd),...words(t,{...S,w:S.w*.5},'#FFFFFF')],bg:C.dark};
    return frames(sh,C.dark,'#FFFFFF',bd);};
  // לב או עיגול: מסגרת באותה צורה של המוצר
  const inner=(q,bg)=>{const p=P[0],a=W/H,F=full();return{layers:[img(p,W/2,H/2,W*q,{...mask(p,echo,a,W*q,true),b:bd*1.5}),...F.layers.filter(L=>L.k==='text')],bg};};
  return[['full',full()],['frame',echo&&fits(P[0],W/H,1.3)?inner(.8,C.light):frames('rounded',C.light,C.dark,bd)],['big',echo&&!t&&fits(P[0],W/H,1.3)?inner(.66,C.dark):big()]].map(([id,q])=>({id,...q,bgt:'',kit:''}));}

// ── המוצר עצמו, מצולם עם העיצוב ──
function as(q,fn){const o=R(),k=pick(o);const xi=o.xi,im=o.img;put(o,q);try{return fn();}finally{if(isSh())Object.assign(SH,k.sd,{ex:k.layers,xi,img:im});else Object.assign(o,k);}}
function art(d,q,B){const pp=Math.min(12,1100/Math.max(d.W+2*B,d.H+2*B)),c=document.createElement('canvas');c.width=Math.round((d.W+2*B)*pp);c.height=Math.round((d.H+2*B)*pp);const x=c.getContext('2d');x.scale(pp,pp);x.translate(B,B);as(q,()=>isMug()?mugArt(x,B):subArt(x,d.it,B));return c;}
function flat(d,q,c){if(isSh())return shFlat(q,c);const a=art(d,q,0),x=c.getContext('2d'),k=Math.min(c.width*.92/a.width,c.height*.92/a.height),w=a.width*k,h=a.height*k;x.clearRect(0,0,c.width,c.height);x.save();x.translate((c.width-w)/2,(c.height-h)/2);x.scale(w/d.W,h/d.H);
  const p=pathOf(d.pts||shapePts('rect',d.W,d.H));x.save();x.shadowColor='rgba(20,41,77,.4)';x.shadowBlur=14;x.shadowOffsetY=4;x.fillStyle='#fff';x.fill(p);x.restore();x.clip(p);x.drawImage(a,0,0,d.W,d.H);x.restore();a.width=a.height=0;}
// חולצה: אותו ציור תלת־ממד של העורך המלא, על במה נפרדת. SH3 מוחלף לרגע ומוחזר
let my3=null;function in3(fn){const o={...SH3};for(const k in SH3)delete SH3[k];Object.assign(SH3,my3);try{return fn();}finally{my3={...SH3};for(const k in SH3)delete SH3[k];Object.assign(SH3,o);}}
async function shStage(){if(NO3D)return null;await withTimeout(loadThree(),20000,'3d');if(!my3){const box=el('div',{class:'ez1stage','aria-hidden':'true'});document.body.append(box);my3={r:null,raf:1,ry:0,rx:.12,spin:false,kind:'',sig:''};in3(()=>shirt3dInit(box));}return my3;}
function shShoot(q,c){const x=c.getContext('2d');as(q,()=>in3(()=>{shirt3dUpdate();SH3.grp.rotation.set(.06,-.16,0);SH3.r.render(SH3.sc,SH3.cam);x.clearRect(0,0,c.width,c.height);trim(x,[SH3.r.domElement],c);}));}
function shFlat(q,c){as(q,()=>{const x=c.getContext('2d'),B=SH_BOX(shKind().k),s=Math.min(c.width/(B.x1-B.x0),c.height/(B.y1-B.y0))*.96,p=pathOf(shOutline(false));x.clearRect(0,0,c.width,c.height);x.save();x.translate(c.width/2,(c.height-(B.y1-B.y0)*s)/2-B.y0*s);x.scale(s,s);x.fillStyle=shTone().edit;x.strokeStyle='#8A94A3';x.lineWidth=2;x.fill(p);x.stroke(p);x.clip(p);shMul(x,y=>shDrawArea(y));x.restore();});}
async function stage(d){if(isSh())return shStage();if(NO3D||!SUBL3D_IDS.has(d.id))return null;await withTimeout(loadSubl3d(),20000,'3d');if(SUBL3D.prep)await withTimeout(SUBL3D.prep(d.id),20000,'prep');
  if(!st3){const box=el('div',{class:'ez1stage','aria-hidden':'true'});document.body.append(box);st3=SUBL3D.stage(box,{keep:true,manual:true});}return st3;}
function shut3(){if(my3){const r=my3.r,b=my3.box;my3=null;try{r.dispose();r.forceContextLoss();}catch(e){}if(b)b.remove();}if(!st3)return;const box=st3.r.domElement.parentElement;try{st3.dispose();st3.r.forceContextLoss();}catch(e){}if(box)box.remove();st3=null;}
async function shoot(S,d,q,c){if(isSh())return shShoot(q,c);const it=d.it,x=c.getContext('2d'),two=!!(it&&it.two&&SB.both),side=(w,h,s)=>s==null||s==='back'&&!two?null:art(d,q,it&&it.bleed||0);
  S.set(d.id,side,{color:isMug()?undefined:SB.variant,foot:null});S.shadow.visible=false;const ph=SUBL3D.ITEMS[d.id];if(ph&&ph.kind==='photo'){await withTimeout(PRINTFIT.load(ph.key,window.PRINTFIT_BASE||'../images/games/zikit/'),15000,'photo');await new Promise(r=>setTimeout(r,0));}const g=S.r.domElement;x.clearRect(0,0,c.width,c.height);S.rx=.12;
  if(!d.wrap){S.ry=0;S.render();trim(x,[g],c);return;}
  const I=SUBL3D.ITEMS[d.id]||{},rad=I.r||d.W/5,n=(R().img||[]).length;c.height=(I.mh||0)>rad*3.2?520:360;
  const sh=[];for(const u of n===3&&q.id!=='own'?[1/6,.5,5/6]:[.25,.75]){S.ry=(.5-u)*d.W/rad;S.render();const t=document.createElement('canvas');t.width=g.width;t.height=g.height;t.getContext('2d').drawImage(g,0,0);sh.push(t);}trim(x,sh,c);sh.forEach(t=>{t.width=t.height=0;});} // כל הצדדים, זה ליד זה
function trim(x,L,c){const n=L.length,cw=c.width/n;L.forEach((g,i)=>{const t=document.createElement('canvas'),k=8;t.width=Math.round(g.width/k);t.height=Math.round(g.height/k);const y=t.getContext('2d',{willReadFrequently:true});y.drawImage(g,0,0,t.width,t.height);const a=y.getImageData(0,0,t.width,t.height).data;let x0=1e9,y0=1e9,x1=0,y1=0;
    for(let q=0;q<t.height;q++)for(let p=0;p<t.width;p++)if(a[(q*t.width+p)*4+3]>8){x0=Math.min(x0,p);x1=Math.max(x1,p+1);y0=Math.min(y0,q);y1=Math.max(y1,q+1);}if(x1<=x0)return;
    const w=(x1-x0)*k,h=(y1-y0)*k,s=Math.min(cw*.96/w,c.height*.96/h);x.drawImage(g,x0*k,y0*k,w,h,cw*i+(cw-w*s)/2,(c.height-h*s)/2,w*s,h*s);});}
async function drawAll(){const my=++drawRun,d=dims(),go=()=>new Promise(r=>setTimeout(r,0));if(!win)return;await withTimeout(loadFont(FONT),6000,'font').catch(()=>{});if(isMug()?0:cur.ready)await withTimeout(cur.ready(),8000,'ready').catch(()=>{});let S=null;try{S=await stage(d);}catch(e){console.warn('easy1 3d',e);}
  for(const q of D){if(my!==drawRun||!win)return;const b=win.querySelector('[data-d="'+q.id+'"]'),c=b&&b.querySelector('canvas');if(!c)continue;try{if(!S)throw 0;await shoot(S,d,q,c);}catch(e){if(e)console.warn('easy1 shot',e);try{flat(d,q,c);}catch(x){console.error(x);}}b.classList.remove('load');await go();}}

// ── מה שנבחר נכתב למוצר ──
function apply(){const o=R(),q=D.find(x=>x.id===o.ez.pick)||D[0];if(!q)return;o.ez.pick=q.id;put(o,q);if(!isMug()&&!isSh()){const it=subItem();o.lw=it.w;o.lh=it.h;}
  o.ez.item=dims().id;o.ez.sig=sigOf(o);save();}
function refresh(){const o=R(),ids=pics().map(phId);D=designs();if(o.ez.own){const has=srcs(o.ez.own);if(has.every(i=>ids.includes(i))&&ids.every(i=>has.includes(i)))D.unshift({id:'own',...o.ez.own});else o.ez.own=null;}
  if(D.length)apply();else if(isSh()){if(!ids.length&&!o.ez.own){Object.assign(SH,shSideDefaults());o.ez.sig='';save();}}else if((o.img||[]).length===0&&!o.ez.own){o.layers=null;o.text='';o.bg='#FFFFFF';o.bgt='';o.kit='';o.ez.sig='';save();}}
async function add(files){const o=R(),room=MAXP-pics().length;if(!files.length||busy)return;const my=++run;step('📷 פותח את התמונה…');let L=[];
  try{L=await readImages(files.slice(0,room),room,3000);}catch(e){console.warn('easy1 photo',e);}if(run!==my)return;L.forEach(f=>{f.up=1;});
  if(files.length>room)toast('אפשר עד '+MAXP+' תמונות');setPics(pics().concat(L));await faces(my);if(run!==my)return;busy='';refresh();paint();if(win)win.querySelector('.obody').scrollTop=0;}
async function faces(my){const L=pics().filter(f=>!FC.has(f.img));if(!L.length)return;step('🙂 שם את הפנים באמצע…');ac=new AbortController();noFace=false;
  try{for(const f of L){await loadAI();const W=natW(f.img),H=natH(f.img),look=()=>withTimeout(AIImage.detectFaces(f.img,{signal:ac.signal}),faceBad?20000:90000,'timeout');let F;
      for(let k=0;!F;k++)try{F=await look();}catch(e){if(run!==my)return;if(k>2||ac.signal.aborted||e.name!=='AbortError')throw e;await new Promise(r=>setTimeout(r,400));} // סגרו ופתחו מהר: הטעינה הקודמת בוטלה באמצע
      if(run!==my)return;FC.set(f.img,F.map(b=>({x:b.x/W,y:b.y/H,w:b.w/W,h:b.h/H})));}}
  catch(e){if(run!==my)return;console.warn('easy1 faces',e);faceBad=noFace=true;}ac=null;} // בלי זיהוי: העיצובים מוכנים בכל מקרה, פשוט בלי התאמה לפנים
let skipT=0;function step(t){busy=t;clearTimeout(skipT);paint();skipT=setTimeout(()=>{const b=win&&win.querySelector('.ezskip');if(b)b.hidden=false;},15000);}
function del(f){setPics(pics().filter(x=>x!==f));refresh();paint();}

// ── החלון ──
const NAMES={full:'תמונה גדולה',frame:'תמונה במסגרת',big:'תמונה וצבע',own:'העיצוב שלי'};
const price=()=>{if(isQuote())return'הצעת מחיר';const p=priceFor(cur.id,null);return saleP(p)+' ₪';};
const lowN=()=>isSh()?lowLayers((SH.ex||[]).concat((SH.img||[]).map(f=>({k:'img',src:phId(f),w:shLayers().iw}))),L=>pics().find(f=>phId(f)===L.src),false).length>0:(isMug()?mgLow():sgLow()).length>0;
function sync(){if(!win)return;const o=R();win.querySelectorAll('.ez1d').forEach(b=>{const on=b.dataset.d===o.ez.pick;b.setAttribute('aria-pressed',String(on));b.querySelector('i').hidden=!on;});const w=win.querySelector('.ez1low');if(w)w.hidden=!lowN();}
function paint(){if(!win)return;const old=win.querySelector('.obody'),top=old?old.scrollTop:0,o=R(),P=pics();win.replaceChildren();let body,foot=null;
  const inp=el('input',{type:'file',accept:IMG_ACC,multiple:'',hidden:'','aria-label':'בחירת תמונות',on:{change:e=>{const f=[...e.target.files];e.target.value='';add(f);}}});
  if(busy)body=[el('div',{class:'ez1w'},el('span',{'aria-live':'polite'},busy),el('button',{type:'button',class:'btn ghost ezskip',hidden:'',on:{click:()=>{if(ac)ac.abort();}}},'להמשיך בלי לחכות'))];
  else if(!D.length)body=[el('p',{class:'ezt'},'שמים תמונה. אנחנו נעצב.'),el('button',{type:'button',class:'btn gold shbig',on:{click:()=>inp.click()}},'📷 לבחור תמונה'),inp,el('p',{class:'hint'},'אפשר תמונה אחת, ואפשר עד 3.'),el('p',{class:'hint'},'🔒 התמונות נשארות במכשיר שלכם עד ששולחים הזמנה.')];
  else{const tx=el('input',{type:'text',maxlength:60,value:o.ez.text||'',placeholder:'למשל: סבתא הכי טובה בעולם',enterkeyhint:'done',on:{input:e=>{o.ez.text=e.target.value;clearTimeout(textT);textT=setTimeout(retext,450);},keydown:e=>{if(e.key==='Enter')e.target.blur();}}});
    body=[el('p',{class:'ezt'},'מוכן! 🎉 לוחצים על העיצוב שאהבתם.'),
      el('div',{class:'ez1p'},P.map((f,i)=>el('div',{},thumbCanvas(f.img,176),el('button',{type:'button',class:'x','aria-label':'להוריד תמונה '+(i+1),on:{click:()=>del(f)}}))),P.length<MAXP?el('button',{type:'button',class:'btn ghost',on:{click:()=>inp.click()}},P.length?'📷 להוסיף תמונה':'📷 לבחור תמונה'):null,inp),
      P.length?el('label',{class:'ez1x'},'✏️ רוצים להוסיף משפט? (לא חובה)',tx):null,
      noFace?el('p',{class:'hint'},'לא הצלחנו לחפש פנים. כדאי לבדוק שהן באמצע.'):null,
      el('p',{class:'ezt ez1low',role:'alert',hidden:''},'⚠️ ',el('span',{},'התמונה קטנה, אולי לא תצא חדה.')),
      el('div',{class:'ez1g',role:'group','aria-label':'3 עיצובים לבחירה'},D.map(q=>el('button',{type:'button',class:'ez1d load','data-d':q.id,'aria-pressed':'false',on:{click:()=>{o.ez.pick=q.id;apply();sync();}}},el('canvas',{width:640,height:isSh()?600:dims().wrap?360:480}),el('b',{},el('i',{'aria-hidden':'true',hidden:''},'✓'),el('span',{},NAMES[q.id]))))),
      isSh()?sizes():null,
      el('p',{class:'hint'},'✓ נשמר במכשיר הזה. אפשר לצאת ולחזור.')];
    foot=[el('b',{class:'ez1pr'},price()),el('button',{type:'button',class:'btn gold',on:{click:approve}},'✓ מאשרים')];}
  const B=el('div',{class:'obody'},body.filter(Boolean));
  win.append(el('div',{class:'fsheet'},el('div',{class:'fhead'},el('h2',{},'✨ תעצבו לי'),el('span',{style:'flex:1'}),busy?'':el('button',{type:'button',class:'btn ghost ezfull',on:{click:toFull}},'⚙️ לעורך המלא'),el('button',{type:'button','aria-label':'סגירה',on:{click:()=>close()}},'✕')),B,foot?el('div',{class:'ezfoot'},foot):null));
  B.scrollTop=top;if(!busy&&D.length){sync();drawAll();}}
// חולצה: מידה, שרוול וכמות. שורה לכל מידה, אותה רשימה (SH.order) של העורך המלא
function sizes(){shOrderInit();const O=SH.order,B=(t,f,a)=>el('button',{type:'button',class:'btn ghost','aria-label':a,on:{click:f}},t),opt=(v,t)=>el('option',{value:v},t);
  const go=(i,re)=>{SH.osel=Math.min(i,O.length-1);const r=O[SH.osel];SH.size=r.size;SH.sleeve=r.sleeve;if(re){save();win.querySelectorAll('.ez1d').forEach(b=>b.classList.add('load'));sync();drawAll();}else save();const n=sizes();win.querySelector('.ez1s').replaceWith(n);win.querySelector('.ez1pr').textContent=price();return n;};
  const sel=(v,list,a,f)=>{const s=el('select',{'aria-label':a,on:{change:e=>f(e.target.value)}},list);s.value=v;return s;},Z=shTone().sizes;
  return el('div',{class:'ez1s'},el('p',{class:'ezt'},'👕 איזו מידה?'),O.map((r,i)=>el('div',{class:'ez1r'},
    sel(SH.ez.sz||i?r.size:'',[SH.ez.sz||i?null:opt('','לבחור מידה'),Z?null:el('optgroup',{label:'ילדים — לפי גיל'},SH_KIDS.map(v=>opt(v,'גיל '+v))),el('optgroup',{label:'מבוגרים'},(Z||SH_ADULT).map(v=>opt(v,v)))],'מידה לשורה '+(i+1),v=>{if(!v)return;r.size=v;SH.ez.sz=1;go(i,true).querySelectorAll('.ez1r')[i].querySelector('select').focus();}),
    sel(r.sleeve,[opt('short','שרוול קצר'),opt('long','שרוול ארוך')],'שרוול לשורה '+(i+1),v=>{r.sleeve=v;go(i,true);}),
    el('div',{class:'ez1q',role:'group','aria-label':'כמות'},B('−',()=>{r.qty=Math.max(1,(r.qty|0)-1);go(SH.osel);},'פחות'),el('b',{'aria-live':'polite'},String(r.qty|0)),B('+',()=>{r.qty=Math.min(99,(r.qty|0)+1);go(SH.osel);},'עוד')),
    O.length>1?B('🗑',()=>{O.splice(i,1);go(0,true);},'למחוק את שורה '+(i+1)):null)),
    SH.ez.sz?el('button',{type:'button',class:'btn ghost',on:{click:()=>{const l=O[O.length-1];O.push({size:l.size,sleeve:l.sleeve,qty:1});go(O.length-1);}}},'➕ עוד חולצה (מידה אחרת)'):null);}
// המשפט השתנה: רק הציורים מתעדכנים, כדי שהמקלדת לא תיסגר
function retext(){clearTimeout(textT);textT=0;if(!win||busy)return;const o=R();if(o.ez.pick==='own')o.ez.pick='full';refresh();win.querySelectorAll('.ez1d').forEach(b=>b.classList.add('load'));sync();drawAll();}

const esc=e=>{if(e.key==='Escape'&&win){e.stopPropagation();close();}};
const calm=()=>{if(history.state&&history.state.easy)try{history.replaceState(null,'');}catch(e){}}; // נסגר: רענון לא יפתח אותו שוב
addEventListener('popstate',e=>{if(swallow){swallow--;calm();e.stopImmediatePropagation();if(onBack)onBack();return;}if(!win)return;e.stopImmediatePropagation();calm();close(true);},true); // "חזרה" של הטלפון סוגרת את החלון ולא יוצאת מהאתר
async function open(){if(win||!easy1Can())return;ret=document.activeElement;await loadImages();if(win)return;const o=R();if(isSh()){if(SH.side==='back')shSwap();SH_UNDO.length=0;shOrderInit();}else isMug()?mgEnsure():sgEnsure();
  if(!o.ez)o.ez={text:'',pick:'full',sig:'',item:'',own:null};
  if(isSh()&&(SH.order.length>1||SH.order[0].size!=='L'))o.ez.sz=1;
  if(filled(o)&&!same(o.ez.sig,sigOf(o))){if(isSh()){const s=srcs(pick(o));SH.xi=(SH.xi||[]).filter(f=>s.includes(phId(f)));}const T=(isSh()?(SH.ex||[]).concat({k:'text',text:SH.text}):o.layers||[]).filter(L=>L.k==='text'&&L.text&&!L.kid).map(L=>L.text);o.ez.own=JSON.parse(JSON.stringify(pick(o)));o.ez.pick='own';if(!o.ez.text)o.ez.text=T.join(' ').slice(0,60);} // עיצבו בעורך המלא: העיצוב שלהם נשאר הראשון, ומסומן
  win=el('div',{class:'fmodal ez1',id:'easyModal',role:'dialog','aria-modal':'true','aria-label':'תעצבו לי'});document.body.append(win);document.body.style.overflow='hidden';document.addEventListener('keydown',esc,true);
  try{history.pushState({easy:1},'');}catch(e){}
  busy='';const my=++run;if(pics().length)await faces(my);if(run!==my||!win)return;busy='';clearTimeout(skipT);refresh();paint();
  const b=win.querySelector('.shbig')||win.querySelector('.fhead button');if(b)b.focus({preventScroll:true});try{aiTrack('easy-open',cur.id+' '+dims().id);}catch(e){}}
function gone(){if(textT)retext();run++;drawRun++;if(ac)ac.abort();ac=null;busy='';clearTimeout(skipT);win.remove();win=null;shut3();document.removeEventListener('keydown',esc,true);document.body.style.overflow='';if(!isMug()&&!isSh())SB3.key='';}
function close(fromPop){if(!win)return;gone();if(!fromPop&&history.state&&history.state.easy){swallow++;history.back();}rebuild();if(ret&&ret.isConnected)ret.focus({preventScroll:true});}
async function leave(){const s=history.state&&history.state.easy;gone();if(s){swallow++;history.back();await new Promise(ok=>{onBack=ok;setTimeout(ok,600);});onBack=null;}
  try{const x=new URL(location.href);if(x.searchParams.has('easy')){x.searchParams.delete('easy');history.replaceState(history.state,'',x);}}catch(e){}}
async function toFull(){if(busy)return;try{aiTrack('easy-full',cur.id);}catch(e){}await leave();if(isSh())step2(1);rebuild();window.scrollTo(0,0);}
const step2=i=>{const z=WZ.tshirt||(WZ.tshirt={n:4,onGo:shStepSet});z.step=i;shStepSet(i);}; // חולצה: מגיעים ישר לסידור
async function approve(){if(busy||!D.length)return;if(textT)retext();const o=R();if(isSh()&&!o.ez.sz){const s=win.querySelector('.ez1s');s.classList.add('need');s.scrollIntoView({block:'center'});s.querySelector('select').focus({preventScroll:true});toast('עוד רגע: בוחרים מידה');return;}
  try{aiTrack('easy-ok',cur.id+' '+o.ez.pick+' '+pics().length);}catch(e){}await leave();const z=WZ[cur.id];if(isSh())step2(3);else if(z){z.step=Math.max(0,(z.n||1)-1);if(z.onGo)z.onGo(z.step);}rebuild();try{history.replaceState({easy:1},'');}catch(e){}
  await withTimeout(loadFont(FONT),6000,'font').catch(()=>{});if(cur.ready)await withTimeout(cur.ready(),8000,'ready').catch(()=>{});
  if(isMug()&&!NO3D)try{await withTimeout(loadThree(),15000,'three');for(let i=0;i<20&&!MG3.sig;i++)await new Promise(r=>setTimeout(r,50));MG3.sig='';MG3.tt=0;mug3dUpdate();MG3.ry=mgFrontRy();await new Promise(r=>setTimeout(r,120));}catch(e){} // תמונת ההזמנה מצולמת מהספל שעל המסך
  if(isSh()&&!NO3D)try{await withTimeout(loadThree(),15000,'three');for(let i=0;i<40&&!SH3.r;i++)await new Promise(r=>setTimeout(r,50));SH3.spin=false;SH3.ry=-.35;SH3.sig='';shirt3dUpdate();await new Promise(r=>setTimeout(r,120));}catch(e){}
  openOrder();EZ_BACK=true;}
window.studioEasy1={open,stage,shoot,art,dims,refresh,designs:()=>D,safeBox:()=>safeBox(dims()),pics,faces:()=>pics().map(f=>FC.get(f.img))};
})();
