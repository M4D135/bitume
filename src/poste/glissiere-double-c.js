(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='glissiere-double-c';
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 474;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle, séparées aux plis francs et aux coupes de la tôle.
  function mesh(piece,p,f){
    const inc=p.map(()=>[]), ns=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,i)=>t.forEach((j,k)=>{
      const a=sub(p[t[(k+1)%3]],p[j]),b=sub(p[t[(k+2)%3]],p[j]);
      inc[j].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,i)=>piece.tri.push(t.map(j=>p[j]).concat(t.map(j=>unit(inc[j].reduce((s,[k,w])=>dot(ns[i],ns[k])>.30?add(s,mul(ns[k],w)):s,[0,0,0]))))));
  }
  function strip(f,a,b,n){for(let j=0;j<n;j++){let k=(j+1)%n;f.push([a+j,b+j,b+k],[a+j,b+k,a+k]);}}
  // Profil W : deux crêtes larges, vallon central pour boulons, lèvres rabattues.
  // Coordonnées [hauteur relative, profondeur] de la face tournée vers la piste.
  const profil0=[[.151,.020],[.148,.005],[.132,-.013],[.111,-.048],[.092,-.069],[.070,-.076],[.049,-.069],[.027,-.035],[.015,-.005],[0,.008],[-.015,-.005],[-.027,-.035],[-.049,-.069],[-.070,-.076],[-.092,-.069],[-.111,-.048],[-.132,-.013],[-.148,.005],[-.151,.020]];
  const profil1=[[.151,.020],[.125,-.025],[.070,-.076],[.035,-.045],[0,.008],[-.035,-.045],[-.070,-.076],[-.125,-.025],[-.151,.020]];
  function lisse(piece,y,loin,r){
    const prof=loin?profil1:profil0, m=prof.length,n=m*2,p=[],f=[];
    const bosses=[-1.22,-.26,1.12].map(x=>[x+.22*(r()-.5),.17+.16*r(),.010+.014*r(),r()<.5?1:-1]);
    const xs=loin?[-2,0,2]:[-2,-1.86,-1.60,-1.34,-1.12,-.82,-.52,-.30,-.10,.25,.60,.90,1.16,1.50,1.86,2];
    for(const x of xs){
      // Pas de déformation aux chants : le module suivant se raccorde exactement.
      const taper=Math.min(1,(2-Math.abs(x))/.28);
      const ligne=prof.map(([h,z])=>{
        let d=0;for(const [cx,w,a,s] of bosses)d+=a*Math.exp(-(((x-cx)/w)**2))*(s*h>0?1:.12)*Math.exp(-(((Math.abs(h)-.070)/.065)**2));
        return [x,y+h,z+taper*(d+.0015*Math.sin(x*11+h*28))];
      });
      p.push(...ligne,...ligne.slice().reverse().map((v,j)=>add(v,[0,j===0?.002:j===m-1?-.002:0,.0055])));
    }
    for(let i=0;i<xs.length-1;i++)strip(f,i*n,(i+1)*n,n);
    // Fermeture des deux chants, sans éventail traversant les deux ondes.
    for(let j=0;j<m-1;j++){
      const k=n-1-j,base=(xs.length-1)*n;
      f.push([j,j+1,k-1],[j,k-1,k]);
      f.push([base+j,base+k-1,base+j+1],[base+j,base+k,base+k-1]);
    }
    mesh(piece,p,f);
  }
  // H laminé avec congés géométriques près de l'âme et ailes.
  function poteau(piece,x,loin){
    const z=.224,h=.923,a=.069,b=.072,t=.014,w=.011;
    const contour=[[-a,-b],[a,-b],[a,-b+t],[w,-b+t],[w,b-t],[a,b-t],[a,b],[-a,b],[-a,b-t],[-w,b-t],[-w,-b+t],[-a,-b+t]];
    // Dans le plan XZ le contour est antihoraire ; extrusion vers +Y.
    const ring=[];
    for(let i=0;i<contour.length;i++){
      const v=contour[i];if(loin){ring.push(v);continue;}
      for(const q of [contour[(i+11)%12],contour[(i+1)%12]]){
        const dx=q[0]-v[0],dz=q[1]-v[1],d=Math.hypot(dx,dz);ring.push([v[0]+.0024*dx/d,v[1]+.0024*dz/d]);
      }
    }
    const p=[],f=[],n=ring.length;
    for(const y of [0,h])for(const v of ring)p.push([x+v[0],y,z+v[1]]);
    strip(f,0,n,n);
    // Triangulation de la section concave, oreilles (plan XZ).
    const ids=ring.map((_,i)=>i),side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    while(ids.length>3){let found=false;for(let i=0;i<ids.length;i++){
      const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];
      if(side(ring[a],ring[b],ring[c])<=1e-12)continue;
      if(ids.some(j=>j!==a&&j!==b&&j!==c&&side(ring[a],ring[b],ring[j])>=-1e-12&&side(ring[b],ring[c],ring[j])>=-1e-12&&side(ring[c],ring[a],ring[j])>=-1e-12))continue;
      f.push([a,b,c],[n+a,n+c,n+b]);ids.splice(i,1);found=true;break;
    }if(!found)throw Error('section H');}
    f.push(ids.slice(),[n+ids[0],n+ids[2],n+ids[1]]);
    // Le flanc doit suivre le contour dans le sens opposé au fond.
    // strip démarre par une arête verticale, donc ordre adapté au plan XZ.
    mesh(piece,p,f);
  }
  // Entretoise pleine chanfreinée : profil octogonal dans le plan XY.
  function entretoise(piece,x,y,loin){
    const a=.048,b=.060,c=loin?0:.008,z0=.008,z1=.166;
    const ring=c?[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
    const n=ring.length,p=[],f=[];
    const sections=loin?[[z0,1],[z1,1]]:[[z0,.90],[z0+.008,1],[z1-.008,1],[z1,.90]];
    for(const [z,s] of sections)for(const v of ring)p.push([x+v[0]*s,y+v[1]*s,z]);
    for(let k=0;k<sections.length-1;k++)strip(f,k*n,(k+1)*n,n);
    // Le contour XY est CCW ; inverser uniquement les flancs.
    for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const k=(sections.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[k,k+i,k+i+1]);
    mesh(piece,p,f);
  }
  // Fixation : rondelle emboutie et tête bombée (anneaux concentriques).
  function boulon(piece,x,y,z,loin,r,rayon){
    const n=loin?6:12,phase=r()*Math.PI/n,p=[],f=[];
    const sections=loin?[[rayon,z+.015],[rayon*.62,z-.008]]:[[rayon*.92,z+.015],[rayon,z-.001],[rayon*.85,z-.004],[rayon*.60,z-.009],[rayon*.28,z-.012]];
    for(const [rad,d] of sections)for(let i=0;i<n;i++){
      const t=phase+i*2*Math.PI/n;p.push([x+rad*Math.cos(t),y+rad*Math.sin(t),d]);
    }
    for(let i=0;i<sections.length-1;i++)strip(f,i*n,(i+1)*n,n);
    const k=(sections.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[k,k+i+1,k+i]);
    mesh(piece,p,f);
  }
  // Acier inerte : saison et vent ne changent ni géométrie ni teinte.
  B.poste[NOM]={placement:{recul:[.55,.90],pas:4,souplesse:0,rayon:2.05,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,mat,couleur,groupe:NOM,tri:[]};pieces.push(p);return p;};
    const haut=piece('lisse-haute',1.125,[.34,.29,.25]),bas=piece('lisse-basse',1.125,[.30,.26,.23]);
    const posts=piece('poteaux-h',1.125,[.22,.21,.195]),supports=piece('entretoises',1.125,[.18,.17,.155]);
    const boulons=piece('boulons',1.25,[.42,.37,.31]);
    for(const [p,y,i] of [[haut,.758,0],[bas,.386,1]]){
      lisse(p,y,loin,rng(g^Math.imul(i+1,0x9e3779b1)));
      for(const x of [-1,1]){
        entretoise(supports,x,y,loin);
        boulon(boulons,x,y,-.002,loin,rng(g^Math.imul((i+1)*7+(x+1),0x85ebca6b)),.026);
      }
      if(!loin)for(const x of [-1.94,1.94])boulon(boulons,x,y,.001,true,rng(g^Math.imul(i+3,0x45d9f3b)),.017);
    }
    for(const x of [-1,1])poteau(posts,x,loin);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
