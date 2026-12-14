/* BITUME — épicéa original, en mètres, y vertical. Aucun état de tirage partagé.
   Même charpente aux trois niveaux : 20 étages désaxés, 3 branches par étage.
   Au niveau 2, chaque branche garde sa pointe et ses deux côtés pendants.
   Les lames sont géométriques, doublées ; aucune texture ni transparence requise.
   creer({ graine: entier, niveau: 0|1|2, hauteur: 12..20 }) ; défauts 1, 0, 16.
   Le niveau 2 conserve les ailes des branches, pas un empilement de cônes. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
  const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
  const finite = (n, fallback) => typeof n === 'number' && Number.isFinite(n) ? n : fallback;

  // Tirage adressé : supprimer un détail ne décale ni un étage ni un voisin.
  function hasard(graine, index) {
    let x = (graine ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
  }

  // Lissage local pondéré par l'aire ; les arêtes > 65° restent distinctes.
  // Le revers reçoit ses propres normales, sans annulation avec le dessus.
  function mailler(piece, points, faces, revers) {
    const normales = [], valides = [], voisins = points.map(() => []);
    for (const f of faces) {
      const n = cross(sub(points[f[1]], points[f[0]]), sub(points[f[2]], points[f[0]]));
      if (Math.hypot(...n) <= 1e-14) continue;
      const i = valides.length;
      valides.push(f); normales.push(n);
      for (const j of f) voisins[j].push(i);
    }
    const directions = normales.map(unit);
    for (let i = 0; i < valides.length; i++) {
      const f = valides[i], ns = f.map(j => {
        let somme = [0, 0, 0];
        for (const k of voisins[j]) if (dot(directions[k], directions[i]) > 0.4226)
          somme = add(somme, normales[k]);
        return unit(somme);
      });
      const p = f.map(j => points[j]);
      piece.tri.push([p[0], p[1], p[2], ns[0], ns[1], ns[2]]);
      if (revers) piece.tri.push([p[0], p[2], p[1], mul(ns[0], -1), mul(ns[2], -1), mul(ns[1], -1)]);
    }
  }

  function orienter(points, face, dehors) {
    return dot(cross(sub(points[face[1]], points[face[0]]),
      sub(points[face[2]], points[face[0]])), dehors) < 0 ? [face[0], face[2], face[1]] : face;
  }

  function tube(piece, chemin, rayons, cotes, phase) {
    const points = [], faces = [], radiales = [];
    for (let i = 0; i < chemin.length; i++) {
      const axe = unit(sub(chemin[Math.min(i + 1, chemin.length - 1)], chemin[Math.max(0, i - 1)]));
      const u = unit(cross(axe, Math.abs(axe[1]) > 0.85 ? [1, 0, 0] : [0, 1, 0]));
      const v = cross(axe, u);
      for (let j = 0; j < cotes; j++) {
        const a = TAU * j / cotes + phase, n = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
        // Petites cannelures longitudinales : le bois ne devient pas un cylindre poli.
        const relief = 1 + 0.055 * Math.sin(j * 2.71 + phase) * (1 - i / chemin.length);
        points.push(add(chemin[i], mul(n, rayons[i] * relief))); radiales.push(n);
      }
    }
    for (let i = 0; i < chemin.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const a = i * cotes + j, b = i * cotes + (j + 1) % cotes, c = b + cotes, d = a + cotes;
      const dehors = add(radiales[a], radiales[b]);
      faces.push(orienter(points, [a, b, c], dehors), orienter(points, [a, c, d], dehors));
    }
    for (const bout of [0, chemin.length - 1]) {
      const centre = points.length, dehors = bout === 0 ? sub(chemin[0], chemin[1]) : sub(chemin[bout], chemin[bout - 1]);
      points.push(chemin[bout]);
      for (let j = 0; j < cotes; j++) faces.push(orienter(points,
        [centre, bout * cotes + j, bout * cotes + (j + 1) % cotes], dehors));
    }
    mailler(piece, points, faces, false);
  }

  // Volume d'un faisceau de ramules : ventre pendant, extrémité effilée et
  // section bombée. Les petites lames s'y accrochent ; aucun grand panneau plat.
  function rameau(piece, racine, pointe, milieu, largeur, fin) {
    const d = unit(sub(pointe, racine)), u = unit([-d[2], 0, d[0]]), v = cross(d, u);
    const points = [racine, pointe];
    const ns = [unit(sub(racine, milieu)), unit(sub(pointe, milieu))];
    if (fin) {
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + Math.PI / 6;
        points.push(add(milieu, add(mul(u, largeur * Math.cos(a)), mul(v, largeur * 0.72 * Math.sin(a)))));
        ns.push(unit(add(mul(u, Math.cos(a)), mul(v, Math.sin(a) / 0.72))));
      }
    } else points.push(add(milieu, mul(u, largeur)), add(milieu, mul(u, -largeur)));
    const centre = mul(points.reduce(add, [0, 0, 0]), 1 / points.length);
    const faces = fin ? [[0, 2, 3], [0, 3, 4], [0, 4, 2],
      [1, 3, 2], [1, 4, 3], [1, 2, 4]] : [[0, 2, 3], [1, 3, 2], [0, 1, 2], [0, 3, 1]];
    const ordonnees = faces.map(f => orienter(points, f,
      sub(mul(f.reduce((s, j) => add(s, points[j]), [0, 0, 0]), 1 / 3), centre)));
    if (!fin) { mailler(piece, points, ordonnees, false); return; }
    for (const f of ordonnees) {
      const n = unit(cross(sub(points[f[1]], points[f[0]]), sub(points[f[2]], points[f[0]])));
      const normales = f.map(j => dot(ns[j], n) > 0.01 ? ns[j] : unit(add(ns[j], mul(n, 0.02 - dot(ns[j], n)))));
      piece.tri.push([points[f[0]], points[f[1]], points[f[2]], normales[0], normales[1], normales[2]]);
    }
  }

  function lame(piece, base, direction, longueur, largeur) {
    const d = unit(direction), cote = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const points = [add(base, mul(cote, -largeur)), add(base, mul(cote, largeur)), add(base, mul(d, longueur))];
    mailler(piece, points, [[0, 1, 2]], true);
  }

  function moignon(piece, a, b, rayon) {
    const d = unit(sub(b, a)), u = unit(cross(d, [0, 1, 0])), v = cross(d, u);
    const points = [add(a, mul(u, rayon)), add(a, add(mul(u, -rayon * 0.5), mul(v, rayon))),
      add(a, add(mul(u, -rayon * 0.5), mul(v, -rayon))), b];
    const centre = mul(points.reduce(add, [0, 0, 0]), 0.25);
    const faces = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]].map(f => orienter(points, f,
      sub(mul(f.reduce((s, j) => add(s, points[j]), [0, 0, 0]), 1 / 3), centre)));
    mailler(piece, points, faces, false);
  }


  B.poste['sapin'] = {
    creer(options) {
      options = options || {};
      const graine = finite(options.graine, 1) | 0;
      const niveau = Math.max(0, Math.min(2, Math.floor(finite(options.niveau, 0))));
      const hauteur = Math.max(12, Math.min(20, finite(options.hauteur, 16)));
      const R = n => hasard(graine, n);
      const piece = (suffixe, mat, couleur) => ({ nom: 'poste-sapin-' + suffixe, tri: [], mat, couleur, groupe: 'sapin' });
      const bois = piece('bois', 26.25, [0.060, 0.045, 0.033]);
      const sombre = piece('aiguilles-sombres', 27.25, [0.040, 0.055, 0.020]);
      const claire = piece('aiguilles-claires', 27.25, [0.085, 0.100, 0.032]);
      const pieces = [bois, sombre, claire];

      // Fût droit sur l'axe y, collet à zéro ; aucune racine ne passe sous le sol.
      const segments = [10, 5, 2][niveau], cotes = [12, 6, 3][niveau];
      const chemin = [], rayons = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        chemin.push([0, hauteur * t, 0]);
        rayons.push(hauteur * (0.00015 + 0.0128 * Math.pow(1 - t, 1.18)) * (1 + 0.13 * Math.exp(-t * 35)));
      }
      tube(bois, chemin, rayons, cotes, 0);

      // Trois vieux départs secs restent visibles même au loin. Les bifurcations
      // fines du niveau 0 font reconnaître les branches mortes au pied.
      for (let i = 0; i < 3; i++) {
        const a = R(40 + i) * TAU, y = hauteur * (0.105 + i * 0.058);
        const l = hauteur * (0.038 + 0.026 * R(44 + i));
        const depart = [0, y, 0], coude = [Math.cos(a) * l * 0.63, y - l * 0.25, Math.sin(a) * l * 0.63];
        const fin = [Math.cos(a + 0.12) * l, y - l * 0.16, Math.sin(a + 0.12) * l];
        if (niveau === 0) {
          tube(bois, [depart, coude, fin], [hauteur * 0.0026, hauteur * 0.0014, hauteur * 0.00035], 4, a);
          moignon(bois, coude, add(coude, [Math.cos(a + 0.75) * l * 0.37, -l * 0.22, Math.sin(a + 0.75) * l * 0.37]), hauteur * 0.0012);
        } else moignon(bois, depart, fin, hauteur * 0.0026);
      }

      // Toute la variabilité architecturale est calculée avant le choix du détail.
      for (let etage = 0; etage < 20; etage++) for (let branche = 0; branche < 3; branche++) {
        const id = etage * 3 + branche, k = 100 + id * 101;
        const u = etage / 19;
        const y = hauteur * (0.28 + 0.68 * (1 - Math.pow(1 - u, 1.45)) + (R(k) - 0.5) * 0.016);
        const longueur = hauteur * (0.17 * Math.pow(1 - u, 0.95) + 0.006) * (0.88 + 0.20 * R(k + 1));
        const angle = etage * 2.39996323 + branche * TAU / 3 + (R(k + 2) - 0.5) * 0.38 + R(4) * TAU;
        const radial = [Math.cos(angle), 0, Math.sin(angle)], lateral = [-Math.sin(angle), 0, Math.cos(angle)];
        const courbe = t => add(mul(radial, longueur * t), [0,
          y + longueur * (-0.19 * Math.sin(Math.PI * t) + 0.055 * t * t * t), 0]);
        const largeur = longueur * (0.29 + 0.04 * R(k + 3));
        const matiere = R(k + 4) < 0.26 ? claire : sombre;
        // La pointe simplifiée inclut le rayon du bois supprimé, relief compris.
        const racineAile = courbe(0.10), pointeAile = add(courbe(1), [
          0, niveau === 1 ? hauteur * 0.00026 * (1 - u * 0.67) * 1.055 : 0, 0
        ]);
        const ventre = add(courbe(0.60), [0, -longueur * 0.08, 0]);

        if (niveau === 2) {
          // Une lame par branche conserve les étages et les trouées, même au
          // loin. Les deux faces sont explicites, sans coque pleine de couronne.
          const gauche = add(courbe(0.28), mul(lateral, -largeur * 0.92));
          const droite = add(courbe(0.61), mul(lateral, largeur * 0.92));
          gauche[1] -= longueur * 0.20 + hauteur * 0.001;
          droite[1] -= longueur * 0.18 + hauteur * 0.001;
          const pointe = add(courbe(1), [0, hauteur * 0.00026 * (1 - u * 0.67) * 1.055, 0]);
          mailler(matiere, [gauche, pointe, droite], [[0, 1, 2]], true);
          continue;
        }

        if (niveau === 0) {
          const pas = [0, 0.35, 0.70, 1];
          tube(bois, pas.map(courbe), pas.map(t => hauteur * (0.0022 * (1 - t) + 0.00026) * (1 - u * 0.67)), 3, angle);
        } else if (niveau === 1 && branche === 0) moignon(bois, courbe(0), pointeAile, hauteur * 0.0022 * (1 - u * 0.67));

        // Une nervure étroite relie les aiguilles. Les ailes secondaires ont des
        // longueurs, inclinaisons et trous irréguliers : pas de disque par étage.
        rameau(matiere, racineAile, pointeAile, ventre, largeur * 0.42, niveau === 0);
        const paires = niveau === 1 ? 2 : 5;
        const rameaux = [];
        for (let rang = 0; rang < paires; rang++) for (const signe of [-1, 1]) {
          const q = (rang + 0.42) / paires;
          const t = 0.13 + q * 0.71;
          const enveloppe = t < 0.6 ? (t - 0.10) / 0.50 : (1 - t) / 0.40;
          const amplitude = largeur * Math.max(0.18, enveloppe) * (0.84 + R(k + 8 + rang * 2 + (signe > 0 ? 1 : 0)) * 0.16);
          const racine = courbe(Math.max(0.04, t - 0.14));
          const pointe = add(courbe(Math.min(0.98, t + 0.16)), mul(lateral, signe * amplitude));
          pointe[1] -= longueur * (0.16 + 0.035 * R(k + 25 + rang));
          const milieu = mix(racine, pointe, 0.55);
          milieu[1] -= longueur * (0.018 + 0.016 * R(k + 34 + rang)) + hauteur * 0.001;
          const l = Math.hypot(...sub(pointe, racine));
          const teinte = R(k + 45 + rang * 2 + (signe > 0 ? 1 : 0)) < 0.32 ? claire : sombre;
          const largeurRameau = l * (niveau === 1 ? 0.30 : 0.16);
          rameau(teinte, racine, pointe, milieu, largeurRameau, niveau === 0);
          rameaux.push({ racine, pointe, milieu, largeur: largeurRameau });
        }

        if (niveau === 0) {
          // 27 petites lames par branche, groupées sur les rameaux et orientées
          // en brosse. Elles mesurent 4–11 cm à 16 m : faisceaux d'aiguilles,
          // et non des feuilles larges. Les faces de dos sont comptées au budget.
          for (let j = 0; j < 27; j++) {
            const r = rameaux[j % rameaux.length], t = 0.14 + 0.82 * R(k + 60 + j * 7);
            const cote = (j & 1) ? 1 : -1;
            const controle = sub(mul(r.milieu, 2), mul(add(r.racine, r.pointe), 0.5));
            const axeRameau = unit(sub(r.pointe, r.racine));
            const coteRameau = unit([-axeRameau[2], 0, axeRameau[0]]);
            const base = add(add(mul(r.racine, (1 - t) * (1 - t)), mul(controle, 2 * t * (1 - t))), mul(r.pointe, t * t));
            const surface = r.largeur * Math.sin(Math.PI * t) * 0.85;
            for (let a = 0; a < 3; a++) base[a] += coteRameau[a] * cote * surface;
            const direction = add(mul(unit(sub(r.pointe, r.racine)), 0.32),
              add(mul(lateral, cote * 0.72), [0, 0.20 + R(k + 61 + j * 7) * 0.55, 0]));
            lame(j % 4 === 0 ? claire : sombre, base, direction,
              hauteur / 16 * (0.04 + 0.07 * R(k + 62 + j * 7)), hauteur / 16 * 0.0045);
          }
        }
      }

      // Flèche unique, trois minces pousses croisées : sommet exactement à H.
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + R(91) * TAU;
        const base = [0, hauteur * 0.94, 0], bout = [0, hauteur, 0];
        const point = [Math.cos(a) * hauteur * 0.006, hauteur * 0.967, Math.sin(a) * hauteur * 0.006];
        mailler(i === 0 ? claire : sombre, [base, point, bout], [[0, 1, 2]], true);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
