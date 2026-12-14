(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Affleurement de la maquette 02. x : longueur, y : altitude, z : droite.
  // La paroi visible regarde -z ; le versant se prolonge derrière (+z).
  const NOM = 'falaise-strates-a';
  const TAU = 2 * Math.PI;
  const PALETTE = {
    ardoise: [.133, .127, .117], gris: [.167, .162, .153], quartz: [.193, .184, .171],
    schiste: [.151, .146, .137], fer: [.172, .140, .107], ocre: [.189, .157, .117],
    cassure: [.187, .176, .158], eboulis: [.132, .122, .106], eclats: [.216, .202, .177]
  };
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const lerp = (a,b,t) => a+(b-a)*t;
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => {
      s = (s+0x6d2b79f5)>>>0;
      let t = Math.imul(s^(s>>>15),1|s);
      t ^= t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Normales interpolées sur les surfaces d'une même cassure ; les angles
  // dièdres vifs restent des arêtes de roche, non des bourrelets arrondis.
  function mesh(piece,p,f) {
    const voisins = p.map(()=>[]);
    const ns = f.map(t => unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,i)=>t.forEach((v,j)=>{
      const a=sub(p[t[(j+1)%3]],p[v]), b=sub(p[t[(j+2)%3]],p[v]);
      voisins[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((t,i)=>{
      const n=ns[i];
      const normals=t.map(v=>{
        let a=[0,0,0];
        for(const [j,w] of voisins[v]) if(dot(n,ns[j])>.80) a=add(a,mul(ns[j],w));
        return unit(a);
      });
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...normals]);
    });
  }
  function slab(piece,rings) {
    const k=rings[0].length, p=rings.flat(), f=[];
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<k;j++) {
      const a=i*k+j,b=i*k+(j+1)%k,c=b+k,d=a+k;
      // Alternance des diagonales, aucune ligne de triangulation régulière.
      if((i+j)%2) f.push([a,b,d],[b,c,d]); else f.push([a,b,c],[a,c,d]);
    }
    const end=p.length-k;
    for(let j=1;j<k-1;j++) {
      f.push([k-1,j,j-1],[end+k-1,end+j-1,end+j]);
    }
    // La dernière diagonale est le bord du polygone ; les deux derniers
    // éventails (j=k-2) complètent exactement les extrémités.
    mesh(piece,p,f);
  }
  // Pierre anguleuse à facettes et sommet décentré, véritable volume fermé.
  function rock(piece,r,x,z,y,rx,rz,h,loin,adosse=false) {
    const n=loin?6:5, phase=r()*TAU;
    const derive=adosse?rz*.65:0;
    const p=[[x,y,z],[x+rx*(r()-.5)*.64,y+h,z+rz*(r()-.5)*.64+derive]],f=[];
    for(let j=0;j<n;j++) {
      const a=phase+j*TAU/n, c=Math.cos(a),s=Math.sin(a), k=.77+.23*r();
      p.push([x+rx*c*k,y+h*(.12+.14*r()),z+rz*s*k+derive*.18]);
      if(!loin) p.push([x+rx*(c*(.48+.34*r())+.10*(r()-.5)),y+h*(.66+.23*r()),z+rz*(s*(.53+.31*r())+.10*(r()-.5))+derive*.77]);
    }
    for(let j=0;j<n;j++) {
      const a=2+j*(loin?1:2), b=2+(j+1)%n*(loin?1:2);
      if(loin) f.push([0,a,b],[1,b,a]);
      else f.push([0,a,b],[a,a+1,b],[b,a+1,b+1],[1,b+1,a+1]);
    }
    // x,z parcourus dans le sens positif : le disque inférieur pointe -y.
    mesh(piece,p,f);
  }
  // Silhouette estimée en proportions relatives sur l'affleurement central :
  // pointe basse à gauche, épaule haute à droite, extrémités noyées dans le sol.
  const PROFIL=[.40,.65,.95,1.13,1.31,1.32,1.48,1.42,1.66,1.58,1.89,1.80,2,1.93,1.85,1.60,1.71,1.41,1.16,.85,.58];
  const PENDAGE=[0,.10,.19,.33,.41,.57,.67,.78,.92,1];
  const TEINTES=['ardoise','gris','schiste','fer','quartz','gris','ocre','schiste','cassure'];
  B.poste[NOM] = {
    placement: { recul:[1.4,4.2],pas:5.2,souplesse:0,rayon:2.25,raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[], registre=Object.create(null);
      const piece=nom=>{
        if(!registre[nom]) { const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:23,couleur:PALETTE[nom].slice(),groupe:NOM}; registre[nom]=p;pieces.push(p); }
        return registre[nom];
      };
      const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const n=loin?6:20, limites=loin?[0,2,4,6,8,9]:[0,1,2,3,4,5,6,7,8,9];
      const colonnes=[];
      for(let i=0;i<=n;i++) {
        const r=tirage(1,i), t=i/n, x=-2+4*t+(i&&i<n?.075*(r()-.5):0);
        const q=t*20, a=Math.min(19,Math.floor(q));
        const h=Math.min(2,Math.max(.26,lerp(PROFIL[a],PROFIL[a+1],q-a)+.10*(r()-.5)));
        const front=-.61+.095*Math.sin(13*t)+.16*(r()-.5), back=.57+.13*Math.sin(7*t)+.12*(r()-.5);
        colonnes.push({x,h,front,back,t,joint:.11*(r()-.5)});
      }
      // LOD : même échelle, même sommet et mêmes grandes familles minérales.
      const sommet=colonnes.reduce((a,b)=>a.h>b.h?a:b); sommet.h=2;
      function bord(c,j) {
        const t=PENDAGE[j];
        // Les lits plongent ensemble ; la crête irrégulière ne dicte pas
        // la pente de chaque strate. Le terme monotone évite les croisements.
        const plan=Math.max(0,Math.min(1,(1.86*t+.25*c.x-.20)/c.h));
        const v=j===0?0:j===9?1:.60*t+.40*plan;
        const y=c.h*v+.013*Math.sin(c.t*19+j*.63)*Math.sin(Math.PI*t);
        const z=c.front+.45*v+.058*Math.sin(c.t*28+j*1.7)+c.joint*Math.sin(j*.93);
        const x=c.x+.064*Math.sin(c.t*17+j*.71)*Math.sin(Math.PI*c.t);
        return {avant:[x,y,z],arriere:[c.x,y,c.back-.12*t]};
      }
      for(let j=0;j<limites.length-1;j++) {
        const bas=limites[j],haut=limites[j+1];
        const rings=colonnes.map((c,i)=>{
          const a=bord(c,bas), b=bord(c,haut), r=tirage(2,bas*97+i);
          const milieu=[lerp(a.avant[0],b.avant[0],.5),lerp(a.avant[1],b.avant[1],.35+.30*r()),lerp(a.avant[2],b.avant[2],.5)-(.004+.049*r())];
          return loin?[a.avant,b.avant,b.arriere,a.arriere]:[a.avant,milieu,b.avant,b.arriere,a.arriere];
        });
        slab(piece(TEINTES[bas]),rings);
      }
      // Écailles et blocs détachés de la paroi : les joints sont obliques,
      // les plus gros blocs s'appuient au pied, les éclats s'éparpillent devant.
      const blocs=loin?4:21;
      for(let i=0;i<blocs;i++) {
        const r=tirage(3,i), x=-1.76+3.52*(i+.08+.84*r())/blocs;
        const rx=.09+.24*r(),rz=.10+.19*r(),h=.21+.44*r();
        const c=colonnes[Math.round((x+2)*n/4)];
        const y=i%4===0?0:Math.min(c.h*.70,.10+.98*r());
        let bas=0;
        while(bas<8&&bord(c,bas+1).avant[1]<y) bas++;
        const a=bord(c,bas).avant,b=bord(c,bas+1).avant;
        const z=lerp(a[2],b[2],(y-a[1])/(b[1]-a[1]))+rz*.36;
        rock(piece(i%5===0?'quartz':i%3===0?'cassure':'schiste'),r,x,z,y,Math.min(rx,2-Math.abs(x)),rz,Math.min(h,c.h-y-.02),loin,true);
      }
      const cailloux=loin?8:34;
      for(let i=0;i<cailloux;i++) {
        const r=tirage(4,i),x=-1.86+3.72*r(),c=colonnes[Math.round((x+2)*n/4)];
        const d=r(), size=.06+.18*(1-d)*(1-d)+.05*r();
        const rx=Math.min(size,2-Math.abs(x)),rz=size*(.55+.45*r());
        const z=c.front-.035-.35*d, h=size*(.36+.65*r());
        rock(piece(i%4===0?'eclats':i%4===1?'fer':'eboulis'),r,x,z,0,rx,rz,h,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
