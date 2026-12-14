(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE_MS = 80;
  const AMPLITUDE_PX = 2;
  const OSCILLATIONS = 3;
  const TAU = 2 * Math.PI;

  function intensite(force) {
    return Number.isFinite(force) ? Math.min(1, Math.max(0, force)) : 1;
  }

  // Temps relatif au déclenchement, en ms ; déplacement horizontal local en px.
  // Valeur absolue (jamais un delta à accumuler). Aucun état ni allocation
  // pendant l'échantillonnage, même si des images sont sautées.
  function vibration(tempsMs, amplitude) {
    if (!Number.isFinite(tempsMs) || tempsMs <= 0 || tempsMs >= DUREE_MS || amplitude === 0) return 0;
    const t = tempsMs / DUREE_MS;
    // Attaque et extinction symétriques sur les quarts de période extérieurs.
    // Les six crêtes restent à ±2 px ; vitesse nulle aux deux extrémités.
    const bord = Math.min(1, t * 4 * OSCILLATIONS, (1 - t) * 4 * OSCILLATIONS);
    const enveloppe = bord * bord * (3 - 2 * bord);
    return amplitude * Math.sin(TAU * OSCILLATIONS * t) * enveloppe;
  }

  function decalage(tempsMs, force = 1) {
    return vibration(tempsMs, AMPLITUDE_PX * intensite(force));
  }

  function creer(options) {
    const amplitude = AMPLITUDE_PX * intensite(options && typeof options === 'object' ? options.force : undefined);
    // Le moteur applique le résultat à la position de repos de l'élément.
    return Object.freeze({
      dureeMs: DUREE_MS,
      amplitudePx: amplitude,
      oscillations: OSCILLATIONS,
      decalage(tempsMs) { return vibration(tempsMs, amplitude); }
    });
  }

  B.poste['haptic-visual'] = { creer, decalage, dureeMs: DUREE_MS, amplitudePx: AMPLITUDE_PX, oscillations: OSCILLATIONS };
})(globalThis.BITUME = globalThis.BITUME || {});
