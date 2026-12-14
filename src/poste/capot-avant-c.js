(function(B){'use strict';B.poste=B.poste||{};
  const NOM='capot-avant-c', PI=Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={rouge:[16,[.42,.022,.016]],creme:[16,[.72,.62,.50]],joint:[7,[.018,.013,.011]],
    rondelles:[7.25,[.048,.043,.039]],alu:[1.125,[.38,.35,.30]],tetes:[1.25,[.52,.47,.40]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Couronne de monoplace : la largeur et la flèche diminuent vers le nez.
  // Le galbe longitudinal est indépendant du galbe transversal.
  function peau(x,t){const u=(x+.55)/1.1,a=t*1.24;
    const w=.386-.282*(.50*u+.50*u*u);
    const base=.079*(1-u)+.0055, fleche=.165*(1-u)+.061+.108*Math.sin(PI*u);
    return [x-.043*Math.pow(u,6)*t*t,base+fleche*(Math.cos(a)-Math.cos(1.24))+.015*(1-u),w*Math.sin(a)/Math.sin(1.24)];}
  function maillage(P,F,piece){const N=P.map(()=>[0,0,0]);const FN=[];
    for(const f of F){const [i,j,k]=f, n=unit(cross(sub(P[j],P[i]),sub(P[k],P[i])));FN.push(n);
      for(let q=0;q<3;q++){const id=f[q],a=sub(P[f[(q+1)%3]],P[id]),b=sub(P[f[(q+2)%3]],P[id]);
        N[id]=add(N[id],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const normals=N.map(unit);
    F.forEach((f,i)=>{const n=FN[i],ns=f.slice(0,3).map(j=>dot(n,normals[j])>1e-5?normals[j]:n);
      piece(f[3]).tri.push([P[f[0]],P[f[1]],P[f[2]],...ns]);});}
  // Tôle à épaisseur constante, flancs et deux chants véritablement arrondis.
  // La peinture ne change que le matériau des faces, pas leurs sommets/normales.
  function panneau(piece,x0,x1,n,m,loin,teinte,profondeur=0){
    const P=[],F=[],idx=(i,j)=>i*(m+1)+j, S=(n+1)*(m+1), ep=.006;
    const r=Math.min(.0022,(x1-x0)*.20), st=.009;
    const abscisses=Array.from({length:n+1},(_,i)=>x0+(x1-x0)*i/n);
    // Les deux rangées de fixations tombent sur des sommets aux deux LOD.
    if(x0===-.55){abscisses[loin?1:4]=-.425;abscisses[loin?n-1:n-2]=.075;}
    const xs=i=>abscisses[i], bordure=loin?1:3;
    const ts=j=>j<bordure?-1+.30*j/bordure:j>m-bordure?1-.30*(m-j)/bordure:-.70+1.40*(j-bordure)/(m-2*bordure);
    for(let k=0;k<2;k++)for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const x=xs(i)+(i===0?r:i===n?-r:0),t=ts(j)+(j===0?st:j===m?-st:0);
      const p=peau(x,t);p[1]-=profondeur+k*ep;P.push(p);}
    const quad=(a,b,c,d,col)=>F.push([a,b,c,col],[a,c,d,col]);
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=idx(i,j),b=idx(i+1,j),c=idx(i+1,j+1),d=idx(i,j+1),col=teinte((ts(j)+ts(j+1))/2);
      quad(a,d,c,b,col);quad(a+S,b+S,c+S,d+S,col);}
    const bord=[];for(let j=0;j<m;j++)bord.push([0,j]);for(let i=0;i<n;i++)bord.push([i,m]);
    for(let j=m;j>0;j--)bord.push([n,j]);for(let i=n;i>0;i--)bord.push([i,0]);
    const R=[bord.map(([i,j])=>idx(i,j))];
    for(const z of loin?[.5]:[.24,.76]){R.push(bord.map(([i,j])=>{const p=peau(xs(i),ts(j));p[1]-=profondeur+ep*z;P.push(p);return P.length-1;}));}
    R.push(bord.map(([i,j])=>idx(i,j)+S));
    for(let k=0;k<R.length-1;k++)for(let j=0;j<bord.length;j++){
      const l=(j+1)%bord.length,col=teinte((ts(bord[j][1])+ts(bord[l][1]))/2);
      quad(R[k][l],R[k][j],R[k+1][j],R[k+1][l],col);}
    maillage(P,F,piece);
  }
  // Repère tangent à la carrosserie : aucune attache verticale artificielle.
  function repere(x,t){const p=peau(x,t),dx=sub(peau(x+.0001,t),peau(x-.0001,t)),dt=sub(peau(x,t+.0001),peau(x,t-.0001));
    const u=unit(dx),n=unit(cross(dt,dx)),v=cross(u,n);
    return (a,b,h)=>add(p,add(add(mul(u,a),mul(v,b)),mul(n,h)));}
  // Disque chanfreiné, dessous et dessus fermés. Repère u,n,v direct.
  function disque(piece,map,col,r,sy,h0,h1,cotes){const P=[],F=[];
    const anneaux=cotes===5?[[1,h0],[.88,h1]]:[[.87,h0],[1,h0+(h1-h0)*.24],[.89,h1]],dernier=(anneaux.length-1)*cotes;
    for(const [s,h] of anneaux)for(let i=0;i<cotes;i++){const a=i*2*PI/cotes;P.push(map(r*s*Math.cos(a),r*s*sy*Math.sin(a),h));}
    const b=P.push(map(0,0,h0))-1,t=P.push(map(0,0,h1))-1;
    for(let i=0;i<cotes;i++){const j=(i+1)%cotes;
      F.push([b,i,j,col],[t,dernier+j,dernier+i,col]);
      for(let k=0;k<anneaux.length-1;k++){const a=k*cotes+i,d=k*cotes+j,c=d+cotes,e=a+cotes;F.push([a,e,c,col],[a,c,d,col]);}}
    maillage(P,F,piece);}
  // Deux demi-têtes séparées par une vraie fente; le fond reste la collerette.
  function demi(piece,map,signe,loin){const r=.0092,fente=.00125,ang=Math.asin(fente/r),cotes=loin?2:7;
    const contour=[];for(let i=0;i<=cotes;i++){const a=ang+(PI-2*ang)*i/cotes;contour.push([r*Math.cos(a),signe*r*Math.sin(a)]);}
    if(signe<0)contour.reverse(); // ordre trigonométrique dans le plan u,v
    const P=[],F=[],m=contour.length, cy=signe*.0042;
    for(const [s,h] of [[1,.0026],[.86,.0043]])for(const [a,b] of contour)P.push(map(a*s,cy+(b-cy)*s,h));
    const b=P.push(map(0,cy,.0026))-1,t=P.push(map(0,cy,.0043))-1;
    for(let i=0;i<m;i++){const j=(i+1)%m;F.push([b,i,j,'tetes'],[t,m+j,m+i,'tetes'],[i,m+i,m+j,'tetes'],[i,m+j,j,'tetes']);}
    maillage(P,F,piece);}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.69,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[],par=Object.create(null);
    const piece=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    const m=loin?8:20,jonction=.13,jeu=.0018;
    panneau(piece,-.55,jonction-jeu,loin?4:22,m,loin,t=>Math.abs(t)>.70?'creme':'rouge');
    panneau(piece,jonction+jeu,.55,loin?3:14,m,loin,()=> 'creme');
    // Bande sombre sous le jeu de montage, jamais une ligne plaquée au dessus.
    panneau(piece,jonction-.009,jonction+.009,1,m,loin,()=> 'joint',.0048);
    for(let i=0;i<4;i++){const x=i<2?-.425:.075,t=i%2===0?-.70:.70;
      const phase=((Math.imul(g^(i+1),0x9e3779b1)>>>0)/4294967296-.5)*.8;
      const base=repere(x,t), map=(a,b,h)=>base(a*Math.cos(phase)-b*Math.sin(phase),a*Math.sin(phase)+b*Math.cos(phase),h);
      disque(piece,map,'rondelles',.013,1.08,-.0012,.0012,loin?5:12);
      disque(piece,map,'alu',.0108,1,.0008,.0028,loin?5:12);
      demi(piece,map,1,loin);demi(piece,map,-1,loin);
    }
    const points=new Set();let sol=Infinity;
    for(const p of pieces)for(const tri of p.tri)for(let i=0;i<3;i++){points.add(tri[i]);sol=Math.min(sol,tri[i][1]);}
    for(const p of points)p[1]-=sol;
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
