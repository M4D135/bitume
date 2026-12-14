(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Distances en pixels écran, temps en millisecondes, RGB linéaire.
  const RAYON = 12, MAX = .6, ENTREE = 100, SORTIE = 200;
  const lineaire = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const couleur = Object.freeze([1, lineaire(181 / 255), lineaire(74 / 255)]);
  const borne = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0;

  // Transition pure : au changement de cible, fournir l'opacité courante
  // comme origine et remettre le temps à zéro, même en cours d'animation.
  function opacite(survol, tempsMs, origine = survol === true ? 0 : MAX) {
    const actif = survol === true, depart = borne(origine, MAX);
    const cible = actif ? MAX : 0, duree = actif ? ENTREE : SORTIE;
    const t = borne(tempsMs, duree) / duree;
    if (t === 1) return cible;
    const s = t * t * (3 - 2 * t);
    return borne(depart + (cible - depart) * s, MAX);
  }

  // Distance signée à un rectangle arrondi, centré en (0,0).
  // Les demi-cotes et le rayon de coin sont en pixels écran.
  function distanceRectangle(x, y, demiLargeur, demiHauteur, rayonCoin = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(y) ||
        !Number.isFinite(demiLargeur) || !Number.isFinite(demiHauteur) ||
        demiLargeur <= 0 || demiHauteur <= 0) return Number.MAX_VALUE;
    const r = borne(rayonCoin, Math.min(demiLargeur, demiHauteur));
    const a = Math.abs(x) - (demiLargeur - r);
    const b = Math.abs(y) - (demiHauteur - r);
    const d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;
    return Number.isFinite(d) ? d : Number.MAX_VALUE;
  }

  // Profil extérieur seulement : l'intérieur de l'élément ne s'éclaircit pas.
  function profil(distance) {
    if (!Number.isFinite(distance) || distance < 0 || distance >= RAYON) return 0;
    const t = distance / RAYON;
    const q = 1 - t;
    return Math.min(1, q * q * q * (1 + 3 * t));
  }

  // Composition alpha standard (source-over), jamais additive ou émissive.
  function alpha(distance, opaciteCourante) {
    return profil(distance) * borne(opaciteCourante, MAX);
  }

  // Aucune allocation par image : les fonctions ne rendent que des scalaires.
  // Toutes les créations partagent cet ensemble immuable et sans état caché.
  const api = Object.freeze({ rayon: RAYON, opaciteMax: MAX, apparition: ENTREE,
    disparition: SORTIE, couleur, opacite, distanceRectangle, profil, alpha,
    creer: () => api });
  B.poste['halo-survol'] = api;
})(globalThis.BITUME = globalThis.BITUME || {});
