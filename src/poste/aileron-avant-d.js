(function(B){'use strict';B.poste=B.poste||{};
  const NOM='aileron-avant-d', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function alea(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Profil à nez arrondi, intrados presque plat et fuite amincie.
  // u va de l'attaque à la fuite, v de l'intrados à l'extrados.
  const PROFIL=[[0,.43],[.008,.65],[.025,.83],[.07,.95],[.14,1],[.24,.99],[.39,.89],[.58,.73],[.76,.55],[.91,.37],[1,.22],[1,.15],[.88,.12],[.72,.05],[.52,.012],[.34,0],[.19,.04],[.08,.12],[.025,.23],[.005,.34]];
  const SIMPLE=[0,2,4,6,8,10,11,13,15,17,18];
  function profil(u,haut,loin){
    const section=loin?SIMPLE.map(i=>PROFIL[i]):PROFIL;
    const p=haut?section.slice(0,section.findIndex(a=>a[0]===1)+1):section.slice(section.findIndex(a=>a[0]===1)+1).concat([section[0]]).reverse();
    for(let i=1;i<p.length;i++)if(u<=p[i][0]){
      const a=p[i-1],b=p[i],t=(u-a[0])/(b[0]-a[0]);return a[1]+t*(b[1]-a[1]);
    }
    return p[p.length-1][1];
  }
  const plans=[{x:.245,c:.30,y:0,h:.03,pente:0},{x:-.066,c:.17,y:.012,h:.021,pente:.021}];
  function point(p,u,v,z){
    // Le chanfrein terminal est très court : aucune dérive n'est intégrée ici.
    const t=Math.min(1,Math.max(0,(Math.abs(z)-.938)/.012));
    const bout=1-Math.sqrt(1-t*t), retrait=.003*bout;
    return [p.x-p.c*u+(2*u-1)*retrait,p.y+p.pente*u+p.h*(v+(.5-v)*.22*bout),z];
  }
  function face(piece,a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,n,n,n]);}
  // Coque fermée : normales pondérées par angle, bouchons à pli franc.
  function plan(piece,p,loin){
    const section=loin?SIMPLE.map(i=>PROFIL[i]):PROFIL;
    const span=loin?[-.95,-.938,0,.938,.95]:[-.95,-.948,-.944,-.938,-.75,-.50,-.25,0,.25,.50,.75,.938,.944,.948,.95];
    const n=section.length, verts=span.flatMap(z=>section.map(([u,v])=>point(p,u,v,z))), f=[];
    for(let k=0;k<span.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      f.push([a,b,c],[a,c,d]);
    }
    const normales=verts.map(()=>[0,0,0]);
    for(const t of f){
      const n=unit(cross(sub(verts[t[1]],verts[t[0]]),sub(verts[t[2]],verts[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(verts[t[(j+1)%3]],verts[i]),b=sub(verts[t[(j+2)%3]],verts[i]);
        const ang=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let k=0;k<3;k++)normales[i][k]+=n[k]*ang;
      }
    }
    const ns=normales.map(unit);
    for(const t of f)piece.tri.push(t.map(i=>verts[i]).concat(t.map(i=>ns[i])));
    for(let i=1;i<n-1;i++){
      face(piece,verts[0],verts[i+1],verts[i]);
      const b=verts.length-n;face(piece,verts[b],verts[b+i],verts[b+i+1]);
    }
  }
  // Petits dépôts ou lacunes de peinture : volume très mince, plaqué sur la
  // courbure réelle, sans texture ni surface flottante. Contours irréguliers.
  function trace(piece,p,u,z,rx,rz,r,haut,epaisseur,loin){
    const m=5, points=[], angle=TAU*r(), forme=[];
    if(!haut&&p===plans[0]&&u>.20&&u<.51)u=.56+.12*r();
    for(let i=0;i<m;i++){
      const a=angle+i*TAU/m, q=.74+.26*r();
      forme.push([u+rx*Math.cos(a)*q/p.c,z+rz*Math.sin(a)*q]);
    }
    // Sens x,z : x diminue avec u, donc la normale de la face est +y.
    for(let j=0;j<2;j++)for(const [v,w] of forme){
      const a=point(p,v,profil(v,haut,loin),w);
      a[1]+=(haut?1:-1)*(j?epaisseur:-.00045);points.push(a);
    }
    const f=[];
    for(let i=1;i<m-1;i++)f.push([0,i+1,i],[m,m+i,m+i+1]);
    for(let i=0;i<m;i++){const j=(i+1)%m;f.push([i,j,j+m],[i,j+m,i+m]);}
    for(const t of f){if(!haut)[t[1],t[2]]=[t[2],t[1]];face(piece,...t.map(i=>points[i]));}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:.99,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(o.graine),pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      plan(piece('plan-principal',16,[.72,.62,.50]),plans[0],loin);
      plan(piece('volet',17,[.695,.602,.495]),plans[1],loin);
      // Traces plus fréquentes sur l'attaque et sous le plan, peintures intactes
      // sur la majorité de l'extrados. Les teintes sont linéaires.
      if(!loin){
        const eclats=piece('eclats-appret',18.125,[.31,.28,.24]);
        const poussiere=piece('poussiere',18.125,[.53,.445,.35]);
        const gomme=piece('marques-gomme',7.25,[.19,.17,.145]);
        for(let i=0;i<100;i++){
          const p=plans[i%5===0?1:0],haut=i%4!==0;
          const z=(r()*2-1)*.924, u=i%3===0?.025+.11*r():.035+.92*Math.pow(r(),1.7);
          const rx=.0008+.0022*r(),rz=.001+.0025*r();
          trace(i%7===0?eclats:poussiere,p,u,z,rx,rz,r,haut,.00012);
        }
        for(let i=0;i<22;i++){
          const p=plans[i%4===0?1:0],s=i%2?1:-1,z=s*(.72+.19*r());
          trace(i%3===0?gomme:eclats,p,.045+.56*r(),z,.0015+.003*r(),.003+.006*r(),r,i%3!==0,.00013);
        }
        // Frottements courts et longitudinaux, aux extrémités surtout.
        for(let i=0;i<10;i++){
          const z=(i%2?1:-1)*(.68+.23*r());
          trace(eclats,plans[0],.09+.13*r(),z,.003+.005*r(),.0007+.001*r(),r,true,.00009);
        }
        for(let i=0;i<12;i++){
          const z=(r()*2-1)*.90;
          trace(gomme,plans[0],.42+.32*r(),z,.008+.005*r(),.0012+.0015*r(),r,false,.00013);
        }
      } else {
        // Quelques marques seulement à distance ; aucune ne bouche la fente.
        const use=piece('usure',18.125,[.48,.41,.33]);
        for(let i=0;i<8;i++)trace(use,plans[i%3===0?1:0],.11+.68*r(),(r()*2-1)*.89,.0018+.002*r(),.003+.002*r(),r,i%3!==0,.00012,true);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
