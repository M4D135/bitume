// Sonde de profilage GPU : un seul point decide de l'API du moteur.
// 'profile'     : le moteur WebGPU expose rendu.profile()
// 'setProfiling': FERRO prevoit rendu.setProfiling(bool)
// 'aucun'       : aucune API de profilage, on n'appelle rien
(function (B) {
  'use strict';
  const sonde = { mode: 'aucun', actif: false, rendu: null, appels: 0 };

  function detecter(rendu) {
    if (sonde.rendu !== rendu) {
      sonde.rendu = rendu || null;
      sonde.mode = 'aucun';
      sonde.actif = false;
    }
    if (sonde.mode === 'aucun') {
      if (rendu && typeof rendu.profile === 'function') { sonde.mode = 'profile'; }
      else if (rendu && typeof rendu.setProfiling === 'function') { sonde.mode = 'setProfiling'; }
    }
    return sonde.mode;
  }

  function demarrer(rendu) {
    const m = detecter(rendu);
    if (m === 'profile') { rendu.profile(); sonde.appels += 1; sonde.actif = true; }
    else if (m === 'setProfiling' && !sonde.actif) { rendu.setProfiling(true); sonde.appels += 1; sonde.actif = true; }
    return sonde.actif;
  }

  function arreter() {
    if (sonde.mode === 'setProfiling' && sonde.actif && sonde.rendu) {
      sonde.rendu.setProfiling(false);
      sonde.appels += 1;
    }
    sonde.actif = false;
    return sonde.actif;
  }

  function reinitialiser() { sonde.mode = 'aucun'; sonde.actif = false; sonde.rendu = null; sonde.appels = 0; }
  function mode() { return sonde.mode; }

  B.probeGpu = { sonde: sonde, detecter: detecter, demarrer: demarrer, arreter: arreter, reinitialiser: reinitialiser, mode: mode };
})(globalThis.BITUME = globalThis.BITUME || {});
