/* Chalet ancien de la Route des Cimes. Tout est construit en metres.
 * Emprise hors tout, debords de toiture inclus : x = 10 m, z = 8 m.
 * Facade et balcon vers +x ; sol y = 0. Niveau 1 conserve la silhouette.
 * Couleurs deja lineaires. Aretes de menuiserie franches, reliefs et fleurs
 * lisses : aucune normale de lissage ne traverse une arete de charpente.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const addition = (a, b) => a.map((v, i) => v + b[i]);
  const moins = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, k) => a.map(v => v * k);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => fois(a, 1 / Math.hypot(...a));
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function bruit(i) {
    let h = Math.imul(i + 4171, 1597334677);
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  }

  B.poste['chalet'] = {
    creer(options) {
      const loin = !!options && options.niveau === 1;
      const pieces = [], registre = Object.create(null);
      function piece(nom, mat, couleur) {
        if (!registre[nom]) {
          registre[nom] = { nom: 'poste-chalet-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'chalet' };
          pieces.push(registre[nom]);
        }
        return registre[nom];
      }
      function palette(nom, mat, couleur, nombre, amplitude) {
        return Array.from({ length: nombre }, (_, i) =>
          piece(nom + '-' + i, mat, couleur.map(c => c * (1 + amplitude * (i / (nombre - 1) - 0.5)))));
      }
      const pierre = palette('soubassement-pierre', 23, [0.255, 0.244, 0.215], 7, 0.40);
      pierre.forEach((p, i) => { p.couleur[0] *= 0.95 + 0.09 * bruit(i + 80); p.couleur[2] *= 0.93 + 0.13 * bruit(i + 95); });
      const bois = palette('meleze-patine', 7, [0.145, 0.093, 0.063], 7, 0.65);
      const lauzes = palette('lauzes-schiste', 23, [0.142, 0.155, 0.155], 6, 0.45);
      const mortier = piece('soubassement-joints', 23, [0.157, 0.151, 0.131]);
      const fondBois = piece('meleze-ombre-joints', 7, [0.064, 0.037, 0.021]);
      const poutres = piece('charpente', 7, [0.104, 0.057, 0.029]);
      const balcon = piece('balcon-menuiserie', 7, [0.164, 0.099, 0.054]);
      const encadrements = piece('fenetres-encadrements', 7, [0.224, 0.150, 0.089]);
      const verre = piece('fenetres-vitrages', 16, [0.026, 0.052, 0.062]);
      const ombre = piece('fenetres-tableaux', 7, [0.023, 0.018, 0.013]);
      const portes = piece('portes-meleze', 7, [0.096, 0.051, 0.023]);
      const fer = piece('ferrures', 7, [0.043, 0.043, 0.037]);
      const jardiniere = piece('geraniums-jardinieres', 7, [0.148, 0.065, 0.030]);
      const terre = piece('geraniums-terreau', 7, [0.027, 0.019, 0.011]);
      const feuilles = palette('geraniums-feuilles', 27, [0.054, 0.135, 0.024], 3, 0.5);
      const fleurs = palette('geraniums-fleurs', 18.125, [0.56, 0.021, 0.034], 3, 0.4);
      fleurs[2].couleur = [0.66, 0.068, 0.110];

      // Chaque face est orientee explicitement vers l'exterieur. Les normales
      // lissees sont fournies seulement pour les surfaces reellement courbes.
      function triangle(p, a, b, c, dehors, normales) {
        let n = unitaire(croix(moins(b, a), moins(c, a)));
        if (produit(n, dehors) < 0) {
          [b, c] = [c, b];
          if (normales) normales = [normales[0], normales[2], normales[1]];
          n = fois(n, -1);
        }
        p.tri.push([a.slice(), b.slice(), c.slice(), ...(normales || [n, n, n]).map(v => v.slice())]);
      }
      function face(p, points, dehors) {
        for (let i = 1; i < points.length - 1; i++) triangle(p, points[0], points[i], points[i + 1], dehors);
      }
      function pave(p, centre, taille, base = axes) {
        const v = [];
        for (let i = 0; i < 8; i++) {
          let q = centre.slice();
          for (let j = 0; j < 3; j++) q = addition(q, fois(base[j], taille[j] * ((i >> j) & 1 ? 0.5 : -0.5)));
          v.push(q);
        }
        [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]].forEach((indices, i) => {
          face(p, indices.map(j => v[j]), fois(base[i >> 1], i % 2 ? 1 : -1));
        });
      }
      function poutre(p, a, b, largeur, epaisseur = largeur) {
        const d = moins(b, a), t = unitaire(d);
        const u = unitaire(croix(t, Math.abs(t[1]) < 0.9 ? axes[1] : axes[2]));
        pave(p, fois(addition(a, b), 0.5), [Math.hypot(...d), largeur, epaisseur], [t, u, croix(t, u)]);
      }
      function ellipsoide(p, c, rayons, segments, anneaux) {
        function point(t, a) {
          const n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
          return [addition(c, n.map((v, i) => v * rayons[i])), unitaire(n.map((v, i) => v / rayons[i]))];
        }
        const haut = [addition(c, [0, rayons[1], 0]), [0, 1, 0]];
        const bas = [addition(c, [0, -rayons[1], 0]), [0, -1, 0]];
        const r = Array.from({ length: anneaux }, (_, i) => Array.from({ length: segments }, (_, j) =>
          point(Math.PI * (i + 1) / (anneaux + 1), 2 * Math.PI * j / segments)));
        function t(a, b, d) { triangle(p, a[0], b[0], d[0], moins(a[0], c), [a[1], b[1], d[1]]); }
        for (let j = 0; j < segments; j++) {
          const k = (j + 1) % segments;
          t(haut, r[0][j], r[0][k]);
          t(bas, r[anneaux - 1][k], r[anneaux - 1][j]);
          for (let i = 0; i < anneaux - 1; i++) {
            t(r[i][j], r[i + 1][j], r[i + 1][k]);
            t(r[i][j], r[i + 1][k], r[i][k]);
          }
        }
      }

      // Coordonnees de facade (u horizontal, y vertical, d sortant du mur).
      const murs = [
        { o: [3.55, 0, 0], u: [0, 0, 1], n: [1, 0, 0], demi: 3.35, id: 0 },
        { o: [-4.25, 0, 0], u: [0, 0, -1], n: [-1, 0, 0], demi: 3.35, id: 1 },
        { o: [-0.35, 0, 3.35], u: [-1, 0, 0], n: [0, 0, 1], demi: 3.9, id: 2 },
        { o: [-0.35, 0, -3.35], u: [1, 0, 0], n: [0, 0, -1], demi: 3.9, id: 3 }
      ];
      const ouvertures = [
        [[-2.12, 1.35, 0.88, 1.02], [2.12, 1.35, 0.88, 1.02], [0, 1.13, 1.10, 1.94, true],
          [-2.04, 3.73, 1.00, 1.20], [2.04, 3.73, 1.00, 1.20], [0, 3.48, 1.08, 1.90, true]],
        [[-1.85, 1.45, 0.84, 0.94], [1.85, 1.45, 0.84, 0.94], [-1.85, 3.72, 0.94, 1.14], [1.85, 3.72, 0.94, 1.14]],
        [[0.35, 1.42, 0.80, 0.94], [-1.85, 3.72, 0.94, 1.14], [1.65, 3.72, 0.94, 1.14]],
        [[0.40, 1.42, 0.80, 0.94], [0.40, 3.72, 0.94, 1.14]]
      ];
      function local(m, u, y, d) { return addition(addition(m.o, fois(m.u, u)), addition([0, y, 0], fois(m.n, d))); }
      function rectangle(p, m, u0, u1, y0, y1, d) {
        face(p, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]].map(q => local(m, q[0], q[1], d)), m.n);
      }
      function barre(p, m, u, y, d, w, h, profondeur) { pave(p, local(m, u, y, d), [w, h, profondeur], [m.u, axes[1], m.n]); }
      function decouper(a, b, y0, y1, trous) {
        let intervalles = [[a, b]];
        for (const [u, y, w, h] of trous) {
          if (y1 <= y - h / 2 - 0.08 || y0 >= y + h / 2 + 0.08) continue;
          const gauche = u - w / 2 - 0.08, droite = u + w / 2 + 0.08;
          const suivant = [];
          for (const [l, r] of intervalles) {
            if (r <= gauche || l >= droite) suivant.push([l, r]);
            else {
              if (l < gauche) suivant.push([l, gauche]);
              if (r > droite) suivant.push([droite, r]);
            }
          }
          intervalles = suivant;
        }
        return intervalles.filter(([l, r]) => r - l > 0.055);
      }
      function moellon(m, a, b, y0, y1, identifiant) {
        const p = pierre[Math.floor(bruit(identifiant) * pierre.length)];
        if (loin) { rectangle(p, m, a, b, y0, y1, 0.025); return; }
        const j = Math.min(0.030, (b - a) * 0.13), d = 0.025 + 0.055 * bruit(identifiant + 401);
        const q = [[a + j, y0 + j * (0.4 + bruit(identifiant + 12))],
          [b - j * 0.7, y0 + j * (0.4 + bruit(identifiant + 21))],
          [b - j * 1.25, y1 - j * (0.4 + bruit(identifiant + 32))],
          [a + j * 0.45, y1 - j * (0.4 + bruit(identifiant + 41))]];
        const avant = q.map(([u, y], i) => local(m, u, y, d + 0.016 * bruit(identifiant + i * 19)));
        const arriere = q.map(([u, y]) => local(m, u, y, -0.10));
        const milieu = local(m, (a + b) / 2, (y0 + y1) / 2, d + 0.048);
        const normales = q.map(([u, y]) => unitaire(addition(m.n, addition(fois(m.u, 0.18 * (u - (a + b) / 2)), [0, 0.30 * (y - (y0 + y1) / 2), 0]))));
        for (let i = 0; i < 4; i++) {
          const k = (i + 1) % 4;
          triangle(p, milieu, avant[i], avant[k], m.n, [m.n, normales[i], normales[k]]);
          const n = unitaire(addition(fois(m.u, (q[i][0] + q[k][0]) / 2 - (a + b) / 2), [0, (q[i][1] + q[k][1]) / 2 - (y0 + y1) / 2, 0]));
          face(p, [avant[i], arriere[i], arriere[k], avant[k]], n);
        }
        face(p, arriere, fois(m.n, -1));
      }

      pave(mortier, [-0.35, 1.21, 0], [7.66, 2.42, 6.56]);
      pave(fondBois, [-0.35, 3.64, 0], [7.68, 2.44, 6.56]);
      for (const m of murs) {
        const rangs = loin ? 2 : 5;
        const assises = loin ? [0, 1.21, 2.42] : [0, 0.39, 0.95, 1.39, 1.91, 2.42];
        for (let r = 0; r < rangs; r++) {
          const y0 = assises[r] + 0.014, y1 = assises[r + 1] - 0.014;
          let a = -m.demi, i = 0;
          while (a < m.demi - 0.03) {
            const largeur = (loin ? 1.9 : 0.85) * (0.78 + 0.48 * bruit(r * 39 + i + m.id * 211));
            const b = Math.min(m.demi, a + largeur);
            for (const [l, h] of decouper(a, b, y0, y1, ouvertures[m.id])) moellon(m, l + 0.008, h - 0.008, y0, y1, m.id * 411 + r * 83 + i * 11);
            a = b; i++;
          }
        }
        const rangsBois = loin ? 5 : 10;
        let planchesFissurees = 0;
        for (let r = 0; r < rangsBois; r++) {
          const y0 = 2.44 + r * 2.40 / rangsBois, y1 = y0 + 2.40 / rangsBois - (loin ? 0.025 : 0.016);
          const nombre = loin ? 1 : 3;
          for (let i = 0; i < nombre; i++) {
            const a = -m.demi + i * 2 * m.demi / nombre, b = -m.demi + (i + 1) * 2 * m.demi / nombre;
            for (const [l, h] of decouper(a, b, y0, y1, ouvertures[m.id])) {
              const p = bois[Math.floor(bruit(r * 47 + i * 19 + m.id * 151) * bois.length)];
              if (loin) rectangle(p, m, l, h, y0, y1, 0.016);
              else {
                barre(p, m, (l + h) / 2, (y0 + y1) / 2, 0.01, h - l - 0.010, y1 - y0, 0.12);
                if (planchesFissurees < 6 && (r + i) % 3 === 0 && h - l > 0.65) {
                  const fibre = piece('meleze-fibres', 7, [0.075, 0.048, 0.031]);
                  for (let k = 0; k < 2; k++) {
                    const u0 = l + 0.08 + k * (h - l) * 0.12, u1 = h - 0.16 - k * 0.06;
                    const y = y0 + 0.055 + k * 0.09;
                    face(fibre, [[u0, y], [(u0 + u1) / 2, y + 0.008], [u1, y + 0.003], [u0 + 0.12, y - 0.004]].map(q => local(m, q[0], q[1], 0.071)), m.n);
                  }
                  planchesFissurees++;
                }
              }
            }
          }
        }
      }

      // Pignons fermes sous le toit ; le faitage court selon x.
      const pente = 0.43, sommet = 6.34;
      const profil = [[-3.35, 4.82], [3.35, 4.82], [0, 6.23]];
      const front = profil.map(([z, y]) => [3.55, y, z]);
      const dos = profil.map(([z, y]) => [-4.25, y, z]);
      face(fondBois, front, [1, 0, 0]); face(fondBois, dos, [-1, 0, 0]);
      for (let i = 0; i < 3; i++) face(fondBois, [front[i], dos[i], dos[(i + 1) % 3], front[(i + 1) % 3]], i === 0 ? [0, -1, 0] : [0, 1, i === 1 ? 1 : -1]);
      if (!loin) for (const m of murs.slice(0, 2)) {
        for (let r = 0; r < 6; r++) {
          const y0 = 4.84 + r * 0.22, y1 = y0 + 0.203;
          const b0 = Math.max(0.04, 3.35 * (6.23 - y0) / 1.41), b1 = Math.max(0.025, 3.35 * (6.23 - y1) / 1.41);
          face(bois[(r + 2) % bois.length], [local(m, -b0, y0, 0.035), local(m, b0, y0, 0.035), local(m, b1, y1, 0.035), local(m, -b1, y1, 0.035)], m.n);
        }
      }

      // Volumes de toiture fermes, lauzes epaisses a joints decales.
      const toit = piece('toiture-sous-face', 7, [0.073, 0.053, 0.037]);
      function dalle(p, x0, x1, t0, t1, s, epaisseur, identifiant, relief) {
        const n = unitaire([0, 1, s * pente]);
        const detail = !loin && p !== toit;
        const eclat = detail && identifiant % 3 === 0 && x1 - x0 > 0.20;
        const retrait = detail ? Math.min(0.015 + 0.022 * bruit(identifiant + 61), (x1 - x0) * 0.20) : 0;
        const contour = [[x0, t0], [x1, t0 + retrait]];
        if (eclat) contour.push([x1 - retrait, t1 - 0.07], [x1 - 0.07, t1]);
        else contour.push([x1 - retrait, t1]);
        contour.push([x0 + retrait, t1 - retrait]);
        // Le nez de la pierre du rang amont est sureleve de 6 cm :
        // son recouvrement ne traverse jamais la pierre du rang aval.
        const haut = contour.map(([x, t], i) => [x, sommet - pente * t + relief +
          (detail ? 0.060 * (t - t0) / (t1 - t0) + bruit(identifiant + i * 17) * 0.004 : 0), s * t]);
        const bas = haut.map(v => addition(v, [0, -epaisseur, 0]));
        face(p, haut, n); face(p, bas, fois(n, -1));
        for (let i = 0; i < haut.length; i++) {
          const j = (i + 1) % haut.length;
          const dehors = [contour[j][1] - contour[i][1], 0, -s * (contour[j][0] - contour[i][0])];
          face(p, [haut[i], bas[i], bas[j], haut[j]], dehors);
        }
      }
      for (const s of [-1, 1]) {
        dalle(toit, -5, 5, 0, 4, s, 0.19, 0, 0.04);
        if (loin) {
          for (let r = 0; r < 5; r++) {
            const t0 = r * 0.8, t1 = (r + 1) * 0.8;
            face(lauzes[r % lauzes.length], [[-5, sommet - pente * t0 + 0.045, s * t0], [5, sommet - pente * t0 + 0.045, s * t0], [5, sommet - pente * t1 + 0.045, s * t1], [-5, sommet - pente * t1 + 0.045, s * t1]], [0, 1, s * pente]);
          }
        } else {
          for (let r = 0; r < 7; r++) {
            const t0 = r * 4 / 7, t1 = Math.min(4, (r + 1) * 4 / 7 + 0.13);
            let x = -5, col = 0;
            while (x < 4.99) {
              const w = col === 0 && r % 2 ? 0.34 : 0.53 + 0.36 * bruit(r * 31 + col);
              const fin = Math.min(5, x + w), id = r * 131 + col * 19 + (s + 1) * 991;
              dalle(lauzes[Math.floor(bruit(id + 10) * lauzes.length)], x, fin - 0.012, t0, t1, s, 0.075, id, 0.07);
              x = fin; col++;
            }
          }
        }
        for (const x of [-4.92, 4.92]) poutre(poutres, [x, sommet - 0.18, 0], [x, sommet - 4 * pente - 0.18, s * 3.94], 0.14, 0.19);
        if (!loin) {
          poutre(poutres, [-4.80, 4.73, s * 3.34], [4.78, 4.73, s * 3.34], 0.19);
          for (let i = 0; i < 9; i++) poutre(poutres, [-4.65 + i * 1.15, 4.83, s * 3.1], [-4.65 + i * 1.15, 4.52, s * 3.89], 0.095, 0.12);
        }
      }
      // Faite de grandes pierres chevauchant les deux versants.
      const nbFaites = loin ? 1 : 14;
      for (let i = 0; i < nbFaites; i++) pave(lauzes[2], [-5 + (i + 0.5) * 10 / nbFaites, 6.47, 0], [10 / nbFaites - (loin ? 0 : 0.018), 0.12, 0.34]);

      function ouverture(m, donnees) {
        const [u, y, w, h, porte] = donnees;
        const a = u - w / 2, b = u + w / 2, bas = y - h / 2, haut = y + h / 2;
        rectangle(porte ? portes : verre, m, a, b, bas, haut, 0.012);
        const cadre = porte ? poutres : encadrements, t = 0.075;
        // Anneau exterieur, sans face superposee au vitrage.
        rectangle(cadre, m, a - t, a, bas - t, haut + t, 0.114);
        rectangle(cadre, m, b, b + t, bas - t, haut + t, 0.114);
        rectangle(cadre, m, a, b, bas - t, bas, 0.114);
        rectangle(cadre, m, a, b, haut, haut + t, 0.114);
        if (!loin) {
          const coins = [[a, bas], [b, bas], [b, haut], [a, haut]];
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            face(ombre, [local(m, ...coins[i], 0.012), local(m, ...coins[j], 0.012), local(m, ...coins[j], 0.114), local(m, ...coins[i], 0.114)], addition(fois(m.u, u - (coins[i][0] + coins[j][0]) / 2), [0, y - (coins[i][1] + coins[j][1]) / 2, 0]));
          }
          barre(cadre, m, u, bas - 0.08, 0.10, w + 0.26, 0.12, 0.32);
          if (porte) {
            for (let i = 1; i < 6; i++) rectangle(fondBois, m, a + i * w / 6 - 0.008, a + i * w / 6 + 0.008, bas + 0.025, haut - 0.025, 0.015);
            barre(fer, m, b - 0.17, y - 0.05, 0.05, 0.035, 0.13, 0.032);
            for (const yy of [bas + 0.29, haut - 0.29]) barre(fer, m, a + 0.16, yy, 0.04, 0.30, 0.045, 0.03);
          }
        }
        if (!porte) {
          rectangle(cadre, m, u - 0.024, u + 0.024, bas, haut, 0.038);
          rectangle(cadre, m, a, b, y - 0.023, y + 0.023, 0.038);
          if (y > 2.5) for (const s of [-1, 1]) {
            const c = u + s * (w * 0.75 + 0.12), sw = w * 0.46;
            if (loin) rectangle(bois[1], m, c - sw / 2, c + sw / 2, bas, haut, 0.07);
            else {
              barre(bois[(m.id + 4) % bois.length], m, c, y, 0.063, sw, h, 0.078);
              for (let r = 1; r <= 5; r++) rectangle(fondBois, m, c - sw / 2 + 0.025, c + sw / 2 - 0.025, bas + r * h / 6, bas + r * h / 6 + 0.016, 0.105);
              for (const yy of [bas + 0.16, haut - 0.16]) rectangle(fer, m, c - sw / 2 + 0.03, c + sw / 2 - 0.03, yy, yy + 0.035, 0.107);
            }
          }
        }
      }
      for (const m of murs) for (const o of ouvertures[m.id]) ouverture(m, o);

      // Balcon en saillie, platelage, garde-corps et consoles porteuses.
      pave(balcon, [4.13, 2.48, 0], [1.42, 0.18, 6.54]);
      pave(balcon, [4.79, 3.48, 0], [0.13, 0.14, 6.62]);
      pave(balcon, [4.76, 2.76, 0], [0.105, 0.11, 6.45]);
      for (const s of [-1, 1]) {
        pave(balcon, [4.15, 3.48, s * 3.22], [1.29, 0.14, 0.13]);
        pave(poutres, [4.76, 2.99, s * 3.15], [0.15, 1.0, 0.15]);
        poutre(poutres, [3.48, 1.78, s * 2.75], [4.68, 2.40, s * 2.75], 0.16);
      }
      const nbBalustres = loin ? 10 : 24;
      for (let i = 0; i < nbBalustres; i++) {
        const z = -3.02 + i * 6.04 / (nbBalustres - 1);
        pave(balcon, [4.76, 3.08, z], [0.075, 0.68, loin ? 0.15 : 0.17]);
      }
      if (!loin) {
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pave(balcon, [3.68 + i * 0.29, 3.08, s * 3.22], [0.13, 0.68, 0.075]);
        for (let i = 1; i < 25; i++) rectangle(fondBois, murs[0], -3.24 + i * 6.48 / 25, -3.23 + i * 6.48 / 25, 2.405, 2.55, 1.305);
        for (const z of [-1.08, 1.08]) pave(poutres, [4.76, 3.0, z], [0.15, 1.03, 0.15]);
      }
      // Deux marches a l'entree ; toutes les bases reposent a y >= 0.
      pave(pierre[3], [3.93, 0.065, 0], [0.75, 0.13, 1.55]);
      if (!loin) pave(pierre[4], [3.70, 0.15, 0], [0.35, 0.15, 1.34]);

      for (let j = 0; j < 3; j++) {
        const z = (j - 1) * 2.13;
        pave(jardiniere, [4.72, 3.15, z], [0.38, 0.25, 1.30]);
        if (!loin) {
          pave(terre, [4.72, 3.278, z], [0.31, 0.016, 1.22]);
          for (const zz of [z - 0.50, z + 0.50]) pave(fer, [4.79, 3.15, zz], [0.40, 0.27, 0.035]);
        }
        const nombre = loin ? 1 : 5;
        for (let i = 0; i < nombre; i++) {
          const id = j * 51 + i * 19;
          const zz = z + (loin ? 0 : (i - 2) * 0.24 + 0.055 * (bruit(id + 10) - 0.5));
          const yy = 3.34 + 0.16 * bruit(id), x = 4.71 + 0.035 * bruit(id + 71);
          const rayon = 0.084 + 0.032 * bruit(id + 17);
          ellipsoide(feuilles[(i + j) % 3], [x, yy - 0.04, zz], [0.24, 0.15, loin ? 0.60 : 0.20], loin ? 4 : 5, loin ? 1 : 2);
          ellipsoide(fleurs[(i + j) % 3], [x + 0.035, yy + 0.12, zz + 0.035 * bruit(id + 18)],
            [rayon, rayon, loin ? 0.49 : rayon * 1.15], loin ? 4 : 5, loin ? 1 : 2);
        }
        if (!loin) ellipsoide(feuilles[(j + 1) % 3], [4.88, 3.20, z + (j - 1) * 0.24], [0.105, 0.25, 0.15], 5, 2);
      }

      return pieces.filter(p => p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
