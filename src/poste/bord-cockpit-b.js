(function(B){'use strict';B.poste=B.poste||{};
  // Lèvre emboutie d'une monoplace : mètres, x avant, y haut, z droite.
  const NOM='bord-cockpit-b', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
    function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 408;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les indices décrivent des volumes fermés. Lissage angulaire local ; un
  // pli aigu ne doit jamais donner une normale tournée vers le dessous.
  function mesh(piece,p,f){
    const n=p.map(()=>[]);
    const fn=f.map(t=>{const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);n[k].push([d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);}return d;});
    f.forEach((t,i)=>{const d=fn[i];piece.tri.push([...t.map(k=>p[k]),...t.map(k=>unit(n[k].reduce((sum,[v,w])=>dot(d,v)>.58?add(sum,mul(v,w)):sum,[0,0,0])))]);});
  }
  // Section CCW dans le plan (écart radial, hauteur). Les lèvres sont de
  // vrais volumes et non une surface à deux faces ; la gorge reste ouverte.
  function sweep(piece,N,profil,point){
    const m=profil.length,p=[],f=[];
    for(let i=0;i<N;i++)for(const [u,h] of profil)p.push(point(i*TAU/N,u,h));
    for(let i=0;i<N;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=((i+1)%N)*m+j,c=((i+1)%N)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,d,c],[a,c,b]);
    }mesh(piece,p,f);
  }
  // Rivets à tête quasi noyée : assise sous la laque, chanfrein fin, face
  // supérieure légèrement bombée (aucune fente ni symbole).
  function rivet(piece,p,n,r,angle,loin){
    const e=unit(cross(n,[0,0,1])),v=cross(n,e),N=loin?4:10;
    const sections=loin?[[1,-.00065],[.78,.00060]]:[[.93,-.00070],[1,.00004],[.76,.00071]];
    const pts=[],f=[];
    for(const [rad,h] of sections)for(let k=0;k<N;k++){
      const a=angle+k*TAU/N;pts.push(add(p,add(mul(n,h),add(mul(e,r*rad*Math.cos(a)),mul(v,r*rad*Math.sin(a))))));
    }
    for(let j=0;j<sections.length-1;j++)for(let k=0;k<N;k++){
      const a=j*N+k,b=j*N+(k+1)%N,c=b+N,d=a+N;f.push([a,b,c],[a,c,d]);
    }
    const off=(sections.length-1)*N;
    for(let k=1;k<N-1;k++)f.push([0,k+1,k],[off,off+k,off+k+1]);
    mesh(piece,pts,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.59,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=alea(g),N=loin?16:72;
    const a=.425+.010*(r()-.5),b=.273+.008*(r()-.5),phase=TAU*r(),phase2=TAU*r();
    // Faible dissymétrie de l'embouti : avant plus étroit, déport et ondulations
    // longues, sans bruit par sommet ni répétition miroir droite/gauche.
    function contour(t){const c=Math.cos(t),s=Math.sin(t),w=1+.010*Math.sin(3*t+phase)+.006*Math.cos(5*t+phase2);
      return [a*c*w+.009*s,.0,b*s*(1-.21*c)*w+.004*c];}
    function point(t,u,h){const p=contour(t),d=sub(contour(t+.0001),contour(t-.0001)),n=unit([d[2],0,-d[0]]);
      const rise=.020*Math.cos(t)+.006*Math.sin(t+.3)+.0023*Math.sin(3*t+phase2);
      return [p[0]+u*n[0],.69*h+rise*Math.min(1,h/.065),p[2]+u*n[2]];}
    const pieces=[];
    function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
    const shell=piece('coque',16,[.42,.022,.016]),cream=piece('bande-creme',16,[.72,.62,.50]),roll=piece('bord-roule',16,[.39,.019,.014]),fix=piece('rivets',1.125,[.37,.33,.28]);
    const ext=loin?[[.052,.065],[.125,0],[.122,.069],[.052,.105]]:[[.052,.065],[.116,0],[.125,0],[.121,.049],[.107,.078],[.079,.097],[.052,.105]];
    const stripe=[[.012,.065],[.052,.065],[.052,.105],[.012,.112]];
    const inner=loin?[[-.021,.065],[.012,.065],[.012,.112],[-.013,.126]]:[[-.021,.065],[.012,.065],[.012,.112],[.007,.124],[-.003,.129],[-.014,.125],[-.022,.115],[-.023,.095],[-.022,.076]];
    sweep(shell,N,ext,point);sweep(cream,N,stripe,point);sweep(roll,N,inner,point);
    // Position sur les triangles réels de la bande, pas sur l'ellipse idéale :
    // aucun rivet ne flotte au milieu d'une corde, même au LOD distant.
    for(let i=0;i<24;i++){
      const t=(i+.38+.20*(r()-.5))*TAU/24,idx=Math.floor(t*N/TAU),s=t*N/TAU-idx;
      const u=.42+.10*(r()-.5),t0=idx*TAU/N,t1=((idx+1)%N)*TAU/N;
      const A=point(t0,.052,.105),D=point(t0,.012,.112),C=point(t1,.012,.112),F=point(t1,.052,.105);
      const p=u>=s?add(A,add(mul(sub(D,A),u-s),mul(sub(C,A),s))):add(A,add(mul(sub(C,A),u),mul(sub(F,A),s-u)));
      const n=unit(u>=s?cross(sub(D,A),sub(C,A)):cross(sub(C,A),sub(F,A)));
      rivet(fix,p,n,.0037+.0005*r(),TAU*r(),loin);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
