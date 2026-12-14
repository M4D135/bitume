/* BITUME — grillage de circuit autonome, en mètres.
 * x : longueur de 4 m ; y : sol 0, sommet 3,20 m ; tête rabattue vers -z.
 * Niveau 0 : fils plats de 2,8 mm, maille en losange, colliers et boulons.
 * Niveau 1 : même silhouette, maille espacée et attaches réduites.
 * Couleurs linéaires ; matériau 1.125 (métal brossé) pour le zinc.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const DEMI = 1.94, BAS = 0.12, HAUT = 3.13;
  const COUDE = 2.44, SOMMET = 3.1802, RAYON = 0.0375;
  const PENTE = 0.46 / (SOMMET - COUDE);
  const CABLES = [['bas', BAS], ['milieu', 1.62], ['haut', HAUT]];
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => fois(a, 1 / Math.hypot(a[0], a[1], a[2]));

  function creer(options) {
    options = options || {};
    const loin = Number.isFinite(options.niveau) && options.niveau >= 1;
    const pieces = [];
    function piece(nom, couleur) {
      const p = { nom: 'poste-grillage-' + nom, tri: [], mat: 1.125,
        couleur: couleur.slice(), groupe: 'grillage' };
      pieces.push(p);
      return p;
    }
    // Raccord arrondi de 12 cm en détail ; le niveau lointain garde le coude.
    function profil(y) {
      if (loin) return -PENTE * Math.max(0, y - COUDE);
      if (y <= COUDE - 0.06) return 0;
      if (y >= COUDE + 0.06) return -PENTE * (y - COUDE);
      const t = y - (COUDE - 0.06);
      return -PENTE * t * t / 0.24;
    }
    function pente(y) {
      if (loin) return y < COUDE ? 0 : y > COUDE ? -PENTE : -PENTE / 2;
      return -PENTE * Math.max(0, Math.min(1, (y - COUDE + 0.06) / 0.12));
    }
    function tangente(chemin, i) {
      if (!i) return unitaire(moins(chemin[1], chemin[0]));
      if (i === chemin.length - 1) return unitaire(moins(chemin[i], chemin[i - 1]));
      return unitaire(plus(unitaire(moins(chemin[i], chemin[i - 1])),
        unitaire(moins(chemin[i + 1], chemin[i]))));
    }
    function triangle(p, a, b, c, na, nb, nc) {
      p.tri.push([a, b, c, na, nb, nc]);
    }
    function quad(p, a, b, c, d, n) {
      if (produit(croix(moins(b, a), moins(c, a)), n) < 0) {
        triangle(p, a, c, b, n, n, n); triangle(p, a, d, c, n, n, n);
      } else {
        triangle(p, a, b, c, n, n, n); triangle(p, a, c, d, n, n, n);
      }
    }
    function boite(p, centre, taille, axes) {
      axes = axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      for (let axe = 0; axe < 3; axe++) {
        const u = (axe + 1) % 3, v = (axe + 2) % 3;
        for (const sens of [-1, 1]) {
          const n = fois(axes[axe], sens), coins = [];
          for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            coins.push(plus(centre, plus(fois(axes[axe], sens * taille[axe] / 2),
              plus(fois(axes[u], su * taille[u] / 2), fois(axes[v], sv * taille[v] / 2)))));
          }
          quad(p, coins[0], coins[1], coins[2], coins[3], n);
        }
      }
    }
    // Tubes fermés : normales radiales partagées, bouchons à normales séparées.
    function tube(p, chemin, rayon, cotes) {
      const anneaux = [], normales = [], axes = [];
      for (let i = 0; i < chemin.length; i++) {
        const t = tangente(chemin, i);
        const repere = Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
        const u = unitaire(moins(repere, fois(t, produit(repere, t))));
        const v = croix(t, u), anneau = [], ns = [];
        for (let j = 0; j < cotes; j++) {
          const a = 2 * Math.PI * j / cotes;
          const n = unitaire(plus(fois(u, Math.cos(a)), fois(v, Math.sin(a))));
          anneau.push(plus(chemin[i], fois(n, rayon))); ns.push(n);
        }
        anneaux.push(anneau); normales.push(ns); axes.push(t);
      }
      for (let i = 0; i < anneaux.length - 1; i++) {
        for (let j = 0; j < cotes; j++) {
          const k = (j + 1) % cotes, a = anneaux[i], b = anneaux[i + 1];
          const na = normales[i], nb = normales[i + 1];
          triangle(p, a[j], a[k], b[k], na[j], na[k], nb[k]);
          triangle(p, a[j], b[k], b[j], na[j], nb[k], nb[j]);
        }
      }
      const fin = anneaux.length - 1, n0 = fois(axes[0], -1), n1 = axes[fin];
      for (let j = 1; j < cotes - 1; j++) {
        triangle(p, anneaux[0][0], anneaux[0][j + 1], anneaux[0][j], n0, n0, n0);
        triangle(p, anneaux[fin][0], anneaux[fin][j], anneaux[fin][j + 1], n1, n1, n1);
      }
    }
    // Fil plat : deux peaux séparées de 0,4 mm. Les flancs submillimétriques
    // sont omis pour consacrer les triangles à la densité réelle des losanges.
    function ruban(p, chemin, largeur, normale, epaisseur) {
      const rives = [], ns = [];
      for (let i = 0; i < chemin.length; i++) {
        const t = tangente(chemin, i), ref = normale(chemin[i]);
        const cote = unitaire(croix(t, ref)), n = unitaire(croix(cote, t));
        ns.push(n);
        rives.push([moins(chemin[i], fois(cote, largeur / 2)),
          plus(chemin[i], fois(cote, largeur / 2))]);
      }
      for (let i = 0; i < chemin.length - 1; i++) {
        for (const sens of [-1, 1]) {
          const n0 = fois(ns[i], sens), n1 = fois(ns[i + 1], sens);
          const a = plus(rives[i][0], fois(n0, epaisseur / 2));
          const b = plus(rives[i][1], fois(n0, epaisseur / 2));
          const c = plus(rives[i + 1][1], fois(n1, epaisseur / 2));
          const d = plus(rives[i + 1][0], fois(n1, epaisseur / 2));
          if (sens > 0) {
            triangle(p, a, b, c, n0, n0, n1); triangle(p, a, c, d, n0, n1, n1);
          } else {
            triangle(p, a, c, b, n0, n1, n0); triangle(p, a, d, c, n0, n1, n1);
          }
        }
      }
    }

    for (const [cote, x] of [['g', -DEMI], ['d', DEMI]]) {
      const poteau = piece('poteau-' + cote, [0.39, 0.415, 0.43]);
      const ys = loin ? [0.008, COUDE, SOMMET] : [0.012, 0.105, 2.38, COUDE, 2.50, SOMMET];
      tube(poteau, ys.map(y => [x, y, profil(y)]), RAYON, loin ? 4 : 12);
      const pied = piece('pied-' + cote, [0.285, 0.305, 0.315]);
      if (loin) {
        ruban(pied, [[x - 0.06, 0.004, 0], [x + 0.06, 0.004, 0]],
          0.14, () => [0, 1, 0], 0.008);
      } else {
        boite(pied, [x, 0.006, 0], [0.12, 0.012, 0.14]);
        const ancrages = piece('pied-' + cote + '-ancrages', [0.35, 0.365, 0.37]);
        for (const z of [-0.052, 0.052]) {
          tube(ancrages, [[x, 0.012, z], [x, 0.024, z]], 0.009, 6);
        }
      }
      if (!loin) {
        // La rive du treillis est serrée sur une barre de tension, reliée aux
        // trois brides ; les fils ne se terminent plus sur la face du poteau.
        const barre = piece('attache-barre-' + cote, [0.30, 0.325, 0.34]);
        const rive = x < 0 ? x + 0.045 : x - 0.045;
        ruban(barre, [BAS, 2.38, COUDE, 2.50, HAUT].map(y => [rive, y, profil(y) - 0.044]),
          0.008, point => unitaire([0, -pente(point[1]), 1]), 0.003);
      }
      for (const [nom, y] of CABLES) {
        const z = profil(y), n = unitaire([0, -pente(y), 1]);
        const attache = piece('attache-' + cote + '-' + nom, [0.29, 0.315, 0.33]);
        if (loin) {
          ruban(attache, [[x - 0.047, y, z - 0.047], [x + 0.047, y, z - 0.047]],
            0.018, () => n, 0.001);
        } else {
          tube(attache, [[x, y - 0.008, profil(y - 0.008)],
            [x, y + 0.008, profil(y + 0.008)]], 0.042, 6);
          // La selle et l'écrou suivent le poteau, y compris dans sa tête inclinée.
          const centre = [x, y, z - 0.044];
          boite(attache, centre, [0.094, 0.018, 0.018],
            [[1, 0, 0], unitaire([0, 1, pente(y)]), n]);
          const ecrou = piece('attache-' + cote + '-' + nom + '-ecrou', [0.44, 0.46, 0.475]);
          tube(ecrou, [moins(centre, fois(n, 0.009)), moins(centre, fois(n, 0.017))], 0.008, 6);
        }
      }
    }
    for (const [nom, y] of CABLES) {
      const p = piece('cable-' + nom, [0.25, 0.275, 0.29]), z = profil(y) - 0.042;
      tube(p, [[-DEMI, y, z], [DEMI, y, z]], 0.005, loin ? 4 : 6);
    }
    // Deux familles décalées en profondeur, sans z-fighting ni panneau opaque.
    const pas = loin ? 1.1 : 0.08;
    const demiMaille = loin ? DEMI : DEMI - 0.045;
    const coupures = loin ? [COUDE] : [2.38, COUDE, 2.50];
    const largeur = loin ? 0.0035 : 0.0028;
    for (const sens of [-1, 1]) {
      const famille = sens > 0 ? 'montante' : 'descendante';
      const palette = [0, 1, 2].map(i => piece('maille-' + famille + '-' + i,
        [0.255 + i * 0.025, 0.28 + i * 0.025, 0.295 + i * 0.025]));
      const m = sens * 1.2;
      const premier = Math.ceil((BAS - 1.2 * demiMaille) / pas);
      const dernier = Math.floor((HAUT + 1.2 * demiMaille) / pas);
      for (let k = premier; k <= dernier; k++) {
        const b = k * pas;
        const debut = Math.max(BAS, b - 1.2 * demiMaille), fin = Math.min(HAUT, b + 1.2 * demiMaille);
        if (fin - debut < 0.001) continue;
        const niveaux = [debut, ...coupures.filter(y => y > debut && y < fin), fin];
        const chemin = niveaux.map(y => [(y - b) / m, y, profil(y) - 0.042 + sens * 0.0007]);
        ruban(palette[((k % 3) + 3) % 3], chemin, largeur,
          point => unitaire([0, -pente(point[1]), 1]), 0.0004);
      }
    }
    return pieces.filter(p => p.tri.length);
  }
  B.poste['grillage'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
