(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const nom = 'butee-caoutchouc';
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const point = (r, y, a) => [r * Math.cos(a), y, r * Math.sin(a)];
  const bas = [0, -1, 0], haut = [0, 1, 0];
  const face = (p, a, b, c, na, nb, nc) => p.tri.push([a, b, c, na.slice(), nb.slice(), nc.slice()]);
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function anneaux(p, profil, n, phase, dome, metal) {
    // Profil rayon/hauteur : normales méridiennes lissées, plis des faces
    // d'appui séparés ; aucune face inversée, même au sommet du dôme.
    const faible = n === 4 && !metal;
    const angle = (k,i) => phase+i*TAU/n+(faible && k===1 ? -Math.PI/4 : 0);
    const rings = profil.map(([r,y],k) => Array.from({length:n}, (_,i) => point(r,y,angle(k,i))));
    const normals = profil.map(([r,y], k) => {
      const a = profil[Math.max(0,k-1)], b = profil[k+1] || (dome ? [0,.020] : [r,y]);
      const dr = b[0]-a[0], dy = b[1]-a[1];
      return Array.from({length:n}, (_,i) => faible ? unit(point(k ? .50 : .95,k ? .866 : .31,angle(k,i))) : unit(point(dy,-dr,angle(k,i))));
    });
    const dernier = rings.length-1;
    for (let k=0;k<dernier;k++) for (let i=0;i<n;i++) {
      const j=(i+1)%n, a=rings[k][i], b=rings[k+1][i], c=rings[k+1][j], d=rings[k][j];
      const plat=metal ? unit(cross(sub(b,a),sub(c,a))) : null;
      const na=plat||normals[k][i], nb=plat||normals[k+1][i], nc=plat||normals[k+1][j], nd=plat||normals[k][j];
      face(p,a,b,c,na,nb,nc); face(p,a,c,d,na,nc,nd);
    }
    const inferieur=rings[0], superieur=rings[dernier];
    // Éventail fermé au centre en LOD0 ; en LOD1 diagonales du polygone.
    if (n>=6) for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      face(p,[0,profil[0][1],0],inferieur[i],inferieur[j],bas,bas,bas);
    } else for (let i=1;i<n-1;i++) face(p,inferieur[0],inferieur[i],inferieur[i+1],bas,bas,bas);
    if (dome) for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      face(p,[0,.020,0],superieur[j],superieur[i],haut,normals[dernier][j],normals[dernier][i]);
    } else if (n>=6) for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      face(p,[0,profil[dernier][1],0],superieur[j],superieur[i],haut,haut,haut);
    } else for (let i=1;i<n-1;i++) {
      const ns=faible ? normals[dernier] : superieur.map(()=>haut);
      face(p,superieur[0],superieur[i+1],superieur[i],ns[0],ns[i+1],ns[i]);
    }
  }
  B.poste[nom] = {
    placement: { recul:[0,0], pas:.035, souplesse:0, rayon:.015, raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, g=graineEntiere(o.graine);
      const t=(Math.imul(g ^ (g>>>16), 0x45d9f3b)>>>0)/4294967296;
      const c=.017+.003*t;
      const gomme={nom:'poste-'+nom+'-gomme',tri:[],mat:7.25,couleur:[c,c*.99,c*.97],groupe:nom};
      const boulon={nom:'poste-'+nom+'-boulon',tri:[],mat:1.125,couleur:[.22,.24,.25],groupe:nom};
      // 30 mm de diamètre au bourrelet, 20 mm de hauteur installée.
      // La lèvre inférieure s'évase sous la précharge ; le dessus est aplati.
      if (loin) anneaux(gomme,[[.015,.0048],[.0085,.020]],4,0,false,false);
      else anneaux(gomme,[[.0125,.0035],[.0148,.0048],[.015,.0064],[.0137,.0107],[.0102,.0176]],12,0,true,false);
      anneaux(boulon,[[.0095,0],[.0095,.0052]],loin?3:6,t*TAU,false,true);
      return [gomme,boulon];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
