(function(B){'use strict';B.poste=B.poste||{};
  const NOM='volant-trois-branches-d', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=(x,r,t)=>[x,.15+r*Math.sin(t),r*Math.cos(t)];
  const radial=(x,r,t)=>[x,r*Math.sin(t),r*Math.cos(t)];
  function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque primitive ferme son volume ; orientation par normale analytique.
  function tri(p,a,b,c,na,nb,nc){const f=cross(sub(b,a),sub(c,a));
    if(!na)na=nb=nc=unit(f);else if(dot(f,add(add(na,nb),nc))<0){[b,c]=[c,b];[nb,nc]=[nc,nb];}
    p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  function plat(p,a,b,c,d,n){quad(p,a,b,c,d,n,n,n,n);}
  // Le volant est dans YZ, côté pilote vers -X, posé sur y=0.
  function tore(p,n,m,R,ax,rr,x,phase=0){const P=[],N=[];
    for(let i=0;i<n;i++){const t=i*T/n, points=[],norm=[];
      for(let j=0;j<m;j++){const v=j*T/m+phase, c=Math.cos(v),s=Math.sin(v);
        points.push(polar(x-ax*s,R+rr*c,t));norm.push(unit(radial(-s/ax,c/rr,t)));}
      P.push(points);N.push(norm);}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=(i+1)%n,l=(j+1)%m;
      quad(p,P[i][j],P[k][j],P[k][l],P[i][l],N[i][j],N[k][j],N[k][l],N[i][l]);}}
  // Révolution fermée d'un profil x/r, de -X vers +X, bouchons plans.
  function revolution(p,profil,n,cy=.15,cz=0,phase=0){const P=[],N=[];
    for(let k=0;k<profil.length;k++){const [x,r]=profil[k];const a=profil[Math.max(0,k-1)],b=profil[Math.min(profil.length-1,k+1)];
      const nx=-(b[1]-a[1]),nr=b[0]-a[0];const pts=[],norm=[];
      for(let i=0;i<n;i++){const t=i*T/n+phase;pts.push([x,cy+r*Math.sin(t),cz+r*Math.cos(t)]);norm.push(unit(radial(nx,nr,t)));}P.push(pts);N.push(norm);}
    for(let k=0;k<P.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;
      quad(p,P[k][i],P[k+1][i],P[k+1][j],P[k][j],N[k][i],N[k+1][i],N[k+1][j],N[k][j]);}
    for(let i=0;i<n;i++){const j=(i+1)%n,k=P.length-1;
      tri(p,[profil[0][0],cy,cz],P[0][i],P[0][j],[-1,0,0],[-1,0,0],[-1,0,0]);
      tri(p,[profil[k][0],cy,cz],P[k][i],P[k][j],[1,0,0],[1,0,0],[1,0,0]);}}
  // Découpe traversante : intersection des rayons issus du centre du trou
  // avec le contour convexe de la branche, pas un disque noir rapporté.
  function branche(p,t,n,lo){const h=.050, r=.0072;
    const contour=[[.021,-.021],[.033,-.020],[.122,-.012],[.139,-.010],[.139,.010],[.122,.012],[.033,.020],[.021,.021]];
    const map=(x,u,v)=>[x,.15+u*Math.sin(t)+v*Math.cos(t),u*Math.cos(t)-v*Math.sin(t)];
    const O=[],I=[],D=[];const angles=[];
    for(const [u,v] of contour)angles.push(Math.atan2(v,u-h));
    for(let i=0;i<n;i++)angles.push(i*T/n-Math.PI);
    angles.sort((a,b)=>a-b);const aa=angles.filter((a,i)=>i===0||a-angles[i-1]>1e-8);
    for(const a of aa){const d=[Math.cos(a),Math.sin(a)];let dist=Infinity;
      for(let i=0;i<contour.length;i++){const q=contour[i],s=contour[(i+1)%contour.length],e=[s[0]-q[0],s[1]-q[1]],z=d[0]*e[1]-d[1]*e[0];
        if(Math.abs(z)<1e-10)continue;const u=q[0]-h,v=q[1],k=(u*e[1]-v*e[0])/z,l=(u*d[1]-v*d[0])/z;
        if(k>0&&l>=-1e-8&&l<=1+1e-8)dist=Math.min(dist,k);}
      O.push([h+d[0]*dist,d[1]*dist]);I.push([h+d[0]*r,d[1]*r]);D.push(d);}
    const L=O.length, front=-.008, back=-.0025, bevel=lo?0:.001;
    const loop=(pts,x,offset)=>pts.map(([u,v],i)=>map(x,u+D[i][0]*offset,v+D[i][1]*offset));
    const of=loop(O,front,-bevel),ob=loop(O,back,-bevel),iff=loop(I,front,bevel),ib=loop(I,back,bevel);
    const omf=loop(O,front+bevel,0),omb=loop(O,back-bevel,0),imf=loop(I,front+bevel,0),imb=loop(I,back-bevel,0);
    const f=[-1,0,0],b=[1,0,0];
    for(let i=0;i<L;i++){const j=(i+1)%L;
      plat(p,of[i],of[j],iff[j],iff[i],f);plat(p,ob[i],ib[i],ib[j],ob[j],b);
      const e=sub(omf[j],omf[i]), nn=unit(cross([1,0,0],e));
      const out=dot(nn,sub(omf[i],map(front,h,0)))>0?nn:mul(nn,-1);
      const inward=k=>unit(sub(map(front,h,0),imf[k]));
      const ni=inward(i),nj=inward(j);
      quad(p,omf[i],omb[i],omb[j],omf[j],out,out,out,out);
      quad(p,imf[i],imf[j],imb[j],imb[i],ni,nj,nj,ni);
      if(bevel){const a=unit(add(out,f)),c=unit(add(out,b));
        plat(p,of[i],omf[i],omf[j],of[j],a);plat(p,ob[i],ob[j],omb[j],omb[i],c);
        const fi=unit(add(ni,f)),fj=unit(add(nj,f)),bi=unit(add(ni,b)),bj=unit(add(nj,b));
        quad(p,iff[i],iff[j],imf[j],imf[i],fi,fj,fj,fi);quad(p,ib[i],imb[i],imb[j],ib[j],bi,bi,bj,bj);}}
  }
  // Petit fil de couture ou abrasion en fuseau, avec normales de section.
  function fil(p,a,b,r,n,platir=1){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,1,0])),v=cross(w,u);
    const c=mul(add(a,b),.5),P=[],N=[];for(let i=0;i<n;i++){const t=i*T/n,co=Math.cos(t),si=Math.sin(t);P.push(add(c,add(mul(u,r*co),mul(v,r*si*platir))));N.push(unit(add(mul(u,co),mul(v,si/platir))));}
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(p,a,P[i],P[j],mul(w,-1),N[i],N[j]);tri(p,b,P[j],P[i],w,N[j],N[i]);}}
  function vis(p,n,cy,cz){const P=[],N=[];const rings=[[-.0148,.0024],[-.0167,.0024],[-.0171,.0019],[-.0171,.00085],[-.0158,.00085]];
    for(let k=0;k<rings.length;k++){const [x,r]=rings[k],pts=[],norm=[];for(let i=0;i<n;i++){const t=i*T/n;pts.push([x,cy+r*Math.sin(t),cz+r*Math.cos(t)]);norm.push(radial(0,k===4?-1:1,t));}P.push(pts);N.push(norm);}
    for(let i=0;i<n;i++){const j=(i+1)%n,f=[-1,0,0],b=[1,0,0];
      quad(p,P[0][i],P[0][j],P[1][j],P[1][i],N[0][i],N[0][j],N[1][j],N[1][i]);
      quad(p,P[1][i],P[1][j],P[2][j],P[2][i],unit(add(N[1][i],f)),unit(add(N[1][j],f)),unit(add(N[2][j],f)),unit(add(N[2][i],f)));
      plat(p,P[2][i],P[2][j],P[3][j],P[3][i],f);
      quad(p,P[3][i],P[3][j],P[4][j],P[4][i],N[4][i],N[4][j],N[4][j],N[4][i]);
      tri(p,[rings[4][0],cy,cz],P[4][i],P[4][j],f,f,f);
      tri(p,[rings[0][0],cy,cz],P[0][i],P[0][j],b,b,b);}}
  B.poste[NOM]={placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.15,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},lo=o.niveau===1, hasard=rng(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const cuir=piece('jante-cuir',28,[.026,.022,.018]);
    tore(cuir,lo?28:96,lo?6:12,.137,.0125,.013,0);
    const alu=piece('branches-ajourees',1.125,[.37,.34,.30]);
    for(const a of [0,Math.PI,-Math.PI/2])branche(alu,a,lo?4:16,lo);
    const flange=piece('flasque',1.125,[.22,.19,.16]);
    revolution(flange,lo?[[-.015,.031],[-.010,.034],[.009,.030]]:[[-.015,.030],[-.014,.033],[-.010,.034],[.002,.034],[.009,.030]],lo?12:36);
    const moyeu=piece('moyeu-bombe',1.125,[.29,.25,.21]);
    revolution(moyeu,lo?[[-.027,.007],[-.023,.022],[-.012,.024]]:[[-.0282,.0012],[-.0277,.010],[-.0255,.019],[-.022,.023],[-.017,.024],[-.012,.023]],lo?12:36);
    const fix=piece('six-vis',1.25,[.21,.19,.17]);
    for(let i=0;i<6;i++){const a=i*T/6+Math.PI/2,cy=.15+.0275*Math.sin(a),cz=.0275*Math.cos(a);
      if(lo)revolution(fix,[[-.017,.002],[-.0148,.0024]],4,cy,cz);else vis(fix,8,cy,cz);}
    if(!lo){const seam=piece('couture-interieure',28,[.018,.015,.013]);
      tore(seam,64,4,.12515,.00048,.00048,-.0052);
      const filPiece=piece('points-de-couture',29.125,[.072,.061,.048]);
      const peau=(a,v)=>polar(-.01315*Math.sin(v),.137+.01365*Math.cos(v),a);
      for(let i=0;i<52;i++){const a=i*T/52+(hasard()-.5)*.006;fil(filPiece,peau(a-.009,2.38),peau(a+.009,2.95),.00034,4);}
      const trace=piece('patine-cuir',28,[.038,.033,.027]);
      for(let i=0;i<24;i++){const a=(i%2?Math.PI:0)+(hasard()-.5)*1.0,v=.65+hasard()*1.5,len=.005+hasard()*.013;
        const pa=t=>polar(-.01285*Math.sin(v),.137+.01332*Math.cos(v),t);fil(trace,pa(a-len),pa(a+len),.00018+hasard()*.00016,4,.45);}
      const rayures=piece('rayures-alu',1.125,[.405,.365,.317]);
      for(let i=0;i<8;i++){const t=[0,Math.PI,-Math.PI/2][i%3],u=.068+hasard()*.035,v=(hasard()-.5)*.014;
        const point=s=>[-.00805,.15+(u+s)*Math.sin(t)+v*Math.cos(t),(u+s)*Math.cos(t)-v*Math.sin(t)];
        fil(rayures,point(-.0025),point(.0025),.00011,4,.35);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
