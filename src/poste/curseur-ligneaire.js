(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'curseur-ligneaire', TAU = 2 * Math.PI;
  const palette = {
    corps: [17, [.035, .028, .023]],
    chanfrein: [1.125, [.20, .135, .082]],
    gorge: [7.375, [.014, .012, .011]],
    progression: [16, [.86, .24, .018]],
    seuils: [1.125, [.27, .19, .12]],
    declic: [16, [.94, .42, .055]],
    sphere: [16, [.48, .135, .013]]
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const smooth = t => t*t*(3-2*t);

  // Profil convexe en x/y, sens trigonométrique vu de +z. Les bouchons
  // ont des normales planes ; les flancs partagent les normales de chanfrein.
  function profil(w, bas, haut, b, loin) {
    if (loin) return [[-w,bas],[w,bas],[w,haut],[-w,haut]];
    return [[-w+b,bas],[w-b,bas],[w,bas+b],[w,haut-b],
      [w-b,haut],[-w+b,haut],[-w,haut-b],[-w,bas+b]];
  }
  function extrusion(piece, sections) {
    const n = sections[0].length, m = sections.length;
    const pts = sections.flat(), faces = [], acc = pts.map(() => [0,0,0]);
    for (let k=0;k<m-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      faces.push([a,b,c],[a,c,d]);
    }
    for (const f of faces) {
      const normal = unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++) {
        const u=sub(pts[f[(j+1)%3]],pts[f[j]]),v=sub(pts[f[(j+2)%3]],pts[f[j]]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let i=0;i<3;i++) acc[f[j]][i]+=normal[i]*angle;
      }
    }
    const ns=acc.map(unit);
    for(const [a,b,c] of faces) piece.tri.push([pts[a],pts[b],pts[c],ns[a],ns[b],ns[c]]);
    const off=(m-1)*n;
    for(let i=1;i<n-1;i++) {
      const a=[0,0,-1],b=[0,0,1];
      piece.tri.push([pts[0],pts[i+1],pts[i],a,a,a], [pts[off],pts[off+i],pts[off+i+1],b,b,b]);
    }
  }
  function boule(piece, centre, n, m) {
    const rangs=[];
    for(let j=1;j<m;j++) {
      const t=Math.PI*j/m, rang=[];
      for(let i=0;i<n;i++) {
        const a=n===10?[0,1/6,1/3,1/2,3/4,1,7/6,4/3,3/2,7/4][i]*Math.PI:TAU*i/n, v=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];
        rang.push([v.map((q,k)=>centre[k]+.004*q),v]);
      }
      rangs.push(rang);
    }
    const haut=[[centre[0],centre[1]+.004,centre[2]],[0,1,0]];
    const bas=[[centre[0],centre[1]-.004,centre[2]],[0,-1,0]];
    function face(a,b,c) {
      if(dot(cross(sub(b[0],a[0]),sub(c[0],a[0])),a[1])<0) [b,c]=[c,b];
      piece.tri.push([a[0],b[0],c[0],a[1],b[1],c[1]]);
    }
    for(let i=0;i<n;i++) {
      const h=(i+1)%n;
      face(haut,rangs[0][i],rangs[0][h]);
      for(let j=0;j<rangs.length-1;j++) {
        face(rangs[j][i],rangs[j+1][i],rangs[j+1][h]);
        face(rangs[j][i],rangs[j+1][h],rangs[j][h]);
      }
      face(bas,rangs[rangs.length-1][h],rangs[rangs.length-1][i]);
    }
  }

  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.14, souplesse:0, rayon:.061, raccord:0 },
    // position [0,1] continue, pression [0,1] : le creux élastique se
    // forme uniquement près d'un cran (0,20,...,100 %). Pas d'horloge.
    // z : gauche/droite ; course utile 112 mm, rail 120 mm, bille Ø8 mm.
    // La palette commune ne propose pas de verre transmissif : laque
    // brillante ambrée en approximation, sans géométrie de reflet figée.
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const loin=o.niveau===1;
      const p=Number.isFinite(o.position)?clamp(o.position,0,1):.6;
      const pression=Number.isFinite(o.pression)?clamp(o.pression,0,1):1;
      const z=-.056+.112*p, cran=Math.round(p*5), pc=cran/5;
      const action=pression*smooth(clamp(1-Math.abs(p-pc)/.037,0,1));
      const creux=t=>.00080*action*smooth(clamp(1-Math.abs(t-z)/.008,0,1));
      const pieces=[], table=Object.create(null);
      const piece=nom=>{
        if(!table[nom]) {
          const [mat,couleur]=palette[nom];
          table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};
          pieces.push(table[nom]);
        }
        return table[nom];
      };
      const stations=(a,b,base,extra)=>[...new Set([a,b,...base,...extra].map(v=>clamp(v,a,b)))].sort((a,b)=>a-b).filter((v,i,s)=>!i||v-s[i-1]>1e-8);
      function rail(nom,a,b,w,bas,haut,bevel,base,extra,taper) {
        const xy=profil(w,bas,haut,bevel,loin);
        const sections=stations(a,b,base,extra).map(t=>xy.map(([x,y])=>[
          x*(1-taper*(1-smooth(clamp(Math.min(t-a,b-t)/.004,0,1)))),
          y-creux(t)*clamp(y/.0025,0,1),t]));
        extrusion(piece(nom),sections);
      }
      const flex=action>0?[z-.008,z,z+.008]:[];
      const detail=loin?flex:(action>0?[z-.008,z-.004,z,z+.004,z+.008]:[]);
      const bouts=(a,b)=>loin?[a+.004,b-.004]:[a+.0015,a+.004,b-.004,b-.0015];
      rail('corps',-.06,.06,.005,0,.00235,.00048,bouts(-.06,.06),detail,.42);
      if(!loin) {
        rail('chanfrein',-.0595,.0595,.00455,.00185,.00275,.00028,bouts(-.0595,.0595),detail,.41);
        rail('gorge',-.0585,.0585,.00387,.00242,.00295,.00020,bouts(-.0585,.0585),detail,.39);
      }
      // La progression suit la bille. À zéro elle est volontairement absente.
      if(z>-.056+1e-6) rail('progression',-.056,z,loin?.00140:.00102,loin?.00195:.00280,loin?.00254:.00313,.00012,loin?[]:[-.054],loin?(action>0?[z-.008]:[]):detail,.18);
      for(let i=0;i<=5;i++) {
        const t=-.056+.112*i/5;
        const actif=i===cran&&action>.05;
        const nom=actif?'declic':'seuils', x=loin?.00345:.00315;
        const y=(loin?.00234:.00292)-creux(t);
        const h=actif?.00040:.00026, d=.00044;
        // Prisme triangulaire bas au LOD1, touche chanfreinée au LOD0.
        const xy=loin?[[x-.00068,y-.00010],[x+.00068,y-.00010],[x,y+h]]:
          profil(.00070,y-.00012,y+h,.00012,false).map(([a,b])=>[a+x,b]);
        extrusion(piece(nom),[t-d,t+d].map(k=>xy.map(([a,b])=>[a,b,k])));
      }
      boule(piece('sphere'),[0,(loin?.00640:.00685)-creux(z),z],loin?10:28,loin?4:12);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
