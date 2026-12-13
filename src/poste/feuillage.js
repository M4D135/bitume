/* BITUME — couronnes d'automne aux niveaux 1 et 2, mètres, Y vertical.
   Feuillage seul : conserver la pièce de bois de poste.arbres au même niveau.
   Charpente/graine et six pointes de chaque bouquet identiques au niveau 0
   de poste-arbres (blob 17eb1e2272d9c4c7493a70de0fbd152c3ae40398).
   Chaque triangle, revers compris, compte dans le budget 4200 / 900.
   Les trois couleurs linéaires et mat 27.25 appartiennent au modèle proche. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2;
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a); return l > 1e-14 ? fois(a, 1 / l) : [0, 1, 0]; };
  const mix = (a, b, t) => plus(fois(a, 1 - t), fois(b, t));

  function hasard(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), 1 | s);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  function repere(n) {
    const u = unit(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n));
    return [u, unit(cross(n, u))];
  }

  const ESSENCES = {
    chene: { largeur: .245, base: .43, epaisseur: .024, lobes: .103, allonge: 1, phase: 17 },
    erable: { largeur: .207, base: .49, epaisseur: .020, lobes: .098, allonge: 1.09, phase: 71 },
    hetre: { largeur: .188, base: .51, epaisseur: .018, lobes: .094, allonge: 1.14, phase: 137 }
  };

  function charpente(e, graine) {
    const r = hasard(graine ^ e.phase), hauteur = 14.5 + 7 * r();
    const azimut = r() * TAU, penche = [(r() - .5) * .043, 0, (r() - .5) * .043];
    const axe = y => [penche[0] * y + .009 * Math.sin(y * 7) * y, y, penche[2] * y + .008 * Math.sin(y * 9) * y];
    const branches = [], bouquets = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7, a = azimut + i * 2.39996323 + (r() - .5) * .4;
      const reach = e.largeur * (.72 + .28 * Math.sin(t * Math.PI)) * (1 - .33 * t);
      const y = e.base + t * (.88 - e.base) + (r() - .5) * .026;
      const depart = axe(.28 + t * .39), bout = [Math.cos(a) * reach, y, Math.sin(a) * reach];
      const milieu = mix(depart, bout, .52); milieu[1] -= .030;
      const coude = (.012 + r() * .025) * (e.phase === 17 ? 1.4 : 1);
      milieu[0] += Math.sin(a) * coude; milieu[2] -= Math.cos(a) * coude;
      branches.push({ depart, milieu, bout, a, rayon: e.epaisseur * (.47 - t * .19) });
      for (let j = 0; j < 3; j++) {
        const angle = a + [0, -.68, .58][j] + (r() - .5) * .26;
        const rad = reach * [1, .34, .94][j];
        const centre = [Math.cos(angle) * rad, y + [0, .030, -.025][j] + (r() - .5) * .028, Math.sin(angle) * rad];
        const taille = e.lobes * (.88 + r() * .24) * (1 - .18 * t);
        const rayons = [taille * (1 + (r() - .5) * .24), taille * e.allonge, taille * (.82 + r() * .23)];
        // Dominante par rameau ; quelques feuilles seulement changent de pièce.
        const teinte = (i + j + e.phase) % 7;
        bouquets.push({ centre, rayons, branche: i, teinte: teinte < 3 ? 0 : teinte < 5 ? 2 : 1, graine: (graine + Math.imul(i * 3 + j + 1, 0x9e3779b9)) >>> 0 });
      }
    }
    const ymax = Math.max(...bouquets.map(b => b.centre[1] + b.rayons[1]));
    return { hauteur, echelle: hauteur / ymax, axe, branches, bouquets, azimut };
  }

  // Limite absolue en mètres, appliquée avant émission, indépendante de la
  // hauteur de l'arbre. Le revers partage ses sommets et son lissage.
  function facette(dst, points, centre, couronne, limite, lissage) {
    const ab = moins(points[1], points[0]), ac = moins(points[2], points[0]);
    let face = unit(cross(ab, ac));
    const milieu = fois(plus(plus(points[0], points[1]), points[2]), 1 / 3);
    if (dot(face, lissage || moins(milieu, centre)) < 0) {
      [points[1], points[2]] = [points[2], points[1]];
      face = fois(face, -1);
    }
    const longueur = Math.max(...[0, 1, 2].map(i => Math.hypot(...moins(points[i], points[(i + 1) % 3]))));
    if (longueur > limite) {
      // Le premier sommet peut être une extrémité héritée : il reste fixe.
      const echelle = limite / longueur;
      points[1] = mix(points[0], points[1], echelle);
      points[2] = mix(points[0], points[2], echelle);
    }
    const orientation = lissage || face;
    const normales = points.map(p => {
      let n = unit([p[0], (p[1] - couronne) * .72, p[2]]);
      if (dot(n, orientation) < 0) n = fois(n, -1);
      const local = unit(moins(p, centre));
      const lisse = unit(plus(fois(n, .72), fois(dot(local, orientation) < 0 ? fois(local, -1) : local, .28)));
      return unit(plus(fois(lisse, .82), fois(orientation, .18)));
    });
    dst.push([...points, ...normales]);
    dst.push([points[0], points[2], points[1], fois(normales[0], -1), fois(normales[2], -1), fois(normales[1], -1)]);
  }

  function bornes(b, echelle) {
    const r = hasard(b.graine ^ 0x85ebca6b), pointes = [];
    for (let k = 0; k < 3; k++) for (const signe of [-1, 1]) {
      pointes.push(b.centre.map((c, j) => (c + (j === k ? signe : (r() - .5) * .55) * b.rayons[j]) * echelle));
    }
    return pointes;
  }

  // Les six pointes fixent XYZ mais pas les contours diagonaux. Retrouver
  // quatre feuilles de support du N0 évite de rogner sa silhouette oblique.
  // On ne construit pas son maillage ; seule une feuille par direction est
  // retenue, avec le même tirage et les mêmes sommets que le modèle proche.
  function contours(s) {
    const directions = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const supports = directions.map(() => ({ valeur: -Infinity, feuille: null }));
    const examiner = (p, feuille) => directions.forEach((d, k) => {
      const valeur = p[0] * d[0] + p[2] * d[1];
      if (valeur > supports[k].valeur) supports[k] = { valeur, feuille };
    });
    for (const b of s.bouquets) {
      for (const p of bornes(b, 1)) examiner(p, null);
      const r = hasard(b.graine);
      const borner = p => {
        const q = moins(p, b.centre), distance = Math.hypot(...q.map((v, k) => v / b.rayons[k]));
        return distance > 1 ? plus(b.centre, fois(q, 1 / distance)) : p;
      };
      for (let i = 0; i < 114; i++) {
        const y = 2 * r() - 1, a = r() * TAU, rho = Math.sqrt(1 - y * y), distance = Math.cbrt(r()) * .82;
        const dir = [rho * Math.cos(a), y, rho * Math.sin(a)];
        const p = plus(b.centre, dir.map((v, k) => v * b.rayons[k] * distance));
        const ny = 2 * r() - 1, angle = r() * TAU, nr = Math.sqrt(1 - ny * ny);
        const n = [nr * Math.cos(angle), ny, nr * Math.sin(angle)], [u, v] = repere(n);
        const taille = .0127 * (.43 + 1.05 * r()), largeur = taille * (.61 + .20 * r()), pli = taille * (.10 + .14 * r());
        const points = [plus(p, fois(v, taille)), plus(plus(p, fois(u, largeur)), fois(n, pli)), moins(p, fois(v, taille)), plus(moins(p, fois(u, largeur)), fois(n, pli))].map(borner);
        const contraste = r(), teinte = contraste < .13 ? (b.teinte + 1) % 3 : b.teinte;
        points.forEach((point, k) => examiner(point, { b, teinte, points: [point, points[(k + 1) % 4], points[(k + 3) % 4]] }));
      }
    }
    return supports.map(p => p.feuille).filter(Boolean);
  }

  function bouquet(pieces, b, s, niveau, indice) {
    const centre = fois(b.centre, s.echelle), rayons = fois(b.rayons, s.echelle);
    const limite = niveau === 1 ? .45 : .9, r = hasard(b.graine ^ 0x27d4eb2d);
    const pointes = bornes(b, s.echelle), haut = .67 * s.echelle;
    const min = centre.map((c, k) => c - rayons[k]), max = centre.map((c, k) => c + rayons[k]);
    const borner = p => p.map((c, k) => Math.max(min[k], Math.min(max[k], c)));
    const emettre = (points, teinte, lissage) => facette(pieces[teinte].tri, points, centre, haut, limite, lissage);
    for (const pointe of pointes) {
      const n = unit(moins(pointe, centre)), [u] = repere(n);
      const bord = niveau === 1 ? .43 : .56;
      const pied = plus(pointe, fois(n, -bord * .78));
      emettre([pointe, borner(plus(pied, fois(u, bord * .37))), borner(moins(pied, fois(u, bord * .37)))], b.teinte);
    }

    // Cinq petits rameaux portent des éventails disjoints. Les bouquets ne
    // sont ni des coques opaques ni des plans orientés vers la caméra.
    const rameaux = [];
    const phase = r() * TAU;
    for (let i = 0; i < 5; i++) {
      const y = 1 - (i + .5) * .4, a = phase + i * 2.39996323;
      const rho = Math.sqrt(1 - y * y), dir = [rho * Math.cos(a), y, rho * Math.sin(a)];
      const p = plus(centre, dir.map((v, k) => v * rayons[k] * (.50 + .20 * r())));
      rameaux.push({ p, dir });
    }
    // Deux éventails lointains financent les quatre supports de contour.
    const nombre = niveau === 1 ? 27 : 4 + (indice % 4 === 0 ? 1 : 0) - (indice === 23 ? 2 : 0);
    for (let i = 0; i < nombre; i++) {
      const axe = rameaux[i % 5], rng = hasard(b.graine ^ Math.imul(i + 1, 0x9e3779b9));
      const dispersion = niveau === 1 ? .64 : .20;
      const centreFeuilles = borner(plus(axe.p, [rng() - .5, rng() - .5, rng() - .5].map(x => x * dispersion)));
      const radial = unit([centreFeuilles[0], (centreFeuilles[1] - haut) * .72, centreFeuilles[2]]);
      const n = unit(plus(plus(fois(axe.dir, .45), fois(radial, .8)), [rng() - .5, rng() - .5, rng() - .5].map(x => x * .25)));
      const [u, v] = repere(n), angle = rng() * TAU;
      const taille = limite * (.94 + .04 * rng());
      const teinte = rng() < .10 ? (b.teinte + 1) % 3 : b.teinte;
      for (let j = 0; j < 3; j++) {
        const a = angle + j * TAU / 3 + (rng() - .5) * .24, ouverture = .49 + rng() * .06;
        const bord = t => borner(plus(centreFeuilles, plus(fois(plus(fois(u, Math.cos(t)), fois(v, Math.sin(t))), taille), fois(n, taille * (.10 + .14 * rng())))));
        emettre([centreFeuilles, bord(a - ouverture), bord(a + ouverture)], teinte, n);
      }
    }
  }

  function creer(options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('feuillage : options attendues');
    const { essence = 'chene', graine = 1, niveau = 1 } = options;
    if (!Object.prototype.hasOwnProperty.call(ESSENCES, essence)) throw new RangeError('feuillage : essence inconnue');
    if (niveau !== 1 && niveau !== 2) throw new RangeError('feuillage : niveau 1 ou 2');
    if (!Number.isInteger(graine) || graine < 0 || graine > 0xffffffff) throw new RangeError('feuillage : graine entière non signée sur 32 bits');
    const s = charpente(ESSENCES[essence], graine);
    const pieces = [
      { nom: 'poste-feuillage-' + essence + '-or', tri: [], mat: 27.25, couleur: [.46, .27, .045], groupe: 'feuillage' },
      { nom: 'poste-feuillage-' + essence + '-orange', tri: [], mat: 27.25, couleur: [.42, .15, .025], groupe: 'feuillage' },
      { nom: 'poste-feuillage-' + essence + '-olive', tri: [], mat: 27.25, couleur: [.13, .15, .035], groupe: 'feuillage' }
    ];
    s.bouquets.forEach((b, i) => bouquet(pieces, b, s, niveau, i));
    for (const f of contours(s)) facette(pieces[f.teinte].tri, f.points.map(p => fois(p, s.echelle)), fois(f.b.centre, s.echelle), .67 * s.echelle, niveau === 1 ? .45 : .9);
    return pieces;
  }

  B.poste['feuillage'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});

