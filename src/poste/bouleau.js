/* BITUME — bouleau d'automne procédural, mètres, x avant / y haut / z droite.
 * Aucun état partagé entre appels. Les niveaux conservent le même squelette.
 * Feuilles pliées ou double face ; bouquets orientés dans le volume, sans image.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI, TAU = 2 * PI;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
  function surLigne(courbe, noeuds, t) {
    let i = 0;
    while (i < noeuds.length - 2 && t > noeuds[i + 1]) i++;
    const f = (t - noeuds[i]) / (noeuds[i + 1] - noeuds[i]);
    return add(mul(courbe(noeuds[i]), 1 - f), mul(courbe(noeuds[i + 1]), f));
  }
  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), 1 | s);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  function creer(options) {
    options = options || {};
    const graine = (Number.isFinite(options.graine) ? options.graine : 12016) >>> 0;
    const niveau = Number.isFinite(options.niveau) ? Math.max(0, Math.min(2, Math.floor(options.niveau))) : 0;
    const r = hasard(graine), phase = r() * TAU, pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-bouleau-' + nom, tri: [], mat, couleur, groupe: 'bouleau' };
      pieces.push(p); return p;
    }
    const ecorce = [
      piece('ecorce-ivoire', 18.125, [0.79, 0.81, 0.76]),
      piece('ecorce-argent', 18.125, [0.46, 0.49, 0.46]),
      piece('ecorce-grise', 18.125, [0.26, 0.29, 0.27])
    ];
    const fissures = piece('fissures', 7, [0.018, 0.021, 0.019]);
    const bois = piece('rameaux', 18.125, [0.105, 0.087, 0.060]);
    const feuilles = [
      piece('feuilles-or', 27, [0.61, 0.405, 0.042]),
      piece('feuilles-paille', 27, [0.73, 0.54, 0.090]),
      piece('feuilles-ambre', 27, [0.48, 0.285, 0.028]),
      piece('feuilles-jaune', 27, [0.67, 0.46, 0.055]),
      piece('feuilles-ombre', 27, [0.29, 0.23, 0.033])
    ];
    function triangle(p, a, b, c, na, nb, nc) {
      p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
    }
    function plat(p, a, b, c, dehors) {
      if (dot(cross(sub(b, a), sub(c, a)), dehors) < 0) { const tmp = b; b = c; c = tmp; }
      const n = unit(cross(sub(b, a), sub(c, a)));
      triangle(p, a, b, c, n, n, n);
    }
    // Normales partagées avant séparation par matière : pas de couture d'éclairage.
    function lisse(sommets, faces, choisir) {
      const normales = sommets.map(() => [0, 0, 0]);
      faces.forEach(f => {
        const n = cross(sub(sommets[f[1]], sommets[f[0]]), sub(sommets[f[2]], sommets[f[0]]));
        f.forEach(i => { normales[i] = add(normales[i], n); });
      });
      const ns = normales.map(unit);
      faces.forEach((f, i) => triangle(choisir(i), ...f.map(j => sommets[j]), ...f.map(j => ns[j])));
      return ns;
    }
    function tube(chemin, rayons, cotes, choisir, relief) {
      const sommets = [], faces = [], tangentes = [];
      let u;
      for (let i = 0; i < chemin.length; i++) {
        const t = unit(sub(chemin[Math.min(i + 1, chemin.length - 1)], chemin[Math.max(0, i - 1)]));
        u = i ? unit(sub(u, mul(t, dot(u, t)))) : unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
        const v = cross(t, u); tangentes.push(t);
        for (let j = 0; j < cotes; j++) {
          const a = TAU * j / cotes;
          const d = rayons[i] * (1 + (relief || 0) * Math.sin(j * 2.71 + i * 0.61 + phase));
          const point = add(chemin[i], mul(add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), d));
          if (i === 0 && chemin[i][1] === 0) point[1] = 0;
          sommets.push(point);
        }
      }
      for (let i = 0; i < chemin.length - 1; i++) for (let j = 0; j < cotes; j++) {
        const a = i * cotes + j, b = i * cotes + (j + 1) % cotes, c = a + cotes, d = b + cotes;
        faces.push([a, b, c], [b, d, c]);
      }
      const ns = lisse(sommets, faces, choisir);
      for (let j = 0; j < cotes; j++) {
        plat(choisir(0), chemin[0], sommets[j], sommets[(j + 1) % cotes], mul(tangentes[0], -1));
        const k = (chemin.length - 1) * cotes;
        plat(choisir(faces.length - 1), chemin[chemin.length - 1], sommets[k + j], sommets[k + (j + 1) % cotes], tangentes[tangentes.length - 1]);
      }
      return { sommets, ns, cotes, chemin };
    }
    function cone(a, b, rayon, p) {
      const t = unit(sub(b, a)), u = unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(t, u);
      const s = [0, 1, 2].map(j => add(a, mul(add(mul(u, Math.cos(j * TAU / 3)), mul(v, Math.sin(j * TAU / 3))), rayon)));
      s.push(b);
      lisse(s, [[0, 1, 3], [1, 2, 3], [2, 0, 3]], () => p);
      plat(p, s[0], s[1], s[2], mul(t, -1));
    }
    function axe(y) {
      const t = y / 16;
      return [t * (0.28 + 0.31 * Math.sin(4.1 * t + phase)), y, t * (0.13 + 0.27 * Math.sin(3.3 * t + phase + 1))];
    }
    function rayon(y) { return 0.207 * Math.pow(1 - y / 16, 0.96) + 0.007 + 0.065 * Math.exp(-y / 0.48); }
    const hauteurs = niveau === 0 ? [0, 0.12, 0.38, 0.8, 1.4, 2.2, 3.2, 4.4, 5.7, 7, 8.3, 9.6, 10.9, 12.2, 13.4, 14.5, 15.4, 16]
      : niveau === 1 ? [0, 0.35, 1.4, 3.2, 5.7, 8.3, 10.9, 13.4, 16] : [0, 1.4, 6, 11, 16];
    const cotes = [8, 5, 3][niveau];
    const tronc = tube(hauteurs.map(axe), hauteurs.map(rayon), cotes, () => ecorce[0], niveau === 0 ? 0.055 : 0);
    // Contreforts bas et fermés : toutes les faces inférieures restent sur y = 0.
    for (let i = 0; i < [4, 2, 0][niveau]; i++) {
      const a = phase + i * TAU / 4 + 0.12, d = [Math.cos(a), 0, Math.sin(a)], z = [-d[2], 0, d[0]];
      const l = 0.47 + 0.12 * Math.sin(i + phase);
      const point = (s, w, y) => [d[0] * s + z[0] * w, y, d[2] * s + z[2] * w];
      const s = [point(0.06, -0.12, 0), point(0.06, 0.12, 0), point(l, -0.03, 0), point(l, 0.03, 0), point(0.08, 0, 0.42), point(l, 0, 0.035)];
      const centre = mul(s.reduce(add, [0, 0, 0]), 1 / s.length);
      const faces = [[0, 2, 5], [0, 5, 4], [1, 4, 5], [1, 5, 3], [0, 4, 1], [2, 3, 5], [0, 1, 3], [0, 3, 2]];
      faces.forEach(f => {
        if (dot(cross(sub(s[f[1]], s[f[0]]), sub(s[f[2]], s[f[0]])), sub(s[f[0]], centre)) < 0) [f[1], f[2]] = [f[2], f[1]];
      });
      lisse(s, faces.slice(0, 4), () => ecorce[2]);
      faces.slice(4).forEach((f, j) => plat(ecorce[2], ...f.map(k => s[k]), j === 0 ? mul(d, -1) : j === 1 ? d : [0, -1, 0]));
    }
    // Marques calées sur les facettes réelles (0,6 mm au-dessus de l'écorce).
    function surface(y, angle) {
      let k = 0;
      while (k < hauteurs.length - 2 && hauteurs[k + 1] < y) k++;
      const t = (y - hauteurs[k]) / (hauteurs[k + 1] - hauteurs[k]);
      const a = ((angle / TAU % 1) + 1) % 1 * cotes, j = Math.floor(a), f = a - j;
      const ids = [k * cotes + j, k * cotes + (j + 1) % cotes, (k + 1) * cotes + j, (k + 1) * cotes + (j + 1) % cotes];
      const poids = t + f <= 1 ? [1 - f - t, f, t, 0] : [0, 1 - t, 1 - f, f + t - 1];
      let p = [0, 0, 0], n = [0, 0, 0];
      ids.forEach((id, i) => { p = add(p, mul(tronc.sommets[id], poids[i])); n = add(n, mul(tronc.ns[id], poids[i])); });
      n = unit(n); return { p: add(p, mul(n, 0.0006)), n };
    }
    const marques = hasard(graine ^ 0xa5294d2b);
    for (let i = 0; i < [96, 16, 4][niveau]; i++) {
      const basale = i < [12, 3, 0][niveau];
      const y = basale ? 0.24 + marques() * 1.05 : 0.4 + Math.pow(marques(), 1.25) * 13.4;
      const secteur = Math.floor(marques() * cotes);
      const a = (secteur + 0.5 + (marques() - 0.5) * 0.24) * TAU / cotes;
      const w = Math.min(0.12 + marques() * 0.65, TAU / cotes * 0.48);
      const h = basale ? 0.12 + marques() * 0.25 : 0.014 + marques() * 0.036;
      const s = [surface(y - h * 0.35, a - w / 2), surface(y + h * 0.45, a - w * 0.36), surface(y + h * 0.2, a + w / 2), surface(y - h * 0.5, a + w * 0.28)];
      [[0, 1, 2], [0, 2, 3]].forEach(f => {
        if (dot(cross(sub(s[f[1]].p, s[f[0]].p), sub(s[f[2]].p, s[f[0]].p)), s[f[0]].n) < 0) [f[1], f[2]] = [f[2], f[1]];
        triangle(basale && i % 3 ? ecorce[2] : fissures, ...f.map(j => s[j].p), ...f.map(j => s[j].n));
      });
    }
    // Deux fourches ascendantes rompent la silhouette en étages autour d'un mât.
    const fourches = [
      { h: 6.2, fin: 15.75, a: phase + 0.7, largeur: 0.95 },
      { h: 8.1, fin: 15.40, a: phase + 3.1, largeur: 1.15 }
    ].map(f => {
      const depart = axe(f.h);
      const brut = t => add(depart, [Math.cos(f.a) * f.largeur * (0.8 * t + 0.2 * t * t), (f.fin - f.h) * t, Math.sin(f.a) * f.largeur * t]);
      f.courbe = t => surLigne(brut, [0, 0.55, 1], t);
      if (niveau < 2) tube([0, 0.55, 1].map(f.courbe), [0.055, 0.025, 0.004], 3, () => ecorce[0]);
      return f;
    });
    const branches = [], rameaux = [];
    for (let i = 0; i < 20; i++) {
      const q = Math.pow(i / 19, 0.55), h = 5.8 + 9.1 * q + (r() - 0.5) * 0.3;
      const angle = phase + i * 2.39996323 + (r() - 0.5) * 0.8;
      const longueur = (0.60 + 1.75 * Math.sin(PI * (q * 0.80 + 0.12))) * (0.78 + r() * 0.38);
      const montee = 0.45 + r() * 0.65, chute = 0.35 + r() * 0.7;
      const f = i % 3 ? fourches[(i % 3) - 1] : null;
      const depart = f && h >= f.h ? f.courbe((h - f.h) / (f.fin - f.h)) : axe(h);
      const d = [Math.cos(angle), 0, Math.sin(angle)], lateral = [-d[2], 0, d[0]];
      const courbeBrute = t => add(depart, add(mul(d, longueur * t), add(mul(lateral, Math.sin(PI * t) * 0.29), [0, montee * Math.sin(PI * t * 0.8) - chute * t * t, 0])));
      const courbe = t => surLigne(courbeBrute, [0, 1 / 3, 2 / 3, 1], t);
      const gros = 0.044 * (1 - 0.59 * q);
      branches.push({ courbe, gros, h });
      for (let j = 0; j < 3; j++) {
        const ancrage = courbe(0.43 + j * 0.255), a = angle + (j - 1) * 0.75 + (r() - 0.5) * 0.55;
        const len = (0.62 + r() * 0.73) * (1 - q * 0.28), retombee = 0.8 + r() * 0.85;
        const dir = [Math.cos(a), 0, Math.sin(a)];
        const courbeFine = t => add(ancrage, add(mul(dir, len * t), [0, 0.18 * Math.sin(PI * t) - retombee * Math.pow(t, 1.65), 0]));
        rameaux.push({ courbe: courbeFine, a, id: i * 3 + j, q });
      }
    }
    branches.forEach((b, i) => {
      if (niveau === 2) {
        if (i === 3 || i === 9 || i === 15) cone(axe(b.h), b.courbe(1), b.gros, ecorce[1]);
      } else {
        const t = [0, 1 / 3, 2 / 3, 1];
        tube(t.map(b.courbe), t.map(s => b.gros * Math.pow(1 - s, 1.2) + 0.003), 3,
          face => face < 6 ? ecorce[1] : bois);
      }
    });
    function feuille(base, direction, longueur, largeur, rotation, p, simple) {
      const d = unit(direction), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const v = cross(d, u), cote = add(mul(u, Math.cos(rotation)), mul(v, Math.sin(rotation))), n = cross(d, cote);
      const bout = add(base, mul(d, longueur));
      if (simple) {
        const g = add(base, mul(cote, largeur / 2)), dr = add(base, mul(cote, -largeur / 2));
        triangle(p, dr, bout, g, n, unit(add(n, mul(d, 0.15))), n);
        triangle(p, dr, g, bout, mul(n, -1), mul(n, -1), unit(add(mul(n, -1), mul(d, -0.15))));
        return;
      }
      const g = add(base, add(mul(d, longueur * 0.40), add(mul(cote, largeur / 2), mul(n, -longueur * 0.065))));
      const dr = add(base, add(mul(d, longueur * 0.45), add(mul(cote, -largeur / 2), mul(n, -longueur * 0.055))));
      const ng = unit(cross(sub(bout, base), sub(g, base))), nd = unit(cross(sub(dr, base), sub(bout, base))), milieu = unit(add(ng, nd));
      triangle(p, base, bout, g, milieu, milieu, ng);
      triangle(p, base, dr, bout, milieu, nd, milieu);
      triangle(p, base, g, bout, mul(milieu, -1), mul(ng, -1), mul(milieu, -1));
      triangle(p, base, bout, dr, mul(milieu, -1), mul(milieu, -1), mul(nd, -1));
    }
    if (niveau < 2) rameaux.forEach(b => {
      const noeuds = niveau === 0 ? [0, 0.48, 1] : [0, 1];
      const support = t => surLigne(b.courbe, noeuds, t);
      if (niveau === 0) tube(noeuds.map(support), [0.011, 0.006, 0.0014], 3, () => bois);
      else cone(support(0), support(1), 0.012, bois);
      const alea = hasard(graine ^ Math.imul(b.id + 1, 0x45d9f3b));
      if (niveau === 1) {
        // Proxy de surface pour la distance, fixé sur le rameau réellement dessiné.
        const quantite = b.id % 3 === 2 ? 1 : 2;
        for (let j = 0; j < quantite; j++) {
          const a = b.a + (j ? -1.2 : 1.2), taille = 0.35 + alea() * 0.09;
          feuille(support(quantite === 1 ? 0.65 : 0.34 + j * 0.48), [Math.cos(a), -0.5, Math.sin(a)], taille,
            taille * 0.72, (alea() - 0.5) * 2.3, feuilles[Math.floor(alea() * feuilles.length)]);
        }
        return;
      }
      // Quatre pousses latérales par rameau : bouquets spatiaux, pas de guirlande.
      for (let k = 0; k < 4; k++) {
        const base = support(0.13 + k * 0.235 + alea() * 0.04);
        const a = b.a + (k % 2 ? -1 : 1) * (0.75 + alea() * 1.35);
        const direction = unit([Math.cos(a), -0.22 - alea() * 0.6, Math.sin(a)]);
        const fin = add(base, mul(direction, 0.28 + alea() * 0.28));
        cone(base, fin, 0.0032, bois);
        for (let j = 0; j < 5; j++) {
          const t = 0.16 + (j + alea() * 0.5) * 0.16, point = add(mul(base, 1 - t), mul(fin, t));
          const angle = a + (j % 2 ? -1 : 1) * (0.9 + alea() * 0.6);
          const taille = 0.105 + alea() * 0.055;
          feuille(point, [Math.cos(angle), -0.15 - alea() * 0.6, Math.sin(angle)], taille,
            taille * (0.64 + alea() * 0.17), (alea() - 0.5) * 2.8,
            feuilles[Math.floor(alea() * feuilles.length)], j === 1 || j === 3);
        }
      }
    });
    else {
      // 52 petits agrégats orientés, répartis en profondeur sur le même squelette.
      // Les trous de ciel restent ouverts : aucune enveloppe pleine de houppier.
      const alea = hasard(graine ^ 0x7f4a7c15);
      for (let i = 0; i < 26; i++) {
        const b = rameaux[Math.floor(i * 59 / 25)];
        for (let j = 0; j < 2; j++) {
          const a = b.a + (j ? -0.8 : 0.8) + alea() * 0.35;
          const taille = 0.34 + alea() * 0.24;
          feuille(b.courbe(0.28 + j * 0.52), [Math.cos(a), -0.4, Math.sin(a)], taille,
            taille * 0.77, (alea() - 0.5) * PI, feuilles[(i + j) % feuilles.length], true);
        }
      }
    }
    if (niveau === 0) fourches.forEach(f => {
      for (let j = 0; j < 4; j++) {
        const a = f.a + j * 1.9;
        feuille(f.courbe(0.99 - j * 0.02), [Math.cos(a), -0.5, Math.sin(a)], 0.14, 0.095, j * 0.8, feuilles[j]);
      }
    });
    else if (niveau === 1) feuille(fourches[0].courbe(0.98), [Math.cos(phase), -0.4, Math.sin(phase)], 0.30, 0.20, 0.7, feuilles[1]);
    return pieces.filter(p => p.tri.length);
  }
  B.poste['bouleau'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
