(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE = 400; // millisecondes, temps écoulé depuis le départ

  // CSS ease-out : cubic-bezier(0,0,.58,1). Inversion de x(s).
  // Les deux demi-courbes évitent de soustraire des nombres presque égaux
  // aux extrémités. Les bornes relatives gardent la précision sur un petit u.
  function parametre(u) {
    let bas = Math.sqrt(u / 1.74), haut = Math.sqrt(u);
    for (let i = 0; i < 50; i++) {
      const s = (bas + haut) * .5;
      if (s * s * (1.74 - .74 * s) < u) bas = s;
      else haut = s;
    }
    return (bas + haut) * .5;
  }
  function retour(v) {
    let bas = v / 1.5, haut = v / 1.26;
    for (let i = 0; i < 50; i++) {
      const q = (bas + haut) * .5;
      if (q * (1.26 + q * (.48 - .74 * q)) < v) bas = q;
      else haut = q;
    }
    return (bas + haut) * .5;
  }
  function y(s) { return s * s * (3 - 2 * s); }
  function progression(tempsMs) {
    if (typeof tempsMs !== 'number' || !(tempsMs > 0)) return 0;
    if (tempsMs >= DUREE) return 1;
    if (tempsMs <= DUREE * .5) return y(parametre(tempsMs / DUREE));
    return 1 - y(retour((DUREE - tempsMs) / DUREE));
  }
  function longueurValide(longueur) {
    return Number.isFinite(longueur) && longueur > 0 ? longueur : 0;
  }
  // Même unité que la longueur d'arc du tracé E (px, m, etc.).
  function dashOffset(tempsMs, longueur) {
    const L = longueurValide(longueur);
    if (typeof tempsMs !== 'number' || !(tempsMs > 0)) return L;
    if (tempsMs >= DUREE || L === 0) return 0;
    if (tempsMs <= DUREE * .5) return L * (1 - y(parametre(tempsMs / DUREE)));
    return L * y(retour((DUREE - tempsMs) / DUREE));
  }
  function creer(options) {
    const longueur = longueurValide(options?.longueur);
    // Le moteur applique dashArray une fois, puis lit uniquement des scalaires.
    // visible évite la pastille parasite d'une extrémité arrondie à t=0.
    return Object.freeze({ longueur, duree: DUREE,
      dashArray: Object.freeze([longueur, longueur]), progression,
      dashOffset: tempsMs => dashOffset(tempsMs, longueur),
      visible: tempsMs => longueur > 0 && dashOffset(tempsMs, longueur) < longueur });
  }
  B.poste['draw-on'] = { creer, progression, dashOffset, duree: DUREE };
})(globalThis.BITUME = globalThis.BITUME || {});
