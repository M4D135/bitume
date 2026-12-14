(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Éclats de roche concassée, échelle métrique. Trois gris-bruns linéaires.
  const NOM = 'gravier-bord-c', TAU = 2 * Math.PI;
  const PALETTE = [[.074, .063, .052], [.128, .113, .096], [.208, .183, .151]];
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function entier(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 480;
  }
  function alea(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Enveloppe convexe d'un petit nuage irrégulier (7 à 9 sommets).
  // Le signe de chaque plan donne directement l'orientation extérieure.
  function coque(p) {
    const f=[];
    for(let i=0;i<p.length-2;i++) for(let j=i+1;j<p.length-1;j++) for(let k=j+1;k<p.length;k++) {
      const n=cross(sub(p[j],p[i]),sub(p[k],p[i]));
      let pos=false,neg=false;
      for(let l=0;l<p.length;l++) if(l!==i&&l!==j&&l!==k) {
        const d=dot(n,sub(p[l],p[i]));
        if(d>0) pos=true; else if(d<0) neg=true;
        if(pos&&neg) break;
      }
      if(!(pos&&neg)) f.push(pos?[i,k,j]:[i,j,k]);
    }
    return f;
  }
  // Normales par angle de coin : adoucissement des arêtes sans effacer les
  // plans de cassure. Repli local vers la face pour les coins très aigus.
  function ecrire(piece,p,f,melange) {
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const t of f) {
      const v=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      faces.push(v);
      for(let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        n[i]=add(n[i],mul(v,angle));
      }
    }
    const lisses=n.map(v=>Math.hypot(...v)>0?unit(v):[0,1,0]);
    for(let j=0;j<f.length;j++) {
      const t=f[j], v=faces[j];
      const normales=t.map(i=>{
        const s=lisses[i], m=dot(s,v)<.12?Math.max(melange,.55):melange;
        return unit(add(mul(s,1-m),mul(v,m)));
      });
      piece.tri.push([...t.map(i=>p[i]),...normales]);
    }
  }
  // Fond minéral compacté, pas un bloc : épaisseur millimétrique, bords
  // effilés et ondulés, surface légèrement irrégulière, dessous fermé.
  function lit(piece,r,loin) {
    const nx=loin?8:14, nz=loin?3:5, p=[], f=[];
    for(let i=0;i<=nx;i++) {
      const x=-1+2*i/nx;
      const g=i===0||i===nx?0:.068*r(), d=i===0||i===nx?0:.055*r();
      for(let j=0;j<=nz;j++) {
        const z=(-.3+g)+(.6-g-d)*j/nz;
        const limite=i===0||i===nx||j===0||j===nz;
        p.push([x+(limite?0:.025*(r()-.5)),limite?0:.0005+.0033*r(),z+(limite?0:.020*(r()-.5))]);
      }
    }
    const id=(i,j)=>i*(nz+1)+j;
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) {
      const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
      const coinAC=(i===0&&j===0)||(i===nx-1&&j===nz-1);
      const coinBD=(i===0&&j===nz-1)||(i===nx-1&&j===0);
      if(coinBD||(!coinAC&&(i+j)%2)) f.push([a,d,b],[d,c,b]);
      else f.push([a,d,c],[a,c,b]);
    }
    ecrire(piece,p,f,0);
    // Le dessous suit les colonnes du lit : pas d'éventail central qui
    // déborderait d'une rive concave. Même périmètre que le dessus.
    const n=[0,-1,0];
    const bas=(a,b,c)=>piece.tri.push([p[a],p[b],p[c],n,n,n]);
    for(let i=0;i<nx;i++) {
      const a=id(i,0),b=id(i+1,0),c=id(i+1,nz),d=id(i,nz);
      if(i===0) {
        bas(b,c,d);
        for(let j=nz;j>0;j--)bas(b,id(i,j),id(i,j-1));
      } else if(i===nx-1) {
        for(let j=0;j<nz;j++)bas(a,id(i+1,j),id(i+1,j+1));
        bas(a,c,d);
      } else {bas(a,b,c);bas(a,c,d);}
    }
  }
  // Éclats différents : anneau inférieur de trois/quatre coins, plateau
  // supérieur décentré, trois coins ou davantage. Un talon enfoui à y=0.
  // Le diamètre est la plus grande distance entre deux sommets, 10–40 mm.
  function caillou(piece,c,r,loin,detail) {
    const az=r()*TAU, cos=Math.cos(az), sin=Math.sin(az);
    const aspect=.45+.52*r(), hauteur=.24+.57*r();
    const p=[[.17*(r()-.5),0,.17*(r()-.5)]];
    const bas=loin?3:4, haut=loin?3:detail?4:3;
    const phase=r()*TAU;
    for(let i=0;i<bas;i++) {
      const a=phase+TAU*(i+.55*(r()-.5))/bas, rad=.65+.35*r();
      p.push([Math.cos(a)*rad,hauteur*(.16+.30*r()),Math.sin(a)*rad*aspect]);
    }
    const dx=.46*(r()-.5),dz=.46*(r()-.5), incline=.55*(r()-.5);
    for(let i=0;i<haut;i++) {
      const a=phase+.35+TAU*(i+.45*(r()-.5))/haut,rad=.34+.45*r();
      const x=Math.cos(a)*rad+dx,z=Math.sin(a)*rad*aspect+dz;
      p.push([x,hauteur*(.78+.22*r()+incline*x),z]);
    }
    const f=coque(p);
    let diam=0;
    for(let i=0;i<p.length;i++) for(let j=0;j<i;j++) diam=Math.max(diam,Math.hypot(...sub(p[i],p[j])));
    const s=c.d/diam;
    const q=p.map(([x,y,z])=>[c.x+s*(x*cos-z*sin),s*y,c.z+s*(x*sin+z*cos)]);
    ecrire(piece,q,f,.30);
  }
  function creer(options) {
    const o=options&&typeof options==='object'?options:{}, g=entier(o.graine), loin=o.niveau===1;
    const r=alea(g^0x90d133cd), pts=[];
    const pieces=PALETTE.map((couleur,i)=>({nom:'poste-'+NOM+'-gris-'+i,tri:[],mat:23,couleur:couleur.slice(),groupe:NOM}));
    lit(pieces[0],alea(g^0x7d1f3771),loin);
    // Les 36 plus gros éclats sont conservés au LOD. Une implantation
    // stratifiée et décalée évite les trous sur la bande lointaine.
    for(let i=0;i<36;i++) {
      const d=.027+.013*r(), ix=i%12, iz=Math.floor(i/12);
      const x=-1+.025+(1.95/12)*(ix+.15+.70*r());
      const z=-.275+(.55/3)*(iz+.15+.70*r());
      pts.push({x,z,d,teinte:i<3?i:Math.floor(3*r())});
    }
    // Tirage indépendant des formes : amas lâches et petits intervalles,
    // pas de grille apparente. La décroissance vers la chaussée est douce.
    const amas=Array.from({length:7},(_,i)=>[-.88+1.76*(i+.1+.8*r())/7, -.16+.34*r()]);
    for(let i=36;i<(loin?36:260);i++) {
      const d=.010+.030*Math.pow(r(),.53);
      let x,z;
      for(let j=0;j<240;j++) {
        if(i%5<3&&j<180) {
          const a=amas[Math.floor(r()*amas.length)], angle=r()*TAU, dist=Math.sqrt(r());
          x=a[0]+.16*dist*Math.cos(angle);
          z=a[1]+.105*dist*Math.sin(angle);
          if(Math.abs(x)>1-d||Math.abs(z)>.3-d) continue;
        } else {
          x=(2*r()-1)*(1-d);
          z=(2*Math.pow(r(),.82)-1)*(.3-d);
        }
        if(pts.every(p=>Math.hypot(p.x-x,p.z-z)>.44*(p.d+d))) break;
      }
      pts.push({x,z,d,teinte:Math.floor(3*r())});
    }
    for(let i=0;i<(loin?36:260);i++) {
      const c=pts[i], rr=alea(g^Math.imul(i+1,0x9e3779b1));
      caillou(pieces[c.teinte],c,rr,loin,i%13<4);
    }
    return pieces;
  }
  // Bande axée sur x, sol y=0, côté route vers -z ; rayon enveloppant.
  B.poste[NOM]={placement:{recul:[.30,.42],pas:2,souplesse:0,rayon:Math.hypot(1,.3),raccord:2},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
