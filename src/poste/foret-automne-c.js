(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = x => x * x * (3 - 2 * x);
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 538;
  }
  function hash(x) {
    x = Math.imul(x ^ x >>> 16, 0x7feb352d);
    x = Math.imul(x ^ x >>> 15, 0x846ca68b);
    return (x ^ x >>> 16) >>> 0;
  }
  const bruit = (i, cle) => hash(i ^ cle) / 2147483648 - 1;
  const coef = (hz, fs) => 1 - Math.exp(-TAU * Math.min(hz, fs * .43) / fs);
  function courbe(cle, n) {
    return Float64Array.from({ length: n }, (_, i) => (1 + bruit(i, cle)) * .5);
  }
  function lire(a, u) {
    const p = u * a.length, j = Math.floor(p), f = smooth(p - j);
    const k = j % a.length;
    return a[k] + (a[(k + 1) % a.length] - a[k]) * f;
  }
  // Deux plans de feuilles (canopée et litière) et une masse d'air commune.
  // Le bruit est adressé circulairement, y compris le préchauffage des filtres.
  function sousBois(gauche, droite, fs, cle, force) {
    const N = gauche.length, a = coef(55, fs), b = coef(420, fs), c = coef(1600, fs), d = coef(5700, fs);
    const e = coef(310, fs), f = coef(2300, fs), h = coef(8700, fs);
    const vent = courbe(cle ^ 0x47c59d, 7), rafale = courbe(cle ^ 0x46fead, 19);
    const feuillesG = courbe(cle ^ 0x17a1b7, 91), feuillesD = courbe(cle ^ 0x78a9c5, 107);
    const frissons = courbe(cle ^ 0x5ca7ed, 41);
    const froisG = courbe(cle ^ 0x3c9b73, 263), froisD = courbe(cle ^ 0x2d0b38, 293);
    const k0 = hash(cle ^ 0x1afbb7), k1 = hash(cle ^ 0x428c95), k2 = hash(cle ^ 0xb1930a);
    let p0 = 0, p1 = 0, p2 = 0, p3 = 0, g0 = 0, g1 = 0, g2 = 0, d0 = 0, d1 = 0, d2 = 0;
    for (let j = -Math.ceil(.23 * fs); j < N; j++) {
      const i = j < 0 ? N + j : j, u = i / N;
      const w = bruit(i, k0), l = bruit(i, k1), r = bruit(i, k2);
      p0 += a * (w - p0); p1 += b * (w - p1); p2 += c * (w - p2); p3 += d * (w - p3);
      g0 += e * (l - g0); g1 += f * (l - g1); g2 += h * (l - g2);
      d0 += e * (r - d0); d1 += f * (r - d1); d2 += h * (r - d2);
      if (j < 0) continue;
      const souffle = .25 + .75 * lire(vent, u), raf = lire(rafale, u), fre = lire(frissons, u);
      const amplitude = (.18 + .82 * souffle * souffle) * (.52 + .48 * raf) * (.44 + .56 * force);
      const air = amplitude * (.21 * p0 + .17 * (p1 - p0) + .090 * (p2 - p1) + .035 * (p3 - p2));
      const gg = lire(feuillesG, u), dd = lire(feuillesD, u);
      const ag = amplitude * (.22 + .78 * gg * gg) * (.36 + .64 * fre);
      const ad = amplitude * (.22 + .78 * dd * dd) * (.36 + .64 * fre);
      const kg = lire(froisG, u), kd = lire(froisD, u);
      const lg = ag * (.37 * (g1 - g0) + (.17 + .53 * kg * kg) * (g2 - g1));
      const ld = ad * (.37 * (d1 - d0) + (.17 + .53 * kd * kd) * (d2 - d1));
      gauche[i] = air + lg + .16 * ld;
      droite[i] = air + ld + .16 * lg;
    }
  }
  // Le bois se fend en deux impulsions irrégulières : claquement bref, fibres,
  // puis résonance étouffée par la litière. Aucun signal importé.
  function branche(g, d, fs, cle, t, force) {
    const debut = Math.round(t * fs), a = coef(480, fs), b = coef(5100, fs), c = coef(10500, fs);
    const p = -.38 + .18 * bruit(7, cle), L = Math.sqrt((1 - p) * .5), R = Math.sqrt((1 + p) * .5);
    let f0 = 0, f1 = 0, f2 = 0;
    const phase = TAU * bruit(51, cle), A = .13 + .15 * force;
    for (let i = 0, n = Math.round(.23 * fs); i < n; i++) {
      const s = i / fs, w = bruit(i, cle);
      f0 += a * (w - f0); f1 += b * (w - f1); f2 += c * (w - f2);
      const attack = Math.min(1, s * 1900), q = Math.max(0, s - .023);
      const fissure = attack * Math.exp(-s * 105) + .59 * Math.min(1, q * 2400) * Math.exp(-q * 145);
      const corps = Math.sin(TAU * (186 * s - 110 * s * s) + phase) * Math.exp(-s * 33);
      const x = A * (fissure * (.78 * (f2 - f0) + .37 * (f1 - f0)) + .35 * attack * corps) * smooth(Math.min(1, (n - 1 - i) / (.025 * fs)));
      g[debut + i] += x * L; d[debut + i] += x * R;
    }
  }
  // Les deux oiseaux ne chantent pas au même endroit : phrases sifflées,
  // harmoniques faibles, inflexion et écho forestier discret, sans tonalité fixe.
  function oiseau(g, d, fs, cle, t, cote, notes, force) {
    let depart = t;
    const retard = Math.round((.041 + .013 * (1 + bruit(88, cle))) * fs);
    const l = Math.sqrt((1 - cote) * .5), r = Math.sqrt((1 + cote) * .5);
    for (let k = 0; k < notes.length; k++) {
      const [duree, freq, excursion, pause] = notes[k];
      const n = Math.round(duree * fs), debut = Math.round(depart * fs);
      let phase = bruit(k, cle) * TAU, lp = 0;
      const base = freq * (1 + .045 * bruit(k + 20, cle)), a = coef(3900, fs);
      const amp = (.027 + .013 * force) * (1 + .19 * bruit(k + 50, cle));
      for (let i = 0; i < n; i++) {
        const u = i / Math.max(1, n - 1), s = i / fs;
        const env = smooth(Math.min(1, u * 8)) * smooth(Math.min(1, (1 - u) * 4));
        const hz = clamp(base + excursion * (u - .44) + 115 * Math.sin(TAU * (5.8 * s + .25 * u * u)), 340, fs * .22);
        phase += TAU * hz / fs;
        const onde = Math.sin(phase) + .13 * Math.sin(2 * phase + .34) + .055 * Math.sin(3 * phase);
        lp += a * (onde - lp);
        const battement = .91 + .09 * Math.sin(TAU * (21 * s + .18 * k));
        const x = amp * env * battement * lp, j = debut + i;
        g[j] += x * l; d[j] += x * r;
        g[j + retard] += .15 * x * r; d[j + retard] += .15 * x * l;
      }
      depart += duree + pause;
    }
  }
  function finir(g, d) {
    let sg = 0, sd = 0, max = 0;
    for (let i = 0; i < g.length; i++) { sg += g[i]; sd += d[i]; }
    sg /= g.length; sd /= d.length;
    for (let i = 0; i < g.length; i++) max = Math.max(max, Math.abs(g[i] - sg), Math.abs(d[i] - sd));
    const gain = Math.min(1, .84 / (max || 1));
    for (let i = 0; i < g.length; i++) { g[i] = (g[i] - sg) * gain; d[i] = (d[i] - sd) * gain; }
  }
  B.poste['foret-automne-c'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const fs = Number.isFinite(o.taux) ? Math.round(clamp(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? clamp(o.force, 0, 1) : .55;
      const cle = hash(seed(o.graine) ^ hash(seed(o.variante === undefined ? 0 : o.variante)));
      const gauche = new Float32Array(fs * 10), droite = new Float32Array(fs * 10);
      sousBois(gauche, droite, fs, cle, force);
      branche(gauche, droite, fs, hash(cle ^ 0xe8410d), 5.1 + .46 * bruit(10, cle), force);
      oiseau(gauche, droite, fs, hash(cle ^ 0x889c43), 1.65 + .28 * bruit(4, cle), -.64,
        [[.16, 2510, -580, .13], [.22, 2310, 310, .095], [.125, 2760, -710, 0]], force);
      oiseau(gauche, droite, fs, hash(cle ^ 0x1af470), 7.63 + .28 * bruit(3, cle), .69,
        [[.23, 1840, 480, .11], [.18, 2180, -610, .17], [.25, 1910, -290, 0]], force);
      finir(gauche, droite);
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
