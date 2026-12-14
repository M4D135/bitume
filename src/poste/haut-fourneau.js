/* Haut fourneau désaffecté de l'ovale des Forges. Mètres, x avant, y haut, z droite.
 * Géométrie autonome : aucune ressource externe. N0 proche, N1 silhouette lointaine.
 * Les couleurs sont linéaires ; les courbes ont des normales analytiques lissées,
 * les tôles et les abouts conservent leurs arêtes franches.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  B.poste['haut-fourneau'] = {
    creer(options) {
      const simple = !!(options && Number.isFinite(options.niveau) && options.niveau >= 1);
      const pieces = [], groupes = new Map(), TAU = Math.PI * 2, cx = -2.6;
      const plus = (a, b) => a.map((v, i) => v + b[i]);
      const moins = (a, b) => a.map((v, i) => v - b[i]);
      const fois = (a, s) => a.map(v => v * s);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const unit = a => fois(a, 1 / Math.hypot(...a));
      const bruit = (a, b) => {
        let n = Math.imul(a + 37, 374761393) ^ Math.imul(b + 17, 668265263);
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      };
      function piece(nom, mat, couleur) {
        if (!groupes.has(nom)) {
          const p = { nom: 'poste-haut-fourneau-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'haut-fourneau' };
          groupes.set(nom, p); pieces.push(p);
        }
        return groupes.get(nom);
      }
      const acier = piece('cuve-acier', 17, [.108, .125, .123]);
      const acierClair = piece('cuve-toles', 17, [.12, .136, .13]);
      const suie = piece('cuve-creuset', 7, [.043, .048, .045]);
      const ossature = piece('charpente', 7, [.065, .072, .069]);
      const toles = piece('passerelles-platelage', 7, [.10, .105, .092]);
      const rails = piece('passerelles-gardecorps', 17, [.185, .19, .155]);
      const echelles = piece('echelles', 1.125, [.19, .19, .155]);
      const conduites = piece('conduites-fonte', 7, [.079, .091, .083]);
      const rouille = piece('cuve-oxydation', 18.125, [.115, .101, .081]);
      const coulures = piece('coulures-oxydation', 18.125, [.172, .073, .032]);
      const raccords = piece('conduites-brides', 18.125, [.135, .064, .034]);
      const beton = piece('socles-pierre', 23, [.19, .183, .16]);

      function tri(p, a, b, c, na, nb = na, nc = na) {
        // L'orientation est fixée par les normales extérieures de la primitive.
        if (dot(croix(moins(b, a), moins(c, a)), plus(plus(na, nb), nc)) < 0) {
          p.tri.push([a, c, b, na, nc, nb]);
        } else p.tri.push([a, b, c, na, nb, nc]);
      }
      function quad(p, a, b, c, d, na, nb = na, nc = na, nd = na) {
        tri(p, a, b, c, na, nb, nc); tri(p, a, c, d, na, nc, nd);
      }
      function poutre(p, a, b, largeur, epaisseur = largeur) {
        const t = unit(moins(b, a));
        const u = unit(croix(t, Math.abs(t[1]) < .9 ? [0, 1, 0] : [0, 0, 1]));
        const v = croix(t, u);
        const offsets = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => plus(fois(u, i * largeur / 2), fois(v, j * epaisseur / 2)));
        const aa = offsets.map(o => plus(a, o)), bb = offsets.map(o => plus(b, o));
        quad(p, aa[0], aa[1], aa[2], aa[3], fois(t, -1));
        quad(p, bb[0], bb[1], bb[2], bb[3], t);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4, n = unit(plus(offsets[i], offsets[j]));
          quad(p, aa[i], aa[j], bb[j], bb[i], n);
        }
      }
      function boite(p, x, y, z, lx, ly, lz) {
        // Pour un axe vertical, u = +x et v = -z.
        poutre(p, [x, y - ly / 2, z], [x, y + ly / 2, z], lx, lz);
      }
      function revolution(p, x, z, profil, n) {
        const points = [], normales = [];
        for (let k = 0; k < profil.length; k++) {
          const [y, r] = profil[k], a = profil[Math.max(0, k - 1)], b = profil[Math.min(profil.length - 1, k + 1)];
          const pente = (b[1] - a[1]) / (b[0] - a[0]);
          points[k] = []; normales[k] = [];
          for (let i = 0; i < n; i++) {
            const angle = TAU * i / n, co = Math.cos(angle), si = Math.sin(angle);
            points[k].push([x + r * co, y, z + r * si]);
            normales[k].push(r === 0 ? [0, 1, 0] : unit([co, -pente, si]));
          }
        }
        for (let k = 0; k < profil.length - 1; k++) for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, objet = typeof p === 'function' ? p(k, i, 0) : p;
          if (profil[k + 1][1] === 0) {
            tri(objet, points[k][i], points[k][j], points[k + 1][i], normales[k][i], normales[k][j], [0, 1, 0]);
          } else {
            // Une frontière de patine peut finir en biais, sans panneau orange rectangulaire.
            tri(objet, points[k][i], points[k][j], points[k + 1][j], normales[k][i], normales[k][j], normales[k + 1][j]);
            const suivant = typeof p === 'function' ? p(k, i, 1) : p;
            tri(suivant, points[k][i], points[k + 1][j], points[k + 1][i], normales[k][i], normales[k + 1][j], normales[k + 1][i]);
          }
        }
        for (const k of [0, profil.length - 1]) if (profil[k][1] > 0) {
          const objet = typeof p === 'function' ? p(k ? k - 1 : 0, 0, 0) : p;
          const centre = [x, profil[k][0], z], normale = [0, k === 0 ? -1 : 1, 0];
          for (let i = 0; i < n; i++) tri(objet, centre, points[k][i], points[k][(i + 1) % n], normale);
        }
      }
      function tube(p, chemin, r, n = simple ? 4 : 8) {
        const anneaux = [], ns = [], tangentes = [];
        let u;
        for (let k = 0; k < chemin.length; k++) {
          const t = unit(moins(chemin[Math.min(k + 1, chemin.length - 1)], chemin[Math.max(0, k - 1)]));
          u = u ? unit(moins(u, fois(t, dot(u, t)))) : unit(croix(t, Math.abs(t[1]) < .9 ? [0, 1, 0] : [0, 0, 1]));
          const v = croix(t, u); tangentes.push(t); anneaux[k] = []; ns[k] = [];
          for (let i = 0; i < n; i++) {
            const a = i * TAU / n, normale = plus(fois(u, Math.cos(a)), fois(v, Math.sin(a)));
            ns[k].push(normale); anneaux[k].push(plus(chemin[k], fois(normale, r)));
          }
        }
        for (let k = 0; k < chemin.length - 1; k++) for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          quad(p, anneaux[k][i], anneaux[k][j], anneaux[k + 1][j], anneaux[k + 1][i], ns[k][i], ns[k][j], ns[k + 1][j], ns[k + 1][i]);
        }
        for (const k of [0, chemin.length - 1]) for (let i = 0; i < n; i++) tri(p, chemin[k], anneaux[k][i], anneaux[k][(i + 1) % n], fois(tangentes[k], k === 0 ? -1 : 1));
      }
      function coude(p, chemin, r, n = simple ? 4 : 10) {
        const lisse = [chemin[0]];
        for (let i = 1; i < chemin.length - 1; i++) {
          const c = chemin[i], avant = moins(chemin[i - 1], c), apres = moins(chemin[i + 1], c);
          const d = Math.min(Math.hypot(...avant) * .45, Math.hypot(...apres) * .45, r * 2.4);
          const a = plus(c, fois(unit(avant), d)), b = plus(c, fois(unit(apres), d));
          lisse.push(a);
          const pas = simple ? 1 : 3;
          for (let j = 1; j <= pas; j++) {
            const t = j / pas;
            lisse.push(plus(plus(fois(a, (1 - t) ** 2), fois(c, 2 * t * (1 - t))), fois(b, t * t)));
          }
        }
        lisse.push(chemin[chemin.length - 1]); tube(p, lisse, r, n);
      }
      function tore(p, x, y, z, grand, petit, n, m) {
        const point = (i, j) => {
          const a = TAU * i / n, b = TAU * j / m, co = Math.cos(a), si = Math.sin(a), cb = Math.cos(b);
          return [[x + (grand + petit * cb) * co, y + petit * Math.sin(b), z + (grand + petit * cb) * si], [co * cb, Math.sin(b), si * cb]];
        };
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
          quad(p, a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1]);
        }
      }
      function cerclage(p, x, z, y, r, h, n) {
        // Couronne creuse, y compris les faces intérieure, supérieure et inférieure.
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n, b = (i + 1) * TAU / n;
          const co = Math.cos(a), si = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          const v = (rr, yy, c, s) => [x + rr * c, yy, z + rr * s];
          const lo = y - h / 2, hi = y + h / 2, ri = r - .065;
          quad(p, v(r, lo, co, si), v(r, lo, cb, sb), v(r, hi, cb, sb), v(r, hi, co, si), [co, 0, si], [cb, 0, sb], [cb, 0, sb], [co, 0, si]);
          quad(p, v(ri, lo, co, si), v(ri, lo, cb, sb), v(ri, hi, cb, sb), v(ri, hi, co, si), [-co, 0, -si], [-cb, 0, -sb], [-cb, 0, -sb], [-co, 0, -si]);
          quad(p, v(ri, hi, co, si), v(r, hi, co, si), v(r, hi, cb, sb), v(ri, hi, cb, sb), [0, 1, 0]);
          quad(p, v(ri, lo, co, si), v(r, lo, co, si), v(r, lo, cb, sb), v(ri, lo, cb, sb), [0, -1, 0]);
        }
      }
      function coulure(x, z, y, r, pente, secteur, n, longueur, largeur) {
        // Écaille de quelques millimètres, posée sur la vraie facette de la tôle.
        // Son contour effilé est fermé, sans plan transparent ni surface doublée.
        const a = TAU * (secteur + .5) / n, co = Math.cos(a), si = Math.sin(a);
        const facteur = Math.cos(Math.PI / n), normale = unit([co, -pente * facteur, si]);
        const u = [-si, 0, co], v = unit([pente * facteur * co, 1, pente * facteur * si]);
        const centre = plus([x + r * facteur * co, y, z + r * facteur * si], fois(normale, .006));
        const contour = [[-.5, 0], [.5, -.07], [.16, -1], [-.13, -.84]];
        const avant = contour.map(([a, b]) => plus(plus(centre, fois(u, a * largeur)), fois(v, b * longueur)));
        const arriere = avant.map(p => moins(p, fois(normale, .003)));
        quad(coulures, ...avant, normale);
        quad(coulures, ...arriere, fois(normale, -1));
        const milieu = fois(avant.reduce((a, b) => plus(a, b), [0, 0, 0]), .25);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          let ns = unit(croix(moins(avant[j], avant[i]), normale));
          if (dot(ns, moins(fois(plus(avant[i], avant[j]), .5), milieu)) < 0) ns = fois(ns, -1);
          quad(coulures, avant[i], avant[j], arriere[j], arriere[i], ns);
        }
      }
      function plateforme(y, exterieur, interieur, garde) {
        const largeur = exterieur - interieur, milieu = (exterieur + interieur) / 2;
        for (const signe of [-1, 1]) {
          boite(toles, cx, y, signe * milieu, exterieur * 2, .16, largeur);
          boite(toles, cx + signe * milieu, y, 0, largeur, .16, interieur * 2);
        }
        // Palier vers l'échelle extérieure : aucun montant ne traverse le sol.
        const bord = cx + exterieur, acces = cx + 4.91;
        if (acces - bord > .05) boite(toles, (acces + bord) / 2, y, 3.35, acces - bord, .16, .84);
        if (!garde) return;
        const coins = [[cx - exterieur, y + .08, -exterieur], [cx + exterieur, y + .08, -exterieur], [cx + exterieur, y + .08, exterieur], [cx - exterieur, y + .08, exterieur]];
        for (let i = 0; i < 4; i++) {
          const a = coins[i], b = coins[(i + 1) % 4];
          for (const h of simple ? [1.05] : [.55, 1.05]) {
            if (i === 1) {
              poutre(rails, plus(a, [0, h, 0]), [a[0], a[1] + h, 2.93], .065);
              poutre(rails, [a[0], a[1] + h, 3.77], plus(b, [0, h, 0]), .065);
            } else poutre(rails, plus(a, [0, h, 0]), plus(b, [0, h, 0]), .065);
          }
          if (i === 1) for (const z of [2.93, 3.77]) poutre(rails, [a[0], a[1], z], [a[0], a[1] + 1.1, z], .07);
          const nb = simple ? 1 : 3;
          for (let j = 0; j < nb; j++) {
            const base = plus(a, fois(moins(b, a), j / nb));
            poutre(rails, base, plus(base, [0, 1.1, 0]), .07);
          }
        }
      }

      // Fondations indépendantes et creuset ventru sous le tronc conique.
      boite(beton, cx, .225, 0, 10.5, .45, 10.5);
      for (const z of [-6.2, 0, 6.2]) boite(beton, 7.1, .225, z, 4.65, .45, 4.65);
      const profil = simple ? [[.45, 2.65], [4, 3.1], [8, 3.95], [11.5, 3.8], [22, 2.45], [26.4, 1.85], [28.2, 1.3]] :
        [[.45, 2.65], [1.1, 2.65], [3.8, 3.1], [6, 3.57], [8, 3.95], [9.6, 3.94], [11.5, 3.8], [14, 3.48], [16.5, 3.16], [19, 2.83], [22, 2.45], [24.5, 2.11], [26.4, 1.85], [27.5, 1.7], [28.2, 1.3]];
      revolution((k, i, demi) => {
        if (k < (simple ? 1 : 2)) return suie;
        if (simple) return acier;
        const y = profil[k][0] + (profil[k + 1][0] - profil[k][0]) * (demi ? .68 : .32);
        const a = TAU * (i + (demi ? .3 : .7)) / 40;
        const tache = Math.sin(a * 4.3 + y * .55) + .55 * Math.sin(a * 11.1 - y * .7);
        if (tache > 1.3 && bruit(i, k * 3 + demi) > .3) return rouille;
        return bruit(i, k) > .8 ? acierClair : acier;
      }, cx, 0, profil, simple ? 8 : 40);
      revolution(acier, cx, 0, [[28.15, 1.3], [29.5, .85], [30.5, .85]], simple ? 6 : 20);
      if (!simple) for (const [y, r] of [[4, 3.22], [8.2, 4.04], [26.2, 1.97]]) cerclage(raccords, cx, 0, y, r, .14, 32);
      if (!simple) for (let j = 0; j < 4; j++) {
        const k = [5, 7, 9, 10][j], a = profil[k], b = profil[k + 1];
        const pente = (b[1] - a[1]) / (b[0] - a[0]), y = b[0] - .12;
        coulure(cx, 0, y, a[1] + pente * (y - a[0]), pente, [2, 8, 13, 27][j], 40, .8 + .17 * j, .075 + .013 * j);
      }

      // Trois régénérateurs Cowper, aux coupoles fermées et adoucies.
      for (let j = 0; j < 3; j++) {
        const z = (j - 1) * 6.2, dh = j === 1 ? .65 : j === 2 ? -.25 : 0;
        const peau = piece('cowper-' + j + '-tole', 17, [.15 + j * .005, .164 + j * .004, .145 + j * .003]);
        const oxide = piece('cowper-' + j + '-patine', 18.125, [.132, .119, .097]);
        const terne = piece('cowper-' + j + '-calamine', 7, [.132 + j * .005, .147 + j * .004, .131 + j * .003]);
        const pp = simple ? [[.45, 2.1], [19.8 + dh, 2.1], [21 + dh, 1.65], [21.8 + dh, 0]] :
          [[.45, 2.1], [1.3, 2.1], [4, 2.1], [7, 2.1], [10, 2.1], [13, 2.1], [16, 2.1], [19.8 + dh, 2.1], [20.55 + dh, 1.97], [21.2 + dh, 1.55], [21.65 + dh, .82], [21.8 + dh, 0]];
        revolution((k, i, demi) => {
          if (simple) return peau;
          const y = pp[k][0] + (pp[k + 1][0] - pp[k][0]) * (demi ? .68 : .32);
          const a = TAU * (i + (demi ? .3 : .7)) / 24;
          const grain = bruit(i + j * 9, k * 3 + demi);
          const coulure = Math.sin(a * 8.3 + j * 1.9 + y * .15) + .45 * Math.sin(a * 17.1 - y * .82 + j);
          if ((k === 0 && grain > .9) || (k < 7 && coulure > 1.18 && grain > .28)) return oxide;
          return k >= 7 || grain > .79 || y < 1.4 ? terne : peau;
        }, 7.1, z, pp, simple ? 8 : 24);
        if (!simple) {
          for (const y of [10, 19.8 + dh]) cerclage(raccords, 7.1, z, y, 2.15, .07, 18);
          for (let k = 0; k < 7; k++) {
            const y = [4, 10, 19.65 + dh][k % 3] - .1 * bruit(j, k);
            coulure(7.1, z, y, 2.1, 0, Math.floor(bruit(j + 13, k + 5) * 24), 24, .65 + 1.5 * bruit(k + 3, j + 2), .045 + .08 * bruit(k + 8, j));
          }
          tube(suie, [[9.13, 2, z], [9.32, 2, z]], .56, 12);
          tube(raccords, [[9.1, 2, z], [9.18, 2, z]], .68, 12);
          boite(ossature, 9.34, 2, z, .08, 1.2, .09);
        }
      }

      // Cage porteuse : les volumes de la cuve restent visibles entre les diagonales.
      const pieds = [];
      for (const x of [cx - 4.35, cx + 4.35]) for (const z of [-4.35, 4.35]) {
        pieds.push([x, .45, z]);
        boite(ossature, x, 15.55, z, .28, 30.2, .36);
        if (!simple) for (const d of [-.23, .23]) boite(ossature, x, 15.55, z + d, .48, 30.2, .065);
      }
      const ordre = [pieds[0], pieds[2], pieds[3], pieds[1]];
      for (let k = 0; k < 4; k++) {
        const a = ordre[k], b = ordre[(k + 1) % 4];
        if (!simple) for (const y of [8.3, 15.1, 21.9, 30.4]) poutre(ossature, [a[0], y, a[2]], [b[0], y, b[2]], .25, .38);
        for (const [lo, hi] of simple ? [[.7, 15.1]] : [[.7, 8.2], [8.5, 15], [15.4, 21.8], [22.2, 30.2]]) {
          poutre(ossature, [a[0], lo, a[2]], [b[0], hi, b[2]], simple ? .17 : .14);
          if (!simple && k !== 0) poutre(ossature, [b[0], lo, b[2]], [a[0], hi, a[2]], .14);
        }
      }
      plateforme(8.4, 4.9, 4.1, !simple);
      if (!simple) plateforme(15.2, 4.65, 3.6, true);
      plateforme(22, 4.65, 2.85, !simple);
      plateforme(30.5, 4.65, 1.65, true);
      // Portique de manutention : sa traverse supérieure donne exactement 35 m.
      for (const z of [-1.65, 1.65]) {
        for (const x of [cx - 2.6, cx + 2.6]) boite(ossature, x, 32.6, z, .16, 4.2, .16);
        boite(rouille, cx, 34.9, z, 6.4, .2, .28);
      }
      for (const x of [cx - 2.6, cx + 2.6]) poutre(ossature, [x, 34.72, -1.65], [x, 34.72, 1.65], .16);

      // Vent chaud : nourrice commune, branches vers les cowpers, ceinture du creuset.
      tore(conduites, cx, 5.7, 0, 4.05, .40, simple ? 8 : 32, simple ? 3 : 8);
      tube(conduites, [[1.15, 5.7, 0], [4.85, 5.7, 0]], .58, simple ? 4 : 12);
      tube(conduites, [[4.85, 5.7, -6.2], [4.85, 5.7, 6.2]], .58, simple ? 4 : 12);
      for (const z of [-6.2, 0, 6.2]) tube(conduites, [[4.85, 5.7, z], [5.3, 5.7, z]], .48, simple ? 4 : 10);
      if (!simple) {
        for (let i = 0; i < 10; i++) {
          const a = i * TAU / 10, co = Math.cos(a), si = Math.sin(a);
          coude(raccords, [[cx + 4.05 * co, 5.7, 4.05 * si], [cx + 4.05 * co, 3.4, 4.05 * si], [cx + 2.95 * co, 3.4, 2.95 * si]], .19, 5);
        }
        for (const z of [-5.4, -2.4, 2.4, 5.4]) tube(raccords, [[4.85, 5.7, z - .07], [4.85, 5.7, z + .07]], .72, 12);
        for (const z of [-6.2, 0, 6.2]) boite(ossature, 4.85, 2.65, z, .24, 5.3, .24);
      }
      // Les remontées de gaz passent HORS du platelage supérieur (bord x=-7,25).
      // La descente rejoint les deux prises par un collecteur transversal fermé.
      for (const z of [-1.5, 1.5]) coude(conduites, [[cx, 26.9, z], [-8.05, 29.3, z], [-8.05, 31.7, z]], .48, simple ? 4 : 10);
      tube(conduites, [[-8.05, 31.7, -1.5], [-8.05, 31.7, 1.5]], .48, simple ? 4 : 8);
      coude(conduites, [[-8.05, 31.7, -1.5], [-10.2, 15, -1.5], [-10.2, 11.6, 0]], .74, simple ? 4 : 12);
      revolution(conduites, -10.2, 0, [[.45, .8], [3, 1.5], [12, 1.5], [13.5, .85]], simple ? 6 : 20);
      boite(beton, -10.2, .225, 0, 3.5, .45, 3.5);
      boite(beton, 10.5, .225, -6.2, 1.6, .45, 1.6);
      tube(conduites, [[10.5, .45, -6.2], [10.5, 28.5, -6.2]], .62, simple ? 6 : 16);
      if (!simple) {
        cerclage(raccords, -10.2, 0, 4, 1.56, .13, 20);
        coude(conduites, [[8.9, 2.8, -6.2], [10.5, 2.8, -6.2], [10.5, 2.8, 6.2], [8.9, 2.8, 6.2]], .36, 8);
        for (const y of [8, 16, 24]) cerclage(raccords, 10.5, -6.2, y, .69, .1, 12);
      }

      // Accès vertical : montants, barreaux et crinoline réellement en volume.
      const ex = cx + 4.99, ez = 3.35;
      for (const z of [ez - .31, ez + .31]) boite(echelles, ex, 16.075, z, .07, 31.25, .07);
      const pas = simple ? 4.25 : .36;
      for (let y = .8; y < 30.7; y += pas) poutre(echelles, [ex, y, ez - .31], [ex, y, ez + .31], simple ? .09 : .045);
      if (!simple) {
        const cage = piece('echelles-crinoline', 17, [.19, .16, .08]);
        for (let y = 2.7; y < 30; y += 3.0) {
          const chemin = [];
          for (let j = 0; j <= 8; j++) {
            const a = -Math.PI / 2 + j * Math.PI / 8;
            chemin.push([ex + .1 + .68 * Math.cos(a), y, ez + .68 * Math.sin(a)]);
          }
          tube(cage, chemin, .025, 4);
        }
        for (const a of [-Math.PI / 2, 0, Math.PI / 2]) poutre(cage, [ex + .1 + .68 * Math.cos(a), 2.7, ez + .68 * Math.sin(a)], [ex + .1 + .68 * Math.cos(a), 29.7, ez + .68 * Math.sin(a)], .035);
      }
      return pieces.filter(p => p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
