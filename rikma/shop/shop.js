// S-368: דף הבית של מכירת הרקמה: רשת מוצרים, תמונות אמיתיות, ומעבר למסך העיצוב. שינוי = להעלות ?v= ב-index.html
window.RikmaShop=(()=>{
'use strict';
// ⛔ תמונות של עבודות אמיתיות: מדליקים רק אחרי שהרוקמת אישרה להציג אותן, ואז שמים את הקבצים ב-rikma/shop/photos/<id>.webp
const REAL_ON=!!window.RIKMA_PREVIEW;
const REAL=[['couple','ערכת חתן כלה, ארוזה במתנה'],['robe','חלוק עם אות מעוטרת'],['cape','שמיכה־שכמייה עם לב'],['cake','עוגת מגבות'],['pillow','כרית עם שם']];
const ALT={hand:'מגבת ידיים עם שם רקום',face:'מגבת פנים עם שם רקום',body:'מגבת גוף עם שם רקום',giant:'מגבת ענק עם שם רקום',four:'ארבע מגבות קטנות עם שם רקום',robe:'חלוק מגבת עם שם רקום על הגב',velvet:'חלוק קטיפה עם שם רקום על הגב',kids:'חלוק לילדים עם שם רקום',pillow:'כרית עם שם רקום',cape:'שמיכה עם כובע ושם רקום',couple:'ערכת חתן כלה עם שמות רקומים',cake:'עוגת מגבות עם רקמה'};
const $=i=>document.getElementById(i),P=window.RikmaProducts,A=window.RIKMA_ASSETS||{},src=p=>A[p]||p;let R=null;
const mk=(t,a={},...k)=>{const e=document.createElement(t);for(const x in a)e.setAttribute(x,a[x]);e.append(...k);return e;};
const real=new Set(REAL_ON?REAL.map(x=>x[0]):[]);
$('grid').append(...P.LIST.map(p=>{const pic=real.has(p.id)?'photos/'+p.id+'.webp':'img/'+p.id+'.webp';
  return mk('a',{class:'sh-card',href:'#'+p.id},mk('img',{src:src(pic),alt:ALT[p.id]||'',loading:'lazy',width:600,height:600}),mk('b',{},p.n),mk('small',{},p.s||' '),mk('span',{class:'sh-price'},p.p+' ₪'));}));
$('heroPic').src=src('img/robe.webp');
if(REAL_ON){$('real').hidden=false;$('simNote').textContent='חלק מהתמונות הן הדמיה מהמחשב.';$('realList').append(...REAL.map(([id,t])=>mk('figure',{},mk('img',{src:src('photos/'+id+'.webp'),alt:t,loading:'lazy'}),mk('figcaption',{},t))));}
function go(){const it=P.by(location.hash.slice(1)),was=!$('work').hidden;$('home').hidden=!!it;$('work').hidden=!it;if(!it){if(was)scrollTo(0,0);return;}
  document.title=it.n+' עם רקמה אישית · עיצובישי';if(R&&R.prod!==it.id){R.prod=it.id;R.swap=false;if(!R.res)R.cm=RikmaUI.fitCm(3);if(!RikmaUI.refit(true))rebuild();}if(!was)scrollTo(0,0);}
addEventListener('hashchange',go);$('back').onclick=()=>{location.hash='pick';};
return{open(r){R=r;r.shop=true;r.mode='name';r.picked=false;const it=P.by(location.hash.slice(1));r.prod=it?it.id:'';r.cm=it?Math.min(it.max[0],it.max[1]*3)*.75:12;go();}};
})();
