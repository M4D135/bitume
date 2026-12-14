(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE = 12, TAU = 2 * Math.PI;
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 17;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }

  // Bruit cyclique interpolé : les noeuds et les tangentes se referment.
  // La différence circulaire des noeuds concentre l'énergie dans une octave.
  function noeuds(k, r, difference) {
    const a = new Float32Array(k + 3);
    for (let j = 0; j < k; j++) a[j + 1] = r();
    if (difference) {
      let p = a[k];
      for (let j = 1; j <= k; j++) {
        const v = a[j]; a[j] = (v - p) * .7071067811865476; p = v;
      }
    }
    a[0] = a[k]; a[k + 1] = a[1]; a[k + 2] = a[2];
    return a;
  }

  // Catmull-Rom. Une seule division par segment, pas de filtre à réchauffer.
  function bande(milieu, cote, k, r, gain, largeur, difference) {
    const n = milieu.length, a = noeuds(k, r, difference), b = noeuds(k, r, difference);
    const pas = k / n;
    for (let j = 0, i = 0; j < k; j++) {
      const p = a[j + 1], q = .5 * (a[j + 2] - a[j]),
        u = 3 * (a[j + 2] - p) - 2 * q - .5 * (a[j + 3] - p),
        v = q + .5 * (a[j + 3] - p) - 2 * (a[j + 2] - p);
      const P = b[j + 1], Q = .5 * (b[j + 2] - b[j]),
        U = 3 * (b[j + 2] - P) - 2 * Q - .5 * (b[j + 3] - P),
        V = Q + .5 * (b[j + 3] - P) - 2 * (b[j + 2] - P);
      const fin = Math.min(n, Math.ceil((j + 1) / pas));
      let t = i * pas - j;
      for (; i < fin; i++, t += pas) {
        milieu[i] += gain * (p + t * (q + t * (u + t * v)));
        cote[i] += gain * largeur * (P + t * (Q + t * (U + t * V)));
      }
    }
  }

  // Sifflement turbulent, et non une note : deux enveloppes aléatoires en
  // quadrature modulent un porteur dont le nombre de cycles est entier.
  function sifflement(milieu, cote, k, cycles, r, gain, force, rafale) {
    const n = milieu.length, a = noeuds(k, r, false), b = noeuds(k, r, false);
    const pas = k / n, p1 = r() * Math.PI, p2 = r() * Math.PI;
    // Une dérive de fréquence lente, périodique sur les 12 secondes.
    const phase = i => {
      const x = TAU * i / n;
      return cycles * x + TAU * force * (30 * Math.sin(2 * x + p1) + 8 * Math.sin(5 * x + p2));
    };
    for (let j = 0, i = 0; j < k; j++) {
      const p = a[j + 1], q = .5 * (a[j + 2] - a[j]),
        u = 3 * (a[j + 2] - p) - 2 * q - .5 * (a[j + 3] - p),
        v = q + .5 * (a[j + 3] - p) - 2 * (a[j + 2] - p);
      const P = b[j + 1], Q = .5 * (b[j + 2] - b[j]),
        U = 3 * (b[j + 2] - P) - 2 * Q - .5 * (b[j + 3] - P),
        V = Q + .5 * (b[j + 3] - P) - 2 * (b[j + 2] - P);
      const fin = Math.min(n, Math.ceil((j + 1) / pas));
      if (fin <= i) continue;
      const debut = phase(i), w = (phase(fin) - debut) / (fin - i);
      const cw = Math.cos(w), sw = Math.sin(w);
      let t = i * pas - j, c = Math.cos(debut), s = Math.sin(debut);
      for (; i < fin; i++, t += pas) {
        const x = p + t * (q + t * (u + t * v));
        const y = P + t * (Q + t * (U + t * V));
        const g = gain * (.25 + 1.15 * rafale[i]);
        milieu[i] += g * (x * c + y * s);
        cote[i] += .28 * g * (x * s - y * c);
        const suivant = c * cw - s * sw;
        s = s * cw + c * sw; c = suivant;
      }
    }
  }

  B.poste['son-vent'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borner(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .5;
      const n = DUREE * taux, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const graine = graineEntiere(o.graine) ^ Math.imul(graineEntiere(o.variante), 0x9e3779b1);
      const tirage = i => alea(graine ^ Math.imul(i, 0x85ebca6b));
      // gauche/droite servent d'abord de champs milieu/côté.
      const k = hz => Math.max(4, Math.min(Math.floor(n / 3), Math.round(DUREE * hz)));
      const bandes = [
        [45, .11, .08], [100, .23, .13], [190, .30, .20],
        [430, .23, .28], [960, .15 + .09 * force, .43],
        [2200, .085 + .12 * force, .55], [5400, .06 + .12 * force, .68],
        [11000, .025 + .07 * force, .74]
      ];
      for (const [hz, gain, largeur] of bandes) {
        if (hz < taux * .44) bande(gauche, droite, k(hz), tirage(hz), gain, largeur, true);
      }
      // Rafales lentes, irrégulières et cycliques, indépendantes du taux/force.
      const g = noeuds(7, tirage(3), false), h = noeuds(13, tirage(4), false);
      const rafale = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i * 7 / n, a = x | 0, t = x - a;
        const y = i * 13 / n, b = y | 0, s = y - b;
        const lent = g[a + 1] + (g[a + 2] - g[a + 1]) * t * t * (3 - 2 * t);
        const rapide = h[b + 1] + (h[b + 2] - h[b + 1]) * s * s * (3 - 2 * s);
        rafale[i] = .65 + .22 * lent + .13 * rapide;
      }
      sifflement(gauche, droite, k(130 + 110 * force), Math.round(DUREE * (270 + 570 * force)), tirage(1), .15 * force, force, rafale);
      sifflement(gauche, droite, k(230 + 160 * force), Math.round(DUREE * (630 + 950 * force)), tirage(2), .085 * force, force, rafale);
      let sommeG = 0, sommeD = 0;
      for (let i = 0; i < n; i++) {
        const milieu = gauche[i] * rafale[i], cote = droite[i] * rafale[i];
        gauche[i] = milieu + cote; droite[i] = milieu - cote;
        sommeG += gauche[i]; sommeD += droite[i];
      }
      const dcG = sommeG / n, dcD = sommeD / n;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        const a = Math.abs(gauche[i] - dcG), b = Math.abs(droite[i] - dcD);
        if (a > pic) pic = a;
        if (b > pic) pic = b;
      }
      // Gain lié à la force, plafonnement commun sans écrêtage ni pompage.
      const amplitude = Math.min(.84 / (pic || 1), 1.15 * force ** 1.18);
      for (let i = 0; i < n; i++) {
        gauche[i] = (gauche[i] - dcG) * amplitude;
        droite[i] = (droite[i] - dcD) * amplitude;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
