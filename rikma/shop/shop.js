// S-368: דף הבית של מכירת הרקמה: רשת מוצרים, תמונות אמיתיות, ומעבר למסך העיצוב. שינוי = להעלות ?v= ב-index.html
window.RikmaShop=(()=>{
'use strict';
// תמונות של עבודות אמיתיות לא בריפו הציבורי: השרת נותן להן קישור רק אחרי קוד הכניסה (rikma-order, open). בתצוגה הפרטית הן מקומיות
const REAL=[['couple','ערכת חתן כלה, ארוזה במתנה'],['robe','חלוק עם אות מעוטרת'],['cape','שמיכה־שכמייה עם לב'],['cake','עוגת מגבות'],['pillow','כרית עם שם']];
const ALT={hand:'מגבת ידיים עם שם רקום',face:'מגבת פנים עם שם רקום',body:'מגבת גוף עם שם רקום',giant:'מגבת ענק עם שם רקום',four:'ארבע מגבות קטנות עם שם רקום',robe:'חלוק מגבת עם שם רקום על הגב',velvet:'חלוק קטיפה עם שם רקום על הגב',kids:'חלוק לילדים עם שם רקום',pillow:'כרית עם שם רקום',cape:'שמיכה עם כובע ושם רקום',couple:'ערכת חתן כלה עם שמות רקומים',cake:'עוגת מגבות עם רקמה'};
const $=i=>document.getElementById(i),P=window.RikmaProducts,A=window.RIKMA_ASSETS||{},src=p=>A[p]||p;let R=null;
const mk=(t,a={},...k)=>{const e=document.createElement(t);for(const x in a)e.setAttribute(x,a[x]);e.append(...k);return e;};
const API='https://sccivxenkyzxolpraexf.supabase.co/functions/v1/rikma-order',KEY='sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz';
const MSG={bad_code:'הקוד לא נכון. בדקו ונסו שוב.',too_many_codes:'היו הרבה ניסיונות. נסו שוב בעוד רבע שעה.'};
let opened=false;$('heroPic').src=src('img/robe.webp');
function show(photos,locked){if(opened)return;opened=true;const real=new Map(photos.map(p=>[p.id,p.url]));
  $('grid').append(...P.LIST.map(p=>{const sim='img/'+p.id+'.webp',im=mk('img',{src:real.get(p.id)||src(sim),alt:ALT[p.id]||'',loading:'lazy',width:600,height:600});im.onerror=()=>{im.onerror=null;im.src=src(sim);};
    return mk('a',{class:'sh-card',href:'#'+p.id},im,mk('b',{},p.n),mk('small',{},p.s||'\u00a0'),mk('span',{class:'sh-price'},p.p+' ₪'));}));
  const list=REAL.filter(([id])=>real.has(id));if(list.length){$('real').hidden=false;$('simNote').textContent='חלק מהתמונות הן הדמיה מהמחשב.';
    $('realList').append(...list.map(([id,t])=>{const im=mk('img',{src:real.get(id),alt:t,loading:'lazy'}),f=mk('figure',{},im,mk('figcaption',{},t));im.onerror=()=>f.remove();return f;}));}
  $('gate').hidden=true;$('trial').hidden=!locked;go();}
async function enter(code,quiet){const e=$('gateErr'),b=$('gateGo');e.textContent='';b.disabled=true;b.textContent='בודק…';
  try{const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);let r,j;try{r=await fetch(API,{method:'POST',signal:c.signal,headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({action:'open',code})});j=await r.json();}finally{clearTimeout(t);}
    if(j.ok){window.RIKMA_CODE=code;try{if(j.locked)localStorage.setItem('rikma_code',code);}catch(x){}show(j.photos||[],j.locked);return;}
    if(j.error==='bad_code')try{localStorage.removeItem('rikma_code');}catch(x){}
    if(!(quiet&&j.error==='code'))e.textContent=MSG[j.error]||'משהו לא עבד. נסו שוב.';
  }catch(x){console.warn(x);e.textContent='אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.';}
  finally{b.disabled=false;b.textContent='כניסה';}
  if(!opened){$('gate').hidden=false;$('gateWait').hidden=true;$('gateForm').hidden=false;if(!quiet)$('gateCode').focus();}}
$('gateForm').onsubmit=e=>{e.preventDefault();const c=$('gateCode').value.replace(/\D/g,'');if(!c){$('gateErr').textContent='כתבו את הקוד שקיבלתם.';$('gateCode').focus();return;}enter(c);};
if(window.RIKMA_PREVIEW)show(REAL.map(([id])=>({id,url:src('photos/'+id+'.webp')})),false);
else{let c='';try{c=localStorage.getItem('rikma_code')||'';}catch(x){}enter(c,true);}
function go(){if(!opened)return;const it=P.by(location.hash.slice(1)),was=!$('work').hidden;$('home').hidden=!!it;$('work').hidden=!it;if(!it){if(was)scrollTo(0,0);return;}
  document.title=it.n+' עם רקמה אישית · עיצובישי';if(R&&R.prod!==it.id){R.prod=it.id;R.swap=false;if(!R.res)R.cm=RikmaUI.fitCm(3);if(!RikmaUI.refit(true))rebuild();}if(!was)scrollTo(0,0);}
addEventListener('hashchange',go);$('back').onclick=()=>{location.hash='pick';};
return{open(r){R=r;r.shop=true;r.mode='name';r.picked=false;const it=P.by(location.hash.slice(1));r.prod=it?it.id:'';r.cm=it?Math.min(it.max[0],it.max[1]*3)*.75:12;go();}};
})();
