(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'flaque-creux-c', TAU = 2 * Math.PI, EAU = .0042;
  const PALETTE = {
    enrobe: [7, [.075,.062,.055]],
    humide: [17, [.053,.045,.040]],
    eau: [17, [.039,.043,.045]],
    silex: [23, [.115,.104,.091]],
    calcaire: [23, [.174,.157,.137]],
    basalte: [23, [.061,.056,.052]]
  };
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const d = Math.hypot(...a); return d > 0 ? a.map(v => v/d) : [0,1,0]; };
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 481;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  function rng(s) {
    return () => { s = (s+0x6d2b79f5)>>>0; let t = Math.imul(s^(s>>>15),1|s);
      t ^= t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Normales partagées sur la surface supérieure, mais pas à travers les
  // plis enterrés. Les faces sont orientées explicitement (x,z antihoraire).
  function mesh(p,f) {
    const n = p.map(() => [0,0,0]);
    for (const [a,b,c] of f) {
      const v = unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))), ids=[a,b,c];
      for(let k=0;k<3;k++) {
        const i=ids[k],u=sub(p[ids[(k+1)%3]],p[i]),w=sub(p[ids[(k+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),u.reduce((s,x,j)=>s+x*w[j],0));
        for(let j=0;j<3;j++) n[i][j]+=v[j]*angle;
      }
    }
    const u = n.map(unit);
    return f.map(([a,b,c]) => [p[a],p[b],p[c],u[a],u[b],u[c]]);
  }
  function plat(a,b,c) {
    const n = unit(cross(sub(b,a),sub(c,a)));
    return [a,b,c,n,n,n];
  }
  function dessus(rings,centre,grain) {
    const n = rings[0].length, p = rings.flat(), f=[];
    if (centre) { const i=p.push(centre)-1; for(let j=0;j<n;j++) f.push([i,(j+1)%n,j]); }
    for(let k=0;k<rings.length-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=a+n,d=b+n;
      f.push([a,d,c],[a,b,d]);
    }
    // Subdivision locale du revêtement : les éclats de gravier font varier
    // la pente réelle, pas seulement la normale ou la couleur. Aucun T-joint.
    if (grain) {
      const q=grain.r, fin=f.length;
      for(let i=grain.debut;i<fin;i+=3) {
        const [a,b,c]=f[i], v=p[a].map((x,d)=>(x+p[b][d]+p[c][d])/3);
        v[1]=Math.max(.0005,v[1]+(.5-q())*.0045);
        const k=p.push(v)-1;
        f[i]=[a,b,k];f.push([b,c,k],[c,a,k]);
      }
    }
    return {p,f,tri:mesh(p,f)};
  }
  // Fermeture des volumes : les capots et les flancs utilisent leurs propres
  // normales ; ils ne tirent jamais les normales de la chaussée vers le bas.
  function fermer(tri,interieur,exterieur,bas,centre) {
    const n=exterieur.length, sol=p=>[p[0],bas,p[2]], ext=exterieur.map(sol), inn=interieur&&interieur.map(sol);
    for(let i=0;i<n;i++) {
      const j=(i+1)%n,a=exterieur[i],b=exterieur[j];
      tri.push(plat(a,ext[j],ext[i]),plat(a,b,ext[j]));
      if(inn) {
        const c=interieur[i],d=interieur[j];
        tri.push(plat(c,inn[i],inn[j]),plat(c,inn[j],d));
        tri.push(plat(inn[i],ext[i],ext[j]),plat(inn[i],ext[j],inn[j]));
      } else tri.push(plat([centre[0],bas,centre[2]],ext[i],ext[j]));
    }
  }
  function caillou(piece,x,y,z,rx,rz,h,angle,r,loin) {
    const n=6,p=[[x,y,z],[x+.12*rx*Math.cos(angle),y+h,z+.12*rz*Math.sin(angle)]],f=[];
    for(let i=0;i<n;i++) {
      const a=i*TAU/n+angle, k=.83+.17*r(), dx=rx*Math.cos(a)*k,dz=rz*Math.sin(a)*k;
      p.push([x+dx,y+h*.32,z+dz]);
      if(!loin) p.push([x+dx*.66,y+h*(.68+.12*r()),z+dz*.66]);
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      if(loin) f.push([0,2+i,2+j],[1,2+j,2+i]);
      else {const a=2+2*i,b=2+2*j; f.push([0,a,b],[a,a+1,b+1],[a,b+1,b],[1,b+1,a+1]);}
    }
    piece.tri.push(...mesh(p,f));
  }
  B.poste[NOM] = {
    placement: {recul:[0,.28],pas:28,souplesse:0,rayon:1.04,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[], part=nom=>{const [mat,couleur]=PALETTE[nom];const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
      const r=rng(s), phases=Array.from({length:6},()=>r()*TAU), n=loin?12:48;
      function bord(a) {
        const c=Math.cos(a),t=Math.sin(a),v=.12*Math.sin(3*a+phases[0])+.07*Math.sin(5*a+phases[1])+.035*Math.sin(9*a+phases[2])+.018*Math.sin(17*a+phases[4]);
        return [.8*c*(1+v*t*t),.46*t*(1+v)+.025*Math.cos(2*a+phases[3])];
      }
      function point(a,dr,y) {
        const [x,z]=bord(a),d=Math.hypot(x,z);
        return [x+dr*x/d,y,z+dr*z/d];
      }
      const ring=(dr,y)=>Array.from({length:n},(_,i)=>{const a=i*TAU/n;return point(a,dr(a),y(a));});
      const relief=a=>.0035*Math.sin(4*a+phases[4])+.0025*Math.sin(11*a+phases[5])+.0015*Math.sin(19*a+phases[0]);
      const largeur=a=>.068+.029*Math.sin(3*a+phases[2])+.012*Math.sin(7*a+phases[0]);
      const e=ring(()=>0,()=>EAU), joint=ring(largeur,a=>.014+relief(a));
      const bordSec=ring(a=>.17+.02*Math.sin(5*a+phases[1]),()=>.0008);
      const mouille=loin?[e,joint]:[e,ring(a=>largeur(a)*.35,a=>.008+relief(a)*.36),joint];
      const sec=loin?[joint,bordSec]:[joint,ring(a=>largeur(a)*.55+.085,a=>.007+relief(a)*.45),bordSec];
      const centre=[0,.0007,0];
      // Une seule nappe de normales sur les deux matières du profil du creux.
      const nb=n*(2*mouille.length-1), humide=part('humide'), enrobe=part('enrobe');
      const haut=dessus(mouille.concat(sec.slice(1)),centre,loin?null:{debut:nb,r:rng(s^0x62a9d9ed)}).tri;
      humide.tri.push(...haut.slice(0,nb)); enrobe.tri.push(...haut.slice(nb));
      fermer(humide.tri,null,joint,0,centre);
      fermer(enrobe.tri,joint,bordSec,0,null);
      const eau=part('eau'), eauHaut=dessus([e],[0,EAU,0]);
      eau.tri.push(...eauHaut.tri); fermer(eau.tri,null,e,.001,[0,EAU,0]);
      const pierres=['silex','calcaire','basalte'].map(part);
      const compte=loin?7:31;
      for(let i=0;i<compte;i++) {
        const q=rng(s^Math.imul(i+1,0x9e3779b1));
        // Groupes inégaux : des grains pris dans le ménisque et d'autres dans le bitume.
        const a=((i%13)*2.39996323+.18*Math.floor(i/13)+.18*q())%TAU;
        const t=a*n/TAU, j=Math.floor(t), k=(j+1)%n, u=t-j;
        const v=-.12+.78*q(), l=loin?joint:mouille[1];
        const p=e[j].map((x,d)=>x+(e[k][d]-x)*u);
        const b=l[j].map((x,d)=>x+(l[k][d]-x)*u);
        const rx=.003+.008*q(), rz=rx*(.55+.45*q()), h=.0045+.006*q();
        const x=p[0]+(b[0]-p[0])*v,z=p[2]+(b[2]-p[2])*v;
        const y=Math.max(.0005,EAU+(b[1]-EAU)*Math.max(0,v)-h*.36);
        caillou(pierres[i%3],x,y,z,rx,rz,h,q()*TAU,q,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
