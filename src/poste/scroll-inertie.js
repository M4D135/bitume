(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Temps écoulé depuis le lâcher en ms ; vitesse signée en px/image à 60 Hz.
  // Le pas de référence déplace de v puis applique v *= .95. Son prolongement
  // analytique conserve les mêmes positions quelle que soit la cadence réelle.
  const FRAME = 1000 / 60;
  const FRICTION = .95;
  const SEUIL = .5;
  const LOG_FRICTION = Math.log(FRICTION);
  const finie = v => Number.isFinite(v) ? v : 0;
  const temps = t => Math.max(0, finie(t));
  const saturer = v => Math.min(Number.MAX_VALUE, Math.max(-Number.MAX_VALUE, v));

  function vitesseInitiale(delta, dureeMs) {
    if (!Number.isFinite(dureeMs) || dureeMs <= 0) return 0;
    return finie(finie(delta) / dureeMs * FRAME);
  }
  function dureeArret(v0) {
    const v = Math.abs(finie(v0));
    if (v <= SEUIL) return 0;
    // log1p préserve la très courte durée d'un geste juste au-dessus du seuil.
    const logRatio = v < 1 ? Math.log1p((v - SEUIL) / SEUIL) : Math.log(v) - Math.log(SEUIL);
    return -logRatio / LOG_FRICTION * FRAME;
  }
  function vitesseA(v0, t, arret) {
    t = temps(t);
    if (Math.abs(v0) < SEUIL || t > arret) return 0;
    if (t === 0) return v0;
    if (t === arret) return Math.sign(v0) * SEUIL;
    return Math.sign(v0) * Math.max(SEUIL, Math.abs(v0) * Math.exp(LOG_FRICTION * t / FRAME));
  }
  function deplacementA(v0, t, arret) {
    t = Math.min(temps(t), arret);
    if (t === 0) return 0;
    // Somme géométrique étendue aux fractions d'image, stable près de zéro.
    // À la traversée de 0,5 px/image la position est définitivement figée.
    return saturer(v0 * (-Math.expm1(LOG_FRICTION * t / FRAME) / (1 - FRICTION)));
  }
  function vitesse(v0, t) {
    return vitesseA(finie(v0), t, dureeArret(v0));
  }
  function deplacement(v0, t) {
    return deplacementA(finie(v0), t, dureeArret(v0));
  }

  // Une création par lâcher. Toutes les lectures sont pures et scalaires ;
  // aucune allocation, horloge, mutation ou accumulation par image. Le moteur
  // fournit le déplacement du geste (ou une vitesse explicite) et son temps.
  // L'égalité au seuil reste active à cet instant, puis s'arrête strictement.
  // Le bornage du rail et la reprise du geste relèvent de l'appelant.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const origine = finie(o.position);
    const v0 = o.vitesse === undefined ? vitesseInitiale(o.delta, o.dureeMs) : finie(o.vitesse);
    const arret = dureeArret(v0);
    return Object.freeze({
      vitesseInitiale: v0,
      duree: arret,
      position: t => saturer(origine + deplacementA(v0, t, arret)),
      vitesse: t => vitesseA(v0, t, arret),
      actif: t => vitesseA(v0, t, arret) !== 0
    });
  }
  B.poste['scroll-inertie'] = Object.freeze({ creer, vitesseInitiale, dureeArret, vitesse, deplacement });
})(globalThis.BITUME = globalThis.BITUME || {});
