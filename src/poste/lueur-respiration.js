(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const borne = (x, min, max) => Math.min(max, Math.max(min, x));
  // RGB linéaire : une arête chaude et un halo plus saturé, sans gamma incorporé.
  const couleurBord = Object.freeze([1, .72, .31]);
  const couleurHalo = Object.freeze([1, .29, .022]);
  const gainBord = 2.4, gainHalo = .30;

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const periode = borne(fini(o.periode, 4), 2, 6);
    const amplitude = borne(fini(o.amplitude, .25), 0, 1);
    // Phase exprimée en tours : .25 = un quart de période d'avance.
    const phase = ((fini(o.phase, 0) % 1) + 1) % 1;
    const largeurBord = .00065;
    const rayonHalo = .010;

    // Temps absolu de simulation en secondes ; aucun état d'une image à l'autre.
    // Amplitude = profondeur de modulation : 0 fixe, 1 jusqu'à extinction.
    function intensite(temps) {
      const angle = TAU * ((fini(temps, 0) % periode) / periode + phase);
      return 1 - amplitude * (.5 - .5 * Math.cos(angle));
    }

    // Distance signée au contour en mètres. L'arête et le halo sont symétriques.
    function profilBord(distance = 0) {
      if (!Number.isFinite(distance)) return 0;
      const x = Math.abs(distance) / largeurBord;
      return Math.exp(-.5 * x * x);
    }

    function profilHalo(distance = 0) {
      if (!Number.isFinite(distance)) return 0;
      const x = Math.abs(distance) / rayonHalo;
      return .75 * Math.exp(-8 * x * x) + .25 * Math.exp(-1.3 * x * x);
    }

    function bord(temps, distance) {
      return intensite(temps) * gainBord * profilBord(distance);
    }

    function halo(temps, distance) {
      return intensite(temps) * gainHalo * profilHalo(distance);
    }

    // Radiance additionnelle RGB linéaire, canal scalaire (0,1,2).
    // Le moteur applique ensuite son exposition et son tone mapping HDR.
    function evaluer(temps, distance, canal = 0) {
      if (canal !== 0 && canal !== 1 && canal !== 2) return 0;
      return intensite(temps) * (gainBord * profilBord(distance) * couleurBord[canal]
        + gainHalo * profilHalo(distance) * couleurHalo[canal]);
    }

    // Fonctions pures : pas de tableau, objet, fermeture ou état créé par appel.
    return Object.freeze({ periode, amplitude, phase, largeurBord, rayonHalo,
      couleurBord, couleurHalo, intensite, profilBord, profilHalo, bord, halo, evaluer });
  }

  B.poste['lueur-respiration'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
