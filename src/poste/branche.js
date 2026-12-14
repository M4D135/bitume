/* Branche d'automne originale. Repère local : attache (0,0,0), +x vers le bout,
   y vers le haut, mètres. longueur borne la portée du bois principal (2..4 m).
   Deux peaux jointes au bord des limbes ; ni cartes, ni textures, ni dépendance.
   niveau 0 : 86 feuilles, 8 640 triangles ; niveau 1 : 32 feuilles, 1 412 triangles.
   Les ancrages et le tirage sont communs aux deux niveaux. Lumière locale : -x,+y,+z. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI;
  const somme = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), s | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Moyenne des normales de surface, séparée pour chaque peau et pour les bouchons.
  function peau(sortie, sommets, faces) {
    const normales = sommets.map(() => [0, 0, 0]);
    for (const [a, b, c] of faces) {
      const n = croix(moins(sommets[b], sommets[a]), moins(sommets[c], sommets[a]));
      for (const i of [a, b, c]) normales[i] = somme(normales[i], n);
    }
    for (let i = 0; i < normales.length; i++) normales[i] = unite(normales[i]);
    for (const [a, b, c] of faces) sortie.push([sommets[a], sommets[b], sommets[c], normales[a], normales[b], normales[c]]);
  }

  function tangente(courbe, t) {
    return unite(moins(courbe(Math.min(1, t + .0001)), courbe(Math.max(0, t - .0001))));
  }

  // Section circulaire légèrement cannelée ; bouchons plans, génératrices lissées.
  function tube(sortie, courbe, rayon, pas, cotes, phase) {
    const sommets = [], normales = [], faces = [];
    const reference = Math.abs(tangente(courbe, .5)[1]) < .92 ? [0, 1, 0] : [0, 0, 1];
    for (let j = 0; j <= pas; j++) {
      const t = j / pas, p = courbe(t), d = tangente(courbe, t);
      const u = unite(croix(d, reference));
      const v = croix(d, u);
      for (let i = 0; i < cotes; i++) {
        const a = i * 2 * PI / cotes;
        const r = rayon(t) * (1 + .055 * Math.cos(5 * a + phase + t * 1.7));
        const radial = somme(fois(u, Math.cos(a)), fois(v, Math.sin(a)));
        const t0 = Math.max(0, t - .001), t1 = Math.min(1, t + .001);
        const pente = (rayon(t1) - rayon(t0)) / Math.hypot(...moins(courbe(t1), courbe(t0)));
        sommets.push(somme(p, fois(radial, r)));
        normales.push(unite(moins(radial, fois(d, pente))));
      }
    }
    for (let j = 0; j < pas; j++) for (let i = 0; i < cotes; i++) {
      const a = j * cotes + i, b = j * cotes + (i + 1) % cotes;
      faces.push([a, b, a + cotes], [b, b + cotes, a + cotes]);
    }
    for (const [a, b, c] of faces) sortie.push([sommets[a], sommets[b], sommets[c], normales[a], normales[b], normales[c]]);
    for (let bout = 0; bout < 2; bout++) {
      const p = courbe(bout), n = fois(tangente(courbe, bout), bout ? 1 : -1);
      const debut = bout * pas * cotes;
      for (let i = 0; i < cotes; i++) {
        const a = sommets[debut + i], b = sommets[debut + (i + 1) % cotes];
        sortie.push(bout ? [p, a, b, n, n, n] : [p, b, a, n, n, n]);
      }
    }
  }

  // Déploie un limbe étoilé, donc sans éventail traversant ses sinus concaves.
  // Les deux arêtes axiales sont subdivisées au niveau fin : vraie nervure pliée.
  function feuille(sortie, f, niveau) {
    const n = niveau ? 12 : 32, uv = [], faces = [];
    for (let i = 0; i < n; i++) {
      const a = -PI / 2 + i * 2 * PI / n;
      let u, v;
      if (f.erable) {
        // Cinq lobes palmés, sinus profonds et petites dents sur leurs épaules.
        const lobe = Math.pow(.5 + .5 * Math.cos(5 * (a - PI / 2)), 1.45);
        const r = .55 + .45 * lobe;
        u = .49 * Math.cos(a) * r;
        v = .44 + .56 * Math.sin(a) * r;
      } else {
        const r = .73 + .27 * (.5 + .5 * Math.cos(8 * a));
        u = .255 * Math.cos(a) * r;
        v = .5 + .5 * Math.sin(a) * r;
      }
      if (i === 0) { u = 0; v = 0; }
      if (i === n / 2) { u = 0; v = 1; }
      // Petites dents et asymétrie reproductible, même silhouette dans les deux peaux.
      if (i !== 0 && i !== n / 2) {
        const dent = 1 + .045 * Math.sin(i * 2.71 + f.phase);
        u *= dent * (u < 0 ? .94 : 1.03);
      }
      uv.push([u, v]);
    }
    uv.push([0, .48]);
    for (let i = 0; i < n; i++) faces.push([n, i, (i + 1) % n]);
    if (!niveau) {
      for (const [bout, t] of [[0, .21], [n / 2, .77]]) {
        const index = uv.length;
        uv.push([0, t]);
        for (let i = faces.length - 1; i >= 0; i--) {
          const face = faces[i];
          if (!face.includes(n) || !face.includes(bout)) continue;
          for (let k = 0; k < 3; k++) {
            const a = face[k], b = face[(k + 1) % 3], c = face[(k + 2) % 3];
            if ((a === n && b === bout) || (a === bout && b === n)) {
              faces.splice(i, 1, [a, index, c], [index, b, c]);
              break;
            }
          }
        }
      }
    }
    for (const sens of [1, -1]) {
      const sommets = uv.map(([u, v], i) => {
        // Arc longitudinal, nervure haute, bords roulés et torsion du limbe.
        const arche = Math.sin(PI * v);
        const hauteur = .105 * arche - .15 * Math.abs(u) + .09 * u * Math.sin(PI * v + f.phase);
        const epaisseur = i < n ? 0 : sens * .0032 * arche;
        const p = somme(fois(f.u, u), somme(fois(f.v, v), fois(f.n, hauteur + epaisseur)));
        return somme(f.base, fois(p, f.taille));
      });
      peau(sortie, sommets, sens > 0 ? faces : faces.map(([a, b, c]) => [a, c, b]));
    }
  }

  B.poste['branche'] = { creer(options) {
    const o = options || {};
    const longueur = Number.isFinite(o.longueur) ? borner(o.longueur, 2, 4) : 3;
    const niveau = Number.isFinite(o.niveau) && o.niveau >= 1 ? 1 : 0;
    const alea = hasard(Number.isFinite(o.graine) ? o.graine : 20261213);
    const pieces = [
      { nom: 'poste-branche-bois', tri: [], mat: 26.25, couleur: [.055, .042, .031], groupe: 'branche' },
      { nom: 'poste-branche-or', tri: [], mat: 27.25, couleur: [.42, .26, .045], groupe: 'branche' },
      { nom: 'poste-branche-olive', tri: [], mat: 27.25, couleur: [.11, .13, .028], groupe: 'branche' },
      { nom: 'poste-branche-orange', tri: [], mat: 27.25, couleur: [.30, .14, .025], groupe: 'branche' }
    ];
    const bois = pieces[0].tri, phase = alea() * 2 * PI, torsion = alea() < .5 ? -1 : 1;
    const principale = t => [longueur * t, longueur * (.07 * Math.sin(PI * t) - .19 * t * t - .008 * t),
      longueur * .045 * torsion * Math.sin(1.45 * PI * t) * t];
    const rayon = t => longueur * (.011 * Math.pow(1 - .95 * t, 1.2) + .00035);
    tube(bois, principale, rayon, niveau ? 7 : 20, niveau ? 5 : 8, phase);

    let numero = 0;
    function porter(courbe, t, erable, garder) {
      // Toujours tirer le descripteur entier, même si ce limbe est absent du niveau 1.
      const p = courbe(t), angle = (alea() - .5) * 2.4;
      const n = unite([-.28 + (alea() - .5) * 1.25, .24 + alea() * 1.05, .58 + (alea() - .5)]);
      const depart = somme(tangente(courbe, t), [(alea() - .5) * .7, .1, (alea() - .5) * 1.5]);
      const axe = unite(moins(depart, fois(n, point(depart, n))));
      const travers = croix(axe, n);
      const v = somme(fois(axe, Math.cos(angle)), fois(travers, Math.sin(angle)));
      const u = croix(v, n), taille = longueur / 3 * (.070 + .120 * alea());
      const petiole = longueur / 3 * (.021 + .014 * alea());
      const base = somme(p, somme(fois(v, petiole), fois(n, petiole * .23)));
      const f = { base, u, v, n, taille, erable, phase: alea() * 2 * PI };
      const teinte = numero % 10 < 6 ? 1 : numero % 10 < 8 ? 2 : 3;
      numero++;
      if (niveau && !garder) return;
      tube(bois, q => somme(p, fois(moins(base, p), q)), q => longueur / 3 * (.00085 - .00035 * q), 1, 3, f.phase);
      feuille(pieces[teinte].tri, f, niveau);
    }

    for (let i = 0; i < 10; i++) {
      const t = [.16, .22, .29, .43, .48, .61, .67, .77, .83, .89][i] + (alea() - .5) * .024;
      const p = principale(t);
      const cote = i % 2 ? -1 : 1;
      const ouverture = phase + i * 2.39996323 + (alea() - .5) * .7;
      const d = [longueur * (.14 + .11 * alea()) * (1 - .55 * t),
        longueur * (.025 + .074 * Math.sin(ouverture)),
        longueur * (.12 + .07 * alea()) * Math.cos(ouverture) * (1 - .42 * t)];
      const chute = longueur * (.06 + .055 * alea());
      const secondaire = s => somme(p, [d[0] * s, d[1] * Math.sin(s * PI * .8) - chute * s * s,
        d[2] * s + longueur * .012 * Math.sin(s * PI) * Math.sin(phase + i)]);
      const r = rayon(t) * (.44 + .09 * alea());
      tube(bois, secondaire, s => r * (1 - .88 * s), niveau ? 2 : 5, niveau ? 3 : 5, phase + i);
      const erable = i % 3 === 1;
      for (let j = 0; j < 4; j++) porter(secondaire, [.57, .79, .90, 1][j], erable, j !== 1);
      for (let j = 0; j < 2; j++) {
        const s = .44 + .29 * j, a = secondaire(s), sens = j ? cote : -cote;
        const d2 = [longueur * (.045 + .035 * alea()), longueur * (.008 + .022 * alea()),
          longueur * sens * (.045 + .035 * alea())];
        const fine = q => somme(a, [d2[0] * q, d2[1] * q - longueur * .028 * q * q, d2[2] * q]);
        if (!niveau) tube(bois, fine, q => r * .27 * (1 - .82 * q), 3, 3, phase + i + j);
        porter(fine, .57, erable, false);
        porter(fine, 1, erable, false);
      }
    }
    for (let j = 0; j < 6; j++) porter(principale, .84 + j * .032, j % 3 === 1, j === 0 || j === 5);
    return pieces;
  } };
})(globalThis.BITUME = globalThis.BITUME || {});
