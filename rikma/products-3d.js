// S-368: מוצרי הרקמה בתלת־ממד, עם הרקמה של הלקוח עליהם. נבנו לפי תמונות של מוצרים אמיתיים.
// הבד: שכבות של סיבים (shells) שנמוכות היכן שיש חוט, כך שהרקמה שוקעת במגבת כמו במציאות.
// כל המידות בס״מ, והרקמה לעולם לא גדולה מהמידה האמיתית שלה. three.js r128 מקומי. נטען מ-studio/rikma.js; שינוי = להעלות שם ?v=
// RikmaProducts3D.ready() → Promise · shot(canvas,it,cloth,emb,wcm,hcm,w,h) תמונה · stage(box,...) סיבוב באצבע · ok() יש WebGL
window.RikmaProducts3D=(()=>{
'use strict';
const ME=document.currentScript,PI=Math.PI,sin=Math.sin,cos=Math.cos;
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
// ערך חלק לפי טבלה [[y,v],…]
const tab=T=>y=>{if(y<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(y<=T[i][0]){const a=T[i-1],b=T[i],p=T[i-2]||a,q=T[i+1]||b,t=(y-a[0])/(b[0]-a[0]),h=b[0]-a[0],m=(b[1]-p[1])/(b[0]-p[0]||1)*h,n=(q[1]-a[1])/(q[0]-a[0]||1)*h,t2=t*t,t3=t2*t;
  return(2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*m+(3*t2-2*t3)*b[1]+(t3-t2)*n;}return T[T.length-1][1];};
const hash=(i,j)=>{const s=sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=ss(0,1,x-i),g=ss(0,1,y-j);return mix(mix(hash(i,j),hash(i+1,j),f),mix(hash(i,j+1),hash(i+1,j+1),f),g)*2-1;};
let T,R3,scene,cam,noiseTex,N=12,loadP=null,dead=false,cur={};

/* ── בד ── */
function makeNoise(){const S=512,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d'),im=g.createImageData(S,S),D=im.data,cells=30,q=S/cells;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let h=0;const ci=Math.floor(x/q),cj=Math.floor(y/q);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const i=(ci+a+cells)%cells,j=(cj+b+cells)%cells,px=(ci+a+.15+.7*hash(i,j))*q,py=(cj+b+.15+.7*hash(j+40,i))*q,d=Math.hypot(x-px,y-py)/q,v=(.62+.38*hash(i+9,j+70))*(1-ss(.12,.78,d));if(v>h)h=v;}
    let lo=0;for(const[k,w]of[[4,.5],[8,.3],[16,.2]]){const X=x/S*k,Y=y/S*k,i=Math.floor(X),j=Math.floor(Y),f=ss(0,1,X-i),e=ss(0,1,Y-j),H=(a,b)=>hash((a%k)+k*7,(b%k)+k*3);lo+=w*mix(mix(H(i,j),H(i+1,j),f),mix(H(i,j+1),H(i+1,j+1),f),e);}
    const o=(y*S+x)*4;D[o]=h*255;D[o+1]=lo*255;D[o+2]=hash(x,y)*255;D[o+3]=255;}
  g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;}
// len גובה הסיב, tile גודל הדוגמה, root כמה כהה בעומק, rim כמה השוליים זוהרים
const PILE={terry:{len:.45,tile:5.2,root:.74,rim:.16},velvet:{len:.16,tile:3,root:.84,rim:.34},plush:{len:.5,tile:4.2,root:.74,rim:.3},sherpa:{len:1,tile:13,root:.62,rim:.16}};
function clothMat(col,pile,shell,o,E){const P=PILE[pile],m=new T.MeshStandardMaterial({color:col,roughness:.96,metalness:0,side:T.DoubleSide,alphaToCoverage:shell>0});
  const U={uN:{value:noiseTex},uS:{value:shell},uL:{value:P.len},uT:{value:P.tile},uRoot:{value:P.root},uRim:{value:P.rim},uBand:{value:new T.Vector4(...(o.band||[9e3,9e3,0,0]))},uHem:{value:new T.Vector4(...(o.hem||[9e3,9e3,-9e3,9e3]))},
    uE:{value:E?E.tex:null},uB:{value:E?new T.Vector4(E.x,E.y,E.w,E.h):new T.Vector4(9e3,9e3,1,1)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 cm;attribute vec3 em;attribute float ao;uniform float uS,uL;varying vec2 vC;varying vec3 vE;varying float vA;')
      .replace('#include <begin_vertex>','vec3 transformed=position+normal*uS*uL-vec3(0.,uS*uS*uL*.35,0.);vC=cm;vE=em;vA=ao;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uN,uE;uniform float uS,uT,uRoot,uRim;uniform vec4 uBand,uHem,uB;varying vec2 vC;varying vec3 vE;varying float vA;float gE;')
      .replace('#include <map_fragment>',`vec4 n=texture2D(uN,vC/uT);float lo=texture2D(uN,vC/uT*.137+.3).g,a=1.;gE=0.;
        bool flat_=(vC.y>uBand.x&&vC.y<uBand.y)||abs(vC.x)>uHem.x||vC.y<uHem.z||vC.y>uHem.w;
        if(uS>0.)a=flat_?0.:smoothstep(uS-.16,uS+.1,n.r*(.72+.5*lo)+.08);
        vec3 c=diffuseColor.rgb*(flat_?.86+.05*step(.5,fract(vC.y*3.2)):mix(uRoot,1.05,uS)*(.9+.18*lo))*vA;
        vec2 e=(vE.xy-uB.xy)/uB.zw+.5;if(vE.z>.5&&e.x>0.&&e.x<1.&&e.y>0.&&e.y<1.){vec4 t=texture2D(uE,e);float k=smoothstep(.35,.75,t.a),halo=texture2D(uE,e,4.).a*smoothstep(0.,.12,min(min(e.x,1.-e.x),min(e.y,1.-e.y)));
          c*=1.-.3*halo*(1.-k);if(uS>.72)a*=1.-k;else a=max(a,k);gE=k;if(k>0.)c=mix(c,pow(t.rgb/max(t.a,.01),vec3(2.2))*mix(1.12,1.,1.-vA)*mix(.55,1.,smoothstep(.0,.6,uS)),k);}
        if(a<.04)discard;diffuseColor.rgb=c;diffuseColor.a=a;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.5,gE);')
      .replace('#include <dithering_fragment>','float fr=pow(1.-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.6);gl_FragColor.rgb+=gl_FragColor.rgb*fr*uRim*2.*(1.-gE);\n#include <dithering_fragment>');};
  m.customProgramCacheKey=()=>'rikma-cloth';return m;}
// משטח: f(u,v)→{p:[x,y,z],c:[ס״מ לרוחב,לאורך],e:[x,y,1],a:הצללת קפלים}
function geo(nu,nv,f){const n=(nu+1)*(nv+1),P=new Float32Array(n*3),Q=new Float32Array(n*3),C=new Float32Array(n*2),E=new Float32Array(n*3),A=new Float32Array(n),I=[],d=1e-3;let k=0,hint=null;const mid=[0,0,0];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++,k++){const u=i/nu,v=j/nv,o=f(u,v),p=o.p,u0=u>=1?u-d:u,v0=v>=1?v-d:v,a=f(u0+d,v0).p,a0=u>=1?f(u0,v0).p:p,b=f(u0,v0+d).p,b0=v>=1?f(u0,v0).p:p;
    const ax=a[0]-a0[0],ay=a[1]-a0[1],az=a[2]-a0[2],bx=b[0]-b0[0],by=b[1]-b0[1],bz=b[2]-b0[2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=Math.hypot(x,y,z);if(l<1e-12){x=o.n?o.n[0]:0;y=o.n?o.n[1]:1;z=o.n?o.n[2]:0;l=1;}
    if(o.n)hint=o.n;for(let q=0;q<3;q++)mid[q]+=p[q]/n;P.set(p,k*3);Q.set([x/l,y/l,z/l],k*3);C.set(o.c,k*2);E.set(o.e||[0,0,0],k*3);A[k]=o.a==null?1:cl(o.a,.45,1.12);
    if(i<nu&&j<nv){const s=k,t=k+nu+1;I.push(s,s+1,t,s+1,t+1,t);}}
  // כיוון החוצה: לפי רמז, ובלי רמז לפי מרכז הצורה
  let S=0;for(let i=0;i<n*3;i+=3)for(let q=0;q<3;q++)S+=Q[i+q]*(hint?hint[q]:P[i+q]-mid[q]);if(S<0){for(let i=0;i<Q.length;i++)Q[i]=-Q[i];for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t;}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(Q,3));g.setAttribute('cm',new T.BufferAttribute(C,2));g.setAttribute('em',new T.BufferAttribute(E,3));g.setAttribute('ao',new T.BufferAttribute(A,1));g.setIndex(I);return g;}
// o: {pile,col,band,hem,emb:[cx,cy,maxW,maxH],at:[x,y,z],rot,s}
function cloth(G,o,nu,nv,f){const g=geo(nu,nv,f),h=new T.Group(),E=o.emb&&G.emb?place(G.emb,...o.emb):null,sh=o.shells||N;if(E&&!o.hush){const a=new T.Object3D();a.position.set(...(o.foc?o.foc(E):[E.x,E.y,o.lift||4]));h.add(a);(G.foc=G.foc||[]).push([a,E]);}
  for(let i=0;i<=sh;i++){const m=new T.Mesh(g,clothMat(o.col,o.pile,i/sh,o,E));m.castShadow=i===0;m.receiveShadow=true;m.renderOrder=i;if(i===0)m.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});h.add(m);}
  if(o.at)h.position.set(...o.at);if(o.rot)h.rotation.set(...o.rot);if(o.s)h.scale.setScalar(o.s);G.add(h);return h;}
// כמה חוט יש סביב נקודה, לצלעות הכרית שנלחצות מתחת לרקמה
function press(E){const c=document.createElement('canvas'),n=64;c.width=c.height=n;const g=c.getContext('2d');g.filter='blur(2.2px)';g.drawImage(E.tex.image,0,0,n,n);const D=g.getImageData(0,0,n,n).data;return(x,y)=>{const i=Math.round(((x-E.x)/E.w+.5)*n),j=Math.round((.5-(y-E.y)/E.h)*n);return i<0||j<0||i>=n||j>=n?0:ss(.02,.3,D[(j*n+i)*4+3]/255);};}
const place=(e,x,y,mw,mh)=>{const k=Math.min(1,mw/e.w,mh/e.h);return{tex:e.tex,x,y,w:e.w*k,h:e.h*k};};
const solid=(c,r=.5,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,side:T.DoubleSide});
function add(G,g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0){const q=new T.Mesh(g,m);q.position.set(x,y,z);q.rotation.set(rx,ry,rz);q.castShadow=q.receiveShadow=true;G.add(q);return q;}
const pipe=(pts,r,cl_)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),!!cl_),80,r,10,!!cl_);
const lin=(c,k=1)=>{const x=new T.Color(c).convertSRGBToLinear();return x.multiplyScalar(k);};

/* ── צורות ── */
const rg=x=>1.6*Math.pow(.5+.5*sin(x),1.7)-.62; // קפל: רכס צר ועמק רחב
// מגבת תלויה על מוט: W רוחב, front כמה יורד מלפנים
function towel(G,col,W,L,front){const back=Math.min(L-front-4,front-5),r=1.7,arc=PI*r,tot=front+arc+back,b0=6.5,lam=W/(W>60?3.1:2.4);
  const fold=(x,d,s)=>{const t=ss(0,26,d);return t*(.95*sin(x*2*PI/lam+.9+s*2+.5*sin(d*.045))+.4*sin(x*2*PI/lam*2.17+2.1+d*.02)+.55*noise(x*.07+s*9,d*.045));};
  const f=(u,v)=>{const x=(u-.5)*W,s=v*tot,ed=Math.pow(Math.abs(u-.5)*2,26)*.75;let y,z,a=1;
    if(s<front){const d=front-s,w=fold(x,d,0);y=-d;z=r+w+.006*d-ed+(s<1?-(1-s)*.35:0);a=.93+.12*w;}
    else if(s<front+arc){const t=(s-front)/r;y=r*sin(t);z=r*cos(t);a=1;}
    else{const d=s-front-arc,w=fold(x,d,1);y=-d;z=-r+w*.5+ed;a=.8;}
    return{p:[x*(1-.022*ss(0,front,-y)),y,z],c:[x,s],e:[x,s,s<front?1:0],a};};
  cloth(G,{pile:'terry',col,band:[b0,b0+4.2,0,0],hem:[W/2-.75,0,1.3,tot-1.3],emb:[0,b0+6.5+Math.min(15,(front-b0-10)/2),W-7,front-b0-11],foc:E=>[0,E.y-front,2]},Math.round(W*1.9),Math.round(tot*1.25),f);
  const oak=solid(lin('#a9794a'),.55),br=solid(lin('#b08d57'),.32,.35);add(G,new T.CylinderGeometry(1.35,1.35,W+22,28),oak,0,0,0,0,0,PI/2);for(const s of[-1,1]){const x=s*(W/2+6.5);add(G,new T.CylinderGeometry(.7,.7,7.5,18),br,x,0,-3.8,PI/2);add(G,new T.CylinderGeometry(2.3,2.3,.7,32),br,x,0,-7.2,PI/2);add(G,new T.TorusGeometry(1.5,.38,12,30),br,x,0,0,0,PI/2);add(G,new T.SphereGeometry(1.75,24,16),oak,s*(W/2+11),0,0);}
  G.wall=-7.5;G.view={c:[0,-front/2+1,0],w:W+30,h:front+12};}
function four(G,col){let i=0;for(const[x,z,r,h]of[[-16,-15.5,.07,0],[16.5,-16,-.05,0],[-15.5,15.5,-.06,.9],[16,15,.09,.9]]){const q=i++*7.3;
  const f=(u,v)=>{const a=(u-.5)*2,b=(v-.5)*2,m=Math.pow(Math.pow(Math.abs(a),9)+Math.pow(Math.abs(b),9),1/9)||1e-6,k=Math.max(Math.abs(a),Math.abs(b))/m,X=a*15*(m?k:1),Y=b*15*k,M=Math.max(Math.abs(a),Math.abs(b)),e=Math.sqrt(Math.max(0,1-Math.pow(M,22))),w=.5*noise(X*.1+q,Y*.1)+.28*noise(X*.22+q,Y*.18+4);return{p:[X+.35*noise(Y*.16,q),1.3*e+w*e+.1+h*ss(2,-10,Y*-1)*0+h*.6,-Y+.35*noise(X*.16,q+3)],c:[X,Y],e:[X,Y,1],a:(.93+.2*w)*(.8+.2*e)-.16*(Math.abs(M-.87)<.012?1:0),n:[0,1,0]};};
  cloth(G,{pile:'terry',col,emb:[0,0,23,23],foc:()=>[0,1,0],at:[x,0,z],rot:[0,r,0]},110,110,f);}
  G.floor=0;G.view={c:[0,0,0],w:76,h:58,el:.98};}
// גוף בגד: a רוחב, d עומק לפי גובה (y שלילי כלפי מטה). המבט מהגב
function bodyTube(G,o,len,a,d,ripple,top=0){const f=(u,v)=>{const y=-len+(len+top)*v,t=u*2*PI-PI/2,A=a(y),D=d(y),c=cos(t),s=sin(t),w=ripple(t,y),k=1+w/Math.max(6,(A+D)/2);const x=A*c*k,z=D*s*k;return{p:[x,y,z],c:[t*(A+D)*.55,y],e:[x,y,s>.05?1:0],a:(s>0?.97:.72)+.1*w};};return cloth(G,o,260,150,f);}
function tubeAlong(G,o,P0,P1,r,flat,nv,rf,bend=0){const v0=[P1[0]-P0[0],P1[1]-P0[1],P1[2]-P0[2]],L=Math.hypot(...v0),dx=v0[0]/L,dy=v0[1]/L,sd=Math.sign(dx)||1;
  return cloth(G,o,90,nv,(u,v)=>{const t=u*2*PI-PI/2,s=v*L,w=rf(t,s),R=r(s)+w,b=bend*sin(v*PI),nx=-dy*sd,ny=dx*sd,px=P0[0]+v0[0]*v,py=P0[1]+v0[1]*v,pz=P0[2]+v0[2]*v+b;return{p:[px+nx*R*cos(t),py+ny*R*cos(t),pz+flat*R*sin(t)],c:[t*r(s),s],a:(sin(t)>-.1?.95:.7)+.09*w};});}
function robe(G,col,pile,o={}){const B=new T.Group(),k=o.s||1;B.emb={tex:G.emb.tex,w:G.emb.w/k,h:G.emb.h/k};const a=tab([[-118,31],[-90,28.5],[-66,24.5],[-53,20],[-49,19.3],[-44,20.2],[-26,25],[-13,25.2],[-6.500,21],[-2,12.500],[1,8.500]]),d=tab([[-118,14],[-80,12.5],[-53,10],[-49,9.700],[-30,10.5],[-14,9.500],[-6,7.5],[1,5.500]]),c={pile,col};
  const rip=(t,y)=>{const dn=ss(-50,-92,y)*2.1+ss(-50,-54,y)*.5,g=ss(-28,-46,y)*(1-ss(-47,-50,y)*.4)*.6,q=t+.18*noise(y*.03,3);return dn*(1.25*rg(q*9+.6)+.5*rg(q*16+2)+.5*noise(q*2.4,y*.02))+g*(1.2*rg(q*18+1)+.7*sin(q*27))+.55*ss(0,-18,y)*noise(t*2.6+1,y*.07);};
  bodyTube(B,{...c,lift:10,emb:[0,-25.500,34/k*Math.min(1,k*1.1),25]},118,a,d,rip,1);
  for(const s of[-1,1]){tubeAlong(B,c,[s*13.500,-7.500,0],[s*36.500,-63,3.500],y=>mix(8.800,10.400,ss(0,50,y))*Math.sqrt(1-Math.pow(1-cl(y/13),2)+.01),.68,90,(t,y)=>.55*ss(6,20,y)*(.9*rg(y*.5+t*2.2*s+s)*ss(14,30,y)*(1-ss(40,54,y))+.7*noise(t*1.8+s*4,y*.07)+.7*rg(t*3+s+y*.03)),1);
    tubeAlong(B,c,[s*34.200,-56.200,3],[s*36.800,-64,3.600],y=>10.900+.25*sin(y/8*PI),.7,16,()=>0);}
  // צווארון שאל
  cloth(B,c,150,26,(u,v)=>{const t=u*2*PI-PI/2,q=v*2*PI,bk=Math.max(0,sin(t)),rr=1.500+.25*noise(t*3,2),hh=3.300+1.200*bk;const ca=10.800+rr*cos(q)+1.300*sin(q)*-1,cd=7.200+rr*cos(q)-1*sin(q);return{p:[ca*cos(t),-1.200+hh*sin(q)+.4*noise(t*2,7),cd*sin(t)+.8*bk],c:[t*10,q*3],a:.84+.16*cos(q-.5)};});
  // חגורה ולולאות
  cloth(B,c,170,14,(u,v)=>{const t=u*2*PI-PI/2,q=(v-.5)*2,pf=.55*(1-q*q*q*q);return{p:[(20.300+pf)*cos(t),-50.500+q*2.700+.35*sin(t*3),(10.900+pf)*sin(t)],c:[t*15,q*2.700+50],a:.86+.16*(1-Math.pow(Math.abs(q),5))};});
  for(const s of[-1,1])add(B,pipe([[s*20.300,-46,2],[s*22.600,-47.500,2.500],[s*22.900,-51,2.500],[s*22,-54.500,2],[s*20.200,-55.500,2]],.45),solid(lin(o.raw||'#fff',.72),.95));
  hanger(B,1,11);B.scale.setScalar(k);G.add(B);G.foc=(G.foc||[]).concat(B.foc||[]);G.wall=-17*k;G.view={c:[0,-54*k,0],w:96*k,h:138*k};}
function hanger(B,y,w){const wd=solid(lin('#e9e4da'),.5),mt=solid(lin('#c9ccd1'),.3,.45);add(B,pipe([[-w,y-4.500,0],[-w*.5,y-.2,0],[0,y+1.800,0],[w*.5,y-.2,0],[w,y-4.500,0]],1.150),wd);add(B,pipe([[0,y+1,0],[0,y+5.500,0],[1.300,y+7.300,0],[2.400,y+9.300,0],[1.200,y+11.600,0],[-1.200,y+11.300,0],[-2.100,y+9.700,0]],.24),mt);}
function cape(G,col,sh){const c={pile:'plush',col},s2={pile:'sherpa',col:sh},a=tab([[-96,42],[-70,39],[-45,37],[-28,33],[-14,26],[-5,17],[1,10]]),d=tab([[-96,15],[-50,13],[-20,10.500],[-6,8.500],[1,7]]);
  const rip=(t,y)=>{const g=ss(-12,-80,y),q=t+.1*noise(y*.03,5);return g*(2.600*sin(q*7+.9)+1.300*sin(q*12+2.200)+1.200*noise(q*2.200,y*.02))+.8*ss(-4,-20,y)*noise(t*2.400,y*.06);};
  bodyTube(G,{...c,lift:13,emb:[0,-46,34,26]},96,a,d,rip,1);
  // שולי פרווה למטה
  cloth(G,s2,260,18,(u,v)=>{const t=u*2*PI-PI/2,y=-99+10.500*v,w=rip(t,Math.max(y,-96)),q=Math.sin(v*PI),A=a(y)+.5+1.100*q,D=d(y)+.5+1.100*q,k=1+w/((A+D)/2),x=A*cos(t)*k;return{p:[x,y+2.200*cos(t*2)-1.500,D*sin(t)*k],c:[t*28,y],a:(sin(t)>0?.96:.72)+.05*w-.12*(1-q)};});
  for(const s of[-1,1]){const P0=[s*9,-11,0],P1=[s*55,-50,2.500];tubeAlong(G,c,P0,P1,y=>mix(11.500,16.500,ss(0,58,y))*Math.sqrt(1-Math.pow(1-cl(y/20),2)+.01),.55,80,(t,y)=>1.100*ss(4,20,y)*(noise(t*1.700+s*3,y*.09)+.5*sin(t*5+y*.05)),1.500);
    tubeAlong(G,s2,[s*50.500,-45,2.200],[s*57.500,-52.700,2.700],y=>17.100+.7*sin(y/10*PI),.58,16,(t,y)=>.7*noise(t*2,y*.1));}
  // כובע נופל לאחור, עם בטנת פרווה
  const hood=(k,o,lo,hi)=>cloth(G,o,170,46,(u,v)=>{const t=u*2*PI-PI/2,q=mix(lo,hi,v)*PI,bk=Math.pow(Math.max(0,sin(t)),1.300),w=.55*noise(t*2.300,q*1.700)+.75*sin(q*3.200+t*2)*bk,Rr=6.200+1.700*bk+w*.7+k,rh=7.500+3.500*bk+w+k;return{p:[(15.500+Rr*cos(q))*cos(t),2.500-9.500*bk+rh*sin(q)+1.300*Math.abs(cos(t)),(8.500+Rr*cos(q)*.9)*sin(t)+2.500*bk],c:[t*15,q*8],a:.9+.1*w+.08*sin(q)};});
  hood(0,c,-.95,.55);hood(-.15,s2,.5,1.060);
  hanger(G,6,17);G.wall=-20;G.view={c:[0,-43,0],w:136,h:132};}
function pillow(G,col){const W=46,H=35,pr=1.780,pz=press(place(G.emb,0,0,34,23)),f=sd=>(u,v)=>{const a=(u-.5)*2,b=(v-.5)*2,x=a*W/2,y=b*H/2,e=Math.pow(cl(1-Math.pow(Math.abs(a),3.200)),.5)*Math.pow(cl(1-Math.pow(Math.abs(b),3.200)),.5),pin=1-.055*(1-a*a)*Math.abs(b)**3,pin2=1-.06*(1-b*b)*Math.abs(a)**3,k0=sd>0?pz(x,y):0,rb=mix(Math.abs(sin(x*PI/pr)),.9,k0),w=.7*noise(a*2.200+sd,b*2)*e+.9*ss(.55,1,Math.abs(a)+Math.abs(b)*.4)*noise(a*5,b*4+sd)*(e>.05?1:0);
    return{p:[x*pin2+.3*noise(b*6,1),y*pin+.35*noise(a*7,2),sd*(7.600*e+w+.62*Math.pow(rb,.6)*Math.min(1,e*3)+.2)],c:[x,y],e:[x,y,sd>0?1:0],a:(.66+.36*Math.pow(rb,.55))*(.86+.16*e),n:[0,0,sd]};};
  const g=new T.Group();g.emb=G.emb;cloth(g,{pile:'plush',col,lift:8,emb:[0,0,34,23]},300,96,f(1));cloth(g,{pile:'plush',col,shells:4},90,40,f(-1));g.rotation.x=-.2;g.position.set(0,H/2-.8,0);G.add(g);G.foc=(G.foc||[]).concat(g.foc||[]);G.floor=0;G.view={c:[0,15.500,0],w:60,h:47,el:.16};}
// גליל מגבת עומד, עם ספירלה למעלה. e: גודל מקסימלי לרקמה
function roll(G,col,r,h,x,y,z,e,o={}){const g=new T.Group();g.emb=G.emb;const q=x*3+z+r,rf=(t,Y)=>.35*r/8*noise(t*1.500+q,Y*.16)+.16*noise(t*4+q,Y*.4);
  cloth(g,{pile:'terry',col,emb:e&&[0,e[2]||h*.5,e[0],e[1]],lift:r},Math.round(60+r*5),Math.round(20+h*1.600),(u,v)=>{const t=u*2*PI-PI/2,Y=h*v,ed=Math.pow(Math.abs(v-.5)*2,10),w=rf(t,Y),R=r+w-ed*.9+.35*(u>.74&&u<.78?(u-.74)/.04:0);return{p:[R*cos(t),Y,R*sin(t)],c:[(t-PI/2)*r,Y],e:[-(t-PI/2)*r,Y,1],a:.95+.18*w-.12*ed*(Y<h/2?1:0)};});
  const n=o.turns||Math.max(2,Math.round(r/2));cloth(g,{pile:'terry',col},80,40,(u,v)=>{const t=u*2*PI,R=(r-.7)*(1-v),s=cos(2*PI*(R/(r-.7)*n-u));return{p:[R*cos(t),h-.55+.55*Math.pow(Math.abs(s),.5)+.5*(1-v)*0,R*sin(t)],c:[R*cos(t),R*sin(t)],a:.62+.38*Math.pow(Math.abs(s),.6),n:[0,1,0]};});
  g.position.set(x,y,z);g.rotation.set(o.rx||0,o.ry||0,o.rz||0);G.add(g);G.foc=(G.foc||[]).concat(g.foc||[]);return g;}
function bow(G,col,x,y,z,s,rx=0,tails=1){const m=new T.MeshStandardMaterial({color:lin(col),roughness:.28,metalness:.05,side:T.DoubleSide}),g=new T.Group(),W=2.300,rib=(P,w=W)=>{const c=new T.CatmullRomCurve3(P.map(p=>new T.Vector3(...p))),f=(u,v)=>{const p=c.getPoint(v),t=(u-.5)*w;return{p:[p.x+t*.12,p.y+t*.85,p.z+t*.5],c:[0,0]};};add(g,geo(4,50,f),m);};
  for(const k of[-1,1]){rib([[0,0,0],[k*2,2.200,.3],[k*4.800,2.600,.6],[k*5.200,.6,.9],[k*3,-.6,.9],[0,0,.5]]);rib([[0,0,0],[k*1.500,1.800,-.5],[k*3.400,3.600,-.8],[k*4.200,2.200,-.6],[k*2,.2,-.2],[0,0,0]],1.900);if(tails)rib([[0,0,.4],[k*1.600,-2,1],[k*2.400,-5,1.200],[k*3.600,-8,1.500]]);}
  add(g,new T.SphereGeometry(1,20,14),m,0,0,.5).scale.set(1,.85,.9);g.position.set(x,y,z);g.rotation.x=rx;g.scale.setScalar(s);G.add(g);}
function cake(G,col){roll(G,col,14.500,25,0,1,0,[27,17,12],{turns:6});roll(G,col,10.800,22,0,25.300,0,[20,15,11],{turns:5});roll(G,col,6.800,16,0,46.600,0,[11.500,10.500,8.500],{turns:3});
  add(G,new T.CylinderGeometry(18,18,.7,96),solid(lin('#dfe1e4'),.3,.15),0,.35,0);bow(G,'#f7f4ee',0,64,2,1.500,0,0);G.floor=0;G.view={c:[0,32.500,0],w:62,h:76,el:.14};}
// חלוק מקופל, כמו בערכה
function folded(G,col,x,y,z,ry,rx){const g=new T.Group(),W=27,H=46;g.emb=G.emb;const c={pile:'velvet',col};
  const f=sd=>(u,v)=>{const a=(u-.5)*2,b=(v-.5)*2,e=Math.pow(cl(1-Math.pow(Math.abs(a),7)),.5)*Math.pow(cl(1-Math.pow(Math.abs(b),9)),.5),w=.5*noise(a*2+x,b*4)+.25*sin(a*9+b*2+x),sh=ss(.72,1,b)*Math.abs(a)*3.500;return{p:[a*W/2*(1-.05*ss(.3,1,b)),b*H/2-sh,sd*(4*e+w*e*.8)],c:[a*W/2,b*H/2],e:[a*W/2,b*H/2,sd>0?1:0],a:.95+.14*w,n:[0,0,sd]};};
  cloth(g,{...c,emb:[0,-9.500,22,13]},90,110,f(1));cloth(g,{...c,shells:3},30,40,f(-1));
  cloth(g,c,80,14,(u,v)=>{const a=(u-.5)*2,q=(v-.5)*2,k=1-q**4;return{p:[a*(W/2+.5),1.500+q*2.700,4.150*Math.pow(1-Math.pow(Math.abs(a),9),.5)+.75*k],c:[a*W/2,q*2.700],a:.84+.18*k,n:[0,0,1]};});
  {const C=new T.CatmullRomCurve3([[-1.200,3.500,4.700],[-2.600,10,5],[-5.200,17.500,4.600],[-6.600,22.500,2],[-4,25.200,-.8],[0,25.800,-1.400],[4,25.200,-.8],[6.600,22.500,2],[5.200,17.500,4.800],[2.600,10,5.300],[.6,3.500,5.200]].map(p=>new T.Vector3(...p)));
    cloth(g,c,18,150,(u,v)=>{const p=C.getPoint(v),d=C.getTangent(v),q=u*2*PI,w=3.100*ss(0,.06,v)*ss(0,.06,1-v)+.3,l=Math.hypot(d.x,d.y)||1,nx=-d.y/l,ny=d.x/l;return{p:[p.x+nx*w*cos(q),p.y+ny*w*cos(q),p.z+.95*sin(q)],c:[w*cos(q),v*60],a:.86+.14*sin(q)};});}
  g.position.set(x,y,z);g.rotation.set(rx,ry,0);G.add(g);G.foc=(G.foc||[]).concat(g.foc||[]);}
function couple(G,col){folded(G,col,-14.500,31,-7,.07,-.16);folded(G,col,15.500,31,-8.500,-.07,-.16);
  roll(G,col,6.600,33,-34.500,2,-2,[11.500,13],{turns:3,ry:.2});roll(G,col,6.600,33,35.500,2,-2,[11.500,13],{turns:3,ry:-.2});
  [[-16.500,.1],[-5.600,.03],[5.600,-.03],[16.500,-.1]].forEach(([x,r])=>{const h=14.500;roll(G,col,4.300,h,x,2,9,[7.300,6.500,5.800],{turns:2,ry:r});add(G,new T.TorusGeometry(4.450,.32,8,60),solid(lin('#c9a24b'),.3,.3),x,2+h*.78,9,PI/2).scale.y=1;bow(G,'#cfa850',x,2+h*.78,13.600,.5);});
  const wd=solid(lin('#b98a58'),.6);add(G,new T.BoxGeometry(60,8,9),wd,0,4.500,-8);add(G,new T.BoxGeometry(92,1.600,34),wd,0,1,1);for(const s of[-1,1]){add(G,new T.BoxGeometry(92,5,1.300),wd,0,2.500,1+s*17);add(G,new T.BoxGeometry(1.300,5,34),wd,s*46,2.500,1);}
  G.floor=0;G.view={c:[0,27.500,0],w:106,h:66,el:.2};}

const DEF={cape:'#cdb2ab',pillow:'#f3ede0'};
const MAKE={hand:(G,c)=>towel(G,c,30,50,37),face:(G,c)=>towel(G,c,50,90,55),body:(G,c)=>towel(G,c,70,130,70),giant:(G,c)=>towel(G,c,100,140,78),four,robe:(G,c,r)=>robe(G,c,'terry',{raw:r}),velvet:(G,c,r)=>robe(G,c,'velvet',{raw:r}),kids:(G,c,r)=>robe(G,c,'terry',{s:.68,raw:r}),
  pillow,cape:(G,c,r)=>cape(G,c,lin(r,1).lerp(new T.Color(1,1,1),.35).multiplyScalar(.93)),couple,cake};

/* ── במה ── */
function load(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=new URL(src,ME.src).href;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.append(s);});}
function ready(){return loadP||(loadP=(async()=>{if(!window.THREE)await load('../js/vendor/three-r128.min.js');T=window.THREE;
  try{R3=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});}catch(e){dead=true;throw e;}
  if(!R3.capabilities.isWebGL2){dead=true;throw new Error('webgl2');}
  N=matchMedia('(pointer:coarse)').matches?9:13;R3.outputEncoding=T.sRGBEncoding;R3.shadowMap.enabled=true;R3.shadowMap.type=T.PCFShadowMap;R3.shadowMap.autoUpdate=false;
  R3.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();dead=true;if(live)live.lost();});noiseTex=makeNoise();cam=new T.PerspectiveCamera(24,1,1,2000);})().catch(e=>{dead=true;throw e;}));}
function drop(S){S.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){o.material.dispose();}if(o.customDepthMaterial)o.customDepthMaterial.dispose();if(o.shadow&&o.shadow.map)o.shadow.map.dispose();});if(S.tex)S.tex.dispose();}
// סצנה אחת לבמה ואחת לתמונות, כדי שתמונה קטנה לא תבנה את הבמה מחדש
function build(slot,it,col,emb,w,h,isDef){const key=it.id+col+w+h+!!isDef,o=cur[slot];if(o&&o.key===key&&o.emb===emb)return o;if(o)drop(o.S);
  const S=new T.Scene(),G=new T.Group(),raw=isDef&&DEF[it.id]||col,t=new T.CanvasTexture(emb);t.anisotropy=8;G.emb={tex:t,w,h};S.tex=t;MAKE[it.id](G,lin(raw,.9),raw);S.add(G);
  const V=G.view,wallC='#cdbfac',mt=new T.MeshStandardMaterial({color:lin(wallC),roughness:1});
  if(G.floor!=null){const L=900,pts=[];for(let i=0;i<=24;i++){const a=i/24*PI/2;pts.push([-34-30*sin(a),30-30*cos(a)]);}const pr=[[400,0],[-34,0],...pts,[-64,500]];const g=geo(1,pr.length-1,(u,v)=>{const k=Math.min(pr.length-1.0001,v*(pr.length-1)),i=Math.floor(k),f=k-i,a=pr[i],b=pr[Math.min(i+1,pr.length-1)];return{p:[(u-.5)*L,mix(a[1],b[1],f),mix(a[0],b[0],f)],c:[0,0]};});g.deleteAttribute('ao');mt.side=T.DoubleSide;const m=new T.Mesh(g,mt);m.receiveShadow=true;S.add(m);}
  else{const m=new T.Mesh(new T.PlaneGeometry(1600,1600),mt);m.position.z=G.wall;m.receiveShadow=true;S.add(m);}
  S.background=lin(wallC,.95);S.add(new T.HemisphereLight(0xffffff,0xc4b09a,.44));
  const sz=Math.max(V.w,V.h),K=new T.DirectionalLight(0xfff4e6,.72),c=new T.Vector3(...V.c);K.position.copy(c).add(new T.Vector3(-.85,.95,1.050).multiplyScalar(sz*1.300));K.target.position.copy(c);K.castShadow=true;K.shadow.mapSize.set(1024,1024);const q=sz*.72,sc=K.shadow.camera;sc.left=-q;sc.right=q;sc.top=q;sc.bottom=-q;sc.near=sz*.3;sc.far=sz*4;K.shadow.bias=-.0006;K.shadow.normalBias=.35;K.shadow.radius=3.5;S.add(K,K.target);
  const F=new T.DirectionalLight(0xe6efff,.13);F.position.copy(c).add(new T.Vector3(1.200,.2,1).multiplyScalar(sz));F.target=K.target;S.add(F);
  S.updateMatrixWorld(true);let near=null;(G.foc||[]).forEach(([a,E])=>{const p=a.getWorldPosition(new T.Vector3()),k=a.getWorldScale(new T.Vector3()).x;if(!near||E.w*k>near.w/1.5+.01)near={c:p.toArray(),w:E.w*k*1.5,h:E.h*k*1.5,el:V.el};});
  return cur[slot]={key,emb,S,V,near,fresh:true};}
function render(C,w,h,az,el,close){const V=close&&C.near||C.V,zoom=1,a=w/h,t=Math.tan(12*PI/180),d=Math.max(V.h/2/t,V.w/2/t/a)*1.030/zoom+10,e=cl((V.el||.02)+el,-.25,1.450);cam.aspect=a;cam.updateProjectionMatrix();
  cam.position.set(V.c[0]+d*sin(az)*cos(e),V.c[1]+d*sin(e),V.c[2]+d*cos(az)*cos(e));cam.lookAt(...V.c);if(C.fresh){R3.shadowMap.needsUpdate=true;C.fresh=false;}R3.render(C.S,cam);}
function size(w,h,pr){R3.setPixelRatio(pr);R3.setSize(w,h,false);}
function shot(cv,it,col,emb,wcm,hcm,w=480,h=480,isDef,az=-.16,close=false){const C=build('shot',it,col,emb,wcm,hcm,isDef);size(w,h,1);render(C,w,h,az,.03,close);cv.width=w;cv.height=h;cv.getContext('2d').drawImage(R3.domElement,0,0);if(live)live.again();return cv;}
let live=null;
// במה אחת בעמוד: box מקבל את הקנבס. מסובבים באצבע או בחצים
function stage(box,it,col,emb,wcm,hcm,isDef,st={}){if(live)live.off();const c=R3.domElement;let az=st.az==null?-.3:st.az,el=st.el==null?.04:st.el,zoom=!!st.close,raf=0,down=null,stop=false,t0=0;
  const draw=()=>{raf=0;if(stop||dead||!box.isConnected&&t0)return;const w=Math.max(200,box.clientWidth||360),h=Math.round(Math.min(w*1.080,innerHeight*.68));size(w,h,Math.min(devicePixelRatio||1,2));c.style.cssText='display:block;width:100%;height:auto;touch-action:pan-y;cursor:grab';render(build('live',it,col,emb,wcm,hcm,isDef),w,h,az,el,zoom);t0=1;},ask=()=>{if(!raf)raf=requestAnimationFrame(draw);};
  const lim=()=>{az=cl(az,-1.050,1.050);el=cl(el,-.2,.55);ask();};
  c.onpointerdown=e=>{down=[e.clientX,e.clientY,az,el];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!down)return;az=down[2]-(e.clientX-down[0])*.007;if(e.pointerType==='mouse')el=down[3]+(e.clientY-down[1])*.004;lim();};c.onpointerup=c.onpointercancel=()=>{down=null;};
  c.tabIndex=0;c.onkeydown=e=>{const k={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[e.key];if(!k)return;e.preventDefault();az+=k[0];el+=k[1];lim();};
  addEventListener('resize',ask);box.replaceChildren(c);
  live={box,again:ask,close(z){zoom=z;ask();},state:()=>({az,el,close:zoom}),turn(a){az=a;lim();},off(){stop=true;removeEventListener('resize',ask);live=null;},lost(){stop=true;if(api.onlost)api.onlost();}};ask();return live;}
const api={ready,shot,stage,ok:()=>!!R3&&!dead,dead:()=>dead,onlost:null,DEF};return api;
})();
