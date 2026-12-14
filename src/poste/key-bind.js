(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Zone de commande verticale : x avant (face visible), y haut, z droite.
  // Dimensions en mm dans les profils, converties en mètres à la sortie.
  const CY = 7.5;
  const unit = (a) => {
    const l = Math.hypot(...a);
    return a.map(v => v / l);
  };
  const pos = (x, p) => [x * .001, p[0] * .001, p[1] * .001];
  const norm = (nx, p, nr) => unit([nx, p[2] * nr, p[3] * nr]);

  // Contour dans le plan (y,z), parcouru dans le sens direct vu de +x.
  // Les normales radiales sont continues entre arcs et portions rectilignes.
  function contour(w, h, r, n, cy = CY) {
    const p = [];
    for (let q = 0; q < 4; q++) {
      const sy = q === 0 || q === 3 ? 1 : -1;
      const sz = q < 2 ? 1 : -1;
      if (n === 1) {
        p.push([cy + sy * h / 2, sz * w / 2, sy, sz]);
        continue;
      }
      for (let i = 0; i < n; i++) {
        const a = (q + i / (n - 1)) * Math.PI / 2;
        // Les extrémités cardinales sont exactes (cotes et raccords).
        const u = Math.abs(Math.cos(a)) < 1e-12 ? 0 : Math.cos(a);
        const v = Math.abs(Math.sin(a)) < 1e-12 ? 0 : Math.sin(a);
        p.push([cy + sy * (h / 2 - r) + r * u, sz * (w / 2 - r) + r * v, u, v]);
      }
    }
    return p;
  }
  function triangle(piece, a, b, c, na, nb, nc) {
    piece.tri.push([a, b, c, na, nb, nc]);
  }
  function bande(piece, a, b, na, nb) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      triangle(piece, a[i], a[j], b[j], na[i], na[j], nb[j]);
      triangle(piece, a[i], b[j], b[i], na[i], nb[j], nb[i]);
    }
  }
  function volume(piece, profils, n, cy = CY) {
    const anneaux = profils.map(([x, w, h, r, nx, nr]) => {
      const c = contour(w, h, r, n, cy);
      return { p: c.map(p => pos(x, p)), n: c.map(p => norm(nx, p, nr)) };
    });
    for (let i = 1; i < anneaux.length; i++) {
      const a = anneaux[i - 1], b = anneaux[i];
      bande(piece, a.p, b.p, a.n, b.n);
    }
    const a = anneaux[0].p, b = anneaux[anneaux.length - 1].p;
    const ar = [-1, 0, 0], av = [1, 0, 0];
    for (let i = 1; i < a.length - 1; i++) {
      triangle(piece, a[0], a[i + 1], a[i], ar, ar, ar);
      triangle(piece, b[0], b[i], b[i + 1], av, av, av);
    }
  }
  // Anneau fermé : extérieur, face avant, intérieur, face arrière.
  // Un vrai biseau sur les deux lèvres donne un reflet sans texture.
  function filet(piece, w, h, r, ep, x0, x1, n, biseau) {
    const innerW = w - 2 * ep, innerH = h - 2 * ep;
    const innerR = Math.max(.15, r - ep);
    const profil = (x, W, H, R) => {
      const c = contour(W, H, R, n);
      return { p: c.map(p => pos(x, p)), c };
    };
    const a = [profil(x0, w, h, r)];
    if (biseau) {
      a.push(profil(x1 - biseau, w, h, r),
        profil(x1, w - 2 * biseau, h - 2 * biseau, r - biseau),
        profil(x1, innerW + 2 * biseau, innerH + 2 * biseau, innerR + biseau),
        profil(x1 - biseau, innerW, innerH, innerR));
    } else {
      a.push(profil(x1, w, h, r), profil(x1, innerW, innerH, innerR));
    }
    a.push(profil(x0, innerW, innerH, innerR));
    const normales = (anneau, nx, nr) => anneau.c.map(p => norm(nx, p, nr));
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      let na, nb;
      if (i === a.length - 1) { // dos
        na = normales(a[i], -1, 0); nb = normales(a[j], -1, 0);
      } else if (i === (biseau ? 2 : 1)) { // face
        na = normales(a[i], 1, 0); nb = normales(a[j], 1, 0);
      } else if (biseau && i === 1) {
        na = normales(a[i], 0, 1); nb = normales(a[j], 1, 0);
      } else if (biseau && i === 3) {
        na = normales(a[i], 1, 0); nb = normales(a[j], 0, -1);
      } else {
        const s = i === 0 ? 1 : -1;
        na = normales(a[i], 0, s); nb = normales(a[j], 0, s);
      }
      bande(piece, a[i].p, a[j].p, na, nb);
    }
  }

  B.poste['key-bind'] = {
    placement: { recul: [0, 0], pas: .034, souplesse: 0, rayon: .016, raccord: 0 },
    // etat : 'ecoute' (ou 'écoute'), 'assigne' (défaut), 'libre'.
    // temps : secondes fournies par le moteur ; période 1 s, sans horloge interne.
    // Seules les couleurs pulsent : les cotes, normales et noms restent stables.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1;
      const ecoute = o.etat === 'ecoute' || o.etat === 'écoute';
      const libre = o.etat === 'libre';
      const t = Number.isFinite(o.temps) ? o.temps % 1 : 0;
      const lumiere = ecoute ? .34 + .66 * (.5 - .5 * Math.cos(2 * Math.PI * t)) : libre ? .19 : .78;
      const pieces = [];
      const piece = (nom, mat, couleur) => {
        const p = { nom: 'poste-key-bind-' + nom, tri: [], mat, couleur, groupe: 'key-bind' };
        pieces.push(p); return p;
      };
      const corps = piece('corps', 7.375, [.042, .036, .029]);
      if (loin) volume(corps, [[0, 30, 15, 1.15, 0, 1], [2.35, 30, 15, 1.15, 0, 1]], 2);
      else volume(corps, [[0, 29.2, 14.2, 1.6, -1, 0], [.35, 30, 15, 2, 0, 1],
        [1.73, 30, 15, 2, 0, 1], [2.35, 28.76, 13.76, 1.38, 1, 0]], 6);
      if (!loin) {
        const bord = piece('filet', 1.125, [.31 * lumiere, .135 * lumiere, .033 * lumiere]);
        filet(bord, 27.8, 12.8, 1.5, .42, 2.32, 2.57, 3, .11);
      }
      const touche = piece('touche', 17, [lumiere, .45 * lumiere, .085 * lumiere]);
      filet(touche, 12.8, 8.2, 1.5, .82, 2.32, 3.05, loin ? 1 : 4, loin ? 0 : .19);
      // Trait court sous le centre : silhouette de touche, jamais un caractère.
      if (loin) volume(touche, [[2.32, 5.1, .9, 0, 0, 1], [3.05, 5.1, .9, 0, 0, 1]], 1, 6.35);
      else volume(touche, [[2.32, 5.1, .9, .18, 0, 1], [2.78, 5.1, .9, .18, 0, 1], [3.05, 4.77, .57, .015, 1, 0]], 2, 6.35);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
