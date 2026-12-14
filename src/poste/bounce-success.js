(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const dureeMs = 250;
  const amortissement = 4;
  const sommet = Math.atan(2 * Math.PI / amortissement) / Math.PI;
  const pic = Math.exp(-amortissement * sommet) * Math.sin(Math.PI * sommet) ** 2;
  const attaqueMs = 18;
  const finFlashMs = 112;
  const intensiteFlash = .65;
  const couleurAmbre = Object.freeze([1, .36, .025]); // RVB linéaire

  // Temps écoulé depuis le succès, en ms ; un lobe de ressort amorti,
  // fenêtré par sin² pour raccorder au repos sans saut de vitesse.
  function scaleY(tempsMs) {
    if (!Number.isFinite(tempsMs) || tempsMs <= 0 || tempsMs >= dureeMs) return 1;
    const u = tempsMs / dureeMs;
    const s = Math.sin(Math.PI * u);
    return 1 + .15 * Math.min(1, Math.exp(-amortissement * u) * s * s / pic);
  }

  function lisse(u) { return u * u * (3 - 2 * u); }

  // Gain de lumière à ajouter localement au bord ambré (pas à tout l'écran).
  function flash(tempsMs) {
    if (!Number.isFinite(tempsMs) || tempsMs <= 0 || tempsMs >= finFlashMs) return 0;
    if (tempsMs <= attaqueMs) return intensiteFlash * lisse(tempsMs / attaqueMs);
    return intensiteFlash * (1 - lisse((tempsMs - attaqueMs) / (finFlashMs - attaqueMs)));
  }

  // Un tampon par élément. Les fonctions scalaires restent pures ; evaluer
  // n'écrit que dans le tampon fourni et le rend, sans allocation par image.
  function creer() { return { scaleY: 1, flash: 0 }; }
  function evaluer(tempsMs, sortie) {
    sortie.scaleY = scaleY(tempsMs);
    sortie.flash = flash(tempsMs);
    return sortie;
  }

  B.poste['bounce-success'] = Object.freeze({ dureeMs, couleurAmbre, scaleY, flash, creer, evaluer });
})(globalThis.BITUME = globalThis.BITUME || {});
