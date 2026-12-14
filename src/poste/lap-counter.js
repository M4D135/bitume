(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const chiffres = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  // Segments géométriques, pas de police ni de texture. u = droite, v = haut.
  const traits = {
    a: [-.00274,.00292,.00274,.00292], b: [.00310,.00246,.00310,.00049],
    c: [.00310,-.00049,.00310,-.00246], d: [-.00274,-.00292,.00274,-.00292],
    e: [-.00310,-.00049,-.00310,-.00246], f: [-.00310,.00246,-.00310,.00049],
    g: [-.00274,0,.00274,0]
  };
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 68;
  }
  function nuance(g) {
    let h=Math.imul(g^0x9e3779b9,0x85ebca6b); h=Math.imul(h^(h>>>13),0xc2b2ae35);
    return .94+.12*((h^(h>>>16))>>>0)/4294967296;
  }
  // Primitives convexes fermées : orientation extérieure, normales pondérées
  // par angle (indépendantes des diagonales de triangulation).
  function maillage(piece,p,f) {
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length), ns=p.map(()=>[0,0,0]);
    const faces=f.map(face=>{
      const t=face.slice(); let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(n,sub(p[t[0]],centre))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return t;
    });
    const normals=ns.map(unit);
    for(const t of faces) piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>normals[i])));
  }
  function anneaux(piece,rings) {
    const n=rings[0].length,p=rings.flat(),f=[];
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n; f.push([a,b,c],[a,c,d]);
    }
    const fin=(rings.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[fin,fin+i,fin+i+1]);
    maillage(piece,p,f);
  }
  function bloc(piece,x0,x1,y0,y1,z0,z1,b=0,taper=0) {
    const ring=(x,inset)=>{
      const a=y0+inset,c=y1-inset,d=z0+inset,e=z1-inset;
      if(!b)return [[x,a,d],[x,c,d],[x,c,e],[x,a,e]];
      const k=b*.65;
      return [[x,a,d+k],[x,a,e-k],[x,a+k,e],[x,c-k,e],
        [x,c,e-k],[x,c,d+k],[x,c-k,d],[x,a+k,d]];
    };
    anneaux(piece,b?[ring(x0,b),ring(x0+b,0),ring(x1-b,0),ring(x1,b)]:[ring(x0,0),ring(x1,taper)]);
  }
  // Tambours autour de z : la face sélectionnée est perpendiculaire à +x.
  function cylindre(piece,cx,cy,cz,n,angle,profil,axeX=false) {
    anneaux(piece,profil.map(([h,r])=>Array.from({length:n},(_,i)=>{
      const a=angle+(i+.5)*TAU/n, u=r*Math.cos(a),v=r*Math.sin(a);
      return axeX?[cx+h,cy+u,cz+v]:[cx+u,cy+v,cz+h];
    })));
  }
  function segment(piece,repere,trait,loin) {
    const [u0,v0,u1,v1]=trait, l=Math.hypot(u1-u0,v1-v0);
    const du=(u1-u0)/l,dv=(v1-v0)/l, w=loin?.00042:.00039, h=.00013;
    const point=(u,v,d)=>repere(u,v,d);
    if(loin){
      // Toit triangulaire extrudé : volume fermé, huit triangles par trait.
      const ring=(u,v)=>[point(u-dv*w,v+du*w,0),point(u+dv*w,v-du*w,0),point(u,v,h)];
      anneaux(piece,[ring(u0,v0),ring(u1,v1)]);
    }else{
      // Chanfrein sur les longs côtés, relief de pigment, douze triangles.
      const ring=d=>{const k=d?w*.83:w;return [point(u0-dv*k,v0+du*k,d),point(u1-dv*k,v1+du*k,d),
        point(u1+dv*k,v1-du*k,d),point(u0+dv*k,v0-du*k,d)];};
      anneaux(piece,[ring(0),ring(h)]);
    }
  }
  const compteur=v=>Number.isFinite(v)?Math.floor(Math.max(0,v))%100:1;
  B.poste['lap-counter']={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:.033,raccord:0},
    // tour : entier affiché modulo 100 ; tempsDepuisIncrement : secondes.
    // Le chiffre saute immédiatement ; seule la secousse mécanique décroît.
    // Si tourPrecedent est fourni, seul le tambour modifié vibre.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=nuance(seed(o.graine)),tour=compteur(o.tour), t=o.tempsDepuisIncrement;
      const precedent=Number.isFinite(o.tourPrecedent)?compteur(o.tourPrecedent):null;
      const secousse=Number.isFinite(t)&&t>=0&&t<.14?Math.pow(1-t/.14,2)*Math.cos(TAU*26*t):0;
      const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-lap-counter-'+nom,tri:[],mat,couleur,groupe:'lap-counter'};pieces.push(a);return a;};
      const fond=p('socle',7.375,[.013*g,.012*g,.011*g]);
      const bronze=p('flasques',17,[.105*g,.085*g,.061*g]);
      const roue=p('tambours',7.375,[.026*g,.023*g,.020*g]);
      const actifs=p('indices-ambre',18.125,[.95,.49,.105]);
      const detail=loin?0:.0010;
      bloc(fond,-.015,-.011,0,.030,-.025,.025,detail);
      for(const s of [-1,1]){
        const z0=s<0?-.025:.020,z1=s<0?-.020:.025;
        bloc(bronze,-.011,.008,0,.030,z0,z1,detail,loin?.0006:0);
      }
      const gravure=loin?null:p('indices-ivoire',18.125,[.145,.112,.077]);
      const axe=loin?null:p('axes',1.125,[.27,.20,.14]);
      const poli=loin?null:p('vis',1.25,[.42,.34,.23]);
      const liseret=loin?null:p('filets',17,[.65,.265,.045]);
      const r=.0115, ap=r*Math.cos(Math.PI/10),y=.015;
      for(let i=0;i<2;i++){
        const digit=i===0?Math.floor(tour/10):tour%10;
        const avant=precedent===null?-1:(i===0?Math.floor(precedent/10):precedent%10);
        const s=digit===avant?0:secousse;
        const cx=-.0002+.00008*s,cy=y+.00016*s,cz=i===0?-.010:.010;
        const angle=-digit*TAU/10+.012*s;
        const profil=loin?[[-.0094,r],[.0094,r]]:[[-.0094,r-.0007],[-.0087,r],[.0087,r],[.0094,r-.0007]];
        cylindre(roue,cx,cy,cz,10,angle,profil);
        for(let d=0;d<10;d++){
          if(loin&&d!==digit)continue;
          const a=angle+d*TAU/10,ca=Math.cos(a),sa=Math.sin(a);
          const repere=(u,v,h)=>[cx+(ap+h-.000025)*ca-v*sa,cy+(ap+h-.000025)*sa+v*ca,cz+u];
          for(const k of chiffres[d])segment(d===digit?actifs:gravure,repere,traits[k],loin);
        }
        if(!loin)for(const sens of [-1,1]){
          const z=cz+sens*.00965;
          cylindre(axe,-.0002,y,z,8,0,[[-.00022,.0031],[.00022,.0031]]);
        }
      }
      if(!loin){
        // Axes, vis et accents d'usinage, sans masquer les tambours.
        bloc(bronze,-.011,.002,.001,.029,-.00042,.00042);
        for(const yy of [.00115,.02885])bloc(axe,.0017,.0021,yy-.00028,yy+.00028,-.0202,.0202);
        for(const s of [-1,1]){
          const z=s*.0225;
          bloc(liseret,.008,.00815,.006,.024,z-.00035,z+.00035);
          for(const yy of [.0035,.0265])cylindre(poli,.00815,yy,z,6,0,[[-.00012,.00125],[.00035,.00125]],true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
