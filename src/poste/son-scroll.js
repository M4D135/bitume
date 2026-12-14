(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const sin = Math.sin, abs = Math.abs;
  const borner = (x, min, max) => Math.min(max, Math.max(min, x));
  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  B.poste['son-scroll'] = {
    // Force = vitesse normalisée (le signe indique seulement le sens).
    // Variante numérique = nombre de crans (1 à 64), six par défaut.
    // Le dernier échantillon du dernier cran termine le tampon, sans réverbération.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borner(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borner(Math.abs(o.force), 0, 1) : .65;
      const nombre = Number.isFinite(o.variante) ? borner(Math.round(o.variante), 1, 64) : 6;
      const duree = Math.round(taux * .005);
      const taille = Math.round((nombre - 1) * taux * .030) + duree;
      const gauche = new Float32Array(taille), droite = new Float32Array(taille);
      if (force === 0) return { gauche, droite };
      const r = alea(graineEntiere(o.graine));
      const cran = new Float64Array(duree);
      for (let k = 0; k < nombre; k++) {
        const debut = Math.round(k * taux * .030);
        const f = Math.min(2300 * (.96 + .08 * r()), taux * .26);
        const f2 = Math.min(4100 * (.96 + .08 * r()), taux * .42);
        const phase = TAU * r(), phase2 = TAU * r();
        const volume = .22 * force * (.94 + .06 * r());
        const pan = .035 * (2 * r() - 1);
        const gainG = 1 - Math.max(0, pan), gainD = 1 + Math.min(0, pan);
        const w = TAU * f / taux, w2 = TAU * f2 / taux;
        let precedent = 0, crete = 0;
        for (let i = 1; i < duree - 1; i++) {
          const u = i / (duree - 2), reste = 1 - u, r2 = reste * reste;
          const a = u < .11 ? u / .11 : 1;
          const enveloppe = a * a * (3 - 2 * a) * r2 * reste;
          const porteur = i === duree - 2 ? 0 : enveloppe * (sin(w * i + phase)
            + .35 * r2 * r2 * sin(w2 * i + phase2));
          // Différence finie d'un signal fermé à zéro : somme nulle par cran.
          const x = porteur - precedent;
          precedent = porteur;
          cran[i] = x;
          const amplitude = abs(x);
          if (amplitude > crete) crete = amplitude;
        }
        const gain = crete > 0 ? volume / crete : 0;
        for (let i = 1; i < duree - 1; i++) {
          const x = cran[i] * gain;
          gauche[debut + i] = x * gainG;
          droite[debut + i] = x * gainD;
        }
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
