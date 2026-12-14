(function(B){'use strict';B.poste=B.poste||{};
  // Panneau cylindrique : largeur projetée en z, hauteur en y, convexe vers +x.
  const NOM='vitrage-courbe', R=.4, H=.15, T=.006, IOR=1.52;
  const COIN=.011, BISEAU=.0008, JOINT=.00165, RA=.00055;
  const S=R*Math.asin(.125/(R+T/2-RA));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return n?a.map(v=>v/n):[1,0,0];};
  function point(s,y,r){const a=s/R;return [r*Math.cos(a)-R,y,r*Math.sin(a)];}
  // Normale analytique dans le repère radial, tangent au cylindre, vertical.
  function sommet(q,r,nr,ne){
    const a=q.s/R, co=Math.cos(a), si=Math.sin(a), t=q.u*ne;
    return [point(q.s,q.y,r),unit([nr*co-t*si,q.v*ne,nr*si+t*co])];
  }
  function tri(p,a,b,c){p.tri.push([a[0],b[0],c[0],a[1],b[1],c[1]]);}
  function quad(p,a,b,c,d){tri(p,a,b,c);tri(p,a,c,d);}
  // Colonnes du rectangle arrondi, pas angulaire dans les coins : mêmes
  // correspondances sur les deux faces, les chanfreins et le jonc périphérique.
  function grille(d,n,k,h){
    const w=S-d, r=COIN-d, cols=[];
    for(let i=0;i<=k;i++){
      const a=i*Math.PI/(2*k);
      cols.push([-w+r*(1-Math.cos(a)),d+r*(1-Math.sin(a)),-Math.cos(a),-Math.sin(a)]);
    }
    for(let i=1;i<n;i++)cols.push([-w+r+(2*w-2*r)*i/n,d,0,-1]);
    for(let i=k;i>=0;i--){const a=i*Math.PI/(2*k);cols.push([w-r*(1-Math.cos(a)),d+r*(1-Math.sin(a)),Math.cos(a),-Math.sin(a)]);}
    const g=cols.map(([s,y,u,v],i)=>Array.from({length:h+1},(_,j)=>({s,y:y+(H-2*y)*j/h,
      u:j===0||j===h?u:i===0?-1:i===cols.length-1?1:0,
      v:j===0?v:j===h?-v:0})));
    const bord=g.map(c=>c[0]);
    for(let j=1;j<=h;j++)bord.push(g[g.length-1][j]);
    for(let i=g.length-2;i>=0;i--)bord.push(g[i][h]);
    for(let j=h-1;j>0;j--)bord.push(g[0][j]);
    return {g,bord};
  }
  function face(p,g,r,signe){
    const a=g.map(c=>c.map(q=>sommet(q,r,signe,0)));
    for(let i=0;i<a.length-1;i++)for(let j=0;j<a[i].length-1;j++){
      const A=a[i][j],B=a[i+1][j],C=a[i+1][j+1],D=a[i][j+1];
      if(signe>0)quad(p,A,D,C,B);else quad(p,A,B,C,D);
    }
    return a;
  }
  function couronne(g,r,nr,ne){return g.bord.map(q=>sommet(q,r,nr,ne));}
  function bande(p,a,b){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(p,a[i],a[j],b[j],b[i]);}}
  function piece(nom,mat,couleur,options={}){return {nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM,...options};}
  function clip(p,s,y){
    const v=[];
    for(const r of [R-T/2-.0018,R-T/2+.00005])for(const yy of [y,y+.0011])for(const ss of [s-.006,s+.006])v.push(point(ss,yy,r));
    const c=v.reduce((a,b)=>a.map((x,i)=>x+b[i]/8),[0,0,0]);
    for(const ids of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){
      const f=ids.map(i=>v[i]);let n=unit(cross(sub(f[1],f[0]),sub(f[2],f[0])));
      if(dot(n,sub(f[0],c))<0){f.reverse();n=n.map(x=>-x);}
      quad(p,...f.map(q=>[q,n]));
    }
  }
  // Réfraction physique propre à ce vitrage : deux dioptres cylindriques,
  // loi de Snell-Descartes. Entrée par la face convexe, direction vers le fond.
  // Le consommateur doit échantillonner le fond au rayon de sortie retourné.
  function snell(d,n,eta){const c=-dot(d,n),k=1-eta*eta*(1-c*c);if(c<=0||k<0)return null;
    return unit(d.map((v,i)=>eta*v+(eta*c-Math.sqrt(k))*n[i]));}
  function dansVerre(p){
    const s=R*Math.atan2(p[2],p[0]+R),r=COIN-JOINT;
    const u=Math.max(0,Math.abs(s)-(S-COIN)),v=Math.max(0,Math.abs(p[1]-H/2)-(H/2-COIN));
    return Math.hypot(u,v)<=r+1e-8;
  }
  function refracter(position,direction){
    if(!Array.isArray(position)||!Array.isArray(direction)||position.length!==3||direction.length!==3||
       !position.every(Number.isFinite)||!direction.every(Number.isFinite)||Math.hypot(...direction)<1e-12)return null;
    const d=unit(direction),q0=[position[0]+R,0,position[2]],r0=Math.hypot(q0[0],q0[2]),r=R+T/2;
    // Le raster interpole une corde : reprojection sur le vrai dioptre.
    if(Math.abs(r0-r)>.0012)return null;
    const a0=d[0]**2+d[2]**2,b0=q0[0]*d[0]+q0[2]*d[2],c0=r0*r0-r*r;
    const delta0=b0*b0-a0*c0;if(a0<1e-12||b0>=0||delta0<0)return null;
    const t0=c0/(-b0+Math.sqrt(delta0)),p=position.map((x,i)=>x+t0*d[i]);
    if(!dansVerre(p))return null;
    const q=[p[0]+R,0,p[2]],v=snell(d,unit(q),1/IOR);if(!v)return null;
    const a=v[0]*v[0]+v[2]*v[2], b=q[0]*v[0]+q[2]*v[2], c=r*r-(R-T/2)**2;
    const delta=b*b-a*c;if(a<1e-12||delta<0||b>=0)return null;
    const t=c/(-b+Math.sqrt(delta));if(!(t>0))return null;
    const sortie=p.map((x,i)=>x+t*v[i]);
    if(!dansVerre(sortie))return null;
    const rayon=snell(v,unit([sortie[0]+R,0,sortie[2]]),IOR);
    return rayon?{position:sortie,direction:rayon}:null;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const [n,k,h]=loin?[6,1,1]:[20,4,2];
    // 18.125 est un pigment mat dans la passe opaque ; en passe FX, FERRO
    // emploie la branche verre 17.5 < mat < 18.5 (Fresnel + reflet de ciel).
    const verre=piece('verre',18.125,[.066,.054,.041],{fx:true,alpha:.25});
    const jonc=piece('tranche',loin?17:1.25,loin?[.78,.29,.052]:[.22,.13,.075],{emissive:loin?.72:.035});
    const filet=piece('filet-ambre',17,[.95,.36,.065],{emissive:1.15});
    const clips=piece('clips-arriere',7.375,[.027,.023,.019]);
    const g=d=>grille(d,n,k,h), plat=g(JOINT+(loin?0:BISEAU));
    face(verre,plat.g,R+T/2,1);face(verre,plat.g,R-T/2,-1);
    const couches=[couronne(plat,R+T/2,loin?0:1,loin?1:0)];
    if(!loin){const bord=g(JOINT);couches.push(couronne(bord,R+T/2-BISEAU,.35,1),couronne(bord,R-T/2+BISEAU,-.35,1));}
    couches.push(couronne(plat,R-T/2,loin?0:-1,loin?1:0));
    for(let i=1;i<couches.length;i++)bande(verre,couches[i-1],couches[i]);
    // Jonc fermé, sans surface coplanaire avec le verre : jeu de montage 0,1 mm.
    const ext=g(0),int=g(.00155),haut=R+T/2-RA,bas=R-T/2+RA;
    const anneau=loin?[couronne(int,haut,1,-1),couronne(ext,haut,1,1),couronne(ext,bas,-1,1),couronne(int,bas,-1,-1)]:[
      couronne(int,R+T/2-.00025,1,-1),couronne(g(.00045),R+T/2-.00025,1,1),
      couronne(ext,haut,.2,1),couronne(ext,bas,-.2,1),
      couronne(g(.00045),R-T/2+.0001,-1,1),couronne(int,R-T/2+.0001,-1,-1)];
    for(let i=0;i<anneau.length;i++)bande(jonc,anneau[i],anneau[(i+1)%anneau.length]);
    if(!loin){
      const a=g(.00138),b=g(.00048),haut=R+T/2-.000015,bas=R+T/2-.00024;
      const anneau=[couronne(a,haut,1,-1),couronne(b,haut,1,1),couronne(b,bas,-1,1),couronne(a,bas,-1,-1)];
      for(let i=0;i<anneau.length;i++)bande(filet,anneau[i],anneau[(i+1)%anneau.length]);
    }
    for(const s of [-.072,.072]){clip(clips,s,.00015);if(!loin)clip(clips,s,H-.00125);}
    return loin?[verre,jonc,clips]:[verre,jonc,filet,clips];
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.26,souplesse:0,rayon:.15,raccord:0},
    creer,optique:Object.freeze({rayon:R,epaisseur:T,indice:IOR,transmission:.83}),refracter};
})(globalThis.BITUME=globalThis.BITUME||{});
