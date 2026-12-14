(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const borne = (x, min, max) => Math.max(min, Math.min(max, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;

  // Position normalisée sur le rail ; vitesse signée en longueurs de rail/s.
  // Les fonctions scalaires sont pures. Le rendu ne modifie que l'état fourni.
  function frequence(position) {
    return 200 + 1000 * borne(fini(position, 0), 0, 1);
  }
  function volume(vitesse) {
    return .22 * borne(Math.abs(fini(vitesse, 0)), 0, 1);
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Math.round(borne(fini(o.taux, 48000), 8000, 192000));
    const taille = Math.round(borne(fini(o.taille, 128), 1, 4096));
    return {
      taux, taille, gauche: new Float32Array(taille), droite: new Float32Array(taille),
      phase: 0, hz: 200, amplitude: 0, actif: false,
      reste: 0, gainArret: 0, dureeArret: Math.max(2, Math.round(taux * .0015)),
      // Constantes temporelles indépendantes du taux et de la taille du bloc.
      lissageHz: -Math.expm1(-1 / (taux * .003)),
      lissageGain: -Math.expm1(-1 / (taux * .004))
    };
  }
  // Extinction cosinus de 1,5 ms : pas de queue audible, ni saut de gain.
  // Elle se poursuit si le bloc est plus court que l'extinction.
  function arreter(etat) {
    if (!etat.actif) {
      etat.gauche.fill(0);
      etat.droite.fill(0);
      return etat;
    }
    if (etat.reste === 0) {
      etat.reste = etat.dureeArret;
      etat.gainArret = etat.amplitude;
    }
    let phase = etat.phase, reste = etat.reste, gain = etat.amplitude;
    const gauche = etat.gauche, droite = etat.droite;
    for (let i = 0; i < etat.taille; i++) {
      let valeur = 0;
      if (reste > 0) {
        gain = etat.gainArret * .5 * (1 - Math.cos(Math.PI * (reste - 1) / (etat.dureeArret - 1)));
        valeur = gain === 0 ? 0 : gain * Math.sin(TAU * phase);
        phase += etat.hz / etat.taux;
        if (phase >= 1) phase -= 1;
        reste--;
      }
      gauche[i] = valeur;
      droite[i] = valeur;
    }
    etat.reste = reste;
    etat.actif = reste > 0;
    etat.phase = reste > 0 ? phase : 0;
    etat.amplitude = reste > 0 ? gain : 0;
    return etat;
  }
  // Appel par bloc audio, sans allocation ; le même état est renvoyé.
  // Vitesse nulle ou actif=false : extinction immédiate à l'échelle perceptive.
  function rendre(etat, position, vitesse, actif = true) {
    const cibleGain = volume(vitesse);
    if (!actif || cibleGain === 0) return arreter(etat);
    const cibleHz = frequence(position);
    let phase = etat.phase, hz = etat.hz, gain = etat.amplitude;
    if (!etat.actif) hz = cibleHz;
    etat.reste = 0;
    const gauche = etat.gauche, droite = etat.droite;
    for (let i = 0; i < etat.taille; i++) {
      hz += (cibleHz - hz) * etat.lissageHz;
      gain += (cibleGain - gain) * etat.lissageGain;
      // Sinusoïde sans harmoniques ni bruit, centrée, phase continue entre blocs.
      const valeur = gain * Math.sin(TAU * phase);
      gauche[i] = valeur;
      droite[i] = valeur;
      phase += hz / etat.taux;
      if (phase >= 1) phase -= 1;
    }
    etat.phase = phase;
    etat.hz = hz;
    etat.amplitude = gain;
    etat.actif = true;
    return etat;
  }

  B.poste['son-glisse'] = { creer, frequence, volume, rendre, arreter };
})(globalThis.BITUME = globalThis.BITUME || {});
