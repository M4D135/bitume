(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Afficheur frontal (+x), z vers la droite, y vers le haut. Construction en mm,
  // conversion aux mètres à l'émission. Aucune horloge interne ni texture.
  const NOM = 'route-preview', PERIODE = 6;
  const instances = new WeakMap();
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const v3 = (x,p) => [x*.001,p[1]*.001,p[0]*.001];
  const phase = t => t-Math.floor(t);
  const tours = t => {const r=t%PERIODE;return (r<0?r+PERIODE:r)/PERIODE;};
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 71;
  }
  function alea(g) {
    let s=g>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Orientation par volume signé ; interpolation pondérée par angle, avec
  // rupture de normales aux plis vifs, jamais entre volumes distincts.
  function maillage(piece,p,f) {
    const o=p[0]; let vol=0;
    for(const [a,b,c] of f) vol+=dot(sub(p[a],o),cross(sub(p[b],o),sub(p[c],o)));
    if(vol<0) for(const t of f) [t[1],t[2]]=[t[2],t[1]];
    const adj=p.map(()=>[]), normals=[];
    f.forEach((t,i)=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));normals.push(n);
      for(let j=0;j<3;j++) {
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        adj[a].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      }
    });
    f.forEach((t,i)=>{
      const n=normals[i]; const ns=t.map(k=>{
        let s=[0,0,0];for(const [j,w] of adj[k]) if(dot(n,normals[j])>.15) s=add(s,mul(normals[j],w));
        return unit(s);
      });
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...ns]);
    });
    return p;
  }
  // Anneaux de même cardinalité : tube fermé ou corps plein avec deux fonds.
  function anneaux(piece,profils,ferme) {
    const n=profils[0].length,m=profils.length,p=profils.flat(),f=[];
    for(let k=0;k<(ferme?m:m-1);k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,d=((k+1)%m)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme) for(let i=1;i<n-1;i++) f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    return maillage(piece,p,f);
  }
  function rectangle(x,w,h,r,segments) {
    const p=[];
    for(let k=0;k<4;k++) {
      const a=k*Math.PI/2, z=(k===0||k===3?1:-1)*(w-r), y=30+(k<2?1:-1)*(h-r);
      for(let j=0;j<=segments;j++) {
        const t=a+j*Math.PI/(2*segments);p.push(v3(x,[z+r*Math.cos(t),y+r*Math.sin(t)]));
      }
    }
    return p;
  }
  const boitier=(piece,profils,n,ferme=false)=>anneaux(piece,profils.map(p=>rectangle(...p,n)),ferme);
  function trace(g) {
    const r=alea(g), angles=[[-39,32],[-29,45],[-8,47],[3,34],[24,46],[39,37],[34,19],[15,11],[-4,21],[-30,12]]
      .map(p=>p.map(v=>v+(r()-.5)*2.2));
    const points=[], virages=[];
    for(let i=0;i<angles.length;i++) {
      const a=angles[(i+angles.length-1)%angles.length],b=angles[i],c=angles[(i+1)%angles.length];
      const u=unit(sub(b,a)),v=unit(sub(c,b)),angle=Math.acos(Math.max(-1,Math.min(1,dot(u,v))));
      const coupe=1.5+1.6*angle/Math.PI;
      points.push(sub(b,mul(u,coupe)),add(b,mul(v,coupe)));
      virages.push({b,u,v,angle,i});
    }
    const normales=points.map((p,i)=>{
      const u=unit(sub(p,points[(i+points.length-1)%points.length])),v=unit(sub(points[(i+1)%points.length],p));
      const a=[-u[1],u[0]],b=[-v[1],v[0]],n=unit(add(a,b));return mul(n,1/dot(n,a));
    });
    const cumul=[0];for(let i=0;i<points.length;i++) cumul.push(cumul[i]+Math.hypot(...sub(points[(i+1)%points.length],points[i])));
    virages.sort((a,b)=>b.angle-a.angle||a.i-b.i);
    return {points,normales,cumul,virages};
  }
  function ruban(piece,t,profils) {
    anneaux(piece,profils.map(([x,w])=>t.points.map((p,i)=>v3(x,add(p,mul(t.normales[i],w))))),true);
  }
  function fleche(piece,v,x0,x1) {
    const n=unit(sub(v.v,v.u)),u=[-n[1],n[0]], b=add(v.b,mul(n,4.7));
    // Chevron creux : sa pointe vise le sommet et son ouverture encode l'angle.
    const largeur=.85+.65*v.angle/Math.PI, bras=add(b,mul(n,.95));
    const pts=[add(b,mul(n,-1.25)),add(bras,mul(u,largeur)),add(b,mul(n,-.28)),add(bras,mul(u,-largeur))];
    anneaux(piece,[pts.map(p=>v3(x0,p)),pts.map(p=>v3(x1,p))],false);
  }
  function disque(piece,profil,n) {
    return anneaux(piece,profil.map(([x,r])=>Array.from({length:n},(_,i)=>v3(x,[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]))),false);
  }
  // Déplacement sans allocation : parcours à vitesse constante en longueur
  // d'arc, même tracé et même période aux deux niveaux. Temps en secondes.
  function deplacer(s,t) {
    const {points,cumul}=s.trace, n=points.length;
    const d=phase(t)*cumul[n];let i=0;while(i<n-1&&cumul[i+1]<=d)i++;
    const a=points[i],b=points[(i+1)%n],k=(d-cumul[i])/(cumul[i+1]-cumul[i]);
    const z=(a[0]+(b[0]-a[0])*k)*.001,y=(a[1]+(b[1]-a[1])*k)*.001;
    for(let j=0;j<s.sommets.length;j++) {const p=s.sommets[j],o=s.origines[j];p[1]=o[1]+y;p[2]=o[2]+z;}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.051,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const t=trace(graineEntiere(o.graine)),n=loin?1:4;
      boitier(piece('carter',7.375,[.018,.015,.013]),loin?[[-3.4,50,30,4],[2.5,50,30,4]]:[[-3.4,48.5,28.5,3],[-2.2,50,30,4],[1.3,50,30,4],[2.7,48.8,28.8,3.8]],n);
      if(!loin) boitier(piece('liseret',1.125,[.26,.158,.085]),[[2.1,48.8,28.8,3.8],[3.1,48.8,28.8,3.8],[3.5,48.1,28.1,3.4],[2.9,47.4,27.4,3.1]],n,true);
      boitier(piece('ecran',7,[.003,.0035,.004]),[[2.5,47.2,27.2,3],[3.45,47.2,27.2,3]],n);
      if(!loin) ruban(piece('assise-route',7.375,[.10,.049,.015]),t,[[3.48,-1.16],[3.75,-1.16],[3.95,-.94],[3.95,.94],[3.75,1.16],[3.48,1.16]]);
      ruban(piece('route',17,[.94,.34,.025]),t,loin?[[3.5,-.73],[4.25,-.73],[4.25,.73],[3.5,.73]]:[[3.9,-.73],[4.1,-.73],[4.35,-.54],[4.35,.54],[4.1,.73],[3.9,.73]]);
      if(!loin) ruban(piece('filet',16,[1,.64,.17]),t,[[4.34,-.20],[4.46,-.20],[4.46,.20],[4.34,.20]]);
      const marque=piece('angles',18.125,[.72,.29,.045]);
      t.virages.slice(0,loin?2:5).forEach(v=>fleche(marque,v,3.5,3.95));
      const curseur=piece('curseur',16,loin?[1,.77,.31]:[1,.51,.075]);
      const sommets=disque(curseur,loin?[[4.48,1.8],[5.3,1.8]]:[[4.48,2.05],[4.88,2.05],[5.26,1.64],[5.4,1.44]],loin?8:24);
      if(!loin) sommets.push(...disque(piece('curseur-coeur',16,[1,.87,.49]),[[5.4,1.32],[5.7,1.22],[5.88,.9]],24));
      const s={trace:t,sommets,origines:sommets.map(p=>p.slice())};instances.set(pieces,s);
      deplacer(s,Number.isFinite(o.phase)?o.phase:Number.isFinite(o.temps)?tours(o.temps):0);
      return pieces;
    },
    // Optionnel : déplacer la pièce existante plutôt que rappeler creer.
    // phase dans creer en tours ; actualiser reçoit le temps absolu en secondes.
    actualiser(pieces,temps) {const s=instances.get(pieces);if(!s)return false;deplacer(s,Number.isFinite(temps)?tours(temps):0);return true;}
  };
})(globalThis.BITUME=globalThis.BITUME||{});
