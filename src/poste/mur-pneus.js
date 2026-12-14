(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Mur autonome : x = longueur (4 m), y = haut (1,2 m), z = épaisseur (1 m).
  // Origine au sol, au centre du module. La terre fait partie de l'encombrement.
  // Référence de patine : docs/design/ferroview-20261213/references/03-pilotage.png.
  // Cinq piles de quatre pneus couchés ; aucune inscription ni texture importée.
  const TAU = Math.PI * 2;
  const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unitaire = a => {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  };

  function hasard(graine) {
    let etat = graine >>> 0;
    return function () {
      etat = (etat + 0x6d2b79f5) | 0;
      let n = Math.imul(etat ^ (etat >>> 15), etat | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  function creer(options) {
    options = options || {};
    const graine = Number.isFinite(options.graine) ? options.graine >>> 0 : 17017;
    const loin = options.niveau === 1;
    const alea = hasard(graine), detail = hasard(graine ^ 0x59d36b81);
    const pieces = [];
    function matiere(nom, mat, couleur) {
      const piece = { nom: 'poste-mur-pneus-' + nom, tri: [], mat, couleur, groupe: 'mur-pneus' };
      pieces.push(piece);
      return piece;
    }
    // Valeurs linéaires : la gomme garde un reflet gris/brun, jamais un noir nul.
    const gomme = matiere('gomme', 7.25, [.022, .021, .019]);
    const usee = matiere('gomme-usee', 7.25, [.037, .033, .027]);
    const creux = matiere('interieurs', 7.25, [.011, .012, .012]);
    const rouge = matiere('rouge', 18.125, [.230, .032, .019]);
    const rougeTerne = matiere('rouge-terne', 18.125, [.215, .030, .018]);
    const blanc = matiere('blanc', 18.125, [.430, .412, .373]);
    const blancTerne = matiere('blanc-terne', 18.125, [.405, .384, .342]);
    const sangle = matiere('bande', 7.25, [.018, .019, .018]);
    const terre = matiere('terre', 18.125, [.092, .058, .031]);
    const terreClaire = matiere('terre-seche', 18.125, [.133, .092, .054]);

    function face(piece, a, b, c, dehors) {
      let n = croix(soustraire(b, a), soustraire(c, a));
      if (produit(n, dehors) < 0) { const t = b; b = c; c = t; n = n.map(v => -v); }
      n = unitaire(n);
      piece.tri.push([a, b, c, n, n, n]);
    }

    // Surface fermée en deux directions. Les normales sont accumulées AVANT
    // répartition par matière : aucun raccord d'éclairage entre deux peintures.
    function surface(grille, choisir) {
      const secteurs = grille.length, profils = grille[0].length;
      const sommets = grille.flat(), normales = sommets.map(() => [0, 0, 0]), faces = [];
      for (let i = 0; i < secteurs; i++) for (let j = 0; j < profils; j++) {
        const a = i * profils + j, b = i * profils + (j + 1) % profils;
        const c = ((i + 1) % secteurs) * profils + (j + 1) % profils;
        const d = ((i + 1) % secteurs) * profils + j;
        for (const indices of [[a, b, c], [a, c, d]]) {
          const n = croix(soustraire(sommets[indices[1]], sommets[indices[0]]), soustraire(sommets[indices[2]], sommets[indices[0]]));
          for (const indice of indices) for (let k = 0; k < 3; k++) normales[indice][k] += n[k];
          faces.push({ indices, i, j });
        }
      }
      const lissees = normales.map(unitaire), resultat = [];
      for (const f of faces) {
        const tri = [...f.indices.map(i => sommets[i]), ...f.indices.map(i => lissees[i])];
        choisir(f.i, f.j).tri.push(tri);
        resultat.push({ tri, i: f.i, j: f.j });
      }
      return resultat;
    }

    function boite(piece, centre, taille) {
      const p = [];
      for (let i = 0; i < 8; i++) p.push(centre.map((v, k) => v + ((i >> k) & 1 ? 1 : -1) * taille[k] * .5));
      for (const q of [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]]) {
        const dehors = p[q[0]].map((v, k) => (v + p[q[2]][k]) * .5 - centre[k]);
        face(piece, p[q[0]], p[q[1]], p[q[2]], dehors);
        face(piece, p[q[0]], p[q[2]], p[q[3]], dehors);
      }
    }

    // Les dispositions sont tirées avant le détail : les deux niveaux partagent
    // les mêmes piles et teintes, sans dépendre de l'ordre des appels.
    const piles = [];
    for (let colonne = 0; colonne < 5; colonne++) {
      const pile = { x: (colonne - 2) * .78 + (alea() - .5) * .012, z: (alea() - .5) * .032,
        phase: alea() * TAU, rayon: .984 + alea() * .012, pneus: [], claire: colonne % 2 === 1 };
      for (let rang = 0; rang < 4; rang++) pile.pneus.push({
        x: pile.x + (alea() - .5) * (colonne === 0 || colonne === 4 ? .010 : .040), z: pile.z + (alea() - .5) * .014,
        y: .166 + rang * .293, phase: alea() * TAU,
        ex: (alea() - .5) * .024, ez: (alea() - .5) * .024,
        rayon: pile.rayon * (.996 + alea() * .006), rang
      });
      piles.push(pile);
    }

    function couleur(pile, i, j, phase, rang) {
      if (j === 7) return creux;
      if (j === 0) return rang === 0 ? usee : gomme;
      if (j === 1 && Math.sin(i * 1.61 + phase) > .88) return rang === 0 ? terre : usee;
      const terne = Math.sin(i * .83 + phase) > .3;
      return pile.claire ? (terne ? blancTerne : blanc) : (terne ? rougeTerne : rouge);
    }

    // Éclats irréguliers plaqués sur un vrai triangle, avec un décalage de
    // 0,6 mm seulement. Les positions barycentriques évitent les décalcomanies
    // flottantes autour d'un cylindre polygonal. Six sommets, quatre triangles.
    function eclat(tri, piece, fissure) {
      const geometrie = unitaire(croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0])));
      function point(u, v) {
        const poids = [1 - u - v, u, v];
        const p = [0, 0, 0], n = [0, 0, 0];
        for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) {
          p[c] += poids[k] * tri[k][c]; n[c] += poids[k] * tri[k + 3][c];
        }
        for (let c = 0; c < 3; c++) p[c] += geometrie[c] * .0006;
        return { p, n: unitaire(n) };
      }
      const u = .25 + detail() * .08, v = .25 + detail() * .08;
      const largeur = fissure ? .026 : .09 + detail() * .05;
      const longueur = fissure ? .20 : .10 + detail() * .06;
      const bord = [];
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6, r = .87 + detail() * .13;
        bord.push(point(u + Math.cos(a) * r * largeur, v + Math.sin(a) * r * longueur));
      }
      for (let k = 1; k < 5; k++) {
        const a = bord[0], b = bord[k], c = bord[k + 1];
        piece.tri.push([a.p, b.p, c.p, a.n, b.n, c.n]);
      }
    }

    if (!loin) {
      const profil = [[.205, -.105], [.320, -.145], [.380, -.115], [.398, -.065],
        [.398, .065], [.380, .115], [.320, .145], [.205, .105]];
      for (const pile of piles) for (const pneu of pile.pneus) {
        const grille = [];
        for (let i = 0; i < 16; i++) {
          const a = i * TAU / 16, ca = Math.cos(a), sa = Math.sin(a);
          const deformation = 1 + .007 * Math.sin(3 * a + pneu.phase);
          grille.push(profil.map(([r, h]) => {
            const x = r * pneu.rayon * deformation * ca, z = r * pneu.rayon * deformation * sa;
            return [pneu.x + x, pneu.y + h + pneu.ex * x + pneu.ez * z, pneu.z + z];
          }));
        }
        const faces = surface(grille, (i, j) => couleur(pile, i, j, pneu.phase, pneu.rang));
        for (let k = 0; k < 6; k++) {
          const i = k < 4 ? 8 + Math.floor(detail() * 8) : Math.floor(detail() * 16);
          const j = [3, 3, 4, 2, 3, 5][k];
          eclat(faces[(i * 8 + j) * 2 + (k & 1)].tri, k === 5 ? usee : gomme, k % 3 === 0);
        }
      }
    } else {
      // 660 triangles : les flancs cachés entre pneus sont supprimés. Les quatre
      // renflements, les creux entre rangs et le puits supérieur restent en volume.
      for (const pile of piles) {
        const profil = [[.372, .020]];
        for (let rang = 0; rang < 4; rang++) {
          profil.push([.398, .166 + rang * .293], [.372, .311 + rang * .293]);
        }
        profil.push([.205, 1.165], [.205, .020]);
        const grille = [];
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6;
          grille.push(profil.map(([r, y]) => [pile.x + r * pile.rayon * Math.cos(a), y, pile.z + r * pile.rayon * Math.sin(a)]));
        }
        surface(grille, (i, j) => j === 9 ? creux : j === 10 ? gomme :
          (pile.claire ? (Math.sin(i + pile.phase) > .4 ? blancTerne : blanc) : (Math.sin(i + pile.phase) > .4 ? rougeTerne : rouge)));
      }
    }

    if (loin) {
      // La liaison frontale conserve sa largeur et son épaisseur au loin.
      boite(sangle, [0, .595, -.431], [3.94, .210, .012]);
    } else {
      // Bande continue fermée autour des cinq piles, aux extrémités arrondies.
      const chemin = [];
      for (let i = 0; i < 5; i++) chemin.push([-1.56 + i * .78, -.431]);
      for (let i = 1; i < 7; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 6;
        chemin.push([1.56 + .431 * Math.cos(a), .431 * Math.sin(a)]);
      }
      for (let i = 1; i < 5; i++) chemin.push([1.56 - i * .78, .431]);
      for (let i = 1; i < 6; i++) {
        const a = Math.PI / 2 + i * Math.PI / 6;
        chemin.push([-1.56 + .431 * Math.cos(a), .431 * Math.sin(a)]);
      }
      const grille = chemin.map((p, i) => {
        const avant = chemin[(i + chemin.length - 1) % chemin.length], apres = chemin[(i + 1) % chemin.length];
        const n = unitaire([apres[1] - avant[1], 0, avant[0] - apres[0]]);
        const y = .595 + .009 * Math.sin(p[0] * 1.7);
        return [[.006, -.105], [.006, .105], [-.006, .105], [-.006, -.105]].map(([r, h]) =>
          [p[0] + n[0] * r, y + h, p[1] + n[2] * r]);
      });
      surface(grille, () => sangle);
      for (const pile of piles) boite(usee, [pile.x, .595 + .009 * Math.sin(pile.x * 1.7), -.441], [.035, .224, .008]);
    }

    // Terre fermée, irrégulière et aplatie : elle touche réellement le sol.
    const contour = loin ? [[-2, -.22], [-1.65, -.5], [1.65, -.5], [2, .22], [1.65, .5], [-1.65, .5]] :
      [[-2, -.20], [-1.82, -.44], [-1.50, -.48], [-1.18, -.43], [-.79, -.50], [-.35, -.45],
        [.08, -.48], [.48, -.44], [.92, -.49], [1.32, -.45], [1.78, -.47], [2, .20],
        [1.76, .46], [1.16, .43], [.71, .50], [.12, .46], [-.56, .48], [-1.40, .45]];
    const bas = contour.map(p => [p[0], 0, p[1]]);
    const haut = contour.map(p => [p[0], .0015 + detail() * .0045, p[1]]);
    const centre = [0, .046, 0];
    for (let i = 0; i < contour.length; i++) {
      const suivant = (i + 1) % contour.length;
      face(terre, centre, haut[i], haut[suivant], [0, 1, 0]);
      face(terre, [0, 0, 0], bas[suivant], bas[i], [0, -1, 0]);
      const exterieur = [haut[i][0] + haut[suivant][0], 0, haut[i][2] + haut[suivant][2]];
      face(terre, haut[i], bas[i], bas[suivant], exterieur);
      face(terre, haut[i], bas[suivant], haut[suivant], exterieur);
    }
    if (!loin) for (let i = 0; i < 8; i++) {
      const x = -1.78 + i * .5 + (detail() - .5) * .08, z = -.45 + detail() * .02;
      const r = .018 + detail() * .018, y = .021;
      const p = [[x, y + r * .8, z], [x, y - .018, z], [x - r, y, z], [x, y, z + r], [x + r, y, z], [x, y, z - r]];
      for (let k = 0; k < 4; k++) for (let sommet = 0; sommet < 2; sommet++) {
        const a = p[sommet], b = p[2 + k], c = p[2 + (k + 1) % 4];
        const n = a.map((v, axe) => (v + b[axe] + c[axe]) / 3 - [x, y, z][axe]);
        face(i % 2 ? terre : terreClaire, a, b, c, n);
      }
    }
    return pieces.filter(piece => piece.tri.length);
  }

  B.poste['mur-pneus'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
