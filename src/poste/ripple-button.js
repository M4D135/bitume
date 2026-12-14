(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Coordonnées en pixels, temps écoulé en ms. Couleur ambre linéaire.
  const DUREE = 400;
  const OPACITE = .3;
  const COULEUR = Object.freeze([1, .48, .075]);
  const borne = (v, min, max) => Math.min(max, Math.max(min, v));
  const nombre = (v, defaut) => Number.isFinite(v) ? v : defaut;

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const x = borne(nombre(o.x, 0), -1e9, 1e9);
    const y = borne(nombre(o.y, 0), -1e9, 1e9);
    const largeur = borne(nombre(o.largeur, 120), 0, 1e6);
    const hauteur = borne(nombre(o.hauteur, 40), 0, 1e6);
    const demiL = largeur / 2, demiH = hauteur / 2;
    const cx = x + demiL, cy = y + demiH;
    const arrondi = borne(nombre(o.arrondi, 6), 0, Math.min(demiL, demiH));
    const ax = demiL - arrondi, ay = demiH - arrondi;
    let dx = borne(nombre(o.contactX, cx) - cx, -demiL, demiL);
    let dy = borne(nombre(o.contactY, cy) - cy, -demiH, demiH);
    // Projette un contact hors du coin arrondi sur son arc, pas sur le vide.
    const qx = Math.max(0, Math.abs(dx) - ax);
    const qy = Math.max(0, Math.abs(dy) - ay);
    const d = Math.hypot(qx, qy);
    if (d > arrondi) {
      dx = Math.sign(dx) * (ax + qx * arrondi / d);
      dy = Math.sign(dy) * (ay + qy * arrondi / d);
    }
    const contactX = cx + dx, contactY = cy + dy;
    const sortie = { x: contactX, y: contactY, progression: 0, rayon: 0, actif: false, opacite: 0 };
    return Object.freeze({ x, y, largeur, hauteur, cx, cy, ax, ay, arrondi,
      contactX, contactY, rayonMax: demiL, duree: DUREE, couleur: COULEUR, sortie });
  }

  // Seul le tampon de sortie est écrit. Il peut être fourni par le moteur ;
  // le tampon préalloué est utilisé sinon. Aucun objet créé par image.
  function evaluer(effet, tempsMs, sortie) {
    const s = sortie || effet.sortie;
    const t = typeof tempsMs === 'number' && !Number.isNaN(tempsMs) ? tempsMs : -1;
    const p = borne(t / DUREE, 0, 1);
    const valide = effet.largeur > 0 && effet.hauteur > 0;
    s.x = effet.contactX;
    s.y = effet.contactY;
    s.progression = p;
    s.rayon = effet.rayonMax * p;
    s.actif = valide && t >= 0 && t < DUREE;
    s.opacite = s.actif ? OPACITE * (1 - p) : 0;
    return s;
  }

  // Distance signée au rectangle arrondi, négative à l'intérieur.
  // Utilisable aussi pour un clip analytique dans un shader du moteur.
  function distanceBord(effet, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return Infinity;
    const qx = Math.abs(x - effet.cx) - effet.ax;
    const qy = Math.abs(y - effet.cy) - effet.ay;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
      Math.min(Math.max(qx, qy), 0) - effet.arrondi;
  }

  // Alpha de composition (non prémultiplié), zéro hors du bouton. Le
  // contour progressif est entièrement intérieur au disque et au clip.
  function couverture(effet, s, x, y) {
    if (!s.actif || s.rayon <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
    const bord = distanceBord(effet, x, y);
    if (bord >= 0) return 0;
    const disque = s.rayon - Math.hypot(x - s.x, y - s.y);
    if (disque <= 0) return 0;
    const plume = Math.max(.5, Math.min(5, s.rayon * .12));
    const u = Math.min(1, disque / plume);
    // Atténuation radiale légère : le contact reste le point le plus lumineux.
    const coeur = .76 + .24 * disque / s.rayon;
    return s.opacite * Math.min(1, -bord / .75) * u * u * (3 - 2 * u) * coeur;
  }

  B.poste['ripple-button'] = { creer, evaluer, distanceBord, couverture };
})(globalThis.BITUME = globalThis.BITUME || {});
