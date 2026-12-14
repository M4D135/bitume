(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='volant-trois-branches-c', TAU=2*Math.PI, CY=.15, R=.137;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const pt=(x,r,t)=>[x,CY+r*Math.cos(t),r*Math.sin(t)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 494;
  }
  // Orientation par volume signé (y compris les trous traversants), normales
  // pondérées par angle, limitées aux faces partageant réellement le sommet.
  function mesh(piece,p,f,pli=.48){
    let vol=0; const origine=p[0];
    for(const [a,b,c] of f)vol+=dot(sub(p[a],origine),cross(sub(p[b],origine),sub(p[c],origine)));
    if(vol<0)f=f.map(([a,b,c])=>[a,c,b]);
    const voisins=p.map(()=>[]), ns=[];
    f.forEach((face,i)=>{
      const [a,b,c]=face.map(j=>p[j]), n=unit(cross(sub(b,a),sub(c,a))); ns.push(n);
      face.forEach((id,j)=>{
        const u=sub(p[face[(j+1)%3]],p[id]), v=sub(p[face[(j+2)%3]],p[id]);
        voisins[id].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      });
    });
    f.forEach((face,i)=>piece.tri.push([...face.map(j=>p[j]),...face.map(j=>unit(voisins[j].reduce((s,[k,w])=>dot(ns[i],ns[k])>=pli?add(s,mul(ns[k],w)):s,[0,0,0])))]));
  }
  function grille(piece,anneaux,ferme,pli){
    const n=anneaux[0].length,p=anneaux.flat(),f=[];
    for(let k=0;k<anneaux.length-(ferme?0:1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%anneaux.length)*n+(j+1)%n,d=((k+1)%anneaux.length)*n+j;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme){
      for(const k of [0,anneaux.length-1]){
        const c=p.length;p.push(mul(anneaux[k].reduce(add,[0,0,0]),1/n));
        for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push(k?[c,b,a]:[c,a,b]);}
      }
      // Les faces de bout suivent le sens opposé à la première/dernière arête latérale.
      for(let i=f.length-2*n;i<f.length;i++)[f[i][1],f[i][2]]=[f[i][2],f[i][1]];
    }
    mesh(piece,p,f,pli);
  }
  function cuir(t,a,phase){
    // Le diamètre reste 300 mm ; la couture est creusée à l'intérieur,
    // non imprimée. Très léger relief de tension uniquement côté intérieur.
    const creux=.00045*Math.exp(-Math.pow((a-3.57)/.15,2));
    const relief=.00010*Math.sin(13*t+phase)*Math.pow(Math.max(0,-Math.cos(a)),4);
    const rayon=R+(.013-creux+relief)*Math.cos(a);
    return pt((.0128-creux+relief)*Math.sin(a),rayon,t);
  }
  function jante(piece,loin,phase){
    const n=loin?20:88;
    const angles=loin?Array.from({length:8},(_,i)=>i*TAU/8):
      [0,.40,.80,1.20,1.60,2.00,2.40,2.80,Math.PI,3.35,3.57,3.79,4.05,4.45,4.85,5.25,5.65,5.98];
    grille(piece,angles.map(a=>Array.from({length:n},(_,i)=>cuir(i*TAU/n,a,phase))),true,.25);
  }
  function pointCouture(piece,t,a,phase){
    // Fil oblique, posé sur le cuir, fuselé à ses deux extrémités.
    const p0=cuir(t-.015,a-.060,phase),p1=cuir(t+.015,a+.060,phase);
    const normale=[Math.sin(a),Math.cos(a)*Math.cos(t),Math.cos(a)*Math.sin(t)];
    const milieu=add(mul(add(p0,p1),.5),mul(normale,.00092));
    const axe=unit(sub(p1,p0)), cote=unit(cross(axe,normale));
    const haut=unit(cross(cote,axe));
    const p=[add(p0,mul(normale,.00068)),add(p1,mul(normale,.00068)),add(milieu,mul(cote,.00039)),add(milieu,mul(haut,.00031)),add(milieu,mul(cote,-.00039)),add(milieu,mul(haut,-.00018))];
    const f=[];for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}mesh(piece,p,f,.25);
  }
  // Une branche est une plaque trapézoïdale à trou rond réellement traversant.
  // Chaque rayon depuis le trou coupe le contour convexe, coins inclus.
  function branche(piece,t,loin,bas){
    const h=.053, debut=.023, fin=.135, wi=bas?.016:.020, wo=bas?.010:.014;
    const poly=[[debut,-wi],[fin,-wo],[fin,wo],[debut,wi]];
    const angles=Array.from({length:loin?8:16},(_,i)=>i*TAU/(loin?8:16));
    for(const [r,s] of poly)angles.push((Math.atan2(s,r-h)+TAU)%TAU);
    angles.sort((a,b)=>a-b);
    const rayons=angles.filter((a,i)=>!i||a-angles[i-1]>1e-8).map(a=>{
      const d=[Math.cos(a),Math.sin(a)];let l=Infinity;
      for(let i=0;i<4;i++){
        const q=poly[i], v=poly[(i+1)%4].map((x,j)=>x-q[j]);
        const w=[q[0]-h,q[1]], det=d[0]*v[1]-d[1]*v[0];
        if(Math.abs(det)<1e-10)continue;
        const u=(w[0]*v[1]-w[1]*v[0])/det, s=(w[0]*d[1]-w[1]*d[0])/det;
        if(u>0&&s>=-1e-8&&s<=1+1e-8)l=Math.min(l,u);
      }
      return [d,l];
    });
    const trou=bas?.0057:.0068;
    const couches=loin?[[1,0,-.0027],[0,trou,-.0019],[0,trou,.0019],[1,0,.0027]]:
      [[.975,0,-.0027],[0,trou+.00065,-.0027],[0,trou,-.0019],[0,trou,.0019],[0,trou+.00065,.0027],[.975,0,.0027],[1,0,.0019],[1,0,-.0019]];
    const ct=Math.cos(t),st=Math.sin(t);
    grille(piece,couches.map(([e,ri,x])=>rayons.map(([d,l])=>{
      const r=h+d[0]*(e?l*e:ri),s=d[1]*(e?l*e:ri);
      // Le centre est légèrement déporté vers le pilote (-x).
      return [x-.0055*(1-r/fin),CY+r*ct-s*st,r*st+s*ct];
    })),true,.965);
  }
  function revolution(piece,profil,n,y=CY,z=0,rotation=0){
    grille(piece,profil.map(([x,r])=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n+rotation;return [x,y+r*Math.cos(a),z+r*Math.sin(a)];
    })),false,.52);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.30,souplesse:0,rayon:.15,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,phase=seed(o.graine)/4294967296*TAU;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      jante(piece('cuir',28,[.021,.018,.016]),loin,phase);
      const alu=piece('branches',1.125,[.28,.26,.24]);
      for(const a of [82,180,278])branche(alu,a*Math.PI/180,loin,a===180);
      const embase=piece('embase',1.125,[.18,.16,.145]);
      revolution(embase,loin?[[-.011,.029],[.002,.031],[.010,.024]]:
        [[-.012,.0295],[-.0117,.0315],[-.008,.033],[.002,.033],[.005,.030],[.010,.024],[.012,.020]],loin?12:24);
      const dome=piece('moyeu',1.125,[.31,.28,.25]);
      revolution(dome,loin?[[-.0175,.006],[-.0165,.020],[-.011,.023]]:
        [[-.0175,.004],[-.0174,.009],[-.017,.016],[-.0164,.021],[-.015,.023],[-.011,.023]],loin?12:32);
      const vis=piece('vis',1.25,[.28,.27,.25]);
      for(let i=0;i<6;i++){
        const a=i*TAU/6, y=CY+.027*Math.cos(a),z=.027*Math.sin(a);
        revolution(vis,loin?[[-.013,.0020],[-.011,.0023]]:[[-.0125,.00075],[-.0136,.0010],[-.0136,.00165],[-.0128,.00235],[-.0108,.00235]],loin?5:8,y,z,a);
      }
      if(!loin){
        const fil=piece('couture',29.125,[.060,.047,.035]);
        for(let i=0;i<76;i++)pointCouture(fil,(i+.5)*TAU/76,i%2?3.67:3.48,phase);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
