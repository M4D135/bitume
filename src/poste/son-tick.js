(function(B){'use strict';B.poste=B.poste||{};
  // Tick de comptage : un seul oscillateur à 4 kHz, sans bruit ni réverbération.
  // 15 ms (arrondis à l'échantillon), attaque <= 1/4 de période, fin à zéro.
  // Le choix de phase annule la somme discrète sans ajouter un second signal.
  const FREQUENCE = 4000, DUREE = .015, CRETE = .22;
  const smooth = x => x * x * (3 - 2 * x);

  B.poste['son-tick'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isInteger(o.taux) && o.taux > 0 && o.taux <= 384000 ? o.taux : 48000;
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : 1;
      const n = Math.max(1, Math.round(taux * DUREE));
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      // À Nyquist ou en dessous, impossible de rendre ce ton sans repliement.
      // Silence plutôt qu'un tick de mauvaise hauteur. Graine/variante ignorées
      // volontairement pour garder un comptage identique d'un pas à l'autre.
      if (force === 0 || taux <= FREQUENCE * 2) return { gauche, droite };
      const omega = 2 * Math.PI * FREQUENCE / taux;
      const attaque = 4 * FREQUENCE / taux, fin = 1 / (.003 * taux);
      const attenuation = Math.exp(-1 / (.0026 * taux));
      const sinPas = Math.sin(omega), cosPas = Math.cos(omega);
      let sin = sinPas, cos = cosPas;
      let enveloppe = 1, sommeSin = 0, sommeCos = 0;
      // Utilise temporairement les deux sorties pour les quadratures, sans
      // allocation intermédiaire. Les deux extrémités restent exactement nulles.
      for (let i = 1; i < n - 1; i++) {
        enveloppe *= attenuation;
        const u = i * attaque, v = (n - 1 - i) * fin;
        const gain = enveloppe * (u < 1 ? smooth(u) : 1) * (v < 1 ? smooth(v) : 1);
        gauche[i] = gain * sin;
        droite[i] = gain * cos;
        const suivant = sin * cosPas + cos * sinPas;
        cos = cos * cosPas - sin * sinPas;
        sin = suivant;
        sommeSin += gauche[i];
        sommeCos += droite[i];
      }
      // Pour sin(wt + phase), la moyenne est proportionnelle à
      // sommeSin*cos(phase) + sommeCos*sin(phase). Choix orthogonal exact.
      const norme = Math.hypot(sommeSin, sommeCos);
      const a = norme > 1e-12 ? sommeCos / norme : 1;
      const b = norme > 1e-12 ? -sommeSin / norme : 0;
      let pic = 0;
      for (let i = 1; i < n - 1; i++) {
        gauche[i] = a * gauche[i] + b * droite[i];
        const amplitude = gauche[i] < 0 ? -gauche[i] : gauche[i];
        if (amplitude > pic) pic = amplitude;
      }
      if (pic <= 1e-12) {
        gauche.fill(0);
        droite.fill(0);
        return { gauche, droite };
      }
      const volume = CRETE * force / pic;
      // Double mono : aucun déplacement stéréo pour les ticks successifs.
      for (let i = 1; i < n - 1; i++) droite[i] = gauche[i] = gauche[i] * volume;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
