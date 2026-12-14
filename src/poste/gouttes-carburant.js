(function(B){'use strict';B.poste=B.poste||{};
  // Motif de surface local : x avant, z droite, y=0 plan tangent du vernis.
  // Couleurs linéaires, approximation opaque de l'interférence en couche mince.
  const TAU=2*Math.PI;
  const palette={
    perle:[16,[.25,.115,.055]], ambre:[16,[.38,.22,.085]],
    rose:[16,[.28,.115,.19]], violet:[16,[.16,.12,.25]],
    cyan:[16,[.10,.22,.23]], vert:[16,[.19,.25,.13]],
    filet:[16,[.16,.145,.105]], dessous:[17,[.08,.065,.045]]
  };
  const spectre=['ambre','rose','violet','cyan','vert'];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 147;
  }
  function alea(s){return ()=>{
    s=(s+0x6d2b79f5)>>>0;
    let t=Math.imul(s^(s>>>15),1|s);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };}
  const unit=(x,y,z)=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const haut=[0,1,0],bas=[0,-1,0];
  function face(p,a,b,c,na,nb,nc){
    const n=cross(sub(b,a),sub(c,a));
    na=na.slice();nb=nb.slice();nc=nc.slice();
    const s=dot(n,na)+dot(n,nb)+dot(n,nc);
    p.tri.push(s>0?[a,b,c,na,nb,nc]:[a,c,b,na,nc,nb]);
  }
  // Le ménisque central s'aplatit en trois franges d'épaisseur décroissante.
  // Les franges partagent positions et normales aux frontières des matières.
  function goutte(piece,x,z,r,h,phase,loin){
    const n=loin?6:12;
    const profil=loin?[[.67,.18,.34],[1,0,.05]]:
      [[.43,.70,.48],[.66,.25,.58],[.85,.055,.23],[1,0,.055]];
    const az=phase*1.257,centre=[x+.09*r*Math.cos(az),h,z+.09*r*Math.sin(az)],fond=[x,0,z];
    const anneaux=profil.map(([rr,hh,pente])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a);
      const decal=.16*(1-rr),rad=rr*(1+.14*(1-rr)*Math.sin(2*a+az));
      return {p:[x+r*(rad*c+decal*Math.cos(az)),h*hh,z+r*(rad*s+decal*Math.sin(az))],
        n:unit(pente*h/.00043*c,1,pente*h/.00043*s)};
    }));
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=anneaux[0][i],b=anneaux[0][j];
      face(piece('perle'),centre,a.p,b.p,haut,a.n,b.n);
      for(let k=1;k<anneaux.length;k++){
        const A=anneaux[k-1][i],D=anneaux[k-1][j],C=anneaux[k][j],E=anneaux[k][i];
        const p=piece(spectre[(phase+k-1)%spectre.length]);
        face(p,A.p,E.p,C.p,A.n,E.n,C.n);
        face(p,A.p,C.p,D.p,A.n,C.n,D.n);
      }
      const e=anneaux.at(-1);
      face(piece('dessous'),fond,e[i].p,e[j].p,bas,bas,bas);
    }
  }
  // Trois filets effilés, en volumes très bas ; le dernier LOD garde deux trajets.
  function filet(piece,origine,angle,longueur,largeur,phase,loin){
    const n=loin?2:5, dx=Math.sin(angle),dz=Math.cos(angle);
    const sx=dz,sz=-dx, sections=[];
    for(let i=0;i<=n;i++){
      const t=i/n, courbe=.0011*Math.sin(Math.PI*t)*Math.sin(phase+t*3.1);
      const x=origine[0]+dx*longueur*t+sx*courbe;
      const z=origine[1]+dz*longueur*t+sz*courbe;
      const w=largeur*(.12+.88*Math.pow(1-t,1.15))*(.85+.15*Math.cos(t*12+phase));
      const h=.000018+.000105*Math.pow(1-t,1.3);
      sections.push([[x-sx*w,0,z-sz*w],[x,h,z],[x+sx*w,0,z+sz*w],
        unit(-sx*h/w,1,-sz*h/w),unit(sx*h/w,1,sz*h/w)]);
    }
    const p=piece('filet'),q=piece(spectre[Math.floor(phase)%5]),fond=piece('dessous');
    for(let i=0;i<n;i++){
      const [a,b,c,na,nc]=sections[i], [d,e,f,nd,nf]=sections[i+1];
      face(p,a,b,e,na,haut,haut);face(p,a,e,d,na,haut,nd);
      face(q,b,c,f,haut,nc,nf);face(q,b,f,e,haut,nf,haut);
      face(fond,a,c,f,bas,bas,bas);face(fond,a,f,d,bas,bas,bas);
    }
    const [a,b,c]=sections[0],[d,e,f]=sections[n];
    const ar=unit(-dx,0,-dz),av=unit(dx,0,dz);
    face(p,a,b,c,ar,ar,ar);face(p,d,e,f,av,av,av);
  }
  B.poste['gouttes-carburant']={
    // Décalque 3D à poser sur la carrosserie, pas un objet de bord de route.
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.065,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1,g=seed(o.graine),pieces=[],par=Object.create(null);
      const piece=nom=>{
        if(!par[nom]){const [mat,couleur]=palette[nom];
          par[nom]={nom:'poste-gouttes-carburant-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'gouttes-carburant'};
          pieces.push(par[nom]);}
        return par[nom];
      };
      const points=[[-.014,-.010,1],[.012,.013,1],[-.003,.003,1],[-.022,.019,.78],
        [.021,-.016,.65],[.002,-.018,.46],[-.021,-.016,.52],[.017,.004,.60]];
      const positions=points.map(([x,z,taille],i)=>{
        const r=alea(g^Math.imul(i+1,0x9e3779b1));
        return [x+.003*(r()-.5),z+.003*(r()-.5),.0015*taille,
          (.00022+.00012*r())*taille,Math.floor(r()*5)];
      });
      positions.slice(0,loin?3:8).forEach(p=>goutte(piece,...p,loin));
      const pistes=[[0,-1],[1,1],[3,1]];
      pistes.slice(0,loin?2:3).forEach(([i,signe],j)=>{
        const r=alea(g^Math.imul(j+21,0x85ebca6b)),p=positions[i];
        const angle=(signe<0?Math.PI:0)+.42*(r()-.5),debut=p[2]+.00004;
        filet(piece,[p[0]+Math.sin(angle)*debut,p[1]+Math.cos(angle)*debut],angle,
          .007+.009*r(),.00044+.00017*r(),r()*5,loin);
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
