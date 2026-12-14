// Position du soleil (David, 14/12/2026 : « la position du soleil dépend des saisons et de l'heure »).
// Une seule source pour le décor, l'ambiance et la carte des ombres : la latitude du circuit, la déclinaison de la saison et
// l'angle horaire donnent la hauteur et l'azimut par la trigonométrie sphérique ordinaire. Module pur, sans hasard ni horloge.
// Repère FERRO : azimut 0° vers −z, 90° vers +x ; le nord d'un circuit est l'azimut FERRO de son nord vrai.
(function (B) {
  'use strict';
  const RAD = Math.PI / 180, borne = (x, a, b) => Math.max(a, Math.min(b, x));
  // Déclinaison au milieu de chaque saison météorologique (15 avril, 15 juillet, 15 octobre, 15 janvier), hémisphère nord.
  const DECLINAISONS = Object.freeze({ printemps: 9.5, ete: 21.5, automne: -8.5, hiver: -21.2 });
  const LATITUDES = Object.freeze({ foret: 47.5, cote: 43.3, asie: 20.5, sierra: 37, fjord: 61, montagne: 45.5, baikal: 52, ovale: 41,
    islande: 64.5, desert: 33, pacifique: 21, carpates: 46, ecosse: 57, corail: 17, andes: -22 });
  // « Jour » : 15 h solaires, avancées quand le soleil se couche tôt ; « crépuscule » : une heure et demie avant le coucher.
  const JOUR = 45, AVANT_COUCHER = 37.5, AVANT_SOIR = 22.5;
  const modulo = a => ((a % 360) + 540) % 360 - 180;

  function declinaison(latitude, saison) {
    const d = DECLINAISONS[saison] ?? DECLINAISONS.automne;
    return latitude < 0 ? -d : d;   // l'été austral est en janvier
  }
  // Angle horaire du coucher, en degrés : 0 = nuit polaire, 180 = jour polaire.
  function coucher(latitude, decl) {
    return Math.acos(borne(-Math.tan(latitude * RAD) * Math.tan(decl * RAD), -1, 1)) / RAD;
  }
  // Hauteur et azimut vrai (0° nord, 90° est) pour un angle horaire : négatif le matin, 0 à midi solaire, positif le soir.
  function ciel(latitude, decl, angle) {
    const p = latitude * RAD, d = decl * RAD, h = angle * RAD;
    const y = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h);
    const est = -Math.cos(d) * Math.sin(h), nord = Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(h);
    return { hauteur: Math.asin(borne(y, -1, 1)) / RAD, azimut: Math.atan2(est, nord) / RAD };
  }
  function angleJour(latitude, decl) { return Math.max(0, Math.min(JOUR, coucher(latitude, decl) - AVANT_COUCHER)); }
  function angleSoir(latitude, decl) {
    const c = coucher(latitude, decl);
    return Math.max((angleJour(latitude, decl) + c) / 2, c - AVANT_SOIR);
  }
  const azimutFerro = d => Math.atan2(d[0], -d[2]) / RAD;

  // Lieu d'un circuit. Son nord vient de la direction de référence de son thème, tenue pour celle d'un après-midi d'automne :
  // l'automne garde donc la lumière déjà réglée. Marseille suit son vrai plan, nord vers −z. Aux Longues Ombres, le nord est
  // celui qui met le couchant d'automne 23° à droite de la ligne de départ, comme sur la maquette 05-pause.
  function lieu(circuit, theme, reference) {
    const latitude = LATITUDES[theme] ?? 46, decl = declinaison(latitude, 'automne');
    let nord = 0;
    if (theme === 'cote' && circuit && circuit.id === 'marseille') nord = 0;
    else if (circuit && circuit.id === 'forets-du-pacifique' && circuit.cap && Number.isFinite(circuit.cap[0]))
      nord = circuit.cap[0] / RAD + 90 + 23 - ciel(latitude, decl, angleSoir(latitude, decl)).azimut;
    else if (Array.isArray(reference) && Math.hypot(reference[0], reference[2]) > 1e-6)
      nord = azimutFerro(reference) - ciel(latitude, decl, angleJour(latitude, decl)).azimut;
    return Object.freeze({ latitude, nord: modulo(nord) });
  }
  function ecrire(sortie, ou, decl, angle) {
    const c = ciel(ou.latitude, decl, angle), a = (c.azimut + ou.nord) * RAD, h = c.hauteur * RAD;
    sortie[0] = Math.sin(a) * Math.cos(h); sortie[1] = Math.sin(h); sortie[2] = -Math.cos(a) * Math.cos(h);
    return sortie;
  }
  // Course complète d'une saison en un lieu. trajet(sortie, u) : u = 0 au moment « jour », 1 au coucher, −1 au lever ; du lever
  // au jour, le soleil passe par le midi. reel(u) : u = part de la demi-journée écoulée depuis le midi solaire vrai.
  function course(ou, saison) {
    const decl = declinaison(ou.latitude, saison), fin = coucher(ou.latitude, decl), jour = angleJour(ou.latitude, decl);
    return Object.freeze({
      lieu: ou, saison, jour: ecrire([0, 0, 0], ou, decl, jour), soir: ecrire([0, 0, 0], ou, decl, angleSoir(ou.latitude, decl)),
      trajet: (sortie, u) => ecrire(sortie, ou, decl, u >= 0 ? jour + (fin - jour) * Math.min(1, u) : jour + (fin + jour) * Math.max(-1, u)),
      reel: u => ecrire([0, 0, 0], ou, decl, (fin > 0 ? fin : 1) * borne(u, -1.1, 1.1))
    });
  }
  B.soleil = { DECLINAISONS, LATITUDES, declinaison, coucher, ciel, angleJour, angleSoir, lieu, course };
})(globalThis.BITUME = globalThis.BITUME || {});
