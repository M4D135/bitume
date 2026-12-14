(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Effet E : coordonnées locales en pixels, temps écoulé en millisecondes.
  // Seul creer alloue. Les trois échantillonneurs renvoient des scalaires purs.
  const COULEUR = Object.freeze([.18, .17, .16]); // RGB linéaire, graphite chaud
  const TAU = 2 * Math.PI;
  const BORNE = 16384;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const cycle = (t, p) => ((fini(t, 0) % p) + p) % p / p;
  const doux = x => x * x * (3 - 2 * x);

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const largeur = clamp(fini(o.largeur, 320), 1, BORNE);
    const hauteur = clamp(fini(o.hauteur, 180), 1, BORNE);
    const periode = clamp(fini(o.periode, 1600), 200, 10000);
    const rectangles = [];
    // Les gabarits sont proportionnels ; le rayon est borné en pixels.
    function bloc(x, y, l, h, r) {
      x = clamp(x * largeur, 0, largeur);
      y = clamp(y * hauteur, 0, hauteur);
      l = clamp(l * largeur, 0, largeur - x);
      h = clamp(h * hauteur, 0, hauteur - y);
      if (l > 0 && h > 0) rectangles.push(Object.freeze({ x, y, largeur: l, hauteur: h, rayon: clamp(r, 0, Math.min(l, h) / 2) }));
    }
    let variante = o.variante;
    switch (variante) {
      case 'liste':
        for (let i = 0; i < 3; i++) {
          const y = .06 + i * .32;
          bloc(.04, y, .20, .25, 9);
          bloc(.28, y + .025, .57 - i * .065, .065, 4);
          bloc(.28, y + .13, .39 + i * .04, .045, 3);
        }
        break;
      case 'grille':
        for (let i = 0; i < 3; i++) {
          const x = .035 + i * .325;
          bloc(x, .07, .28, .58, 12);
          bloc(x, .72, .24 - i * .025, .08, 4);
          bloc(x, .85, .16 + i * .02, .055, 3);
        }
        break;
      case 'texte':
        bloc(.04, .07, .56, .13, 5);
        bloc(.04, .31, .92, .075, 4);
        bloc(.04, .45, .87, .075, 4);
        bloc(.04, .59, .92, .075, 4);
        bloc(.04, .73, .63, .075, 4);
        break;
      default:
        variante = 'carte';
        bloc(.04, .07, .92, .46, 12);
        bloc(.04, .60, .63, .105, 5);
        bloc(.04, .77, .84, .055, 3);
        bloc(.04, .87, .48, .055, 3);
    }
    const diagonale = .85;
    return Object.freeze({ largeur, hauteur, periode, variante, mouvementReduit: o.mouvementReduit === true,
      couleur: COULEUR, rectangles: Object.freeze(rectangles), diagonale,
      portee: largeur + diagonale * hauteur, demiBande: .105 });
  }

  // Une respiration sinusoïdale, sans saut aux raccords de boucle.
  function opacite(etat, temps) {
    if (etat.mouvementReduit) return .45;
    return .45 + .15 * Math.cos(TAU * cycle(temps, etat.periode));
  }

  // Reflet global cohérent entre tous les blocs ; bande douce, hors cadre
  // au raccord de boucle. x et y sont locaux au gabarit, pas au rectangle.
  function shimmer(etat, x, y, temps) {
    if (etat.mouvementReduit || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > etat.largeur || y > etat.hauteur) return 0;
    const b = etat.demiBande;
    const centre = -b + (1 + 2 * b) * cycle(temps, etat.periode);
    const distance = Math.abs((x + etat.diagonale * y) / etat.portee - centre);
    return doux(clamp(1 - distance / b, 0, 1));
  }

  // Distance signée d'un rectangle arrondi, couverture antialiasée sur 1 px.
  // Le résultat est l'alpha final (non prémultiplié), zéro hors silhouette.
  function echantillon(etat, indice, x, y, temps) {
    if (!Number.isInteger(indice) || indice < 0 || indice >= etat.rectangles.length) return 0;
    const r = etat.rectangles[indice];
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
    const qx = Math.abs(x - r.x - r.largeur / 2) - r.largeur / 2 + r.rayon;
    const qy = Math.abs(y - r.y - r.hauteur / 2) - r.hauteur / 2 + r.rayon;
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r.rayon;
    const couverture = clamp(.5 - d, 0, 1);
    if (!couverture) return 0;
    const alpha = opacite(etat, temps);
    return couverture * (alpha + (.6 - alpha) * shimmer(etat, x, y, temps));
  }

  B.poste['skeleton-loader'] = { creer, opacite, shimmer, echantillon };
})(globalThis.BITUME = globalThis.BITUME || {});
