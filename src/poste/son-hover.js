(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const sin = Math.sin, fround = Math.fround, PI = Math.PI;

  // Retour discret de survol : porteuse unique de 5 kHz, 20 ms.
  // Enveloppe de Hann, symétrie impaire et crête calibrée : ni clic ni DC.
  // Le son est centré et invariant en graine/variante, faute de variantes prescrites.
  B.poste['son-hover'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux > 0
        ? Math.max(1, Math.min(384000, Math.round(o.taux))) : 48000;
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : 1;
      const n = Math.round(taux * .02);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      // Impossible de restituer 5 kHz à Nyquist ou en dessous : silence, pas d'alias.
      if (taux <= 10000 || force === 0) return { gauche, droite };
      const centre = (n - 1) / 2;
      const omega = 2 * PI * 5000 / taux;
      const demi = Math.floor(n / 2);
      let crete = 0;
      for (let i = 1; i < demi; i++) {
        const fenetre = sin(PI * i / (n - 1));
        const v = sin(omega * (i - centre)) * fenetre * fenetre;
        gauche[i] = v;
        const amplitude = gauche[i] < 0 ? -gauche[i] : gauche[i];
        if (amplitude > crete) crete = amplitude;
      }
      if (crete > 0) {
        const gain = .2 * force / crete;
        for (let i = 1; i < demi; i++) {
          const v = fround(gauche[i] * gain);
          gauche[i] = v;
          gauche[n - 1 - i] = -v;
        }
      }
      droite.set(gauche);
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
