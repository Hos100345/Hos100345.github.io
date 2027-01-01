// S-361: המוצרים שאפשר לרקום עליהם, המחיר ללקוח, וציור של כל מוצר עם הרקמה של הלקוח עליו.
// ⛔ הריפו ציבורי: רק מחיר ללקוח. בלי עלויות, אחוזים או שם של ספק. נטען מ-studio/rikma.js (prodReady); שינוי = להעלות שם ?v=. max = הרקמה הכי גדולה שנכנסת (ס״מ)
// הציור בס״מ: מגבות וריבועים במידה האמיתית, כך שגודל הרקמה על המוצר נכון. חלוק, כרית, שיכמייה וערכות: המחשה.
window.RikmaProducts=(()=>{
'use strict';
const tone=(h,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');
const P=s=>new Path2D(s);
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
// ממלא את הצורה הנוכחית: בד, אור מהצד, סיבים, וקו מתאר עדין
function cloth(g,c,x,y,w,h,path){const fill=()=>path?g.fill(path):g.fill(),edge=()=>path?g.stroke(path):g.stroke();
  g.save();g.shadowColor='rgba(40,50,70,.28)';g.shadowBlur=14;g.shadowOffsetY=5;g.fillStyle=c;fill();g.restore();
  g.save();path?g.clip(path):g.clip();const l=g.createLinearGradient(x,0,x+w,0);l.addColorStop(0,'rgba(60,45,25,.16)');l.addColorStop(.22,'rgba(255,255,255,.18)');l.addColorStop(.62,'rgba(255,255,255,0)');l.addColorStop(1,'rgba(60,45,25,.18)');g.fillStyle=l;g.fillRect(x,y,w,h);
  let r=11;const rnd=()=>(r=r*16807%2147483647)/2147483647,q=Math.max(.12,Math.min(w,h)/220),n=Math.min(9000,w*h/q/q*.12);for(let i=0;i<n;i++){g.fillStyle=i%2?'rgba(255,255,255,.2)':'rgba(70,50,25,.09)';g.fillRect(x+rnd()*w,y+rnd()*h,q*(1+rnd()),q*(1+rnd()));}g.restore();
  g.strokeStyle=tone(c,.72);g.lineWidth=.35;edge();}
const seam=(g,c,...ps)=>{g.strokeStyle=tone(c,.72);g.lineWidth=.45;g.lineCap='round';ps.forEach(p=>g.stroke(P(p)));};
// at(cx,cy,maxW,maxH) מניח את הרקמה, לעולם לא גדולה מהמידה האמיתית שלה
const towel=(w,h,view=h)=>({v:[w+10,view+(view<h?5:10)],d(g,c,at){const y=view<h?5+view-h:5;rr(g,5,y,w,h,1.2);cloth(g,c,5,y,w,h);const b=y+h-7;g.fillStyle='rgba(70,50,25,.10)';g.fillRect(5.2,b,w-.4,2.4);at(5+w/2,b-3-Math.min(15,h*.27),w-6,h-16);}});
// חלוק מהגב: שם יש מקום לתמונה
function robe(g,c,x,y,k,at){g.save();g.translate(x,y);g.scale(k,k);
  cloth(g,c,0,8,34,70,P('M30 12 L10 20 Q6 22 5 28 L0 68 Q0 71 3 71.500 L14 73 Q17 73 17.500 70 L27 40Z'));cloth(g,c,66,8,34,70,P('M70 12 L90 20 Q94 22 95 28 L100 68 Q100 71 97 71.500 L86 73 Q83 73 82.500 70 L73 40Z'));
  cloth(g,c,20,6,60,114,P('M38 8 Q50 12 62 8 L76 14 Q78 40 77 60 L80 116 Q50 121 20 116 L23 60 Q22 40 24 14Z'));cloth(g,c,36,3,28,12,P('M37 9 Q38 3 50 3 Q62 3 63 9 Q58 15 50 15 Q42 15 37 9Z'));
  seam(g,c,'M23 66 Q50 70 77 66','M22.700 72 Q50 76 77.300 72','M1 62 L17.500 64.500','M99 62 L82.500 64.500');g.restore();at(x+50*k,y+38*k,46*k,40*k);}
const LIST=[
  {id:'hand',n:'מגבת ידיים',s:'30 על 50 ס״מ',p:30,max:[22,18],...towel(30,50)},
  {id:'face',n:'מגבת פנים',s:'50 על 90 ס״מ',p:70,max:[30,30],...towel(50,90,62)},
  {id:'body',n:'מגבת גוף',s:'70 על 130 ס״מ',p:120,max:[30,30],...towel(70,130,82)},
  {id:'giant',n:'מגבת ענק',s:'100 על 140 ס״מ',p:150,max:[30,30],...towel(100,140,105)},
  {id:'four',n:'4 מגבות קטנות',s:'30 על 30 ס״מ כל אחת',p:150,max:[20,20],v:[72,72],d(g,c,at){for(const x of[4,38])for(const y of[4,38]){rr(g,x,y,30,30,1.2);cloth(g,c,x,y,30,30);at(x+15,y+15,24,24);}}},
  {id:'robe',n:'חלוק מגבת',s:'למבוגרים, בלי כובע',p:300,max:[30,24],v:[108,124],d:(g,c,at)=>robe(g,c,4,1,1,at)},
  {id:'velvet',n:'חלוק קטיפה',s:'למבוגרים',p:350,max:[30,24],v:[108,124],d:(g,c,at)=>robe(g,c,4,1,1,at)},
  {id:'kids',n:'חלוק לילדים',s:'',p:250,max:[24,16],v:[76,86],d:(g,c,at)=>robe(g,c,4,1,.68,at)},
  {id:'pillow',n:'כרית שנפתחת לשמיכה',s:'',p:130,max:[30,20],v:[52,52],d(g,c,at){cloth(g,c,4,4,44,44,P('M6 6 Q26 9 46 6 Q43 26 46 46 Q26 43 6 46 Q9 26 6 6Z'));at(26,26,31,31);}},
  {id:'cape',n:'שמיכה־שכמייה',s:'עם כובע',p:220,max:[30,24],v:[118,112],d(g,c,at){const l=tone(c,1.06);
    cloth(g,c,4,16,110,92,P('M44 18 Q28 22 20 36 L5 70 L22 80 L25 74 L28 104 Q59 110 90 104 L93 74 L96 80 L113 70 L98 36 Q90 22 74 18 Q59 26 44 18Z'));
    cloth(g,l,24,96,70,12,P('M27.500 97 L28 104 Q59 110 90 104 L90.500 97 Q59 103 27.500 97Z'));cloth(g,l,2,62,24,20,P('M8 63 L5 70 L22 80 L25 73Z'));cloth(g,l,92,62,24,20,P('M110 63 L113 70 L96 80 L93 73Z'));
    cloth(g,l,38,4,42,30,P('M42 16 Q44 5 59 5 Q74 5 76 16 Q76 30 59 33 Q42 30 42 16Z'));g.fillStyle=tone(c,.82);g.fill(P('M47 15 Q50 9 59 9 Q68 9 71 15 Q68 24 59 25 Q50 24 47 15Z'));at(59,60,40,40);}},
  {id:'couple',n:'ערכת חתן כלה',s:'2 חלוקי קטיפה, 2 מגבות פנים ו־4 מגבות ידיים',p:750,max:[20,12],kit:true,v:[176,140],d(g,c,at){robe(g,c,2,2,.86,at);robe(g,c,88,2,.86,at);
    for(const x of[22,64,106]){rr(g,x,112,x===22||x===106?38:36,20,8);cloth(g,c,x,112,38,20);seam(g,c,`M${x+9} 112.500 Q${x+5} 122 ${x+9} 131.500`);}rr(g,40,98,38,20,8);cloth(g,c,40,98,38,20);rr(g,84,98,38,20,8);cloth(g,c,84,98,38,20);rr(g,146,112,28,20,8);cloth(g,c,146,112,28,20);}},
  {id:'cake',n:'עוגת מגבות',s:'2 מגבות גוף, 2 מגבות פנים ו־2 מגבות ידיים',p:400,max:[19,14],kit:true,v:[60,78],d(g,c,at){const t=(x,y,w,h)=>{cloth(g,c,x,y,w,h,P(`M${x} ${y+3} Q${x+w/2} ${y-3} ${x+w} ${y+3} L${x+w} ${y+h-3} Q${x+w/2} ${y+h+3} ${x} ${y+h-3}Z`));seam(g,c,`M${x} ${y+3} Q${x+w/2} ${y+8} ${x+w} ${y+3}`);};
    t(6,44,48,29);t(12,20,36,26);t(20,5,20,17);at(30,61,34,20);at(30,35,26,18);}}
];
// emb: קנבס שקוף של הרקמה, wcm/hcm הגודל שלו על הבד
function draw(cv,it,c,emb,wcm,hcm,max=900){const[w,h]=it.v,s=max/Math.max(w,h),g=cv.getContext('2d');cv.width=Math.round(w*s);cv.height=Math.round(h*s);g.scale(s,s);g.fillStyle='#dfe9f2';g.fillRect(0,0,w,h);
  it.d(g,c,(x,y,mw,mh)=>{const k=Math.min(1,mw/wcm,mh/hcm);g.imageSmoothingQuality='high';g.drawImage(emb,x-wcm*k/2,y-hcm*k/2,wcm*k,hcm*k);});}
return{LIST,draw,by:id=>LIST.find(p=>p.id===id)};
})();
