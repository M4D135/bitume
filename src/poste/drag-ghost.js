(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Coordonnées du centre en pixels, temps écoulé en millisecondes.
  // creer() alloue un tampon par fantôme ; les échantillons suivants ne
  // modifient que ce tampon explicite, sans horloge ni état partagé.
  const DUREE_RETOUR = 340;
  const LIMITE = 1e7; // Garde-fou numérique, bien au-delà d’un écran.
  const coord = n => Number.isFinite(n) ? Math.max(-LIMITE, Math.min(LIMITE, n)) : 0;
  const unite = n => Math.max(0, Math.min(1, n));
  const doux = n => { const t = unite(n); return t * t * (3 - 2 * t); };

  function ecrire(s, x, y, opacite, scale, ombre, actif, termine, depose) {
    s.x = x; s.y = y;
    s.opacite = opacite; s.scale = scale;
    s.ombreOpacite = .58 * ombre;
    s.ombreRayon = 22 * ombre;
    s.ombreY = 10 * ombre;
    s.visible = actif; s.termine = termine; s.depose = depose;
    return s;
  }

  function creer() {
    return ecrire({}, 0, 0, 0, 1, 0, false, true, false);
  }

  // decalage = centre initial de l'élément moins position de la prise.
  // Le même décalage doit être fourni pendant tout le geste.
  function glisser(s, pointeurX, pointeurY, decalageX = 0, decalageY = 0) {
    return ecrire(s, coord(coord(pointeurX) + coord(decalageX)),
      coord(coord(pointeurY) + coord(decalageY)), .5, .9, 1, true, false, false);
  }

  // Le lâcher reçoit le centre du fantôme au dernier échantillon de glisser.
  // Une zone valide confie immédiatement le placement au moteur appelant.
  // Sinon, échantillonner depuis les mêmes quatre coordonnées à chaque image.
  function relacher(s, valide, departX, departY, origineX, origineY, ecouleMs = 0) {
    const x = coord(departX), y = coord(departY);
    const ox = coord(origineX), oy = coord(origineY);
    if (valide === true) return ecrire(s, x, y, 0, 1, 0, false, true, true);
    const t = ecouleMs === Infinity ? 1 : unite(Number.isFinite(ecouleMs) ? ecouleMs / DUREE_RETOUR : 0);
    if (t >= 1) return ecrire(s, ox, oy, 0, 1, 0, false, true, false);
    const dx = x - ox, dy = y - oy;
    // Ressort amorti, vitesse nulle au départ, raccord doux à l'arrivée.
    let r = Math.exp(-6 * t) * (Math.cos(10 * t) + .6 * Math.sin(10 * t));
    if (r < 0) {
      const cap = 14 / Math.max(1, Math.hypot(dx, dy));
      r = r / (1 - r / cap);
    }
    r *= 1 - doux((t - .75) / .25);
    const reste = 1 - doux((t - .48) / .52);
    const pose = doux((t - .20) / .80);
    return ecrire(s, coord(ox + dx * r), coord(oy + dy * r),
      .5 * reste, .9 + .1 * pose, 1 - pose, true, false, false);
  }

  B.poste['drag-ghost'] = { creer, glisser, relacher, dureeRetour: DUREE_RETOUR };
})(globalThis.BITUME = globalThis.BITUME || {});
