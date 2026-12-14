/* BITUME — crêtes de pression du Baïkal, en mètres (x avant, y haut, z droite).
 * Types : 0 amas bas, 1 éventail, 2 crête dressée, 3 plaques croisées.
 * La palette autorisée ne porte ni alpha ni transmission : la profondeur bleue,
 * les tranches laiteuses et les fêlures évoquent la glace avec la laque 16.
 * Aucun enregistrement de forme ou autre effet au chargement.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unitaire = a => { const d = Math.hypot(...a); return a.map(v => v / d); };

  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let n = Math.imul(s ^ (s >>> 15), 1 | s);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Les indices de palette restent des matières/couleurs constantes par pièce.
  const PALETTE = [
    ['glace-bleue', 16, [.085, .285, .355]],
    ['glace-verte', 16, [.105, .365, .405]],
    ['glace-claire', 16, [.180, .445, .485]],
    ['glace-profonde', 16, [.055, .235, .310]],
    ['tranches', 16, [.085, .325, .395]],
    ['strates', 17, [.340, .570, .620]],
    ['aretes', 17, [.735, .850, .865]],
    ['felures', 17, [.465, .655, .690]],
    ['neige', 18.125, [.880, .930, .955]],
    ['neige-bleutee', 7, [.705, .820, .870]]
  ];

  // u = largeur, v = hauteur dans le plan de la plaque, w = épaisseur.
  function repere(p) {
    const c = Math.cos(p.angle), s = Math.sin(p.angle), t = Math.sin(p.pente), h = Math.cos(p.pente);
    const u = [c, 0, s], v = [-s * t, h, c * t], w = croix(u, v);
    return (a, b, d) => [0, 1, 2].map(k => p.centre[k] + u[k] * a + v[k] * b + w[k] * d);
  }

  function ancrer(p) {
    const convertir = repere(p), coins = [];
    for (const u of [-.61, .61]) for (const v of [0, 1]) for (const w of [-.5, .5]) {
      coins.push(convertir(u * p.largeur, v * p.longueur, w * p.epaisseur));
    }
    const relever = Math.max(0, -Math.min(...coins.map(q => q[1])));
    p.centre[1] += relever;
    return coins.map(q => [q[0], q[1] + relever, q[2]]);
  }

  function maillage(sommets, triangles) {
    // Chaque primitive est convexe ou étoilée par rapport à ce point intérieur.
    const centre = [0, 1, 2].map(k => sommets.reduce((s, p) => s + p[k], 0) / sommets.length);
    for (const f of triangles) {
      const a = sommets[f[0]], n = croix(moins(sommets[f[1]], a), moins(sommets[f[2]], a));
      if (produit(n, moins(a, centre)) < 0) [f[1], f[2]] = [f[2], f[1]];
    }
    return { sommets, triangles };
  }

  function plaque(p, fin, alea) {
    const plan = repere(p);
    // La cassure est en coin : la tranche s'amincit vers un bord, sans dupliquer
    // un panneau d'épaisseur constante. La face arrière reste un vrai plan.
    const convertir = (u, v, w) => plan(u, v, p.epaisseur * .5 - (p.epaisseur * .5 - w) *
      (.70 + .20 * v / p.longueur + .10 * u / p.largeur));
    // Dalle quadrangulaire cassée à deux coins opposés : six côtés inégaux,
    // jamais le même hexagone de cristal répété sur toute la crête.
    const quadrilatere = [[-.50, 0], [.42, .03], [.51, .93], [-.35, 1]]
      .map(([u, v]) => [u + (alea() - .5) * .10, v + (alea() - .5) * .07]);
    const coupe = alea() < .5 ? 0 : 1, contour = [];
    for (let i = 0; i < 4; i++) {
      const q = quadrilatere[i];
      if (i % 2 === coupe) {
        const retrait = .08 + alea() * .24;
        for (const j of [(i + 3) % 4, (i + 1) % 4]) contour.push(q.map((v, k) => v + (quadrilatere[j][k] - v) * retrait));
      } else contour.push(q.slice());
    }
    const vmin = Math.min(...contour.map(q => q[1])), vmax = Math.max(...contour.map(q => q[1]));
    for (const q of contour) { q[0] *= p.largeur; q[1] = (q[1] - vmin) / (vmax - vmin) * p.longueur; }
    const milieu = contour.reduce((a, q) => [a[0] + q[0] / 6, a[1] + q[1] / 6], [0, 0]);
    // Les anneaux intermédiaires donnent une tranche stratifiée, sans surface doublée.
    const anneaux = fin ? [[.982, .5], [1, .34], [1, .05], [1, -.06], [1, -.34], [.982, -.5]] : [[1, .5], [1, -.5]];
    const sommets = [], triangles = [];
    for (const [e, d] of anneaux) for (const q of contour) {
      sommets.push(convertir(milieu[0] + (q[0] - milieu[0]) * e, milieu[1] + (q[1] - milieu[1]) * e, d * p.epaisseur));
    }
    const faceAvant = sommets.length;
    sommets.push(convertir(milieu[0], milieu[1], p.epaisseur * .5));
    const faceArriere = sommets.length;
    sommets.push(convertir(milieu[0], milieu[1], -p.epaisseur * .5));
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, dernier = (anneaux.length - 1) * 6;
      triangles.push([faceAvant, i, j, p.teinte], [faceArriere, dernier + j, dernier + i, p.teinte]);
      for (let a = 0; a < anneaux.length - 1; a++) {
        const x = a * 6, y = x + 6;
        const sommetBlanc = (contour[i][1] + contour[j][1]) > 1.40 * p.longueur &&
          Math.abs(contour[i][1] - contour[j][1]) < .28 * p.longueur;
        const cassureCourte = Math.hypot(contour[j][0] - contour[i][0], contour[j][1] - contour[i][1]) < .32 * Math.min(p.largeur, p.longueur);
        // Sans biseau au loin, blanchir toute l'épaisseur produirait un rectangle.
        const mat = fin ? (a === 0 || a === 4 ? (sommetBlanc ? 6 : p.teinte) : 4) : (sommetBlanc ? (cassureCourte ? 6 : 5) : 4);
        triangles.push([x + i, y + i, y + j, mat], [x + i, y + j, x + j, mat]);
      }
    }
    return { mesh: maillage(sommets, triangles), convertir, contour, milieu };
  }

  function fil(convertir, a, b, largeur, epaisseur, teinte) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    const u = -dy / d * largeur, v = dx / d * largeur;
    const sommets = [
      convertir(a[0] - u, a[1] - v, epaisseur - .0006),
      convertir(a[0] + u, a[1] + v, epaisseur - .0006),
      convertir(a[0], a[1], epaisseur + .0013),
      convertir(b[0] - u * .65, b[1] - v * .65, epaisseur - .0006),
      convertir(b[0] + u * .65, b[1] + v * .65, epaisseur - .0006),
      convertir(b[0], b[1], epaisseur + .0013)
    ];
    return maillage(sommets, [[0, 1, 2], [3, 5, 4], [0, 3, 4], [0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 3], [2, 3, 0]]
      .map(f => f.concat(teinte)));
  }

  function congere(x, z, rx, rz, h, fin, alea) {
    const n = fin ? 12 : 8, sommets = [], triangles = [];
    const rayons = Array.from({ length: n }, () => .87 + .13 * alea());
    const anneaux = fin ? [[1, 0], [.82, .48], [.42, .88]] : [[1, 0]];
    for (const [r, y] of anneaux) for (let i = 0; i < n; i++) {
      const a = i * 2 * PI / n;
      sommets.push([x + Math.cos(a) * rx * r * rayons[i], h * y, z + Math.sin(a) * rz * r * rayons[i]]);
    }
    const haut = sommets.length; sommets.push([x - rx * .09, h, z + rz * .07]);
    const bas = sommets.length; sommets.push([x, 0, z]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dernier = (anneaux.length - 1) * n;
      triangles.push([bas, j, i, 9], [haut, dernier + i, dernier + j, 8]);
      for (let a = 0; a < anneaux.length - 1; a++) {
        const b = a * n, c = b + n, teinte = a === 0 && i % 4 === 0 ? 9 : 8;
        triangles.push([b + i, c + i, c + j, teinte], [b + i, c + j, b + j, teinte]);
      }
    }
    return maillage(sommets, triangles);
  }

  function poser(mesh) {
    const bas = Math.min(...mesh.sommets.map(p => p[1]));
    for (const p of mesh.sommets) p[1] -= bas;
    return mesh;
  }

  function givrer(p, alea) {
    const bords = p.contour.map((a, i) => [a, p.contour[(i + 1) % 6]])
      .filter(([a, b]) => Math.max(a[1], b[1]) > .64 * p.longueur);
    const morceaux = [];
    for (let i = 0; i < 8; i++) {
      const [a, b] = bords[i % bords.length], t = .10 + alea() * .80;
      const bord = a.map((v, k) => v + (b[k] - v) * t);
      const centre = bord.map((v, k) => v * .965 + p.milieu[k] * .035);
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.hypot(p.milieu[0] - bord[0], p.milieu[1] - bord[1]);
      const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      const v = [(p.milieu[0] - bord[0]) / r, (p.milieu[1] - bord[1]) / r];
      const largeur = .007 + alea() * .017, retrait = .016 + alea() * .028, w = p.epaisseur * .5;
      const point = (s, h, ep) => p.convertir(centre[0] + u[0] * s + v[0] * h, centre[1] + u[1] * s + v[1] * h, ep);
      const sommets = [point(-largeur, 0, w - .0015), point(largeur * .8, 0, w - .0015),
        point(0, retrait, w - .0015), point(largeur * .12, retrait * .30, w + .004 + alea() * .006)];
      morceaux.push(maillage(sommets, [[0, 2, 1, 6], [0, 1, 3, 6], [1, 2, 3, 6], [2, 0, 3, 6]]));
    }
    return morceaux;
  }

  function creer(options) {
    options = options && typeof options === 'object' ? options : {};
    const type = Number.isFinite(options.type) ? borne(Math.floor(options.type), 0, 3) : 0;
    const fin = options.niveau !== 1;
    const graine = Number.isFinite(options.graine) ? options.graine >>> 0 : 3901;
    const alea = hasard(graine ^ Math.imul(type + 1, 0x9e3779b1));
    const details = hasard(graine ^ Math.imul(type + 7, 0x85ebca6b));
    const meshes = [], plaques = [], enveloppe = [];
    // x, z, largeur, longueur, épaisseur, pente depuis la verticale, azimut.
    const poses = [
      [-.20, -.10, 1.16, 1.64, .19, -.22, -.12],
      [-.58, .08, .86, 1.30, .16, -.72, -.64],
      [.56, -.18, .90, 1.35, .18, .43, .48],
      [-.08, .52, 1.34, 1.05, .21, 1.14, -.28],
      [.18, -.56, 1.14, 1.36, .17, -.88, .33],
      [-.58, -.52, .86, .89, .14, .88, -.72],
      [.72, .36, .72, .90, .15, -.64, .83]
    ];
    for (let i = 0; i < poses.length; i++) {
      const p = poses[i];
      let pente = p[5], angle = p[6], longueur = p[3];
      if (type === 0) { pente += pente < 0 ? -.26 : .16; longueur *= .9; }
      if (type === 1) { angle += (i - 3) * .19; if (i < 3) pente *= .72; }
      if (type === 2) {
        pente = i < 3 ? [-.42, -.76, .93][i] : Math.sign(pente) * (1.10 + alea() * .15);
        angle += i < 3 ? [-.12, -.46, .38][i] : 0;
        longueur *= i === 0 ? 1.23 : .96;
      }
      if (type === 3) { angle += i % 2 ? 1.06 : -.48; pente *= i < 2 ? .62 : 1; longueur *= i < 2 ? 1.35 : .97; }
      const objet = {
        centre: [p[0] + (alea() - .5) * .14, .055 + (i % 3) * .06, p[1] + (alea() - .5) * .14],
        largeur: p[2] * (.93 + alea() * .14) * (i < 3 ? 1.18 : 1), longueur: longueur * (.94 + alea() * .12),
        epaisseur: p[4] * (1.50 + alea() * .25), pente: pente + (alea() - .5) * .12,
        angle: angle + (alea() - .5) * .20, teinte: (i + type) % 4
      };
      enveloppe.push(...ancrer(objet));
      // Une graine par plaque maintient exactement les mêmes contours entre niveaux.
      const forme = plaque(objet, fin, hasard((graine + i * 911 + type * 313) >>> 0));
      meshes.push(forme.mesh); plaques.push({ ...objet, convertir: forme.convertir, contour: forme.contour, milieu: forme.milieu });
    }

    // Trois poches basses seulement : la neige ne coiffe pas les plaques dressées.
    for (const [x, z, rx, rz, h] of [[-.45, .05, .60, .48, .16], [.25, -.45, .56, .42, .15], [.40, .45, .45, .34, .11]]) {
      meshes.push(congere(x, z, rx, rz, h, fin, hasard(graine ^ ((x * 1000) | 0))));
      enveloppe.push([x - rx, 0, z - rz], [x + rx, h, z + rz]);
    }

    // Éclats couchés au pied de la crête, dont deux subsistent au niveau lointain.
    for (let i = 0; i < 12; i++) {
      const eclat = hasard(graine ^ Math.imul(i + 17, 0x45d9f3b));
      const a = i * 2.39996323 + .35, rayon = .68 + eclat() * .35;
      const p = { centre: [Math.cos(a) * rayon, .06, Math.sin(a) * rayon],
        largeur: .22 + eclat() * .31, longueur: .30 + eclat() * .30,
        epaisseur: .06 + eclat() * .06, pente: 1.00 + eclat() * .40,
        angle: a + (eclat() - .5), teinte: i % 4 };
      // Même enveloppe et mêmes poses même si les dix petits éclats sont omis.
      enveloppe.push(...ancrer(p));
      if (!fin && i >= 2) continue;
      // Prisme simple à cinq côtés au niveau 1 : vingt triangles par éclat.
      if (fin) meshes.push(poser(plaque(p, true, eclat).mesh));
      else {
        const convertir = repere(p), sommets = [], triangles = [];
        for (const w of [-.5, .5]) for (let j = 0; j < 5; j++) {
          const b = j * 2 * PI / 5;
          sommets.push(convertir(Math.cos(b) * p.largeur * .5, (.5 + Math.sin(b) * .5) * p.longueur, p.epaisseur * w));
        }
        sommets.push(convertir(0, p.longueur * .5, -p.epaisseur * .5), convertir(0, p.longueur * .5, p.epaisseur * .5));
        for (let j = 0; j < 5; j++) {
          const k = (j + 1) % 5;
          triangles.push([10, j, k, p.teinte], [11, k + 5, j + 5, p.teinte], [j, j + 5, k + 5, 5], [j, k + 5, k, 5]);
        }
        meshes.push(poser(maillage(sommets, triangles)));
      }
    }

    if (fin) for (const p of plaques) {
      const joint = [(-.12 + (details() - .5) * .09) * p.largeur, (.41 + details() * .06) * p.longueur];
      for (let f = 0; f < 3; f++) {
        const sens = f === 2 ? -1 : 1;
        const chemins = [
          [[-.30, .14], [-.12, .43], [.03, .64], [.26, .85]],
          [[-.12, .43], [.10, .41], [.24, .28], [.33, .17]],
          [[-.16, .18], [-.23, .42], [.08, .60], [.20, .84]]
        ];
        const chemin = chemins[f].map(([u, v]) => [(u + (details() - .5) * .06) * p.largeur, v * p.longueur]);
        if (f === 0) chemin[1] = joint;
        if (f === 1) chemin[0] = joint;
        const convertir = (u, v, w) => p.convertir(u, v, w * sens);
        for (let j = 0; j < chemin.length - 1; j++) {
          const largeur = (f === 1 ? .003 : .006) + details() * .003;
          meshes.push(fil(convertir, chemin[j], chemin[j + 1], largeur * (1 - j * .18), p.epaisseur * .5, f === 1 ? 5 : 7));
        }
      }
      meshes.push(...givrer(p, details));
    }

    // Centrage, appui au sol et cotes bornées. Normales calculées APRÈS cette mise à l'échelle.
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of enveloppe) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const horizontal = 2.78 / Math.max(max[0] - min[0], max[2] - min[2]);
    const hauteur = [1.32, 1.82, 2.40, 2.86][type] * (.96 + hasard(graine ^ 0x27d4eb2d)() * .04);
    const echelles = [horizontal, hauteur / (max[1] - min[1]), horizontal];
    const centre = [(min[0] + max[0]) * .5, min[1], (min[2] + max[2]) * .5];
    const pieces = PALETTE.map(([nom, mat, couleur]) => ({ nom: 'poste-glace-bloc-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'glace-bloc' }));
    for (const mesh of meshes) {
      const points = mesh.sommets.map(p => p.map((v, k) => (v - centre[k]) * echelles[k]));
      const voisines = points.map(() => []);
      const normales = mesh.triangles.map((f, index) => {
        const n = unitaire(croix(moins(points[f[1]], points[f[0]]), moins(points[f[2]], points[f[0]])));
        for (let j = 0; j < 3; j++) {
          const a = moins(points[f[(j + 1) % 3]], points[f[j]]), b = moins(points[f[(j + 2) % 3]], points[f[j]]);
          voisines[f[j]].push({ index, poids: Math.atan2(Math.hypot(...croix(a, b)), produit(a, b)) });
        }
        return n;
      });
      mesh.triangles.forEach((f, index) => {
        // Lissage par angle ; séparer les plis francs empêche le dessous d'une
        // congère ou d'une fêlure fine de retourner ses normales visibles.
        const coins = f.slice(0, 3).map(i => {
          const n = [0, 0, 0];
          for (const v of voisines[i]) if (produit(normales[index], normales[v.index]) > .25) {
            for (let k = 0; k < 3; k++) n[k] += normales[v.index][k] * v.poids;
          }
          return unitaire(n);
        });
        pieces[f[3]].tri.push([points[f[0]], points[f[1]], points[f[2]], ...coins]);
      });
    }
    return pieces.filter(p => p.tri.length);
  }

  B.poste['glace-bloc'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
