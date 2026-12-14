(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Coordonnées en pixels, temps en ms. Transformation : écran = objet *
  // echelleVisuelle + translation. Le registre ne conserve aucun état caché.
  // Préallouer trois états avec creer() : début, aperçu, retour. Les fonctions
  // écrivent exclusivement dans leur premier argument (sortie), sans allocation.
  const MIN = .5, MAX = 3, DUREE = 240, SEUIL = 2;
  const LOG_MIN = Math.log(MIN), LOG_MAX = Math.log(MAX);
  const VIS_MIN = .45, VIS_MAX = 3.24;
  const ELAST_MIN = Math.log(MIN / VIS_MIN), ELAST_MAX = Math.log(VIS_MAX / MAX);
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const fini = (v, defaut) => Number.isFinite(v) ? v : defaut;
  const pixel = v => borne(fini(v, 0), -1e9, 1e9);
  const valide = (ax, ay, bx, by) => Number.isFinite(ax) && Number.isFinite(ay) &&
    Number.isFinite(bx) && Number.isFinite(by);

  function creer() {
    return { echelle: 1, echelleVisuelle: 1, centreX: 0, centreY: 0,
      translationX: 0, translationY: 0, ancreX: 0, ancreY: 0,
      distance: 0, actif: false, retour: false };
  }

  function ecrire(s, e, ev, cx, cy, ax, ay, d, actif, retour) {
    s.echelle = e; s.echelleVisuelle = ev;
    s.centreX = cx; s.centreY = cy; s.ancreX = ax; s.ancreY = ay;
    s.translationX = cx - ax * ev; s.translationY = cy - ay * ev;
    s.distance = d; s.actif = actif; s.retour = retour;
    return s;
  }

  // Appeler au contact des deux doigts (ou dès leur écart >= 2 px si joints).
  // tx/ty sont la translation courante, pas le déplacement du dernier geste.
  function debuter(s, echelle, ax, ay, bx, by, tx, ty, echelleVisuelle) {
    const ok = valide(ax, ay, bx, by);
    ax = pixel(ax); ay = pixel(ay); bx = pixel(bx); by = pixel(by);
    const cx = (ax + bx) * .5, cy = (ay + by) * .5;
    const d = Math.hypot(bx - ax, by - ay);
    const e = borne(fini(echelle, 1), MIN, MAX);
    // Reprise pendant le ressort : transmettre aussi l’échelle visuelle actuelle.
    const ev = borne(fini(echelleVisuelle, e), e === MIN ? VIS_MIN : e, e === MAX ? VIS_MAX : e);
    return ecrire(s, e, ev, cx, cy, (cx - pixel(tx)) / ev,
      (cy - pixel(ty)) / ev, d, ok && d >= SEUIL, ev !== e);
  }

  // Le zoom suit le rapport des distances en espace logarithmique. progression
  // (optionnelle, 0..1) permet une interpolation multiplicative, indépendante
  // de la fréquence de rendu. Par défaut, le geste suit directement les doigts.
  // Garder le début immuable ; les points peuvent être permutés sans effet.
  // En cas d'échantillon invalide, conserver exactement le dernier aperçu.
  function actualiser(s, debut, ax, ay, bx, by, progression) {
    if (!debut.actif || !valide(ax, ay, bx, by)) return s;
    ax = pixel(ax); ay = pixel(ay); bx = pixel(bx); by = pixel(by);
    const cx = (ax + bx) * .5, cy = (ay + by) * .5;
    const d = Math.hypot(bx - ax, by - ay);
    const p = borne(fini(progression, 1), 0, 1);
    const variation = p * Math.log(Math.max(SEUIL, d) / debut.distance);
    if (variation === 0) return ecrire(s, debut.echelle, debut.echelleVisuelle, cx, cy,
      debut.ancreX, debut.ancreY, d, true, debut.echelleVisuelle !== debut.echelle);
    // Inverse de la compression rationnelle pour reprendre sans saut, même
    // au milieu d’un retour. La saturation exacte n’arrive qu’aux limites.
    const ecart = Math.log(debut.echelleVisuelle / debut.echelle);
    const limite = ecart < 0 ? ELAST_MIN : ELAST_MAX;
    const initial = Math.log(debut.echelle) + ecart / Math.max(1e-9, 1 - Math.abs(ecart) / limite);
    const logBrut = initial + variation;
    const logCible = borne(logBrut, LOG_MIN, LOG_MAX);
    const excedent = logBrut - logCible;
    const elasticite = excedent < 0 ? ELAST_MIN : ELAST_MAX;
    // Butée douce en log : dérivée continue au seuil, asymptote bornée.
    const souplesse = excedent / (1 + Math.abs(excedent) / elasticite);
    const e = logCible <= LOG_MIN ? MIN : logCible >= LOG_MAX ? MAX : Math.exp(logCible);
    const ev = excedent === 0 ? e : borne(Math.exp(logCible + souplesse), VIS_MIN, VIS_MAX);
    return ecrire(s, e, ev, cx, cy, debut.ancreX, debut.ancreY, d, true, ev !== e);
  }

  // fin = dernier aperçu figé à la levée des doigts, temps = durée écoulée.
  // Ressort critique en espace log, coupure C1 à 240 ms. L'ancre reste sous
  // le dernier milieu du geste pendant tout le retour, sans oscillation parasite.
  function relacher(s, fin, temps) {
    const u = borne(fini(temps, 0) / DUREE, 0, 1);
    const e = fin.echelle;
    let ev = e;
    if (u < 1 && fin.echelleVisuelle !== e) {
      const k = 7 * u;
      const poids = (1 + k) * Math.exp(-k) * (1 - u * u * (3 - 2 * u));
      // Éviter qu’un arrondi près de la fin franchisse la butée.
      ev = u === 0 ? fin.echelleVisuelle : borne(e * Math.exp(poids * Math.log(fin.echelleVisuelle / e)),
        Math.min(e, fin.echelleVisuelle), Math.max(e, fin.echelleVisuelle));
    }
    return ecrire(s, e, ev, fin.centreX, fin.centreY, fin.ancreX, fin.ancreY,
      fin.distance, false, ev !== e);
  }

  B.poste['pinch-zoom'] = Object.freeze({ creer, debuter, actualiser, relacher,
    min: MIN, max: MAX, dureeRetour: DUREE });
})(globalThis.BITUME = globalThis.BITUME || {});
