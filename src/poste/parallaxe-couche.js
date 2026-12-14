(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Coordonnées écran en pixels, x vers la droite, y vers le bas.
  // Trois couples XY : arrière (-3), milieu (+1,5), avant (+6).
  const ARRIERE = -3, MILIEU = 1.5, AVANT = 6;
  const borne = v => Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const unite = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const duree = (v, defaut) => Number.isFinite(v) && v >= 0 ? v : defaut;
  function interpoler(a, b, t) {
    a = Number.isFinite(a) ? a : 0;
    b = Number.isFinite(b) ? b : 0;
    const u = unite(t);
    return u === 0 ? a : u === 1 ? b : a * (1 - u) + b * u;
  }
  function ecrire(sortie, x, y) {
    // Zéro canonique : pas de -0 dans les matrices ou les comparaisons.
    sortie[0] = x === 0 ? 0 : x * ARRIERE;
    sortie[1] = y === 0 ? 0 : y * ARRIERE;
    sortie[2] = x === 0 ? 0 : x * MILIEU;
    sortie[3] = y === 0 ? 0 : y * MILIEU;
    sortie[4] = x === 0 ? 0 : x * AVANT;
    sortie[5] = y === 0 ? 0 : y * AVANT;
    return sortie;
  }
  // Calcul direct, sans état caché : le tableau de sortie appartient à l'appelant.
  function calculer(sortie, x, y, intensite = 1) {
    x = borne(x); y = borne(y);
    const amplitude = unite(intensite) / Math.max(1, Math.hypot(x, y));
    return ecrire(sortie, x * amplitude, y * amplitude);
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    return {
      decalages: new Float32Array(6),
      entree: duree(o.entree, 120), retour: duree(o.retour, 200),
      x: 0, y: 0, departX: 0, departY: 0, cibleX: 0, cibleY: 0,
      temps: 0, duree: 0, survole: false
    };
  }
  // Pas d'horloge interne : delta en ms, position du pointeur normalisée [-1,1].
  // Seul l'état fourni change. Les six décalages conservent leur identité.
  function actualiser(etat, x, y, survole, delta) {
    const actif = survole === true;
    x = actif ? borne(x) : 0;
    y = actif ? borne(y) : 0;
    const rayon = Math.max(1, Math.hypot(x, y));
    x /= rayon; y /= rayon;
    if (actif !== etat.survole || x !== etat.cibleX || y !== etat.cibleY) {
      etat.departX = etat.x; etat.departY = etat.y;
      etat.cibleX = x; etat.cibleY = y;
      etat.temps = 0;
      etat.duree = actif ? etat.entree : etat.retour;
      etat.survole = actif;
    }
    etat.temps = Math.min(etat.duree, etat.temps + duree(delta, 0));
    const u = etat.duree === 0 ? 1 : etat.temps / etat.duree;
    // Survol linéaire ; retour adouci aux deux extrémités, sans dépassement.
    const t = actif ? u : u * u * (3 - 2 * u);
    etat.x = interpoler(etat.departX, etat.cibleX, t);
    etat.y = interpoler(etat.departY, etat.cibleY, t);
    return ecrire(etat.decalages, etat.x, etat.y);
  }

  B.poste['parallaxe-couche'] = { creer, calculer, interpoler, actualiser };
})(globalThis.BITUME = globalThis.BITUME || {});
