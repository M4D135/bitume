(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'entree-air-nouse';
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  // Normales par sommet pondérées par angle, y compris au col concave.
  // Les indices suivent la surface, pas un test de convexité au centre.
  function mesh(piece,p,f) {
    const n=p.map(()=>[0,0,0]);
    for(const t of f) {
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const s=n.map(unit);
    for(const t of f) {
      const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      // Au pli rentrant, ne jamais lisser une normale à travers la matière.
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(s[i],d)>.08?s[i]:d)]);
    }
  }
  // u = travers du capot (z), v = avant (x). Contour CCW vu du dessus.
  function contour(loin) {
    if(loin) return [[.125,.06],[0,.021],[-.125,.06],[-.125,-.06],[0,-.021],[.125,-.06]];
    const q=[[.125,0],[.125,.045],[.117,.06],[.105,.058],[.018,.024],[0,.021]];
    const haut=q.concat(q.slice(0,-1).reverse().map(([u,v])=>[-u,v]));
    return haut.concat(haut.slice(1,-1).reverse().map(([u,v])=>[u,-v]));
  }
  function rings(piece,c,z,profil,ferme) {
    const n=c.length,p=[],f=[];
    for(const [s,y] of profil) for(const [u,v] of c) p.push([v*s,y,z+u*s]);
    for(let k=0;k<profil.length-(ferme?0:1);k++) {
      const l=(k+1)%profil.length;
      for(let i=0;i<n;i++) {
        const j=(i+1)%n,a=k*n+i,b=k*n+j,d=l*n+i,e=l*n+j;
        f.push([a,b,e],[a,e,d]);
      }
    }
    if(!ferme) {
      // Les anneaux commencent sous le conduit et se terminent sur son fond interne.
      const a=p.length,b=a+1,last=(profil.length-1)*n;
      p.push([0,profil[0][1],z],[0,profil[profil.length-1][1],z]);
      for(let i=0;i<n;i++) {
        const j=(i+1)%n;
        f.push([a,j,i],[b,last+i,last+j]);
      }
    }
    mesh(piece,p,f);
  }
  // Segments de droite réellement découpés à l'intérieur des deux lobes.
  function coupe(c,axe,t) {
    const vals=[];
    for(let i=0;i<c.length;i++) {
      const a=c[i],b=c[(i+1)%c.length];
      if((a[axe]<=t&&t<b[axe])||(b[axe]<=t&&t<a[axe]))
        vals.push(a[1-axe]+(b[1-axe]-a[1-axe])*(t-a[axe])/(b[axe]-a[axe]));
    }
    return vals.sort((a,b)=>a-b);
  }
  // Fil triangulaire à sommet bombé par les normales, économie de faces.
  function fil(piece,a,b,r) {
    const w=unit(sub(b,a)),u=unit(cross([0,1,0],w)),v=cross(w,u);
    const p=[],f=[[0,2,1],[3,4,5]];
    for(const centre of [a,b]) for(let i=0;i<3;i++) {
      const t=Math.PI/2+i*2*Math.PI/3;
      p.push(add(centre,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),r)));
    }
    for(let i=0;i<3;i++) {const j=(i+1)%3; f.push([i,j,j+3],[i,j+3,i+3]);}
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.30,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const nuance=(g%1009)/1009, pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const cadre=piece('levres',1.125,[.22+.025*nuance,.235+.025*nuance,.25+.025*nuance]);
      const noir=piece('conduits',7,[.009,.011,.013]);
      const fils=piece('grille',1.125,[.095,.108,.122]);
      const c=contour(loin);
      for(const z of [-.15,.15]) {
        // Ouverture nominale 250 x 120 mm au col de la lèvre ; ancrage y=0.
        rings(cadre,c,z,loin?[[1.07,.031],[1.07,.039],[1,.041]]:
          [[1.07,.031],[1.07,.035],[1.062,.0385],[1.038,.0405],[1,.041],[1,.033]],true);
        rings(noir,c,z,loin?[[.88,0],[1,.033],[.76,.006]]:
          [[.88,0],[1,.033],[.94,.033],[.76,.006]],false);
        const k=c.map(([u,v])=>[u*.978,v*.978]);
        for(const axe of [0,1]) {
          const limite=axe===0?.125:.06;
          const positions=loin?(axe===0?[-.060,.060]:[0]):[];
          if(!loin) for(let t=-limite+.006+.002*(nuance-.5);t<limite-.004;t+=.011) positions.push(t);
          for(const t of positions) {
            const vs=coupe(k,axe,t);
            for(let i=0;i+1<vs.length;i+=2) {
              const a=vs[i]+.0007,b=vs[i+1]-.0007;
              if(b-a<.004) continue;
              const y=axe===0?.028:.0294,r=loin?.0018:.0011;
              const point=q=>axe===0?[q,y,z+t]:[t,y,z+q];
              fil(fils,point(a),point(b),r);
            }
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
