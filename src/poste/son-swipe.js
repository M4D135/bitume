(function (B) {
  'use strict';
  B.poste = B.poste || {};

  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  function doux(t) { return t * t * (3 - 2 * t); }

  B.poste['son-swipe'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.min(192000, Math.max(8000, Math.round(o.taux))) : 48000;
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : 1;
      const n = Math.round(.24 * taux), sec = Math.round(.18 * taux);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const r = alea(entier(o.graine, 46) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1));
      const a = new Float32Array(sec), b = new Float32Array(sec);
      let s1 = 0, s2 = 0, d1 = 0, d2 = 0;
      const k = .82, pas = 16, exp = Math.exp, log10 = Math.LN10;
      let g = 0, dg = 0;
      // Filtre à variables d'état (intégrateurs trapézoïdaux), balayage logarithmique.
      for (let i = 0; i < sec; i++) {
        const t = i / (sec - 1);
        if (i % pas === 0) {
          g = Math.tan(Math.PI * 300 * exp(log10 * t) / taux);
          dg = (Math.tan(Math.PI * 300 * exp(log10 * Math.min(1, (i + pas) / (sec - 1))) / taux) - g) / pas;
        }
        const c = 1 / (1 + g * (g + k));
        const bruit = r(), lateral = r() * (.14 + .23 * t);
        const v1 = c * (s1 + g * (bruit - s2)), v2 = s2 + g * v1;
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
        const w1 = c * (d1 + g * (lateral - d2)), w2 = d2 + g * w1;
        d1 = 2 * w1 - d1; d2 = 2 * w2 - d2;
        const enveloppe = doux(Math.min(1, i / (.016 * taux))) * doux(Math.min(1, (sec - 1 - i) / (.021 * taux)));
        const gain = enveloppe * (.72 + .28 * t) / Math.sqrt(1 + 3.5 * t);
        a[i] = gain * (v1 + w1); b[i] = gain * (v1 - w1);
        g += dg;
      }
      const retards = [.007, .013, .019, .026, .033, .041, .050, .060].map(t => Math.round(t * taux));
      const niveaux = [.14, -.11, .13, .11, -.09, .075, -.055, .04];
      const amorti = 1 - exp(-2 * Math.PI * 4200 / taux);
      let humideL = 0, humideD = 0;
      for (let i = 0; i < n; i++) {
        let l = 0, d = 0;
        for (let j = 0; j < retards.length; j++) {
          const p = i - retards[j];
          if (p < 0 || p >= sec) continue;
          l += niveaux[j] * (j & 1 ? b[p] : a[p]);
          d += niveaux[j] * (j & 1 ? a[p] : b[p]) * (j % 3 === 0 ? .8 : 1.1);
        }
        const fin = doux(Math.min(1, (n - 1 - i) / (.012 * taux)));
        humideL += amorti * (l - humideL); humideD += amorti * (d - humideD);
        gauche[i] = ((i < sec ? a[i] : 0) + humideL) * fin;
        droite[i] = ((i < sec ? b[i] : 0) + humideD) * fin;
      }
      // Retrait de la composante continue dans le souffle seul : la queue
      // ne reçoit aucun signal correctif et les deux extrémités restent nulles.
      let sommeL = 0, sommeD = 0, poids = 0;
      for (let i = 0; i < n; i++) {
        const t = Math.min(1, i / (sec - 1)), u = t * (1 - t), w = u * u;
        poids += w; sommeL += gauche[i]; sommeD += droite[i];
      }
      const dcL = sommeL / poids, dcD = sommeD / poids;
      let crete = 0;
      for (let i = 0; i < n; i++) {
        const t = Math.min(1, i / (sec - 1)), u = t * (1 - t), w = u * u;
        const l = gauche[i] - dcL * w, d = droite[i] - dcD * w;
        gauche[i] = l; droite[i] = d;
        crete = Math.max(crete, Math.abs(l), Math.abs(d));
      }
      const gain = crete > 0 ? .66 * force / crete : 0;
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
