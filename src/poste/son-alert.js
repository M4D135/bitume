(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Une période de deux secondes, à boucler par le lecteur tant que l'alerte
  // est active. Trois bips identiques : 80 ms, séparés par 40 ms de silence.
  // Signature fixe : ni graine ni variante ne modifient la fréquence d'alerte.
  B.poste['son-alert'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 8000 && o.taux <= 192000
        ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? Math.max(0, Math.min(1, o.force)) : .8;
      const gauche = new Float32Array(taux * 2);
      if (force > 0) {
        const n = Math.round(taux * .08);
        const milieu = (n - 1) * .5;
        const omega = 2 * Math.PI * 3000 / taux;
        const rampe = Math.round(taux * .004);
        // Enveloppe cosinus relevé, attaque et extinction de 4 ms incluses
        // dans les 80 ms. Paires opposées : somme exactement nulle même
        // si la durée est arrondie à un nombre impair d'échantillons.
        for (let i = 1; i < milieu; i++) {
          const env = i < rampe ? .5 - .5 * Math.cos(Math.PI * i / rampe) : 1;
          const x = .72 * force * env * Math.sin(omega * (i - milieu));
          gauche[i] = x;
          gauche[n - 1 - i] = -x;
        }
        const bip = gauche.subarray(0, n);
        gauche.set(bip, Math.round(taux * .12));
        gauche.set(bip, Math.round(taux * .24));
      }
      // Signal centré, canaux indépendants ; le silence final ferme la boucle.
      return { gauche, droite: gauche.slice() };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
