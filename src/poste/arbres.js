/* BITUME — feuillus d'automne, mètres, Y vertical. Géométrie seule : aucun
   enregistrement dans le moteur. Les trois LOD partagent la même charpente,
   les mêmes bouquets et leurs six extrémités ; charpente tirée sans le LOD.
   Au loin, huit facettes représentent chaque bouquet, sans plan face caméra.
   Les couleurs sont linéaires ; la transmission lumineuse relève de mat 27.25. */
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

  function triangle(dst, a, b, c, na, nb = na, nc = na) {
    const face = cross(moins(b, a), moins(c, a));
    if (dot(face, face) < 1e-22) return;
    if (dot(face, plus(plus(na, nb), nc)) < 0) dst.push([a, c, b, na, nc, nb]);
    else dst.push([a, b, c, na, nb, nc]);
  }

  // Peau d'un axe courbe : normales de section + pente du rayon. L'écorce
  // et l'évasement sont dans la géométrie ; aucune sphère aux bifurcations.
  function tube(dst, axe, rayons, cotes, phase, pied) {
    const anneaux = [], normales = [];
    let precedent;
    for (let i = 0; i < axe.length; i++) {
      const avant = Math.max(0, i - 1), apres = Math.min(axe.length - 1, i + 1);
      const t = unit(moins(axe[apres], axe[avant]));
      const u = precedent ? unit(moins(precedent, fois(t, dot(precedent, t)))) : repere(t)[0];
      const v = unit(cross(t, u)); precedent = u;
      const pente = (rayons[avant] - rayons[apres]) / Math.max(1e-8, Math.hypot(...moins(axe[apres], axe[avant])));
      const points = [], ns = [];
      for (let j = 0; j < cotes; j++) {
        const a = TAU * j / cotes + phase;
        const radial = plus(fois(u, Math.cos(a)), fois(v, Math.sin(a)));
        const nervure = 1 + .055 * Math.sin(5 * a + phase) + .035 * Math.sin(9 * a - i * .12);
        const contrefort = pied ? 1 + .23 * Math.max(0, Math.cos(5 * a + phase)) * Math.exp(-i * 1.7) : 1;
        const p = plus(axe[i], fois(radial, rayons[i] * nervure * contrefort));
        if (pied && i === 0) p[1] = 0;
        points.push(p); ns.push(unit(plus(radial, fois(t, pente))));
      }
      anneaux.push(points); normales.push(ns);
    }
    for (let i = 1; i < axe.length; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes, a = anneaux[i - 1], b = anneaux[i], n = normales[i - 1], m = normales[i];
      triangle(dst, a[j], a[k], b[k], n[j], n[k], m[k]);
      triangle(dst, a[j], b[k], b[j], n[j], m[k], m[j]);
    }
    // Le départ d'une branche est enfoui dans son parent : seule sa pointe
    // est fermée. Le pied du tronc, lui, possède bien son fond horizontal.
    if (pied) for (let j = 0; j < cotes; j++) triangle(dst, axe[0], anneaux[0][j], anneaux[0][(j + 1) % cotes], [0, -1, 0]);
    const last = axe.length - 1, nt = unit(moins(axe[last], axe[last - 1]));
    for (let j = 0; j < cotes; j++) triangle(dst, axe[last], anneaux[last][j], anneaux[last][(j + 1) % cotes], nt);
  }

  function courbe(a, b, c, n) {
    const points = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      points.push(plus(plus(fois(a, (1 - t) ** 2), fois(b, 2 * t * (1 - t))), fois(c, t * t)));
    }
    return points;
  }

  function branche(dst, a, b, c, rayon, n, cotes, phase) {
    const points = courbe(a, b, c, n);
    tube(dst, points, points.map((_, i) => rayon * (1 - .88 * i / (n - 1))), cotes, phase, false);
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

  // Borne ellipsoïdale uniquement utilisée pour placer les facettes : elle
  // n'est jamais maillée en sphère. Six pointes communes fixent les LOD.
  function borner(p, b) {
    const q = moins(p, b.centre), d = Math.hypot(...q.map((v, i) => v / b.rayons[i]));
    return d > 1 ? plus(b.centre, fois(q, 1 / d)) : p;
  }

  function normaleDouce(p, face, b) {
    let dehors = unit([p[0], (p[1] - .67) * .72, p[2]]);
    // Garder chaque normale dans l'hémisphère de sa face, même sous la voûte.
    if (dot(dehors, face) < 0) dehors = fois(dehors, -1);
    const local = unit(moins(p, b.centre));
    return unit(plus(fois(face, .56), plus(fois(dehors, .36), fois(dot(local, face) < 0 ? fois(local, -1) : local, .08))));
  }

  function feuille(dst, points, b) {
    const fn = [[0, 1, 2], [0, 2, 3]].map(([i, j, k]) => unit(cross(moins(points[j], points[i]), moins(points[k], points[i]))));
    const nervure = unit(plus(fn[0], fn[1]));
    let f = 0;
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
      const a = points[i], c = points[j], d = points[k];
      const nf = fn[f++];
      const normale = index => normaleDouce(points[index], index === 0 || index === 2 ? nervure : nf, b);
      const na = normale(i), nb = normale(j), nc = normale(k);
      triangle(dst, a, c, d, na, nb, nc);
      // Revers explicite : pas de dépendance à un réglage double face du moteur.
      triangle(dst, a, d, c, fois(na, -1), fois(nc, -1), fois(nb, -1));
    }
  }

  function feuillage(pieces, b, niveau) {
    const r = hasard(b.graine), bord = hasard(b.graine ^ 0x85ebca6b), sommets = [];
    for (let k = 0; k < 3; k++) for (const signe of [-1, 1]) {
      // Pointes décalées : pas une répétition d'octaèdres dressés sur leurs axes.
      // Même construction aux trois niveaux, avec les six bornes conservées.
      const v = b.centre.map((c, j) => c + (j === k ? signe : (bord() - .5) * .55) * b.rayons[j]);
      sommets.push(v);
    }
    if (niveau === 2) {
      // Huit feuilles agrégées disjointes, sans coque fermée : les fentes
      // laissent traverser la lumière au lieu de boucher les bouquets au loin.
      // Chaque extrême demeure présent sur au moins une facette.
      const pointe = [0, 1, 2, 1, 0, 2, 0, 1]; let f = 0;
      for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) {
        const coins = [sommets[x], sommets[y], sommets[z]], centre = fois(plus(plus(coins[0], coins[1]), coins[2]), 1 / 3);
        const garde = pointe[f++], points = coins.map((p, i) => i === garde ? p : mix(p, centre, .32));
        let dehors = unit(cross(moins(coins[1], coins[0]), moins(coins[2], coins[0])));
        if (dot(dehors, moins(centre, b.centre)) < 0) dehors = fois(dehors, -1);
        const ns = points.map(p => normaleDouce(p, dehors, b));
        triangle(pieces[1 + b.teinte].tri, ...points, ...ns);
      }
      return;
    }
    // Les six feuilles de bord touchent exactement les mêmes points que le
    // lointain. Elles ne s'agrandissent pas lors du changement de niveau.
    for (let i = 0; i < 6; i++) {
      const tip = sommets[i], n = unit(moins(tip, b.centre)), [u, v] = repere(n);
      const base = mix(tip, b.centre, .43), milieu = mix(tip, base, .5);
      const side = plus(fois(u, .012), fois(v, .004));
      feuille(pieces[1 + b.teinte].tri, [tip, borner(plus(milieu, side), b), base, borner(moins(milieu, side), b)], b);
    }
    const nombre = niveau === 0 ? 114 : 14;
    for (let i = 0; i < nombre; i++) {
      const y = 2 * r() - 1, a = r() * TAU, rho = Math.sqrt(1 - y * y), distance = Math.cbrt(r()) * .82;
      const dir = [rho * Math.cos(a), y, rho * Math.sin(a)];
      const p = plus(b.centre, dir.map((v, k) => v * b.rayons[k] * distance));
      const ny = 2 * r() - 1, na = r() * TAU, nr = Math.sqrt(1 - ny * ny);
      const n = [nr * Math.cos(na), ny, nr * Math.sin(na)], [u, v] = repere(n);
      const taille = (niveau === 0 ? .0127 : .040) * (.43 + 1.05 * r());
      const largeur = taille * (.61 + .20 * r()), pli = taille * (.10 + .14 * r());
      const points = [plus(p, fois(v, taille)), plus(plus(p, fois(u, largeur)), fois(n, pli)), moins(p, fois(v, taille)), plus(moins(p, fois(u, largeur)), fois(n, pli))].map(q => borner(q, b));
      const contraste = r(), teinte = contraste < .13 ? (b.teinte + 1) % 3 : b.teinte;
      feuille(pieces[1 + teinte].tri, points, b);
    }
  }

  function creer(options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('arbres : options attendues');
    const { essence = 'chene', graine = 1, niveau = 0 } = options;
    if (!Object.prototype.hasOwnProperty.call(ESSENCES, essence)) throw new RangeError('arbres : essence inconnue');
    if (!Number.isInteger(niveau) || niveau < 0 || niveau > 2) throw new RangeError('arbres : niveau 0, 1 ou 2');
    if (!Number.isInteger(graine) || graine < 0 || graine > 0xffffffff) throw new RangeError('arbres : graine entière non signée sur 32 bits');
    const e = ESSENCES[essence], s = charpente(e, graine);
    const pieces = [
      { nom: essence + '-tronc', tri: [], mat: B.catalogueFerro?.decor.tronc.mat ?? 26.375, couleur: [.10, .075, .055], groupe: 'arbre' },
      { nom: essence + '-or', tri: [], mat: 27.25, couleur: [.46, .27, .045], groupe: 'arbre' },
      { nom: essence + '-orange', tri: [], mat: 27.25, couleur: [.42, .15, .025], groupe: 'arbre' },
      { nom: essence + '-olive', tri: [], mat: 27.25, couleur: [.13, .15, .035], groupe: 'arbre' }
    ];
    const bois = pieces[0].tri, axe = [], rayons = [];
    const hauteurs = [[0, .01, .04, .10, .21, .33, .46, .58, .70, .81, .91], [0, .016, .06, .24, .46, .69, .91], [0, .04, .38, .91]][niveau];
    for (const y of hauteurs) {
      axe.push(s.axe(y));
      rayons.push(e.epaisseur * (1 - y) * (1 + .75 * Math.exp(-y * 30)));
    }
    tube(bois, axe, rayons, [14, 8, 3][niveau], s.azimut, true);
    for (const b of s.branches) branche(bois, b.depart, b.milieu, b.bout, b.rayon, [6, 4, 2][niveau], [7, 4, 3][niveau], b.a);
    for (const b of s.bouquets) {
      const parent = s.branches[b.branche];
      const depart = mix(parent.milieu, parent.bout, .58), milieu = mix(depart, b.centre, .55);
      milieu[1] -= .012;
      if (niveau < 2) branche(bois, depart, milieu, b.centre, parent.rayon * .39, niveau === 0 ? 4 : 2, niveau === 0 ? 4 : 3, parent.a);
      if (niveau === 0) for (let j = 0; j < 2; j++) {
        const a = parent.a + (j - 1) * 1.4;
        const bout = plus(b.centre, [Math.cos(a) * b.rayons[0] * .64, b.rayons[1] * (.16 + j * .18), Math.sin(a) * b.rayons[2] * .64]);
        branche(bois, mix(milieu, b.centre, .7), mix(b.centre, bout, .6), bout, parent.rayon * .11, 3, 3, a);
      }
      feuillage(pieces, b, niveau);
    }
    // Sommets partagés : multiplier chacun une seule fois, sans toucher les
    // normales ni conserver de cache mutable entre appels.
    const vus = new Set();
    for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) if (!vus.has(t[i])) {
      vus.add(t[i]); for (let k = 0; k < 3; k++) t[i][k] *= s.echelle;
    }
    return pieces;
  }

  B.poste.arbres = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
