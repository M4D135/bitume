(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Deux sinusoïdes seules, sans bruit ni harmonique ajouté. Le signal est
  // centré et antisymétrique, même pour un nombre impair d'échantillons.
  function bip(canal, debut, n, taux, hz, gain, fondu) {
    const omega = 2 * Math.PI * hz / taux;
    const rampe = Math.max(1, Math.round(fondu * taux));
    const centre = (n - 1) / 2;
    for (let i = 1; i < Math.floor(n / 2); i++) {
      const env = i < rampe ? .5 - .5 * Math.cos(Math.PI * i / rampe) : 1;
      const v = gain * env * Math.sin(omega * (i - centre));
      canal[debut + i] = v;
      canal[debut + n - 1 - i] = -v;
    }
  }

  B.poste['son-compte'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? Math.max(0, Math.min(1, o.force)) : 1;
      const court = Math.round(.15 * taux), long = Math.round(.6 * taux);
      const gauche = new Float32Array(5 * taux + long);
      const droite = new Float32Array(gauche.length);
      if (force > 0) {
        // Même note et même phase pour les cinq battements à 1 Hz.
        bip(gauche, 0, court, taux, 600, .55 * force, .010);
        for (let b = 1; b < 5; b++) gauche.copyWithin(b * taux, 0, court);
        // Départ plus haut, plus long et légèrement plus présent.
        bip(gauche, 5 * taux, long, taux, 800, .70 * force, .025);
        droite.set(gauche);
      }
      // Double mono : repère central stable. Graine/variante n'altèrent pas
      // ce signal temporel de référence ; aucun état partagé entre appels.
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
