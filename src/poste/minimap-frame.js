(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Cadre vertical : x vers la face visible, y haut, z droite. En mètres.
  // Deux anneaux fermés, aucune surface dans la fenêtre de la carte.
  // Profil [profondeur x, retrait depuis le contour, rayon du coin].
  const corps = [
    [0, .0007, .0033], [.0007, 0, .004], [.0031, 0, .004],
    [.0038, .0007, .0033], [.0038, .0048, .0023],
    [.0032, .0053, .0018], [.0007, .0053, .0018], [0, .0046, .0023]
  ];
  const bord = [
    [.0038, .0011, .0029], [.0041, .00095, .00305],
    [.0053, .0013, .0027], [.0058, .00185, .00215],
    [.0058, .00325, .0019], [.0053, .00385, .00185],
    [.00425, .00445, .0018], [.0038, .00465, .0018]
  ];
  const corpsLoin = [corps[1].map((v, i) => i === 0 ? 0 : v), corps[3], corps[5].map((v, i) => i === 0 ? .0038 : v), corps[7]];
  const bordLoin = [bord[0], bord[3], bord[4], bord[7]];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };

  function contour([x, d, r], segments) {
    const p = [], h = .04 - d, w = .06 - d;
    for (let k = 0; k < 4; k++) {
      const cz = (k === 0 || k === 3 ? 1 : -1) * (w - r);
      const cy = .04 + (k < 2 ? 1 : -1) * (h - r);
      for (let j = 0; j <= segments; j++) {
        const a = (k + j/segments) * Math.PI/2;
        p.push([x, cy + r*Math.sin(a), cz + r*Math.cos(a)]);
      }
    }
    return p;
  }

  function anneau(nom, profil, segments, mat, couleur) {
    const n = 4*(segments + 1), m = profil.length;
    const p = profil.flatMap(r => contour(r, segments));
    const normales = p.map(() => [0, 0, 0]), faces = [];
    // Parcours du profil : extérieur arrière -> avant -> intérieur -> arrière.
    // Contrairement à un solide convexe, le centre n'est pas dans la matière.
    for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) {
      const a = k*n+j, b = ((k+1)%m)*n+j;
      const c = ((k+1)%m)*n+(j+1)%n, d = k*n+(j+1)%n;
      faces.push([a,b,c], [a,c,d]);
    }
    for (const f of faces) {
      const direction = unit(cross(sub(p[f[1]], p[f[0]]), sub(p[f[2]], p[f[0]])));
      for (let j = 0; j < 3; j++) {
        const i = f[j], u = sub(p[f[(j+1)%3]], p[i]), v = sub(p[f[(j+2)%3]], p[i]);
        const angle = Math.atan2(Math.hypot(...cross(u,v)), dot(u,v));
        for (let a = 0; a < 3; a++) normales[i][a] += direction[a]*angle;
      }
    }
    const lisses = normales.map(unit);
    return { nom: 'poste-minimap-frame-' + nom, mat, couleur: couleur.slice(), groupe: 'minimap-frame',
      tri: faces.map(f => [...f.map(i => p[i]), ...f.map(i => lisses[i])]) };
  }

  B.poste['minimap-frame'] = {
    placement: { recul: [0, 0], pas: .12, souplesse: 0, rayon: .073, raccord: 0 },
    creer(options) {
      const loin = options && options.niveau === 1;
      // Pas de matière transparente dans le catalogue : reflet poli sur le
      // chanfrein, ouverture physique pour la carte (alpha géré par son rendu).
      const n = loin ? 2 : 9;
      return [
        anneau('corps', loin ? corpsLoin : corps, n, 7.375, [.018, .021, .025]),
        anneau('chanfrein', loin ? bordLoin : bord, n, 1.25, [.065, .095, .125])
      ];
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
