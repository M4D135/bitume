(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const borne = (v, min, max) => Math.min(max, Math.max(min, v));
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return 2 * ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 1;
    };
  }
  function doux(x) {
    x = borne(x, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Number.isFinite(o.taux) ? Math.round(borne(o.taux, 8000, 192000)) : 48000;
    const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : 1;
    const n = Math.round(taux * .100);
    const gauche = new Float32Array(n), droite = new Float32Array(n);
    if (force === 0) return { gauche, droite };
    const variante = entier(o.variante, 0);
    const rng = alea(entier(o.graine, 45) ^ Math.imul(variante, 0x9e3779b1));
    const metal = .95 + .05 * rng();
    const phase = .2 * rng();
    const brillant = .85 + .15 * rng();
    // Contact mécanique de 20 ms : bruit filtré et modes courts. Le ressort
    // et la lame vibrent à 1200 Hz, avec partiels amortis et une queue de 80 ms.
    const a = 1 - Math.exp(-TAU * 900 / taux);
    const b = 1 - Math.exp(-TAU * Math.min(5200, .32 * taux) / taux);
    let lent = 0, rapide = 0, sommeG = 0, sommeD = 0, poids = 0;
    const fin = (n - 1) / taux;
    const h3 = 3600 < .44 * taux ? 1 : 0;
    const h4 = 4800 < .44 * taux ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const t = i / taux;
      const w = doux(t / .00030) * doux((fin - t) / .012);
      const brut = rng();
      lent += a * (brut - lent);
      rapide += b * (brut - rapide);
      const choc = Math.exp(-t / .0048) * doux((.020 - t) / .005);
      const fond = .22 * Math.sin(TAU * 590 * t) * Math.exp(-t / .007);
      const impact = choc * (.83 * (rapide - lent) + .34 * Math.sin(TAU * 1760 * t + phase) + fond);
      const lame = .37 * metal * Math.sin(TAU * 1200 * t) * Math.exp(-t / .026);
      const partiel = .17 * brillant * Math.sin(TAU * 2400 * t + phase) * Math.exp(-t / .014);
      const aigu = h3 ? .10 * Math.sin(TAU * 3600 * t - phase) * Math.exp(-t / .008) : 0;
      const eclat = h4 ? .07 * Math.sin(TAU * 4800 * t + .4) * Math.exp(-t / .0045) : 0;
      const centre = impact + lame + partiel + aigu + eclat;
      // Stéréo étroite : le corps reste centré, seul le contact s’élargit.
      const cote = .11 * choc * (rapide - lent) + .09 * aigu - .06 * partiel;
      gauche[i] = w * (centre + cote);
      droite[i] = w * (centre - cote);
      sommeG += gauche[i]; sommeD += droite[i]; poids += w * Math.exp(-t / .018);
    }
    // Retrait de la composante continue par une correction amortie et fondue aux extrémités.
    const dcG = sommeG / poids, dcD = sommeD / poids;
    let crete = 0;
    for (let i = 0; i < n; i++) {
      const t = i / taux;
      const w = doux(t / .00030) * doux((fin - t) / .012);
      const correction = w * Math.exp(-t / .018);
      gauche[i] -= dcG * correction; droite[i] -= dcD * correction;
      crete = Math.max(crete, Math.abs(gauche[i]), Math.abs(droite[i]));
    }
    const gain = .72 * force / Math.max(crete, 1e-12);
    for (let i = 0; i < n; i++) {
      gauche[i] *= gain; droite[i] *= gain;
    }
    return { gauche, droite };
  }

  B.poste['son-toggle-on'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
