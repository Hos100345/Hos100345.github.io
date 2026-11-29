/* ════════════════════════════════════════════════════════════════════════════
   js/paint-styles.js — "תמונה לציור" במכשיר (S-211). קוד שלנו, בלי מודלים ובלי הורדות.
   נטען בלחיצה בלבד (הסטודיו: loadPaint, ?v=PAINT_V). לא נוגע ב-DOM של הדף.

   סגנונות (המזהים זהים למצב ה-AI העתידי):
     oil_painting   — Anisotropic Kuwahara (Kyprianidis 2009, משקלים פולינומיים 2011) + מרקם מכחול לאורך הזרימה + תבליט
     acrylic        — Kuwahara חד + פוסטריזציה רכה בבהירות + רוויה + קווים כהים דקים + מרקם קנבס
     watercolor     — החלקה + "דימום" (הזזה ברעש) + הכהיית קצוות ודחיסת פיגמנט (Bousseau 2006) + נייר
     pencil_sketch  — color dodge של היפוך מטושטש + קווקווים לפי החושך + גרעין נייר
     colored_pencil — רישום × צבע מוחלש, הנייר מבצבץ בין הקווים
     pastel         — כתמים רכים + גיר על נייר צבעוני (הנייר נראה בשקעים)
     outline        — DoG: קווים שחורים על לבן (לצביעה)

   הכול רץ ב-Worker (המסך לא נתקע). הפרמטרים יחסיים לגודל התמונה (sc=צלע/1000) — התצוגה המקדימה הקטנה
   והקובץ המלא נראים אותו דבר. ציור כבד (Kuwahara) רץ ברזולוציית עבודה מוגבלת ומוגדל; המרקם — ברזולוציה המלאה.
   שקיפות נשמרת (ערוץ alpha מהמקור).

   API (window.PaintStyles):
     STYLES — [{id,he,ic,desc}]
     render(src,{style,strength:0..1,size,onProgress(0..1),signal}) → Promise<{canvas,ms}>
        size = הצלע הארוכה של הפלט (ברירת מחדל OUT_MAX; לא מגדיל מעבר למקור)
     PREVIEW · OUT_MAX
   ════════════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  if(window.PaintStyles)return;

  /* ── הליבה: פונקציה טהורה — רצה ב-Worker (דרך toString) או בחוט הראשי כגיבוי ── */
  function CORE(){
    const clamp=(v,a,b)=>v<a?a:v>b?b:v,ci=(v,n)=>v<0?0:v>=n?n-1:v;
    const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
    function planes(d,N){const R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),A=new Float32Array(N);
      for(let i=0,j=0;i<N;i++,j+=4){const a=d[j+3]/255;A[i]=a;R[i]=d[j]/255*a+1-a;G[i]=d[j+1]/255*a+1-a;B[i]=d[j+2]/255*a+1-a;}return{R,G,B,A};}
    function lum(R,G,B){const n=R.length,L=new Float32Array(n);for(let i=0;i<n;i++)L[i]=.299*R[i]+.587*G[i]+.114*B[i];return L;}
    function blur(src,W,H,r){r=Math.round(r);const o=Float32Array.from(src);if(r<1)return o;const t=new Float32Array(W*H),k=1/(2*r+1);
      for(let it=0;it<3;it++){
        for(let y=0;y<H;y++){const row=y*W;let acc=0;for(let i=-r;i<=r;i++)acc+=o[row+ci(i,W)];
          for(let x=0;x<W;x++){t[row+x]=acc*k;acc+=o[row+(x+r+1<W?x+r+1:W-1)]-o[row+(x-r>0?x-r:0)];}}
        for(let x=0;x<W;x++){let acc=0;for(let i=-r;i<=r;i++)acc+=t[ci(i,H)*W+x];
          for(let y=0;y<H;y++){o[y*W+x]=acc*k;acc+=t[(y+r+1<H?y+r+1:H-1)*W+x]-t[(y-r>0?y-r:0)*W+x];}}}
      return o;}
    function resize(a,w,h,W,H){if(w===W&&h===H)return a;const o=new Float32Array(W*H),sx=w/W,sy=h/H;
      for(let y=0;y<H;y++){let fy=(y+.5)*sy-.5;if(fy<0)fy=0;const y0=fy|0,y1=y0+1<h?y0+1:h-1,ty=fy-y0,r0=y0*w,r1=y1*w;
        for(let x=0;x<W;x++){let fx=(x+.5)*sx-.5;if(fx<0)fx=0;const x0=fx|0,x1=x0+1<w?x0+1:w-1,tx=fx-x0;
          const a0=a[r0+x0]+(a[r0+x1]-a[r0+x0])*tx,a1=a[r1+x0]+(a[r1+x1]-a[r1+x0])*tx;o[y*W+x]=a0+(a1-a0)*ty;}}return o;}
    function sample(a,W,H,x,y){if(x<0)x=0;else if(x>W-1)x=W-1;if(y<0)y=0;else if(y>H-1)y=H-1;const x0=x|0,y0=y|0,x1=x0+1<W?x0+1:x0,y1=y0+1<H?y0+1:y0,tx=x-x0,ty=y-y0;
      const p=a[y0*W+x0]+(a[y0*W+x1]-a[y0*W+x0])*tx,q=a[y1*W+x0]+(a[y1*W+x1]-a[y1*W+x0])*tx;return p+(q-p)*ty;}
    function hash(x,y,s){let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,982451653))|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
    function white(W,H,seed){const o=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[y*W+x]=hash(x,y,seed);return o;}
    function vnoise(W,H,cell,seed){const o=new Float32Array(W*H),gw=Math.ceil(W/cell)+2,gh=Math.ceil(H/cell)+2,g=new Float32Array(gw*gh);
      for(let i=0;i<g.length;i++)g[i]=hash(i%gw,(i/gw)|0,seed);
      for(let y=0;y<H;y++){const fy=y/cell,y0=fy|0,ty=fy-y0,sy=ty*ty*(3-2*ty);
        for(let x=0;x<W;x++){const fx=x/cell,x0=fx|0,tx=fx-x0,sx=tx*tx*(3-2*tx),i=y0*gw+x0,a=g[i]+(g[i+1]-g[i])*sx,b=g[i+gw]+(g[i+gw+1]-g[i+gw])*sx;o[y*W+x]=a+(b-a)*sy;}}return o;}
    function fbm(W,H,cell,oct,seed){const o=new Float32Array(W*H);let amp=1,tot=0;
      for(let k=0;k<oct;k++){const n=vnoise(W,H,Math.max(1,cell/(1<<k)),seed+k*17);for(let i=0;i<o.length;i++)o[i]+=n[i]*amp;tot+=amp;amp*=.5;}
      for(let i=0;i<o.length;i++)o[i]/=tot;return o;}
    // כיוון הזרימה (משיק לקצוות) ומידת האניזוטרופיה, מטנזור המבנה
    function tensor(L,W,H,r){const N=W*H,E=new Float32Array(N),F=new Float32Array(N),G=new Float32Array(N);
      for(let y=0;y<H;y++){const ym=(y>0?y-1:0)*W,yc=y*W,yp=(y<H-1?y+1:y)*W;
        for(let x=0;x<W;x++){const xm=x>0?x-1:0,xp=x<W-1?x+1:x,a=L[ym+xm],b=L[ym+x],c=L[ym+xp],d=L[yc+xm],f=L[yc+xp],g=L[yp+xm],h=L[yp+x],i=L[yp+xp];
          const gx=(c+2*f+i-a-2*d-g)/4,gy=(g+2*h+i-a-2*b-c)/4;E[yc+x]=gx*gx;F[yc+x]=gx*gy;G[yc+x]=gy*gy;}}
      const e=blur(E,W,H,r),f=blur(F,W,H,r),g=blur(G,W,H,r),ang=new Float32Array(N),A=new Float32Array(N);
      for(let i=0;i<N;i++){const E1=e[i],F1=f[i],G1=g[i],d=Math.sqrt((E1-G1)*(E1-G1)+4*F1*F1),l1=(E1+G1+d)/2,l2=(E1+G1-d)/2;
        ang[i]=.5*Math.atan2(2*F1,E1-G1)+Math.PI/2;A[i]=l1+l2>1e-9?(l1-l2)/(l1+l2):0;}
      return{ang,A};}
    // Anisotropic Kuwahara, 8 סקטורים עם משקלים פולינומיים. hard/q — כמה "חד" המעבר בין הסקטורים
    function akf(R,G,B,W,H,T,r,hard,q,prog,p0,p1){
      const N=W*H,oR=new Float32Array(N),oG=new Float32Array(N),oB=new Float32Array(N),M=new Float64Array(32),S=new Float64Array(24),w=new Float64Array(8);
      const zeta=.08,zc=.58,eta=(zeta+Math.cos(zc))/(Math.sin(zc)*Math.sin(zc)),R2=Math.SQRT1_2,hk=hard*1000,qh=q/2;
      for(let y=0;y<H;y++){
        if(prog&&(y&15)===0)prog(p0+(p1-p0)*y/H);
        for(let x=0;x<W;x++){const i=y*W+x,th=T.ang[i],c=Math.cos(th),s=Math.sin(th),an=T.A[i],a=r*clamp(1+an,.1,2),b=r*clamp(1/(1+an),.1,2);
          const rx=Math.ceil(Math.sqrt(a*a*c*c+b*b*s*s)),ry=Math.ceil(Math.sqrt(a*a*s*s+b*b*c*c)),ia=.5/a,ib=.5/b;M.fill(0);S.fill(0);
          for(let dy=-ry;dy<=ry;dy++){const yy=ci(y+dy,H)*W;
            for(let dx=-rx;dx<=rx;dx++){const u=(c*dx+s*dy)*ia,v=(-s*dx+c*dy)*ib,d2=u*u+v*v;if(d2>.25)continue;
              const j=yy+ci(x+dx,W),cr=R[j],cg=G[j],cb=B[j];let vxx=zeta-eta*u*u,vyy=zeta-eta*v*v,z,sum=0;
              z=v+vxx;w[0]=z>0?z*z:0;z=-u+vyy;w[2]=z>0?z*z:0;z=-v+vxx;w[4]=z>0?z*z:0;z=u+vyy;w[6]=z>0?z*z:0;
              const pu=R2*(u-v),pv=R2*(u+v);vxx=zeta-eta*pu*pu;vyy=zeta-eta*pv*pv;
              z=pv+vxx;w[1]=z>0?z*z:0;z=-pu+vyy;w[3]=z>0?z*z:0;z=-pv+vxx;w[5]=z>0?z*z:0;z=pu+vyy;w[7]=z>0?z*z:0;
              for(let k=0;k<8;k++)sum+=w[k];if(sum<=0)continue;const g=Math.exp(-3.125*d2)/sum;
              for(let k=0;k<8;k++){const wk=w[k]*g;if(!wk)continue;const m=k*4,n=k*3;M[m]+=cr*wk;M[m+1]+=cg*wk;M[m+2]+=cb*wk;M[m+3]+=wk;S[n]+=cr*cr*wk;S[n+1]+=cg*cg*wk;S[n+2]+=cb*cb*wk;}}}
          let ar=0,ag=0,ab=0,aw=0;
          for(let k=0;k<8;k++){const m=k*4,n=k*3,wt=M[m+3];if(wt<=0)continue;const mr=M[m]/wt,mg=M[m+1]/wt,mb=M[m+2]/wt,
            sv=Math.abs(S[n]/wt-mr*mr)+Math.abs(S[n+1]/wt-mg*mg)+Math.abs(S[n+2]/wt-mb*mb),ww=1/(1+Math.pow(hk*sv,qh));ar+=mr*ww;ag+=mg*ww;ab+=mb*ww;aw+=ww;}
          if(aw>0){oR[i]=ar/aw;oG[i]=ag/aw;oB[i]=ab/aw;}else{oR[i]=R[i];oG[i]=G[i];oB[i]=B[i];}}}
      return{R:oR,G:oG,B:oB};}
    // מריחת רעש לאורך כיוון (LIC פשוט): מרקם של משיכות מכחול/עיפרון
    function lic(n,W,H,ang,len,fixed){const o=new Float32Array(W*H),L=Math.max(1,Math.round(len));
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){const th=fixed!=null?fixed:ang[y*W+x],c=Math.cos(th),s=Math.sin(th);let acc=n[y*W+x];
        for(let t=1;t<=L;t++){const ax=ci(Math.round(x+c*t),W),ay=ci(Math.round(y+s*t),H),bx=ci(Math.round(x-c*t),W),by=ci(Math.round(y-s*t),H);acc+=n[ay*W+ax]+n[by*W+bx];}
        o[y*W+x]=acc/(2*L+1);}return o;}
    function stretch(a){let lo=1e9,hi=-1e9;for(let i=0;i<a.length;i+=7){const v=a[i];if(v<lo)lo=v;if(v>hi)hi=v;}const k=hi>lo?1/(hi-lo):1;for(let i=0;i<a.length;i++)a[i]=clamp((a[i]-lo)*k,0,1);return a;}
    function satur(R,G,B,k){for(let i=0;i<R.length;i++){const l=.299*R[i]+.587*G[i]+.114*B[i];R[i]=clamp(l+(R[i]-l)*k,0,1);G[i]=clamp(l+(G[i]-l)*k,0,1);B[i]=clamp(l+(B[i]-l)*k,0,1);}}
    function dogLines(L,W,H,sig,thr){const g1=blur(L,W,H,sig),g2=blur(L,W,H,sig*1.6+1),o=new Float32Array(W*H);
      for(let i=0;i<o.length;i++){const d=g1[i]-g2[i];o[i]=d<0?smooth(thr*.4,thr*1.6,-d):0;}return o;} // 1 = קו
    function up(P,w,h,W,H){return{R:resize(P.R,w,h,W,H),G:resize(P.G,w,h,W,H),B:resize(P.B,w,h,W,H)};}

    function paint(style,full,FW,FH,work,WW,WH,s,seed,prog){
      prog=prog||(()=>{});s=clamp(+s||0,0,1);const N=FW*FH,F=planes(full,N),scF=Math.max(FW,FH)/1000,sc=Math.max(WW,WH)/1000;
      let R,G,B;
      if(style==='oil_painting'||style==='acrylic'||style==='watercolor'||style==='pastel'){
        const P=planes(work,WW*WH),Lw=lum(P.R,P.G,P.B);prog(.05);
        const T=tensor(Lw,WW,WH,Math.max(1,2*sc));prog(.1);
        let K;
        if(style==='oil_painting'){const r=Math.max(2,(3+6*s)*sc);K=akf(P.R,P.G,P.B,WW,WH,T,r,8,8,prog,.1,.6);
          if(s>.5){const L2=lum(K.R,K.G,K.B),T2=tensor(L2,WW,WH,Math.max(1,2*sc));K=akf(K.R,K.G,K.B,WW,WH,T2,Math.max(1.5,r*.5),8,8,prog,.6,.75);}}
        else if(style==='acrylic')K=akf(P.R,P.G,P.B,WW,WH,T,Math.max(2,(2.5+4*s)*sc),14,12,prog,.1,.7);
        else if(style==='watercolor'){K=akf(P.R,P.G,P.B,WW,WH,T,Math.max(2,(5+8*s)*sc),3,5,prog,.1,.6);const r2=Math.max(1,1.5*sc);K={R:blur(K.R,WW,WH,r2),G:blur(K.G,WW,WH,r2),B:blur(K.B,WW,WH,r2)};
          for(let i=0;i<K.R.length;i++){for(const Q of [K.R,K.G,K.B]){const q=Q[i]*7,f=Math.floor(q);Q[i]=(f+smooth(.2,.8,q-f))/7;}}}
        else K=akf(P.R,P.G,P.B,WW,WH,T,Math.max(2,(4+6*s)*sc),3,4,prog,.1,.7);
        const U=up(K,WW,WH,FW,FH);R=U.R;G=U.G;B=U.B;prog(.78);
        const L=lum(R,G,B);
        if(style==='oil_painting'){satur(R,G,B,1.08+.12*s);
          const Tf=tensor(L,FW,FH,Math.max(1,3*scF)),n=blur(white(FW,FH,seed),FW,FH,Math.max(0,.6*scF)),h=stretch(lic(n,FW,FH,Tf.ang,(4+10*s)*scF));prog(.9);
          const amp=.35+.65*s;
          for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){const i=y*FW+x,hx=h[y*FW+ci(x+1,FW)]-h[y*FW+ci(x-1,FW)],hy=h[ci(y+1,FH)*FW+x]-h[ci(y-1,FH)*FW+x],
            sh=(-hx-hy)*.55+(h[i]-.5)*.16,k=1+sh*amp;R[i]=clamp(R[i]*k,0,1);G[i]=clamp(G[i]*k,0,1);B[i]=clamp(B[i]*k,0,1);}}
        else if(style==='acrylic'){satur(R,G,B,1.25+.3*s);const lv=Math.round(14-6*s);
          for(let i=0;i<N;i++){const l=.299*R[i]+.587*G[i]+.114*B[i]+1e-4,q=l*lv,f=Math.floor(q),qq=(f+smooth(.35,.65,q-f))/lv,k=qq/l;
            R[i]=clamp(R[i]*k,0,1);G[i]=clamp(G[i]*k,0,1);B[i]=clamp(B[i]*k,0,1);}
          const ln=dogLines(lum(R,G,B),FW,FH,Math.max(1,.8*scF),.035),n=white(FW,FH,seed),Tf=tensor(L,FW,FH,Math.max(1,3*scF)),st=stretch(lic(n,FW,FH,Tf.ang,(3+5*s)*scF));prog(.92);
          const f=2*Math.PI/Math.max(3,4*scF);
          for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){const i=y*FW+x,weave=Math.sin(x*f)*Math.sin(y*f)*.025,k=(1-ln[i]*(.25+.2*s))*(1+(st[i]-.5)*.12*s+weave);
            R[i]=clamp(R[i]*k,0,1);G[i]=clamp(G[i]*k,0,1);B[i]=clamp(B[i]*k,0,1);}}
        else if(style==='watercolor'){
          const dx=fbm(FW,FH,60*scF+2,3,seed),dy=fbm(FW,FH,60*scF+2,3,seed+5),amp=(2+5*s)*scF,R0=R,G0=G,B0=B;R=new Float32Array(N);G=new Float32Array(N);B=new Float32Array(N);
          for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){const i=y*FW+x,sx=x+(dx[i]-.5)*2*amp,sy=y+(dy[i]-.5)*2*amp;R[i]=sample(R0,FW,FH,sx,sy);G[i]=sample(G0,FW,FH,sx,sy);B[i]=sample(B0,FW,FH,sx,sy);}
          prog(.84);satur(R,G,B,.95);
          const L2=lum(R,G,B),Lb=blur(L2,FW,FH,Math.max(1,3*scF)),tur=fbm(FW,FH,45*scF+2,4,seed+9),pap=blur(white(FW,FH,seed+3),FW,FH,Math.max(0,.7*scF)),pf=fbm(FW,FH,6*scF+1,2,seed+11),
            ln=dogLines(L2,FW,FH,Math.max(1,1.2*scF),.02);prog(.92);
          for(let i=0;i<N;i++){const edge=clamp(Math.abs(Lb[i]-L2[i])*9,0,1),d=1+edge*(1+.8*s)+(tur[i]-.5)*(.4+.5*s)+(pap[i]-.5)*.5+(pf[i]-.5)*.4,hl=smooth(.75,.92,L2[i])*.8;
            let r=1-(1-R[i])*.66,g=1-(1-G[i])*.66,b=1-(1-B[i])*.66;r+= (1-r)*hl;g+=(1-g)*hl;b+=(1-b)*hl;
            r=r-(r-r*r)*(d-1);g=g-(g-g*g)*(d-1);b=b-(b-b*b)*(d-1);const ink=1-ln[i]*.25*s;
            R[i]=clamp(r*ink*.985,0,1);G[i]=clamp(g*ink*.98,0,1);B[i]=clamp(b*ink*.965,0,1);}}
        else{ // pastel
          satur(R,G,B,.85);const Tf=tensor(L,FW,FH,Math.max(1,3*scF)),n=white(FW,FH,seed),st=stretch(lic(n,FW,FH,Tf.ang,(6+10*s)*scF)),gr=fbm(FW,FH,2*scF+1,2,seed+4),gw=white(FW,FH,seed+7);prog(.92);
          const pr=.86,pg=.83,pb=.77;
          for(let i=0;i<N;i++){const r0=R[i]+(1-R[i])*.22,g0=G[i]+(1-G[i])*.22,b0=B[i]+(1-B[i])*.22,dark=1-(.299*r0+.587*g0+.114*b0),
              grain=gr[i]*.5+gw[i]*.5,cov=smooth(.42,.62,grain*.9+dark*.8+(st[i]-.5)*1.1+.05-.1*s),k=1+(st[i]-.5)*.16;
            R[i]=clamp(pr+(r0*k-pr)*cov,0,1);G[i]=clamp(pg+(g0*k-pg)*cov,0,1);B[i]=clamp(pb+(b0*k-pb)*cov,0,1);}}
      }
      else{ // רישום — הכול ברזולוציה המלאה, O(N)
        const L=lum(F.R,F.G,F.B);R=new Float32Array(N);G=new Float32Array(N);B=new Float32Array(N);
        if(style==='outline'){const ln=dogLines(L,FW,FH,Math.max(1,(.5+.9*s)*scF),.035-.017*s);prog(.8);
          for(let i=0;i<N;i++){const v=1-ln[i];R[i]=G[i]=B[i]=v;}}
        else{
          const inv=new Float32Array(N);for(let i=0;i<N;i++)inv[i]=1-L[i];const b=blur(inv,FW,FH,Math.max(1,(2+5*s)*scF));prog(.35);
          const dark=blur(inv,FW,FH,Math.max(1,4*scF)),n=white(FW,FH,seed),h1=stretch(lic(n,FW,FH,null,(5+8*s)*scF,-Math.PI/4));prog(.6);
          const h2=stretch(lic(white(FW,FH,seed+1),FW,FH,null,(5+8*s)*scF,Math.PI/4)),pg=blur(white(FW,FH,seed+2),FW,FH,Math.max(0,.5*scF));prog(.85);
          const col=style==='colored_pencil',gam=col?1.2+.8*s:1.4+1.6*s;
          let cR,cG,cB;if(col){cR=blur(F.R,FW,FH,Math.max(1,1.5*scF));cG=blur(F.G,FW,FH,Math.max(1,1.5*scF));cB=blur(F.B,FW,FH,Math.max(1,1.5*scF));satur(cR,cG,cB,1.15);}
          for(let i=0;i<N;i++){const sk=Math.pow(clamp(L[i]/Math.max(1e-3,1-b[i]),0,1),gam),D=dark[i],
              hatch=1-clamp(D*(.5+.9*s)-.15,0,1)*(.35+.65*h1[i])*.7-clamp(D*(.5+.9*s)-.45,0,1)*(.35+.65*h2[i])*.8,paper=.95+.05*pg[i],v=clamp(sk*hatch*paper,0,1);
            if(col){const t=smooth(.3,.75,h1[i]*.75+h2[i]*.25+(1-L[i])*.45),r=1-(1-cR[i])*t,g=1-(1-cG[i])*t,bb=1-(1-cB[i])*t,ln=.55+.45*v;R[i]=clamp(r*ln*paper,0,1);G[i]=clamp(g*ln*paper,0,1);B[i]=clamp(bb*ln*paper,0,1);}
            else{R[i]=v*.985;G[i]=v*.975;B[i]=v*.955+.03*(1-v);}}}
      }
      prog(.98);const o=new Uint8ClampedArray(N*4),A=F.A;
      for(let i=0,j=0;i<N;i++,j+=4){o[j]=R[i]*255;o[j+1]=G[i]*255;o[j+2]=B[i]*255;o[j+3]=A[i]*255;}
      return o;}
    return{paint};
  }

  const STYLES=[
    {id:'oil_painting',he:'ציור שמן',ic:'🖼️',desc:'משיכות מכחול עבות ובולטות'},
    {id:'acrylic',he:'אקריליק',ic:'🎨',desc:'צבעים עזים ומשטחים חדים'},
    {id:'watercolor',he:'צבעי מים',ic:'💧',desc:'כתמים רכים ושקופים על נייר'},
    {id:'pencil_sketch',he:'רישום עיפרון',ic:'✏️',desc:'שחור-לבן עם קווקווים'},
    {id:'colored_pencil',he:'עפרונות צבעוניים',ic:'🖍️',desc:'קווים צבעוניים, הנייר מבצבץ'},
    {id:'pastel',he:'פסטל / גיר',ic:'🌸',desc:'גיר רך על נייר צבעוני'},
    {id:'outline',he:'קווי מתאר',ic:'〰️',desc:'קווים שחורים בלבד — לצביעה'}];
  const MOB=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent||'')||(/Macintosh/.test(navigator.userAgent||'')&&navigator.maxTouchPoints>1);
  const PREVIEW=MOB?420:560,WORK_MAX=MOB?760:1100,OUT_MAX=MOB?3000:4096;

  let blobUrl=null,coreFn=null;
  function workerUrl(){if(!blobUrl){const src='const P=('+CORE.toString()+')();self.onmessage=e=>{const m=e.data;try{const o=P.paint(m.style,m.full,m.FW,m.FH,m.work,m.WW,m.WH,m.s,m.seed,v=>postMessage({type:"p",v}));postMessage({type:"done",o},[o.buffer]);}catch(err){postMessage({type:"error",message:String(err&&err.message||err)});}};';
    blobUrl=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));}return blobUrl;}
  const natW=i=>i.naturalWidth||i.videoWidth||i.width,natH=i=>i.naturalHeight||i.videoHeight||i.height;
  function grab(src,L){const w=natW(src),h=natH(src),k=Math.min(1,L/Math.max(w,h)),W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k)),c=document.createElement('canvas');c.width=W;c.height=H;
    const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(src,0,0,W,H);return{W,H,d:x.getImageData(0,0,W,H).data};}
  const abortErr=()=>{const e=new Error('aborted');e.name='AbortError';return e;};

  function render(src,{style='oil_painting',strength=.6,size=OUT_MAX,onProgress,signal,seed=7}={}){
    if(!STYLES.some(s=>s.id===style))return Promise.reject(new Error('style'));
    if(signal&&signal.aborted)return Promise.reject(abortErr());
    const t0=performance.now(),F=grab(src,Math.min(size,OUT_MAX)),Wk=grab(src,Math.min(size,WORK_MAX));
    const msg={style,full:F.d,FW:F.W,FH:F.H,work:Wk.d,WW:Wk.W,WH:Wk.H,s:strength,seed};
    const finish=o=>{const c=document.createElement('canvas');c.width=F.W;c.height=F.H;c.getContext('2d').putImageData(new ImageData(o,F.W,F.H),0,0);return{canvas:c,ms:Math.round(performance.now()-t0)};};
    return new Promise((ok,no)=>{let w=null;
      try{w=new Worker(workerUrl());}catch(e){w=null;}
      if(!w){ // גיבוי: בלי Worker — בחוט הראשי (נדיר; דפדפן שחוסם blob workers)
        setTimeout(()=>{try{coreFn=coreFn||CORE();ok(finish(coreFn.paint(style,F.d,F.W,F.H,Wk.d,Wk.W,Wk.H,strength,seed,onProgress)));}catch(e){no(e);}},30);return;}
      const onAbort=()=>{try{w.terminate();}catch(e){}no(abortErr());};
      if(signal)signal.addEventListener('abort',onAbort,{once:true});
      const end=()=>{signal&&signal.removeEventListener('abort',onAbort);try{w.terminate();}catch(e){}};
      w.onmessage=e=>{const d=e.data;if(d.type==='p'){onProgress&&onProgress(d.v);return;}end();d.type==='done'?ok(finish(d.o)):no(new Error(d.message));};
      w.onerror=e=>{end();no(new Error(e.message||'worker'));};
      w.postMessage(msg,[msg.full.buffer,msg.work.buffer]);});}

  window.PaintStyles={STYLES,render,PREVIEW,OUT_MAX,WORK_MAX};
})();
