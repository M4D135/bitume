(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'stabilo-bulles', TAU = 2 * Math.PI;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function tirage(g) {
    let s = graineEntiere(g);
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Sommets soudés dans chaque nappe lisse ; le dessous conserve son pli.
  // Le sens des indices est imposé par la méridienne, pas par un centre
  // arbitraire (qui inverserait les faces intérieures du joint annulaire).
  function nappe(piece, p, f, normales) {
    if (normales) {
      for (const t of f) piece.tri.push(t.map(i => p[i]).concat(t.map(i => normales[i])));
      return;
    }
    const n = p.map(() => [0, 0, 0]);
    for (const t of f) {
      const a = p[t[0]], b = p[t[1]], c = p[t[2]];
      const normale = unit(cross(sub(b, a), sub(c, a)));
      for (let j = 0; j < 3; j++) {
        const i = t[j], u = sub(p[t[(j+1)%3]], p[i]), v = sub(p[t[(j+2)%3]], p[i]);
        const angle = Math.atan2(Math.hypot(...cross(u, v)), dot(u, v));
        for (let k = 0; k < 3; k++) n[i][k] += normale[k] * angle;
      }
    }
    const lisses = n.map(unit);
    for (const t of f) piece.tri.push(t.map(i => p[i]).concat(t.map(i => lisses[i])));
  }
  function bandes(n, m, boucle) {
    const f = [];
    for (let k = 0; k < m - (boucle ? 0 : 1); k++) {
      for (let j = 0; j < n; j++) {
        const a = k*n+j, b = k*n+(j+1)%n;
        const c = ((k+1)%m)*n+j, d = ((k+1)%m)*n+(j+1)%n;
        f.push([a,c,b], [b,c,d]);
      }
    }
    return f;
  }
  function disque(piece, cercle, centre, haut) {
    const normale = [0, haut ? 1 : -1, 0];
    for (let j = 0; j < cercle.length; j++) {
      const a = cercle[j], b = cercle[(j+1)%cercle.length];
      piece.tri.push([a, haut ? centre : b, haut ? b : centre, normale, normale, normale]);
    }
  }
  B.poste[NOM] = {
    placement: { recul: [0, 0], pas: .8, souplesse: 0, rayon: .40, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, n = loin ? 9 : 26, r = tirage(o.graine);
      const rx = .25 + .004*(r()-.5), rz = .12 + .004*(r()-.5);
      const retrait = .043 + .006*(r()-.5), teinte = .96 + .08*r();
      const pieces = [];
      function piece(suffixe, mat, couleur) {
        const p = {nom: 'poste-'+NOM+'-'+suffixe, tri: [], mat, couleur, groupe: NOM};
        pieces.push(p); return p;
      }
      for (const cote of [-1, 1]) {
        const z0 = cote*.156, suffixe = cote < 0 ? 'gauche' : 'droite';
        const coque = piece('coque-'+suffixe, 16, [.47*teinte, .019*teinte, .012*teinte]);
        const joint = piece('joint-'+suffixe, 7.375, [.012, .012, .013]);
        // Plan de montage du capot y=0. L'avant (+x) est plus effilé ;
        // le sommet est reculé pour ménager le volume moteur.
        function point(rayon, y, j) {
          const a = TAU*j/n, c = Math.cos(a), s = Math.sin(a);
          return [rx*rayon*c - retrait*(1-rayon*rayon), y,
            z0 + rz*rayon*s*(1-.18*rayon*c)];
        }
        const cercle = (rayon, y) => Array.from({length:n}, (_,j) => point(rayon,y,j));
        const profils = loin ? [1,.60] : [1,.93,.79,.60,.39,.19];
        const p = profils.flatMap(t => cercle(t,.008+.142*Math.pow(1-t*t,1.4)));
        const f = bandes(n, profils.length, false), sommet = p.length;
        p.push([-retrait,.15,z0]);
        for(let j=0;j<n;j++) f.push([(profils.length-1)*n+j,sommet,(profils.length-1)*n+(j+1)%n]);
        // Dérivées de la surface continue : pas de facette de lumière
        // au sommet ni de cassure entre les anneaux de tessellation.
        const normales = profils.flatMap(t => Array.from({length:n}, (_,j) => {
          const a = TAU*j/n, c = Math.cos(a), s = Math.sin(a);
          const dr = [rx*c+2*retrait*t, -.284*1.4*t*Math.pow(1-t*t,.4), rz*s*(1-.36*t*c)];
          const da = [-rx*t*s, 0, rz*t*(c-.18*t*(c*c-s*s))];
          return unit(cross(da,dr));
        }));
        normales.push([0,1,0]);
        nappe(coque,p,f,loin ? null : normales);
        disque(coque,p.slice(0,n),[0,.008,z0],false);
        // Mousse comprimée : anneau fermé en LOD0, silhouette du joint
        // préservée par un disque chanfreiné simplifié en LOD1.
        if (loin) {
          const bas = cercle(1.034,0), haut = cercle(1.022,.008);
          nappe(joint,bas.concat(haut),bandes(n,2,false));
          disque(joint,bas,[0,0,z0],false);
          disque(joint,haut,[0,.008,z0],true);
        } else {
          const profil = [[.94,0],[1.022,0],[1.034,.004],[1.022,.0085],[.94,.0085]];
          nappe(joint,profil.flatMap(([t,y])=>cercle(t,y)),bandes(n,profil.length,true));
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
