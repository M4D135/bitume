(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const duree = 300, amplitude = 4, cycles = 5;
  const periode = duree / cycles;
  const lisse = u => u * u * (3 - 2 * u);

  // Temps écoulé depuis la notification d'erreur, en ms ; résultat en px écran.
  // Deux premières crêtes à +4/-4 px, puis amortissement continu. Le dernier
  // cycle reste perceptible avant une extinction à vitesse nulle à 300 ms.
  // Aucune dérive : appliquer ce décalage à la position de repos, pas à la
  // position de l'image précédente. Un élément valide retourne toujours zéro.
  function translationX(tempsMs, invalide = true) {
    if (invalide !== true || !Number.isFinite(tempsMs) || tempsMs <= 0 || tempsMs >= duree) return 0;
    const phase = (tempsMs % periode) / periode;
    if (phase === 0 || phase === .5) return 0;
    let decay = 1;
    if (tempsMs > 270) decay = .2 * lisse((duree - tempsMs) / 30);
    else if (tempsMs > 45) decay = 1 - .8 * lisse((tempsMs - 45) / 225);
    return amplitude * decay * Math.sin(2 * Math.PI * phase);
  }

  // Évaluation scalaire, pure, sans objet temporaire ni horloge interne.
  // Une instance immuable peut être partagée par tous les éléments invalides.
  const effet = Object.freeze({ duree, amplitude, cycles, periode, translationX, evaluer: translationX });
  B.poste['shake-error'] = { ...effet, creer() { return effet; } };
})(globalThis.BITUME = globalThis.BITUME || {});
