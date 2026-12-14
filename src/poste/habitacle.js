/* BITUME — habitacle original, entièrement géométrique, en mètres.
   x avant, y haut, z droite. Les cotes d'ouverture sont celles de l'axe du
   bourrelet : x .10–1.20, z ±.27, y .62 ; rayon .013. Arceau : axe x -.18,
   rayon .019, sommet extérieur y 1.08. Le niveau 1 conserve les ancrages.
   Les couleurs sont linéaires ; aucune conversion ni ressource extérieure. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  const CUIR = [29.25, [0.030, 0.028, 0.026]];
  const SANGLE = [7, [0.42, 0.035, 0.022]];
  const TUBE = [7.375, [0.028, 0.027, 0.026]];
  const METAL = [1.125, [0.36, 0.35, 0.34]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const power = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), e);
  const clamp = a => Math.max(0, Math.min(1, a));
  const smooth = a => { a = clamp(a); return a * a * (3 - 2 * a); };

  function face(out, a, b, c, normal) {
    out.push(dot(cross(sub(b, a), sub(c, a)), normal) < 0 ? [a, c, b] : [a, b, c]);
  }

  // Moyenne des normales pondérée par l'aire. La soudure ne dépend que des
  // coordonnées ; les angles vifs des boucles et les bouchons restent nets.
  function normales(faces) {
    const voisins = new Map(), cle = p => p.map(v => Math.round(v * 1e9)).join(',');
    const poids = faces.map(f => cross(sub(f[1], f[0]), sub(f[2], f[0])));
    const directions = poids.map(unit);
    faces.forEach((f, i) => f.forEach(p => {
      const k = cle(p);
      if (!voisins.has(k)) voisins.set(k, []);
      voisins.get(k).push(i);
    }));
    return faces.map((f, i) => f.concat(f.map(p => {
      let somme = [0, 0, 0];
      for (const j of voisins.get(cle(p))) {
        if (dot(directions[i], directions[j]) > 0.35) somme = add(somme, poids[j]);
      }
      return unit(somme);
    })));
  }

  // Superellipsoïdes fermés : les pôles sont des éventails, sans triangles
  // écrasés. Les déformations restent attachées à la surface du rembourrage.
  function coussin(centre, rayons, tours, etages, exposant, deformer) {
    const faces = [], anneaux = [];
    const point = (a, v) => {
      const c = power(Math.cos(v), exposant);
      let p = [centre[0] + rayons[0] * c * power(Math.cos(a), exposant),
        centre[1] + rayons[1] * power(Math.sin(v), exposant),
        centre[2] + rayons[2] * c * power(Math.sin(a), exposant)];
      if (deformer) p = deformer(p);
      return p;
    };
    const bas = deformer ? deformer([centre[0], centre[1] - rayons[1], centre[2]]) : [centre[0], centre[1] - rayons[1], centre[2]];
    const haut = deformer ? deformer([centre[0], centre[1] + rayons[1], centre[2]]) : [centre[0], centre[1] + rayons[1], centre[2]];
    for (let j = 1; j < etages; j++) {
      const v = -PI / 2 + PI * j / etages, anneau = [];
      for (let i = 0; i < tours; i++) anneau.push(point(TAU * i / tours, v));
      anneaux.push(anneau);
    }
    const dehors = (a, b, c) => sub(mul(add(add(a, b), c), 1 / 3), centre);
    for (let i = 0; i < tours; i++) {
      const k = (i + 1) % tours;
      face(faces, bas, anneaux[0][i], anneaux[0][k], [0, -1, 0]);
      for (let j = 0; j < anneaux.length - 1; j++) {
        const a = anneaux[j][i], b = anneaux[j][k], c = anneaux[j + 1][k], d = anneaux[j + 1][i];
        face(faces, a, b, c, dehors(a, b, c)); face(faces, a, c, d, dehors(a, c, d));
      }
      const dernier = anneaux[anneaux.length - 1];
      face(faces, haut, dernier[k], dernier[i], [0, 1, 0]);
    }
    return faces;
  }

  // Balayage à repère stable. Les sections rectangulaires servent aux sangles,
  // les sections rondes aux tubes. Aucun cylindre n'est un ruban double-face.
  function balayage(chemin, profil, guide, ferme) {
    const faces = [], n = chemin.length, anneaux = [], axes = [];
    for (let i = 0; i < n; i++) {
      const avant = chemin[ferme ? (i + n - 1) % n : Math.max(0, i - 1)];
      const apres = chemin[ferme ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const t = unit(sub(apres, avant));
      const u = unit(sub(guide, mul(t, dot(guide, t))));
      const v = unit(cross(u, t));
      axes.push(t);
      anneaux.push(profil.map(q => add(chemin[i], add(mul(u, q[0]), mul(v, q[1])))));
    }
    const m = profil.length;
    for (let i = 0; i < (ferme ? n : n - 1); i++) {
      const k = (i + 1) % n;
      for (let j = 0; j < m; j++) {
        const h = (j + 1) % m;
        const a = anneaux[i][j], b = anneaux[i][h], c = anneaux[k][h], d = anneaux[k][j];
        const normal = sub(mul(add(add(a, b), add(c, d)), 0.25), mul(add(chemin[i], chemin[k]), 0.5));
        face(faces, a, b, c, normal); face(faces, a, c, d, normal);
      }
    }
    if (!ferme) {
      for (let j = 0; j < m; j++) {
        const h = (j + 1) % m;
        face(faces, chemin[0], anneaux[0][j], anneaux[0][h], mul(axes[0], -1));
        face(faces, chemin[n - 1], anneaux[n - 1][h], anneaux[n - 1][j], axes[n - 1]);
      }
    }
    return faces;
  }
  function tube(chemin, rayon, cotes, guide, ferme) {
    const profil = [];
    for (let i = 0; i < cotes; i++) profil.push([rayon * Math.cos(TAU * i / cotes), rayon * Math.sin(TAU * i / cotes)]);
    return balayage(chemin, profil, guide, ferme);
  }
  function sangle(chemin, largeur, simple) {
    const w = largeur / 2, h = 0.0013, b = 0.0007;
    const profil = simple ? [[-w, -h], [w, -h], [w, h], [-w, h]] :
      [[-w + b, -h], [w - b, -h], [w, -h + b], [w, h - b],
        [w - b, h], [-w + b, h], [-w, h - b], [-w, -h + b]];
    return balayage(chemin, profil, [0, 0, 1], false);
  }
  const largeurDos = y => 1 - 0.20 * smooth((y - 0.60) / 0.26);
  const reculDos = y => 1 - 0.48 * smooth((y - 0.60) / 0.26);
  const largeurTete = y => 1 - 0.20 * smooth((y - 0.747) / 0.102);
  const pliDos = (y, z) => -0.0014 * Math.exp(-Math.pow((y - 0.420) / 0.075, 2)) *
    Math.pow(z / 0.190, 2) * (0.5 + 0.5 * Math.sin(92 * y + 23 * z));
  const pliAssise = (x, z) => -0.0013 * Math.exp(-Math.pow((x - 0.250) / 0.080, 2)) *
    Math.pow(z / 0.190, 2) * (0.5 + 0.5 * Math.cos(97 * z + 18 * x));
  function devantDos(y, z) {
    const q = Math.pow((y - 0.575) / 0.285, 4) + Math.pow(z / (0.190 * largeurDos(y)), 4);
    return 0.08 + 0.06 * Math.pow(Math.max(0, 1 - q), 0.25) * reculDos(y) + pliDos(y, z);
  }
  function dessusAssise(x, z) {
    const q = Math.pow((x - 0.410) / 0.280, 4) + Math.pow(z / 0.190, 4);
    return 0.295 + 0.045 * Math.pow(Math.max(0, 1 - q), 0.25) + 0.025 * (x - 0.13) / 0.56 + pliAssise(x, z);
  }
  function courbe(points, divisions) {
    // Bézier cubique, bornée par les quatre points : les plis ne changent pas
    // les ancrages et ne créent pas de dépassement entre deux coupes.
    const resultat = [];
    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions, u = 1 - t;
      resultat.push(add(add(mul(points[0], u * u * u), mul(points[1], 3 * u * u * t)),
        add(mul(points[2], 3 * u * t * t), mul(points[3], t * t * t))));
    }
    return resultat;
  }

  function creer(options) {
    const simple = !!options && options.niveau >= 1, pieces = [];
    const ajouter = (nom, faces, matiere) => pieces.push({
      nom: 'poste-habitacle-' + nom, tri: normales(faces), mat: matiere[0],
      couleur: matiere[1].slice(), groupe: 'habitacle'
    });

    ajouter('dossier', coussin([0.08, 0.575, 0], [0.06, 0.285, 0.190],
      simple ? 12 : 32, simple ? 6 : 16, 0.5, p => {
        p[2] *= largeurDos(p[1]);
        if (p[0] > 0.08) p[0] = 0.08 + (p[0] - 0.08) * reculDos(p[1]) + pliDos(p[1], p[2]);
        return p;
      }), CUIR);
    ajouter('appuie-tete', coussin([0.111, 0.747, 0], [0.029, 0.102, 0.165],
      simple ? 12 : 24, simple ? 4 : 12, 0.5, p => {
        p[2] *= largeurTete(p[1]);
        return p;
      }), CUIR);
    ajouter('assise', coussin([0.410, 0.295, 0], [0.280, 0.045, 0.190],
      simple ? 12 : 28, simple ? 6 : 12, 0.5, p => {
        const dessus = p[1] > 0.295;
        p[1] += 0.025 * (p[0] - 0.13) / 0.56;
        if (dessus) p[1] += pliAssise(p[0], p[2]);
        return p;
      }), CUIR);
    for (const signe of [-1, 1]) {
      const cote = signe < 0 ? 'g' : 'd';
      ajouter('joue-' + cote, coussin([0.245, 0.414, signe * 0.177], [0.145, 0.105, 0.045],
        simple ? 8 : 24, simple ? 4 : 12, 0.6, p => {
          p[1] -= 0.20 * (p[0] - 0.245);
          return p;
        }), CUIR);
    }

    const bord = [], segmentsBord = simple ? 20 : 48;
    for (let i = 0; i < segmentsBord; i++) {
      const a = TAU * i / segmentsBord;
      const c = Math.cos(a);
      bord.push([0.65 + 0.55 * power(c, c < 0 ? 0.45 : 0.9), 0.62, 0.27 * power(Math.sin(a), 0.8)]);
    }
    // Huit côtés au niveau 1 préservent les extrema verticaux et latéraux.
    ajouter('bourrelet', tube(bord, 0.013, simple ? 8 : 12, [0, 1, 0], true), CUIR);

    const demiArceau = courbe([[-0.18, 0.58, -0.170], [-0.18, 0.800, -0.140],
      [-0.18, 1.061, -0.140], [-0.18, 1.061, 0]], simple ? 6 : 20);
    const arceau = demiArceau.concat(demiArceau.slice(0, -1).reverse().map(p => [p[0], p[1], -p[2]]));
    ajouter('arceau', tube(arceau, 0.019, simple ? 8 : 12, [1, 0, 0], false), TUBE);
    for (const signe of [-1, 1]) {
      const cote = signe < 0 ? 'g' : 'd';
      // La première section est sur l'axe du cintre (Bézier à t=.75),
      // donc le bouchon reste noyé dans le tube principal.
      ajouter('jambe-force-' + cote, tube([[-0.18, 1.01678125, signe * 0.08140625],
        [-0.68, 0.585, signe * 0.205]], 0.019, simple ? 8 : 12, [0, 0, 1], false), TUBE);
    }

    // Deux brins d'épaule plaqués au dossier, puis couchés sur le coussin.
    // Les deux brins ventraux rejoignent la même boucle centrale.
    for (const signe of [-1, 1]) {
      const cote = signe < 0 ? 'g' : 'd', epaule = [[0.10, 0.657, signe * 0.108]], n = simple ? 3 : 10;
      for (let i = 0; i <= n; i++) {
        const t = i / n, y = 0.634 - 0.274 * t, z = signe * (0.108 - 0.028 * t);
        epaule.push([devantDos(y, z) + 0.0040, y, z]);
      }
      const a = epaule[epaule.length - 1];
      const raccord = courbe([a, [0.160, 0.312, signe * 0.080],
        [0.240, 0.347, signe * 0.064], [0.280, dessusAssise(0.280, 0.060) + 0.003, signe * 0.060]], simple ? 2 : 6);
      epaule.push(...raccord.slice(1).map(p => {
        p[1] = Math.max(p[1], dessusAssise(p[0], p[2]) + 0.004);
        return p;
      }));
      for (let i = 1; i <= (simple ? 1 : 5); i++) {
        const t = i / (simple ? 1 : 5), x = 0.280 + 0.150 * t, z = signe * (0.060 - 0.039 * t);
        epaule.push([x, dessusAssise(x, z) + 0.003, z]);
      }
      ajouter('harnais-epaule-' + cote, sangle(epaule, 0.046, simple), SANGLE);

      const ventral = courbe([[0.300, 0.405, signe * 0.196], [0.330, 0.355, signe * 0.165],
        [0.410, 0.350, signe * 0.070], [0.430, dessusAssise(0.430, 0.025) + 0.003, signe * 0.025]], simple ? 3 : 10);
      for (const p of ventral) p[1] = Math.max(p[1], dessusAssise(p[0], p[2]) + 0.004);
      ajouter('harnais-ventral-' + cote, sangle(ventral, 0.048, simple), SANGLE);

      const reglage = [], nb = simple ? 8 : 20;
      for (let j = 0; j < nb; j++) {
        const a2 = TAU * j / nb, y = 0.547 + 0.014 * power(Math.sin(a2), 0.5);
        const z = signe * 0.097 + 0.027 * power(Math.cos(a2), 0.5);
        reglage.push([devantDos(y, z) + 0.008, y, z]);
      }
      ajouter('boucle-reglage-' + cote, tube(reglage, 0.0022, simple ? 4 : 6, [1, 0, 0], true), METAL);
    }
    const boucleY = dessusAssise(0.430, 0) + 0.008;
    ajouter('boucle-centrale', tube([[0.430, boucleY - 0.005, 0], [0.430, boucleY + 0.005, 0]],
      0.027, simple ? 8 : 24, [1, 0, 0], false), METAL);
    if (!simple) {
      ajouter('boucle-levier', coussin([0.438, boucleY + 0.006, 0], [0.018, 0.003, 0.006], 12, 4, 0.5), METAL);
    }

    // Passepoils et points cousus en vrai relief. Ils gardent exactement la
    // matière du cuir : le relief reçoit la lumière, pas une ligne peinte.
    const coutureDos = [];
    for (const signe of [-1, 1]) {
      const chemin = [], n = simple ? 3 : 14;
      for (let i = 0; i <= n; i++) {
        const y = 0.347 + 0.320 * i / n, z = signe * (0.122 + 0.018 * Math.sin(PI * i / n));
        chemin.push([devantDos(y, z) + 0.0008, y, z]);
      }
      coutureDos.push(...tube(chemin, 0.0009, simple ? 3 : 5, [0, 0, 1], false));
    }
    ajouter('couture-dossier', coutureDos, CUIR);
    if (!simple) {
      const coutureTete = [], contour = [], points = 40;
      for (let i = 0; i < points; i++) {
        const a = TAU * i / points, y = 0.747 + 0.088 * power(Math.sin(a), 0.5);
        const facteur = largeurTete(y);
        const z = 0.147 * power(Math.cos(a), 0.5) * facteur;
        const q = Math.pow((y - 0.747) / 0.102, 4) + Math.pow(z / (0.165 * facteur), 4);
        contour.push([0.111 + 0.029 * Math.pow(Math.max(0, 1 - q), 0.25) + 0.0006, y, z]);
      }
      coutureTete.push(...tube(contour, 0.0008, 5, [1, 0, 0], true));
      ajouter('couture-appuie-tete', coutureTete, CUIR);
      const pointsCousus = [];
      for (const signe of [-1, 1]) for (let i = 0; i < 20; i++) {
        const y = 0.360 + 0.0145 * i, z = signe * (0.116 + 0.018 * Math.sin(PI * (y - 0.347) / 0.320));
        const a = [devantDos(y, z) + 0.0008, y, z];
        const b = [devantDos(y + 0.0035, z) + 0.0008, y + 0.0035, z];
        pointsCousus.push(...tube([a, b], 0.00045, 4, [0, 0, 1], false));
      }
      ajouter('points-cousus', pointsCousus, CUIR);
      const contourAssise = [];
      for (let i = 0; i < 36; i++) {
        const a = TAU * i / 36;
        const x = 0.410 + 0.250 * power(Math.cos(a), 0.5), z = 0.169 * power(Math.sin(a), 0.5);
        contourAssise.push([x, dessusAssise(x, z) + 0.0006, z]);
      }
      ajouter('couture-assise', tube(contourAssise, 0.0008, 5, [0, 1, 0], true), CUIR);
    }
    return pieces;
  }

  B.poste['habitacle'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
