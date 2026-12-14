(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Appuie-tête de monoplace : x vers le casque, y haut, z droite.
  const NOM = 'appuie-tete-b', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const sp = (v,p) => Math.sign(v)*Math.pow(Math.abs(v),p);
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 395;
  }
  function rng(s) { return () => { s=(s+0x6d2b79f5)|0; let t=Math.imul(s^(s>>>15),1|s); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; }; }
  // Maillage indexé, enroulement explicite, normales pondérées par angle.
  function mesh(piece,p,f) {
    const n=p.map(()=>[0,0,0]);
    for(const t of f) {
      const a=p[t[0]], b=p[t[1]], c=p[t[2]], d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++) {
        const i=t[j], u=sub(p[t[(j+1)%3]],p[i]), v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=n.map(unit);
    for(const t of f) piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>smooth[i])));
  }
  // Anneaux dans le plan yz ; angle 0 à droite, pi/2 en haut.
  // Les anneaux vont de l'arrière vers l'avant et ferment leurs deux bouts.
  function loft(piece,n,rings,point,ends) {
    const p=[], f=[];
    for(const ring of rings) for(let j=0;j<n;j++) p.push(point(ring,j*TAU/n));
    for(let k=0;k<rings.length-1;k++) for(let j=0;j<n;j++) {
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      f.push([a,b,c],[a,c,d]);
    }
    const back=p.push(ends[0])-1, front=p.push(ends[1])-1, k=(rings.length-1)*n;
    for(let j=0;j<n;j++){const h=(j+1)%n;f.push([back,h,j],[front,k+j,k+h]);}
    mesh(piece,p,f.map(([a,b,c])=>[a,c,b]));
  }
  // Petit volume fermé en fuseau, employé pour le fil de couture.
  function fil(piece,a,b,r,n) {
    const axis=unit(sub(b,a)), u=unit(cross(axis,Math.abs(axis[0])<.9?[1,0,0]:[0,1,0])), v=cross(axis,u);
    const p=[a,b], f=[], m=mul(add(a,b),.5);
    for(let j=0;j<n;j++){const t=j*TAU/n;p.push(add(m,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    for(let j=0;j<n;j++){const i=2+j,k=2+(j+1)%n;f.push([0,k,i],[1,i,k]);}
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.40, souplesse:0, rayon:.20, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, r=rng(seed(o.graine)), loin=o.niveau===1;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const coque=piece('coque',7.375,[.018,.019,.021]);
      const cuir=piece('coussin',28,[.020,.020,.019]);
      const passepoil=piece('passepoil',28,[.014,.013,.012]);
      const attaches=piece('pattes',7,[.026,.028,.031]);
      const vis=piece('fixations',1.125,[.18,.16,.14]);
      const empreintes=loin?null:piece('empreintes',7,[.009,.010,.011]);
      const phase=r()*TAU, biais=(r()-.5)*.004, ampleur=.65+.35*r();
      // Trapèze gainé, plus étroit au sommet, légère torsion de la mousse.
      const contour=t=>{
        const h=sp(Math.sin(t),.57), w=sp(Math.cos(t),.57);
        const bruit=ampleur*(.008*Math.sin(3*t+phase)+.005*Math.sin(5*t-phase*.7));
        return [h*(1+bruit),w*(1-.18*h+bruit)+biais/.15*(.35+.65*h)];
      };
      const forme=(x,s,t,ry,rz,cy)=>{const [h,w]=contour(t), y=cy+ry*s*h;return [x-.16*(y-.15)+.0018*s*Math.sin(2*t+phase),y,rz*s*w];};
      const corps=(p,n,rings,ry,rz,cy)=>loft(p,n,rings,([x,s],t)=>forme(x,s,t,ry,rz,cy),[[rings[0][0]-.16*(cy-.15)-.003,cy,0],[rings.at(-1)[0]-.16*(cy-.15)+.003,cy,0]]);
      const n=loin?12:40;
      corps(coque,n,[[-.067,.80],[-.058,1],[-.033,.97]],.142,.139,.160);
      corps(cuir,n,loin?[[-.044,.88],[-.018,1],[.022,.98],[.055,.43]]:[[-.044,.88],[-.027,.98],[-.004,1],[.022,.98],[.042,.90],[.055,.68],[.060,.36]],.135,.135,.165);
      // Passepoil périphérique continu, volume arrondi solidaire de la housse.
      const ns=loin?12:40, nt=loin?4:7, pp=[], ff=[];
      for(let i=0;i<ns;i++) {
        const t=i*TAU/ns, q=forme(.022,.981,t,.135,.135,.165);
        const tangent=unit(sub(forme(.022,.981,t+.001,.135,.135,.165),forme(.022,.981,t-.001,.135,.135,.165)));
        const radial=unit(cross(tangent,[1,0,0])), avant=unit(cross(radial,tangent));
        for(let j=0;j<nt;j++){const a=j*TAU/nt, e=.0024*(1+.10*Math.sin(3*t+phase));pp.push(add(q,add(mul(radial,e*Math.cos(a)),mul(avant,e*Math.sin(a)))));}
      }
      for(let i=0;i<ns;i++)for(let j=0;j<nt;j++){
        const a=i*nt+j,b=i*nt+(j+1)%nt,c=((i+1)%ns)*nt+(j+1)%nt,d=((i+1)%ns)*nt+j;
        ff.push([a,d,c],[a,c,b]);
      }
      mesh(passepoil,pp,ff);
      if(!loin){
        const couture=piece('coutures',29.125,[.045,.042,.039]);
        // Echantillonnage en longueur d'arc : pas régulier de sellier, variations locales.
        const bord=t=>forme(.042,.90,t,.135,.135,.165), arc=[0];
        for(let i=1;i<=256;i++)arc.push(arc[i-1]+Math.hypot(...sub(bord(i*TAU/256),bord((i-1)*TAU/256))));
        const angle=d=>{let i=1;while(i<256&&arc[i]<d)i++;return (i-1+(d-arc[i-1])/(arc[i]-arc[i-1]))*TAU/256;};
        for(let i=0;i<44;i++){
          const d=(i+.28+.28*r())*arc[256]/44, longueur=.0048+.0016*r();
          const a=bord(angle(d-longueur/2)), b=bord(angle(d+longueur/2));
          a[0]+=.0020;b[0]+=.0020;
          fil(couture,a,b,.0009+.00022*r(),5);
        }
      }
      // Deux pattes verticales rigidifient le pied, têtes métalliques en retrait arrière.
      const rFix=rng(seed(o.graine)^0x85ebca6b);
      for(const signe of [-1,1]){
        const z=signe*.094+(rFix()-.5)*.002, y=.034+(rFix()-.5)*.002;
        const pattes=loin?4:12, nv=loin?6:12;
        const tab=(ring,t)=>{const a=t+(loin?Math.PI/4:0), k=loin?1/sp(Math.SQRT1_2,.45):1;return [ring[0],y+ring[1]*k*sp(Math.sin(a),.45),z+ring[2]*k*sp(Math.cos(a),.45)];};
        const ht=y;
        loft(attaches,pattes,loin?[[-.071,ht,.022],[-.032,ht*.88,.023]]:[[-.071,ht*.90,.022],[-.048,ht,.025],[-.032,ht*.88,.023]],tab,[[-.071,y,z],[-.032,y,z]]);
        const boulon=(ring,t)=>[ring[0],y+.005+ring[1]*Math.sin(t),z+ring[1]*Math.cos(t)];
        loft(vis,nv,loin?[[-.079,.009],[-.069,.010]]:[[-.082,.0065],[-.079,.010],[-.072,.0115],[-.069,.0115]],boulon,[[loin?-.079:-.082,y+.005,z],[-.069,y+.005,z]]);
        if(!loin)loft(empreintes,6,[[-.0827,.0038],[-.0818,.0038]],boulon,[[-.0827,y+.005,z],[-.0818,y+.005,z]]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
