// הכלים של דפי הרקמה הנפרדים: rikma/dst (רוקמת) ו-rikma/try (לקוח, data-simple) ו-rikma/shop (מכירה, data-shop). המסך עצמו: studio/rikma.js (S-352).
// שינוי כאן = להעלות ?v= בשלושת הדפים
(()=>{
'use strict';
const ME=document.currentScript,AT=f=>new URL(f,ME.src).href,SHOP=ME.hasAttribute('data-shop'),SIMPLE=SHOP||ME.hasAttribute('data-simple');
const $=id=>document.getElementById(id),IMG_ACC='image/*',natW=i=>i.naturalWidth||i.width,natH=i=>i.naturalHeight||i.height;
function el(tag,attrs={},...kids){const e=document.createElement(tag);for(const k in attrs){if(k==='on')for(const ev in attrs.on)e.addEventListener(ev,attrs.on[ev]);else if(attrs[k]!==undefined&&attrs[k]!==null)e.setAttribute(k,attrs[k]);}
  kids.flat().forEach(c=>{if(c==null||c===false)return;e.append(c.nodeType?c:document.createTextNode(c));});return e;}
const shut=new Set();
function sec(title,open,...kids){const d=el('details',{class:'sec',open:open&&!shut.has(title)?'':undefined},el('summary',{},title),el('div',{class:'body'},...kids));d.addEventListener('toggle',()=>d.open?shut.delete(title):shut.add(title));return d;}
let toastT=0;function toast(m,stay){$('toast').textContent=m;clearTimeout(toastT);if(!stay)toastT=setTimeout(()=>{$('toast').textContent='';},3500);}
function withTimeout(p,ms,msg){let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error(msg||'timeout')),ms);})]).finally(()=>clearTimeout(t));}
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.append(s);});}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.hidden=true;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},30000);}
async function readImages(files,max,maxSide){const f=files[0];if(!f)return[];if(f.size>1.5e6)toast('טוען את התמונה…',true);
  try{let b=f;const t=String.fromCharCode(...new Uint8Array(await f.slice(4,12).arrayBuffer()));
    if(/^ftyp(hei|hev|mif1|msf1)/.test(t)){toast('טוען את התמונה…',true);if(!window.heic2any)await withTimeout(loadScript(AT('../vendor/heic2any.min.js')),20000);const o=await withTimeout(heic2any({blob:f,toType:'image/jpeg',quality:.9}),40000);b=Array.isArray(o)?o[0]:o;}
    const im=new Image(),u=URL.createObjectURL(b);await withTimeout(new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(new Error('decode'));im.src=u;}),30000);
    const w=im.naturalWidth||1000,h=im.naturalHeight||1000,s=Math.min(1,maxSide/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);$('toast').textContent='';return[{img:c,name:f.name}];
  }catch(e){console.warn(e);toast('התמונה לא נפתחה. אפשר לנסות תמונה אחרת, או צילום מסך שלה.');return[];}}
const FOC='button,input,textarea,summary,select';
function rebuild(){const p=$('panel'),a=document.activeElement,i=p.contains(a)?[...p.querySelectorAll(FOC)].indexOf(a):-1,st=$('stage'),R=RikmaUI.R;
  p.replaceChildren(...RikmaUI.panel());if(i>=0){const f=p.querySelectorAll(FOC)[i];if(f)f.focus({preventScroll:true});}
  st.className=(!R.erasing&&(R.cv||R.busy)?'':'empty')+(R.busy?' busy':'');
  if(R.cv){R.cv.setAttribute('role','img');R.cv.setAttribute('aria-label','כך תיראה הרקמה');st.replaceChildren(R.cv);}else st.replaceChildren(el('p',{},R.busy?'🧵 מכין את הרקמה…':'כאן תופיע הרקמה'));}
(function open(){withTimeout(Promise.all([loadScript(AT('dst.js?v=3')),loadScript(AT('../studio/rikma.js?v=17'))]),20000).then(()=>{RikmaUI.R.simple=RikmaUI.R.page=true;RikmaUI.R.pro=!SIMPLE;if(SHOP&&window.RikmaShop)RikmaShop.open(RikmaUI.R);rebuild();},()=>$('panel').replaceChildren(el('p',{role:'alert'},'הדף לא נטען. בדקו את האינטרנט.'),el('button',{type:'button',class:'btn',on:{click:()=>location.reload()}},'לנסות שוב')));})();
Object.assign(window,{el,sec,toast,withTimeout,loadScript,download,readImages,rebuild,IMG_ACC,natW,natH}); // rikma.js מצפה להם
})();
