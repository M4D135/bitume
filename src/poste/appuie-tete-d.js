(function(B){'use strict';B.poste=B.poste||{};
  // Appuie-tête du cockpit. +x vers le pilote, y=0 aux pieds des deux tiges.
  const NOM='appuie-tete-d', TAU=2*Math.PI;
  const palette={coque:[7.375,[.018,.019,.020]],cuir:[28,[.026,.025,.024]],
    fil:[29.125,[.064,.058,.050]],jonc:[28,[.022,.021,.020]],
    tiges:[1.125,[.115,.113,.108]],bagues:[7,[.022,.023,.023]],
    vis:[1.125,[.20,.19,.17]],poussiere:[7,[.074,.061,.045]],
    eclats:[7,[.091,.084,.073]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return 581;let s=2166136261;
    for(let i=0;i<v.length;i++)s=Math.imul(s^v.charCodeAt(i),16777619);return s>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);
    t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, avec repli local aux plis francs.
  function mesh(p,V,F){const N=V.map(()=>[0,0,0]), directions=[];
    for(const f of F){const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));directions.push(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(V[f[(j+1)%3]],V[i]),b=sub(V[f[(j+2)%3]],V[i]);
        N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const ns=N.map(n=>Math.hypot(...n)>1e-12?unit(n):[1,0,0]);
    F.forEach((f,i)=>p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(ns[j],directions[i])>1e-6?ns[j]:directions[i])]));}
  // Section rectangulaire à coins arrondis, sans arête pincée.
  function section(u,v,h,w,r){let y=u*h,z=v*w;
    const a=Math.max(0,Math.abs(y)-h+r)/r,b=Math.max(0,Math.abs(z)-w+r)/r;
    if(a>0&&b>0){y=Math.sign(y)*(h-r+r*a*Math.sqrt(1-b*b/2));
      z=Math.sign(z)*(w-r+r*b*Math.sqrt(1-a*a/2));}return [y,z];}
  function contour(n,m){const q=[];for(let i=0;i<n;i++)q.push([i,0]);
    for(let j=0;j<m;j++)q.push([n,j]);for(let i=n;i>0;i--)q.push([i,m]);
    for(let j=m;j>0;j--)q.push([0,j]);return q;}
  function loft(p,rings,reverse=false){const n=rings[0].length,V=rings.flat(),F=[];
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j;
      F.push([a,b,b+n],[a,b+n,a+n]);}
    for(const k of [0,rings.length-1]){const c=V.length;V.push(mul(rings[k].reduce(add,[0,0,0]),1/n));
      for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;F.push(k?[c,a,b]:[c,b,a]);}}
    mesh(p,V,reverse?F.map(([a,b,c])=>[a,c,b]):F);}
  // Tube fermé, repère longitudinal continu autour du chemin (les fils sont courts).
  function tube(p,path,r,sides,closed=false){const V=[],F=[],L=path.length;
    for(let k=0;k<L;k++){const a=path[closed?(k+L-1)%L:Math.max(0,k-1)],b=path[closed?(k+1)%L:Math.min(L-1,k+1)];
      const t=unit(sub(b,a)),u=unit(cross(Math.abs(t[0])<.9?[1,0,0]:[0,1,0],t)),v=cross(t,u);
      for(let i=0;i<sides;i++){const ang=TAU*i/sides;V.push(add(path[k],add(mul(u,r*Math.cos(ang)),mul(v,r*Math.sin(ang)))));}}
    for(let k=0;k<(closed?L:L-1);k++)for(let i=0;i<sides;i++){const a=k*sides+i,b=k*sides+(i+1)%sides,c=((k+1)%L)*sides+(i+1)%sides,d=((k+1)%L)*sides+i;F.push([a,b,c],[a,c,d]);}
    if(!closed)for(const k of [0,L-1]){const c=V.length;V.push(path[k]);for(let i=0;i<sides;i++){const a=k*sides+i,b=k*sides+(i+1)%sides;F.push(k?[c,a,b]:[c,b,a]);}}
    mesh(p,V,F);}
  function cyl(p,a,b,r,n){tube(p,[a,b],r,n);}
  const placement={recul:[0,0],pas:.40,souplesse:0,rayon:.19,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const P=[], map=Object.create(null),piece=k=>{if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};P.push(map[k]);}return map[k];};
    const Y=.151, H=.093,W=.145, offset=(r()-.5)*.003, phase=r()*TAU;
    // Coque rigide à épaulement légèrement rentré, non symétrique en profondeur.
    const cq=contour(loin?3:8,loin?3:7),cn=loin?3:8,cm=loin?3:7;
    const anneaux=(loin?[[-.060,.91],[.012,1], [.026,.94]]:[[-.065,.86],[-.059,.96],[-.035,1],[.012,1],[.026,.93]]).map(([x,s])=>cq.map(([i,j])=>{
      const [y,z]=section(2*i/cn-1,2*j/cm-1,.105*s,.159*s,.033*s);return [x-.010*y/.105,Y+y,z];}));
    loft(piece('coque'),anneaux);
    // Sellerie : maillage continu, capitons en losanges et creux de couture.
    const n=loin?6:14,m=loin?4:20,V=[],F=[],idx=(i,j)=>i*(m+1)+j;
    function face(u,v){const [y,z]=section(u,v,H,W,.029),bord=Math.max(0,(1-u*u)*(1-v*v));
      const d1=Math.min(Math.abs(v+.68*u-.53),Math.abs(v+.68*u+.53));
      const d2=Math.min(Math.abs(v-.68*u-.53),Math.abs(v-.68*u+.53));
      const creux=(loin?.004:.0125)*Math.exp(-Math.min(d1*d1,d2*d2)/.025)*Math.pow(bord,.3);
      const tasse=.0025*Math.sin(5*u+phase)*Math.cos(6*v+phase)*bord;
      return [.030+.037*Math.pow(bord,.55)-creux+tasse-.009*y/H,Y+y,z+offset];}
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)V.push(face(2*i/n-1,2*j/m-1));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=idx(i,j),b=idx(i+1,j),c=idx(i+1,j+1),d=idx(i,j+1);F.push([a,b,c],[a,c,d]);}
    const C=contour(n,m),L=C.length,off=V.length;
    C.forEach(([i,j])=>{const [x,y,z]=V[idx(i,j)];V.push([.010-.009*(y-Y)/H,Y+(y-Y)*.98,offset+(z-offset)*.98]);});
    for(let k=0;k<L;k++){const l=(k+1)%L,a=idx(...C[k]),b=idx(...C[l]);F.push([b,a,off+k],[b,off+k,off+l]);}
    const center=V.length;V.push([.010,Y,offset]);for(let k=0;k<L;k++)F.push([center,off+(k+1)%L,off+k]);
    mesh(piece('cuir'),V,F);
    // Reprojection sur les triangles réels : aucun fil ne flotte au-dessus des capitons.
    function surface(u,v){const I=(u+1)*n/2,J=(v+1)*m/2,i=Math.min(n-1,Math.floor(I)),j=Math.min(m-1,Math.floor(J)),a=I-i,b=J-j;
      const A=V[idx(i,j)],B=V[idx(i+1,j)],D=V[idx(i,j+1)],C=V[idx(i+1,j+1)];
      return a>=b?add(add(mul(A,1-a),mul(B,a-b)),mul(C,b)):add(add(mul(A,1-b),mul(D,b-a)),mul(C,a));}
    // Quatre lignes de couture croisées, fils fins et irrégularité de tension.
    for(const signe of [-1,1])for(const cote of [-1,1]){
      const a=signe*.68,b=cote*.53,lo=Math.max(-.94,(a>0?b-.94:.94+b)/a),hi=Math.min(.94,(a>0?b+.94:b-.94)/a);
      const count=loin?3:17,path=[];
      for(let k=0;k<=count;k++){const u=lo+(hi-lo)*k/count,v=b-a*u;const q=surface(u,v);q[0]+=(loin?.0017:.00145)+.00013*Math.sin(k*2.7+phase);path.push(q);}
      tube(piece('fil'),path,loin?.00085:.00072,loin?3:4);}
    if(!loin){const bord=C.filter((_,k)=>k%2===0).map(([i,j])=>{const p=V[idx(i,j)].slice();p[0]+=.0013;return p;});tube(piece('jonc'),bord,.0020,4,true);}
    // Deux tiges avec bagues d'appui, jeu visible sous la coque.
    for(const s of [-1,1]){const z=s*.095,xx=-.027+(r()-.5)*.002;
      cyl(piece('tiges'),[xx,0,z],[xx,.064,z],.0078,loin?5:12);
      if(!loin){cyl(piece('bagues'),[xx,.041,z],[xx,.068,z],.0116,10);
        cyl(piece('vis'),[-.071,.088,z],[-.058,.088,z],.006,8);
        cyl(piece('bagues'),[-.0713,.088,z-.0038],[-.0713,.088,z+.0038],.00065,4);}}
    if(!loin){
      // Petites facettes de poussière et abrasions, seulement sur les épaules.
      // Ellipsoïdes minuscules fermés, noyés dans le matériau (pas de décalques).
      for(let k=0;k<9;k++){const u=-.87+.20*r(),v=(r()-.5)*1.58,q=surface(u,v);q[0]-=.00018;
        cyl(piece('poussiere'),q,add(q,[.00045,.0004*(r()-.5),0]),.0006+.00055*r(),4);}
      for(let k=0;k<4;k++){const s=k%2?1:-1,z=s*(.137+.007*r()),y=Y-.047+.092*r();
        cyl(piece('eclats'),[-.062,y,z],[-.060,y+.0011,z+.0005],.00075,4);}
    }
    return P;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
