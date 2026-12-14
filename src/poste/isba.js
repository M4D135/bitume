/* Isba du Baïkal. Mètres, x avant, y haut, z droite, sol y = 0.
 * Emprise complète (débords compris) : 8 × 6 m. Les ouvertures des murs
 * sont découpées ; le vitrage laqué est opaque, selon la palette du poste.
 * Niveau 0 : rondins, bois de bout, sculptures et neige en volume.
 * Niveau 1 : mêmes volumes et six fenêtres, relief des rondins simplifié.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const plus = (a, b) => a.map((v, i) => v + b[i]);
  const fois = (a, s) => a.map(v => v * s);
  const moins = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / Math.hypot(...a));
  const melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  function creer(options) {
    const simple = !!(options && options.niveau === 1);
    const pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-isba-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'isba' };
      pieces.push(p);
      return p;
    }
    const bois = [
      piece('rondins-miel', 7, [.18, .106, .057]),
      piece('rondins-patine', 7, [.165, .094, .051]),
      piece('rondins-gris', 7, [.155, .10, .063]),
      piece('rondins-ombre', 7, [.148, .082, .041])
    ];
    const about = piece('bois-about', 7, [.28, .17, .082]);
    const cernes = piece('bois-cernes', 7, [.155, .076, .031]);
    const fentes = piece('bois-fentes', 7, [.052, .029, .016]);
    const pierre = piece('soubassement-pierre', 23, [.23, .24, .225]);
    const pierreClaire = piece('soubassement-pierre-claire', 23, [.295, .302, .28]);
    const bleu = piece('fenetres-bleu', 17, [.034, .135, .21]);
    const bleuClair = piece('fenetres-bleu-clair', 17, [.074, .211, .285]);
    const ombre = piece('fenetres-ombre', 7, [.012, .018, .018]);
    const verre = piece('fenetres-vitrage', 16, [.038, .082, .105]);
    const porte = piece('porte-bois', 7, [.126, .065, .027]);
    const fer = piece('ferrures', 1.125, [.065, .073, .074]);
    const charpente = piece('toit-bois', 7, [.086, .049, .026]);
    const neige = piece('neige-toit', 7, [.78, .84, .89]);
    const neigeAppui = piece('neige-appuis', 7, [.73, .80, .86]);
    const brique = piece('cheminee-brique', 23, [.28, .115, .063]);
    const mortier = piece('cheminee-mortier', 23, [.20, .195, .17]);
    const suie = piece('cheminee-interieur', 7, [.018, .016, .014]);
    const ecorce = piece('buches-ecorce', 7, [.105, .062, .034]);
    const bucheAbout = piece('buches-about', 7, [.38, .235, .116]);

    // Chaque triangle possède ses propres vecteurs : aucune mutation d'une
    // instance ne peut atteindre un autre appel ni les constantes du module.
    function triangle(p, a, b, c, na, nb, nc) {
      const n = croix(moins(b, a), moins(c, a));
      if (dot(n, n) < 1e-22) return;
      na = na || unite(n); nb = nb || na; nc = nc || na;
      if (dot(n, plus(plus(na, nb), nc)) < 0) {
        [b, c] = [c, b]; [nb, nc] = [nc, nb];
      }
      p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
    }
    function quad(p, a, b, c, d, n) {
      triangle(p, a, b, c, n); triangle(p, a, c, d, n);
    }
    function repere(o, u, v, n) {
      return (a, b, c) => plus(o, plus(fois(u, a), plus(fois(v, b), fois(n, c))));
    }
    function bloc(p, o, dimensions, axes) {
      const [u, v, n] = axes || [X, Y, Z];
      const point = repere(o, u, v, n);
      const [a, b, c] = dimensions.map(v => v / 2);
      for (const s of [-1, 1]) {
        quad(p, point(s * a, -b, -c), point(s * a, b, -c), point(s * a, b, c), point(s * a, -b, c), fois(u, s));
        quad(p, point(-a, s * b, -c), point(a, s * b, -c), point(a, s * b, c), point(-a, s * b, c), fois(v, s));
        quad(p, point(-a, -b, s * c), point(a, -b, s * c), point(a, b, s * c), point(-a, b, s * c), fois(n, s));
      }
    }
    function poutre(p, a, b, largeur, epaisseur) {
      const n = unite(moins(b, a));
      const u = unite(croix(n, Math.abs(n[1]) > .95 ? X : Y));
      bloc(p, melange(a, b, .5), [Math.hypot(...moins(b, a)), largeur, epaisseur], [n, u, croix(n, u)]);
    }
    // Polygone simple extrudé, y compris les découpes concaves des frontons.
    function relief(p, contour, point, normale, profondeur) {
      let poly = contour.map(v => v.slice());
      let aire = 0;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length]; aire += a[0] * b[1] - b[0] * a[1];
      }
      if (aire < 0) poly.reverse();
      const croise2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const indices = poly.map((_, i) => i), faces = [];
      while (indices.length > 3) {
        let trouve = false;
        for (let i = 0; i < indices.length; i++) {
          const ia = indices[(i + indices.length - 1) % indices.length], ib = indices[i], ic = indices[(i + 1) % indices.length];
          const a = poly[ia], b = poly[ib], c = poly[ic];
          if (croise2(a, b, c) <= 1e-10) continue;
          if (indices.some(j => j !== ia && j !== ib && j !== ic && croise2(a, b, poly[j]) >= 0 && croise2(b, c, poly[j]) >= 0 && croise2(c, a, poly[j]) >= 0)) continue;
          faces.push([ia, ib, ic]); indices.splice(i, 1); trouve = true; break;
        }
        if (!trouve) throw new Error('Contour de sculpture invalide');
      }
      faces.push(indices.slice());
      for (const f of faces) {
        triangle(p, ...f.map(i => point(...poly[i], profondeur)), normale);
        triangle(p, ...f.map(i => point(...poly[i], 0)), fois(normale, -1));
      }
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const q0 = point(...a, 0), q1 = point(...b, 0), q2 = point(...b, profondeur), q3 = point(...a, profondeur);
        // Le bord extérieur est à droite du contour CCW en coordonnées 2D.
        const dehors = moins(point(b[1] - a[1], a[0] - b[0], 0), point(0, 0, 0));
        quad(p, q0, q1, q2, q3, unite(dehors));
      }
    }
    function anneau(p, o, u, v, n, rayon, segments, phase) {
      const point = (r, a) => plus(o, plus(fois(u, Math.cos(a) * r), fois(v, Math.sin(a) * r)));
      for (let i = 0; i < segments; i++) {
        const a = i * 2 * PI / segments, b = (i + 1) * 2 * PI / segments;
        const ra = rayon * (1 + .055 * Math.sin(3 * a + phase)), rb = rayon * (1 + .055 * Math.sin(3 * b + phase));
        quad(p, point(ra, a), point(rb, b), point(rb + .004, b), point(ra + .004, a), n);
      }
    }
    function rondin(p, bouts, a, b, rayon, segments, variation, boutsVisibles, ellipse = 1) {
      const axe = unite(moins(b, a));
      const u = unite(moins(Y, fois(axe, dot(axe, Y)))), v = croix(axe, u);
      const rings = [[], []], norms = [];
      for (let i = 0; i < segments; i++) {
        const t = 2 * PI * i / segments;
        const n = unite(plus(fois(u, Math.cos(t)), fois(v, Math.sin(t) / ellipse)));
        const radial = plus(fois(u, Math.cos(t)), fois(v, Math.sin(t) * ellipse));
        norms.push(n);
        const r = rayon * (1 + .024 * Math.sin(3 * t + variation));
        rings[0].push(plus(a, fois(radial, r)));
        rings[1].push(plus(b, fois(radial, r * (1 + .012 * Math.sin(variation)))));
      }
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments;
        triangle(p, rings[0][i], rings[0][j], rings[1][j], norms[i], norms[j], norms[j]);
        triangle(p, rings[0][i], rings[1][j], rings[1][i], norms[i], norms[j], norms[i]);
      }
      for (let k = 0; k < 2; k++) {
        const n = fois(axe, k ? 1 : -1);
        for (let i = 1; i < segments - 1; i++) triangle(bouts, rings[k][0], rings[k][i], rings[k][i + 1], n);
        if (!simple && boutsVisibles && boutsVisibles[k]) {
          const centre = plus(k ? b : a, fois(n, .0015));
          anneau(cernes, centre, u, v, n, rayon * .57, 8, variation);
          const t = variation * 1.17, direction = plus(fois(u, Math.cos(t)), fois(v, Math.sin(t)));
          const traverse = croix(n, direction);
          triangle(fentes, plus(centre, fois(direction, rayon * .08)), plus(plus(centre, fois(direction, rayon * .91)), fois(traverse, .003)), plus(plus(centre, fois(direction, rayon * .89)), fois(traverse, -.003)), n);
        }
      }
      return { rings, norms };
    }

    // Soubassement : le premier lit ancre réellement le modèle au sol.
    bloc(pierre, [0, .235, 0], [6.9, .47, 4.98]);
    if (!simple) {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 9; i++) bloc(i % 3 ? pierre : pierreClaire, [-3.02 + i * .755, .24, s * 2.49], [.727, .40 + .035 * Math.sin(i * 2), .10]);
        for (let i = 0; i < 6; i++) bloc(i % 2 ? pierre : pierreClaire, [s * 3.45, .24, -2.05 + i * .82], [.09, .40 + .025 * Math.sin(i), .79]);
      }
    }

    const fenetres = [];
    // u est horizontal dans chaque façade ; d pointe toujours dehors.
    const murs = [
      { o: [3.4, 0, 0], u: Z, n: X, demi: 2.66, decal: 0, ouvertures: [{ u: -1.5, largeur: 1.02, bas: .94, haut: 2.43 }, { u: 1.5, largeur: 1.02, bas: .94, haut: 2.43 }, { u: 0, largeur: 1.04, bas: .25, haut: 2.43, porte: true }] },
      { o: [-3.4, 0, 0], u: fois(Z, -1), n: fois(X, -1), demi: 2.66, decal: 0, ouvertures: [] },
      { o: [0, 0, 2.4], u: fois(X, -1), n: Z, demi: 3.66, decal: .12, ouvertures: [{ u: -1.6, largeur: 1.02, bas: .94, haut: 2.43 }, { u: 1.6, largeur: 1.02, bas: .94, haut: 2.43 }] },
      { o: [0, 0, -2.4], u: X, n: fois(Z, -1), demi: 3.66, decal: .12, ouvertures: [{ u: -1.6, largeur: 1.02, bas: .94, haut: 2.43 }, { u: 1.6, largeur: 1.02, bas: .94, haut: 2.43 }] }
    ];
    function intervalles(mur, bas, haut) {
      const ouverts = mur.ouvertures.filter(f => f.bas < haut && f.haut > bas).map(f => [f.u - f.largeur / 2, f.u + f.largeur / 2]).sort((a, b) => a[0] - b[0]);
      const spans = []; let debut = -mur.demi;
      for (const f of ouverts) { if (f[0] > debut) spans.push([debut, f[0]]); debut = Math.max(debut, f[1]); }
      if (debut < mur.demi) spans.push([debut, mur.demi]);
      return spans;
    }
    if (simple) bloc(bois[1], [0, 1.91, 0], [6.80, 2.90, 4.80]);
    murs.forEach((mur, index) => {
      const point = repere(mur.o, mur.u, Y, mur.n);
      for (const f of mur.ouvertures) if (!f.porte) fenetres.push({ point: repere(point(f.u, 0, 0), mur.u, Y, mur.n), mur });
      for (let i = 0; i < 11; i++) {
        const y = .48 + i * .24 + mur.decal;
        const spans = intervalles(mur, y - .144, y + .144);
        for (const [a, b] of spans) {
          const p = bois[(i * 3 + index) % bois.length];
          if (simple) {
            // Deux pans par rondin, avec les normales radiales conservées.
            const bas = y - .12, haut = y + .12, nbas = unite(plus(mur.n, fois(Y, -.85))), nhaut = unite(plus(mur.n, fois(Y, .85)));
            triangle(p, point(a, bas, .02), point(b, bas, .02), point(b, y, .143), nbas, nbas, mur.n);
            triangle(p, point(a, bas, .02), point(b, y, .143), point(a, y, .143), nbas, mur.n, mur.n);
            triangle(p, point(a, y, .143), point(b, y, .143), point(b, haut, .02), mur.n, mur.n, nhaut);
            triangle(p, point(a, y, .143), point(b, haut, .02), point(a, haut, .02), mur.n, nhaut, nhaut);
            // Fermer les bouts saillants aux angles, devant le noyau opaque.
            for (const [fin, sens] of [[a, -1], [b, 1]]) if (Math.abs(fin) === mur.demi) {
              triangle(about, point(fin, bas, .02), point(fin, y, .143), point(fin, haut, .02), fois(mur.u, sens));
            }
          } else {
            const support = rondin(p, about, point(a, y, 0), point(b, y, 0), .144, 10, i * 1.7 + index, [a === -mur.demi, b === mur.demi]);
            // Fentes attachées au véritable pan du rondin, y compris sa pente
            // et son effilement : pas de z-fighting ni de traits flottants.
            if (b - a > .48) {
              let bord = 0, score = -Infinity;
              for (let k = 0; k < 10; k++) {
                const d = dot(plus(support.norms[k], support.norms[(k + 1) % 10]), mur.n);
                if (d > score) { score = d; bord = k; }
              }
              const suivant = (bord + 1) % 10, r = support.rings;
              let n = unite(croix(moins(r[0][suivant], r[0][bord]), moins(r[1][bord], r[0][bord])));
              if (dot(n, mur.n) < 0) n = fois(n, -1);
              const peau = (t, q) => plus(melange(melange(r[0][bord], r[0][suivant], q), melange(r[1][bord], r[1][suivant], q), t), fois(n, .0008));
              for (let ligne = 0; ligne < 2; ligne++) {
                const phase = i * 1.7 + index * 2.3 + ligne * 2.8;
                const t0 = .07 + .12 * Math.sin(phase) ** 2, t1 = .68 + .23 * Math.cos(phase) ** 2;
                const q = .24 + .48 * (.5 + .5 * Math.sin(phase)), milieu = (t0 + t1) * .5;
                const courbe = q + .07 * Math.cos(phase * 2);
                triangle(fentes, peau(t0, q), peau(milieu, courbe + .035), peau(t1, q - .025), n);
                triangle(fentes, peau(t0, q), peau(t1, q - .025), peau(milieu, courbe - .035), n);
              }
              // Quatre nœuds en ellipse, irréguliers et attachés au même pan.
              if ((index === 1 || index === 2) && (i === 2 || i === 7) && a < 0 && b > 0) {
                const milieu = -a / (b - a), largeur = .09 / (b - a);
                const noeud = (theta, taille) => peau(milieu + Math.cos(theta) * largeur * taille, .5 + Math.sin(theta) * .16 * taille);
                for (let k = 0; k < 12; k++) {
                  const ta = 2 * PI * k / 12, tb = 2 * PI * (k + 1) / 12;
                  quad(cernes, noeud(ta, 1), noeud(tb, 1), noeud(tb, .73), noeud(ta, .73), n);
                }
                quad(fentes, peau(milieu - largeur * .25, .5), peau(milieu, .55), peau(milieu + largeur * .25, .5), peau(milieu, .45), n);
              }
            }
          }
        }
      }
      // Liaison haute sous les chevrons, également présente à distance.
      if (!simple) bloc(charpente, point(0, 3.12, 0), [mur.demi * 2, .15, .20], [mur.u, Y, mur.n]);
      if (index >= 2) bloc(bois[1], point(0, 3.24, 0), [6.80, .30, .20], [mur.u, Y, mur.n]);
    });

    // Pignons fermés sous le faîtage, les rondins rétrécissent avec la pente.
    for (const s of [-1, 1]) {
      const point = repere([s * 3.4, 0, 0], Z, Y, fois(X, s));
      // Le fond ferme les joints sans recouvrir la convexité des rondins.
      const fond = (u, v, d) => point(u, v, d - (simple ? 0 : .10));
      relief(bois[1], [[-2.65, 2.88], [2.65, 2.88], [2.65, 3.30], [0, 4.96], [-2.65, 3.30]], fond, fois(X, s), .12);
      if (!simple) {
        for (let i = 0; i < 8; i++) {
          const y = 3.12 + i * .225, demi = Math.max(.18, (4.91 - y) / .64 - .10);
          rondin(bois[i % 3], about, point(-demi, y, 0), point(demi, y, 0), .136, 10, i + 12, [false, false]);
        }
      }
    }

    function fenetre(f) {
      const p = f.point, n = f.mur.n, axes = [f.mur.u, Y, n];
      const cent = 1.69, w = 1.02, h = 1.42;
      if (simple) {
        const ex = .67, ey = .89, ix = .48, iy = .67;
        const out = [[-ex, -ey], [ex, -ey], [ex, ey], [-ex, ey]], ins = [[-ix, -iy], [ix, -iy], [ix, iy], [-ix, iy]];
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4, a = out[i], b = out[j], c = ins[j], d = ins[i];
          quad(bleu, p(a[0], cent + a[1], .23), p(b[0], cent + b[1], .23), p(c[0], cent + c[1], .23), p(d[0], cent + d[1], .23), n);
          const lateral = unite(plus(fois(f.mur.u, a[0] + b[0]), fois(Y, a[1] + b[1])));
          quad(bleu, p(...[a[0], cent + a[1], .06]), p(b[0], cent + b[1], .06), p(b[0], cent + b[1], .23), p(a[0], cent + a[1], .23), lateral);
          quad(bleu, p(d[0], cent + d[1], .05), p(c[0], cent + c[1], .05), p(c[0], cent + c[1], .23), p(d[0], cent + d[1], .23), fois(lateral, -1));
        }
        quad(verre, p(-ix, cent - iy, .065), p(ix, cent - iy, .065), p(ix, cent + iy, .065), p(-ix, cent + iy, .065), n);
        quad(bleuClair, p(-.025, cent - iy, .09), p(.025, cent - iy, .09), p(.025, cent + iy, .09), p(-.025, cent + iy, .09), n);
        quad(bleuClair, p(-ix, cent - .025, .09), p(ix, cent - .025, .09), p(ix, cent + .025, .09), p(-ix, cent + .025, .09), n);
        relief(bleu, [[-.68, 2.56], [.68, 2.56], [0, 2.85]], p, n, .24);
      } else {
        bloc(ombre, p(0, cent, -.01), [w + .10, h + .12, .09], axes);
        bloc(verre, p(0, cent, .045), [w, h, .025], axes);
        for (const s of [-1, 1]) bloc(bleu, p(s * .585, cent, .145), [.18, 1.78, .22], axes);
        bloc(bleu, p(0, .83, .16), [1.40, .15, .26], axes);
        bloc(bleuClair, p(0, 2.53, .16), [1.40, .15, .26], axes);
        bloc(bleuClair, p(0, cent, .082), [.055, h, .055], axes);
        for (const y of [1.44, 1.96]) bloc(bleuClair, p(0, y, .083), [w, .045, .055], axes);
        relief(bleu, [[-.73, 2.59], [-.73, 2.70], [-.43, 2.74], [-.29, 2.86], [-.14, 2.76], [0, 2.98], [.14, 2.76], [.29, 2.86], [.43, 2.74], [.73, 2.70], [.73, 2.59]], p, n, .25);
        for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
          const x = s * .585, y = 1.15 + j * .48;
          relief(bleuClair, [[x, y - .085], [x + .057, y], [x, y + .085], [x - .057, y]], (a, b, d) => p(a, b, d + .26), n, .018);
        }
        bloc(bleuClair, p(0, .78, .24), [1.51, .08, .42], axes);
        bloc(neigeAppui, p(0, .84, .26), [1.47, .045, .37], axes);
        triangle(bois[2], p(-.66, 2.40, .257), p(-.62, 2.46, .257), p(-.64, 2.35, .257), n);
        triangle(bois[2], p(.54, 1.00, .257), p(.61, 1.02, .257), p(.58, .98, .257), n);
      }
    }
    fenetres.forEach(fenetre);

    // Porte centrale tournée vers +x, marche et ferrures sobres.
    const devant = repere([3.4, 0, 0], Z, Y, X), axesPorte = [Z, Y, X];
    bloc(porte, devant(0, 1.40, .015), [1.03, 2.12, .16], axesPorte);
    if (!simple) {
      for (let i = 0; i < 6; i++) bloc(bois[i % 3], devant(-.425 + i * .17, 1.40, .105), [.159, 2.09, .045], axesPorte);
      for (const s of [-1, 1]) bloc(bois[2], devant(s * .60, 1.43, .14), [.15, 2.26, .20], axesPorte);
      bloc(bois[2], devant(0, 2.55, .14), [1.35, .15, .20], axesPorte);
      for (const y of [.72, 2.11]) bloc(fer, devant(-.31, y, .145), [.30, .047, .025], axesPorte);
      poutre(fer, devant(.31, 1.29, .20), devant(.31, 1.49, .20), .026, .035);
    }
    bloc(pierre, [3.71, .10, 0], [.58, .20, 1.42]);
    if (!simple) bloc(bois[2], [3.64, .25, 0], [.40, .10, 1.28]);

    // Charpente protégée par la neige. Les rives restent du bois apparent.
    for (const s of [-1, 1]) {
      if (!simple) poutre(charpente, [-3.91, 4.92, 0], [-3.91, 3.10, s * 2.90], .13, .14);
      poutre(charpente, [3.91, 4.92, 0], [3.91, 3.10, s * 2.90], .13, .14);
      if (!simple) {
        poutre(charpente, [-3.88, 3.10, s * 2.87], [3.88, 3.10, s * 2.87], .14, .16);
        for (let i = 0; i < 6; i++) poutre(charpente, [-3.35 + i * 1.34, 4.92, 0], [-3.35 + i * 1.34, 3.10, s * 2.90], .09, .11);
      }
    }
    function hauteurNeige(x, z) {
      const bord = .05 * (Math.abs(x) / 4) ** 18 + .10 * (Math.abs(z) / 3) ** 14;
      return 5.18 - .625 * (Math.sqrt(z * z + .0169) - .13) - bord
        + (simple ? 0 : .035 * Math.sin(1.3 * x + 1.6 * z) + .022 * Math.cos(2.4 * x - z));
    }
    function normaleNeige(x, z) {
      const dx = (hauteurNeige(x + .001, z) - hauteurNeige(x - .001, z)) / .002;
      const dz = (hauteurNeige(x, z + .001) - hauteurNeige(x, z - .001)) / .002;
      return unite([-dx, 1, -dz]);
    }
    const nx = simple ? 2 : 14, nz = simple ? 2 : 12;
    const sommet = (i, j) => {
      let x = -4 + 8 * i / nx, z = -3 + 6 * j / nz;
      if (!simple) {
        if (i === 0 || i === nx) x -= Math.sign(x) * .045 * Math.sin(z * 1.8) ** 2;
        if (j === 0 || j === nz) z -= Math.sign(z) * .055 * Math.sin(x * 2.1) ** 2;
      }
      return [x, hauteurNeige(x, z), z];
    };
    const dessous = (i, j) => {
      const a = sommet(i, j), creux = simple ? .025 : .025 + .035 * Math.sin(a[0] * 2.7 + a[2]) ** 2;
      return [a[0] - (i === 0 || i === nx ? Math.sign(a[0]) * .045 : 0),
        4.96 - .625 * Math.abs(a[2]) - creux,
        a[2] - (j === 0 || j === nz ? Math.sign(a[2]) * .045 : 0)];
    };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = sommet(i, j), b = sommet(i + 1, j), c = sommet(i + 1, j + 1), d = sommet(i, j + 1);
      const ns = [a, b, c, d].map(p => normaleNeige(p[0], p[2]));
      triangle(neige, a, b, c, ns[0], ns[1], ns[2]); triangle(neige, a, c, d, ns[0], ns[2], ns[3]);
    }
    function retombee(a, b, c, d, n) {
      const bas = unite(plus(n, [0, -.2, 0]));
      const nc = unite(plus(n, fois(normaleNeige(c[0], c[2]), .9)));
      const nd = unite(plus(n, fois(normaleNeige(d[0], d[2]), .9)));
      triangle(neige, a, b, c, bas, bas, nc); triangle(neige, a, c, d, bas, nc, nd);
    }
    for (let i = 0; i < nx; i++) for (const j of [0, nz]) retombee(dessous(i, j), dessous(i + 1, j), sommet(i + 1, j), sommet(i, j), [0, 0, j ? 1 : -1]);
    for (let j = 0; j < nz; j++) for (const i of [0, nx]) retombee(dessous(i, j), dessous(i, j + 1), sommet(i, j + 1), sommet(i, j), [i ? 1 : -1, 0, 0]);
    for (const s of [-1, 1]) quad(charpente, [-4, 4.96, 0], [4, 4.96, 0], [4, 3.085, s * 3], [-4, 3.085, s * 3], unite([0, -1, -s * .625]));
    if (!simple) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const x = -3.30 + i * 1.25 + .07 * Math.sin(i * 3), z = s * 2.94;
      const y = 4.96 - .625 * Math.abs(z) - .025;
      const r = .012 + .008 * Math.sin(i + s) ** 2, longueur = .10 + .14 * Math.sin(i * 2.3 + s) ** 2;
      const base = [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]];
      const bout = [x + .008 * Math.sin(i), y - longueur, z];
      quad(neigeAppui, ...base, Y);
      for (let k = 0; k < 4; k++) {
        const a = base[k], b = base[(k + 1) % 4];
        const n = unite([a[0] + b[0] - 2 * x, -.01, a[2] + b[2] - 2 * z]);
        triangle(neigeAppui, a, b, bout, n);
      }
    }

    // Cheminée : jointoiement, couronnement et bouche sombre en retrait.
    bloc(simple ? brique : mortier, [-1.25, 4.98, .62], [.63, 1.32, .62]);
    if (!simple) for (let i = 0; i < 7; i++) {
      bloc(brique, [-1.25, 4.39 + i * .18, .62], [.65, .159, .64]);
      for (const s of [-1, 1]) {
        const dec = i % 2 ? .14 : -.14;
        bloc(mortier, [-1.25 + dec, 4.39 + i * .18, .944 * s + (s < 0 ? 1.24 : 0)], [.018, .16, .006]);
      }
    }
    if (simple) {
      quad(suie, [-1.52, 5.66, .35], [-.98, 5.66, .35], [-.98, 5.66, .89], [-1.52, 5.66, .89], Y);
      const cadre = [[-.415, -.41], [.415, -.41], [.415, .41], [-.415, .41]];
      const trou = [[-.285, -.28], [.285, -.28], [.285, .28], [-.285, .28]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, a = cadre[i], b = cadre[j], c = trou[j], d = trou[i];
        const p = (v, y) => [v[0] - 1.25, y, v[1] + .62];
        const n = unite([a[0] + b[0], 0, a[1] + b[1]]);
        quad(pierreClaire, p(a, 5.815), p(b, 5.815), p(c, 5.815), p(d, 5.815), Y);
        quad(pierreClaire, p(a, 5.625), p(b, 5.625), p(b, 5.815), p(a, 5.815), n);
        quad(pierreClaire, p(d, 5.66), p(c, 5.66), p(c, 5.815), p(d, 5.815), fois(n, -1));
      }
    } else {
      bloc(suie, [-1.25, 5.66, .62], [.55, .018, .54]);
      const contour = (x, z, c) => [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]];
      const profils = [contour(.39, .385, .025), contour(.415, .41, .035), contour(.39, .385, .025)];
      const hauteurs = [5.625, 5.79, 5.815], trou = contour(.285, .28, .018);
      const p = (v, y) => [v[0] - 1.25, y, v[1] + .62];
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        const n = unite([profils[1][i][0] + profils[1][j][0], 0, profils[1][i][1] + profils[1][j][1]]);
        for (let k = 0; k < 2; k++) {
          const a = p(profils[k][i], hauteurs[k]), b = p(profils[k][j], hauteurs[k]);
          const c = p(profils[k + 1][j], hauteurs[k + 1]), d = p(profils[k + 1][i], hauteurs[k + 1]);
          let face = unite(croix(moins(b, a), moins(d, a)));
          if (dot(face, n) < 0) face = fois(face, -1);
          quad(pierreClaire, a, b, c, d, face);
        }
        quad(pierreClaire, p(profils[2][i], 5.815), p(profils[2][j], 5.815), p(trou[j], 5.815), p(trou[i], 5.815), Y);
        quad(pierreClaire, p(trou[i], 5.66), p(trou[j], 5.66), p(trou[j], 5.815), p(trou[i], 5.815), fois(n, -1));
        quad(pierreClaire, p(profils[0][i], 5.625), p(profils[0][j], 5.625), p(trou[j], 5.66), p(trou[i], 5.66), fois(Y, -1));
      }
      quad(neigeAppui, [-1.58, 5.816, .94], [-.94, 5.816, .955], [-.93, 5.816, .98], [-1.58, 5.816, .985], Y);
      quad(neigeAppui, [-1.63, 5.816, .47], [-1.60, 5.816, .49], [-1.59, 5.816, .90], [-1.63, 5.816, .87], Y);
    }

    // Bois fendu rangé contre le mur droit, sous la retombée du toit.
    const base = simple ? 3 : 5;
    bloc(ecorce, [-2.20, .025, 2.73], [1.40, .05, .40]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < base - j; i++) {
      const x = simple ? -2.66 + i * .46 + j * .23 : -2.76 + i * .28 + j * .14, y = .17 + j * .245;
      rondin(ecorce, bucheAbout, [x, y, 2.49], [x, y + (simple ? 0 : .012 * Math.sin(i * 3 + j)), 2.98], .132, simple ? 4 : 9, i * 1.9 + j, [false, true], simple ? 1.76 : 1);
    }

    return pieces.filter(p => p.tri.length);
  }
  B.poste['isba'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
