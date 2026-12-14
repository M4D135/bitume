(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2;
  const TIERCE = Math.pow(2, -3 / 12);
  const lisser = x => x >= 1 ? 1 : x <= 0 ? 0 : x * x * (3 - 2 * x);

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 46;
  }

  B.poste['son-refus'] = {
    // Deux notes de 100 ms, tierce mineure descendante, centrées en stéréo.
    // Variante 0 (392 Hz), 1 (349.23 Hz), 2 (440 Hz) ; force dans [0,1].
    // Taux entier 8–192 kHz, défaut 48 kHz ; repli pour les entrées invalides.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? Math.max(0, Math.min(1, o.force)) : 1;
      const frequence = o.variante === 1 ? 349.228231433 : o.variante === 2 ? 440 : 392;
      const n = Math.round(taux * .2), milieu = Math.round(n / 2);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      let h = graineEntiere(o.graine);
      h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
      h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
      const nuance = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      // Carré adouci : seulement les harmoniques impaires 1, 3, 5, 7.
      // La plus haute est sous Nyquist, même à 8 kHz.
      const h3 = .18 + .02 * nuance, h5 = .05 + .01 * nuance, h7 = .018;
      const c1 = 1 + 3 * h3 + 5 * h5 + 7 * h7;
      const c3 = -4 * h3 - 20 * h5 - 56 * h7;
      const c5 = 16 * h5 + 112 * h7, c7 = -64 * h7;
      const attenuation = Math.exp(-1 / (.028 * taux));
      for (let note = 0; note < 2; note++) {
        const debut = note ? milieu : 0, fin = note ? n : milieu;
        const longueur = fin - debut, pas = TAU * frequence * (note ? TIERCE : 1) / taux;
        const gain = .57 * force * (note ? .84 : 1);
        let decroissance = 1, somme = 0, poids = 0;
        for (let j = 0; j < longueur; j++) {
          const env = lisser(j / (.005 * taux)) * lisser((longueur - 1 - j) / (.016 * taux)) * decroissance;
          const s = Math.sin(pas * j), q = s * s;
          const carre = s * (c1 + q * (c3 + q * (c5 + q * c7)));
          const i = debut + j;
          gauche[i] = gain * env * carre;
          droite[i] = env; // stockage temporaire de l'enveloppe, réutilisé ensuite
          somme += gauche[i];
          poids += droite[i];
          decroissance *= attenuation;
        }
        // Annulation du continu par note, sans offset aux extrémités ni clic.
        const correction = somme / poids;
        for (let i = debut; i < fin; i++) {
          gauche[i] -= correction * droite[i];
          droite[i] = gauche[i];
        }
        gauche[debut] = droite[debut] = gauche[fin - 1] = droite[fin - 1] = 0;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
