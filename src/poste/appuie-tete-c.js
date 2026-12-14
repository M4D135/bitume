(function(B){'use strict';
  B.poste=B.poste||{};
  // Appuie-tete de monoplace : face pilote +x, largeur z, ancrages y=0.
  const NOM='appuie-tete-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 488;
  }
  function mesh(p,pts,faces){
    // Normales ponderees par angle, sur chaque composante fermee.
    const ns=pts.map(()=>[0,0,0]);
    const dirs=faces.map(f=>{
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      f.forEach((i,j)=>{const a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));});
      return n;
    });
    const smooth=ns.map(unit);
    faces.forEach((f,i)=>{const n=dirs[i];p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],n)>1e-5?smooth[j]:n)]);});
  }
  // Anneaux de contour dans l'ordre bas, droite, haut, gauche.
  function bord(U,V){return [...U.slice(0,-1).map(u=>[u,V[0]]),...V.slice(0,-1).map(v=>[U[U.length-1],v]),...U.slice(1).reverse().map(u=>[u,V[V.length-1]]),...V.slice(1).reverse().map(v=>[U[0],v])];}
  function relier(f,a,b,n){for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a[i],a[j],b[j]],[a[i],b[j],b[i]]);}}
  function cap(p,f,r,centre,avant){const k=p.push(centre)-1;for(let i=0;i<r.length;i++){const j=(i+1)%r.length;f.push(avant?[r[j],r[i],k]:[r[i],r[j],k]);}}
  function anneau(p,uv,fn){return uv.map(([u,v])=>p.push(fn(u,v))-1);}
  function cote(u,v,w,h,cy,s,x){
    // Arrondi progressif des coins et leger retrecissement vers le sommet.
    return [x,cy+h*v*(1-.095*Math.pow(Math.abs(u),6))*s,
      w*u*(1-.095*Math.pow(Math.abs(v),6))*(1-.055*v)*s];
  }
  function tube(piece,path,r,k){
    const pts=[],f=[],rings=[],n=path.length;
    for(let i=0;i<n;i++){
      const t=unit(sub(path[(i+1)%n],path[(i+n-1)%n])),u=[1,0,0],v=unit(cross(t,u));
      rings.push(Array.from({length:k},(_,j)=>{const a=j*TAU/k;return pts.push(add(path[i],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))))-1;}));
    }
    for(let i=0;i<n;i++)relier(f,rings[i],rings[(i+1)%n],k);
    mesh(piece,pts,f);
  }
  function fixation(piece,x,z,profil,n){
    // Profil du bas vers le haut, anneau direct vu depuis +y.
    const pts=[],f=[],rings=profil.map(([y,r])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n;return pts.push([x+r*Math.cos(a),y,z-r*Math.sin(a)])-1;
    }));
    for(let i=0;i<rings.length-1;i++)relier(f,rings[i],rings[i+1],n);
    cap(pts,f,rings[0],[x,profil[0][0],z],true);
    cap(pts,f,rings[rings.length-1],[x,profil[profil.length-1][0],z],false);
    mesh(piece,pts,f);
  }
  function point(piece,c,along){
    // Fil bombé, légèrement noyé dans le cuir ; volume fermé à six sommets.
    const d=unit(along),t=unit(cross([1,0,0],d));
    const p=[add(c,mul(d,.0039)),add(c,mul(d,-.0039)),add(c,[.0014,0,0]),add(c,mul(t,.00085)),add(c,[-.00065,0,0]),add(c,mul(t,-.00085))];
    const f=[];
    for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;for(const a of [[0,j,k],[1,k,j]]){if(dot(cross(sub(p[a[1]],p[a[0]]),sub(p[a[2]],p[a[0]])),sub(p[a[0]],c))<0)[a[1],a[2]]=[a[2],a[1]];f.push(a);}}
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.34,souplesse:0,rayon:.17,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    let g=seed(o.graine);g=Math.imul(g^(g>>>16),0x45d9f3b);g=Math.imul(g^(g>>>16),0x45d9f3b);
    const phase=((g^(g>>>16))>>>0)/4294967296*TAU;
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const coque=piece('coque',7.375,[.018,.019,.021]);
    const cuir=piece('cuir-matelasse',28,[.026,.025,.024]);
    const fil=piece('surpiqures',29.125,[.055,.052,.049]);
    const ferrure=piece('fixations',1.125,[.17,.16,.15]);
    const socle=piece('platines',7,[.027,.029,.031]);
    const U=loin?[-1,-.5,0,.5,1]:[-1,-.92,-.75,-.5,-.25,-.08,-.035,0,.035,.08,.25,.5,.75,.92,1];
    const V=loin?[-1,-2/3,-1/3,0,1/3,2/3,1]:[-1,-.91,-.76,-.55,-.39,-1/3,-.275,-.15,0,.15,.275,1/3,.39,.55,.76,.91,1];
    // Surface matelassée : six panneaux gonflés, vallées à la couture,
    // compression périphérique et petites irrégularités du cuir véritable.
    const face=(u,v)=>{
      const ru=Math.abs(u),rv=clamp((v+1)*1.5,0,3),tv=rv-Math.floor(rv);
      const bu=Math.pow(Math.max(0,Math.sin(Math.PI*ru)),.7),bv=Math.pow(Math.max(0,Math.sin(Math.PI*tv)),.7);
      const edge=clamp(Math.min((1-ru)*4.5,(1-Math.abs(v))*4.5),0,1);
      const x=.034+.015*edge+.014*bu*bv-edge*.0022*Math.max(Math.exp(-Math.pow(u/.045,2)),Math.exp(-Math.pow((Math.abs(v)-1/3)/.045,2)))+edge*.0011*Math.sin(13*u+5*v+phase)*Math.sin(7*v-3*u);
      return cote(u,v,.133,.112,.173,1,x);
    };
    let p=[],f=[],r=[];
    // Coque injectée : talon arrière fermé, épaulement légèrement biseauté.
    const n=loin?3:12, t=Array.from({length:n+1},(_,i)=>-1+2*i/n), contour=bord(t,t);
    r.push(anneau(p,contour,(u,v)=>cote(u,v,.145,.123,.167,.95,.018)));
    r.push(anneau(p,contour,(u,v)=>cote(u,v,.145,.123,.167,1,-.024)));
    if(!loin)r.push(anneau(p,contour,(u,v)=>cote(u,v,.145,.123,.167,.97,-.042)));
    r.push(anneau(p,contour,(u,v)=>cote(u,v,.145,.123,.167,.84,-.056)));
    for(let i=0;i<r.length-1;i++)relier(f,r[i],r[i+1],contour.length);
    cap(p,f,r[0],[.018,.167,0],true);cap(p,f,r[r.length-1],[-.063,.167,0],false);mesh(coque,p,f);
    // Grille frontale puis volume du cuir, épaisseur visible en trois quarts.
    p=[];f=[];const m=U.length,h=V.length;
    for(const v of V)for(const u of U)p.push(face(u,v));
    for(let j=0;j<h-1;j++)for(let i=0;i<m-1;i++){
      const a=j*m+i,b=a+1,c=a+m,d=c+1;f.push([a,c,b],[b,c,d]);
    }
    const bordIndices=[];
    for(let i=0;i<m-1;i++)bordIndices.push(i);
    for(let j=0;j<h-1;j++)bordIndices.push(j*m+m-1);
    for(let i=m-1;i>0;i--)bordIndices.push((h-1)*m+i);
    for(let j=h-1;j>0;j--)bordIndices.push(j*m);
    const uv=bord(U,V);let front=bordIndices;
    if(!loin){const milieu=anneau(p,uv,(u,v)=>cote(u,v,.133,.112,.173,1.025,.023));relier(f,front,milieu,uv.length);front=milieu;}
    const dos=anneau(p,uv,(u,v)=>cote(u,v,.133,.112,.173,.95,.009));relier(f,front,dos,uv.length);
    cap(p,f,dos,[.008,.173,0],false);mesh(cuir,p,f);
    // Bourrelet périphérique indépendant, petit rayon réel, pas une texture.
    if(!loin){const passepoil=piece('passepoil',28,[.018,.017,.016]);
      const s=Array.from({length:10},(_,i)=>-1+2*i/9);
      tube(passepoil,bord(s,s).map(([u,v])=>cote(u,v,.133,.112,.173,1.019,.029)),.0022,5);
    }
    // Surpiqûres doubles à cheval sur les vallées, avec décalage d'un demi-point.
    function surface(u,v){
      const i=Math.max(0,U.findIndex((x,j)=>j>0&&x>=u)-1),j=Math.max(0,V.findIndex((x,k)=>k>0&&x>=v)-1);
      const a=(u-U[i])/(U[i+1]-U[i]),b=(v-V[j])/(V[j+1]-V[j]);
      const A=face(U[i],V[j]),B=face(U[i+1],V[j]),C=face(U[i],V[j+1]),D=face(U[i+1],V[j+1]);
      return a+b<=1?add(add(mul(A,1-a-b),mul(B,a)),mul(C,b)):add(add(mul(D,a+b-1),mul(B,1-b)),mul(C,1-a));
    }
    function piquer(u,v,vertical){const c=surface(u,v);c[0]+=.00065;const a=vertical?surface(u,v-.012):surface(u-.012,v),b=vertical?surface(u,v+.012):surface(u+.012,v);point(fil,c,sub(b,a));}
    if(loin){for(const v of [-1/3,1/3])for(const u of [-.47,.47])piquer(u,v,false);for(const v of [-.64,.64])piquer(0,v,true);}
    else{
      for(const v of [-1/3,1/3])for(const signe of [-1,1])for(let i=0;i<10;i++)piquer(-.85+i*.18+(signe>0?.037:0),v+signe*.043,false);
      for(const signe of [-1,1])for(let i=0;i<10;i++){const v=-.86+i*.18+(signe>0?.034:0);if(Math.abs(Math.abs(v)-1/3)>.07)piquer(signe*.043,v,true);}
    }
    for(const z of [-.087,.087]){
      fixation(socle,-.022,z,loin?[[0,.013],[.012,.013]]:[[0,.012],[.002,.015],[.010,.015],[.013,.011]],loin?5:10);
      fixation(ferrure,-.022,z,loin?[[.010,.007],[.067,.007]]:[[.010,.010],[.015,.010],[.018,.0065],[.067,.0065]],loin?5:10);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
