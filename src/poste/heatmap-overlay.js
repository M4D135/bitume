(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Carte thermique : intensites normalisees, RGBA lineaire non premultiplie.
  // L'appelant garde les buffers ; aucune allocation dans les chemins par image.
  const ALPHA = .6;
  const DEMI_VIE = .12; // secondes
  const BORNE = 512;
  const borner = v => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  const dimension = (v, defaut) => Number.isFinite(v) && v >= 1 ? Math.min(BORNE, Math.floor(v)) : defaut;
  const duree = v => Number.isFinite(v) && v > 0 ? Math.max(.001, v) : DEMI_VIE;
  const coefficient = (dt, demiVie) => Number.isFinite(dt) && dt > 0 ? -Math.expm1(-Math.LN2 * dt / duree(demiVie)) : 0;

  function interpoler(actuel, cible, dt, demiVie = DEMI_VIE) {
    const a = borner(actuel);
    return a + (borner(cible) - a) * coefficient(dt, demiVie);
  }

  function couleur(intensite, sortie, decalage = 0) {
    const v = borner(intensite);
    // Bleu froid, ambre chaud, rouge. Valeurs en lumiere lineaire.
    let t;
    if (v <= .5) {
      t = v * 2;
      t = t * t * (3 - 2 * t);
      t *= .35 + .65 * t; // preserve les basses intensites bleues
      sortie[decalage] = .009 + (.98 - .009) * t;
      sortie[decalage + 1] = .038 + (.43 - .038) * t;
      sortie[decalage + 2] = .18 + (.018 - .18) * t;
    } else {
      t = (v - .5) * 2;
      t = t * t * (3 - 2 * t);
      sortie[decalage] = .98 + (.76 - .98) * t;
      sortie[decalage + 1] = .43 + (.018 - .43) * t;
      sortie[decalage + 2] = .018 + (.012 - .018) * t;
    }
    sortie[decalage + 3] = ALPHA;
    return sortie;
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const largeur = dimension(o.largeur, 64), hauteur = dimension(o.hauteur, 64);
    const taille = largeur * hauteur;
    const intensites = new Float32Array(taille), rgba = new Float32Array(taille * 4);
    const initiale = borner(o.initiale);
    intensites.fill(initiale);
    for (let i = 0; i < taille; i++) couleur(intensites[i], rgba, i * 4);
    return { largeur, hauteur, demiVie: duree(o.demiVie), intensites, rgba };
  }

  // cible : une intensite par cellule, ordre des lignes du haut vers le bas.
  // dt en secondes. Seuls les deux buffers de l'etat fourni sont modifies.
  // Renvoie toujours le meme tableau RGBA, directement reutilisable en texture.
  function actualiser(etat, cible, dt) {
    const intensites = etat.intensites, rgba = etat.rgba;
    if (!cible || cible.length !== intensites.length) throw new RangeError('Dimensions thermiques incompatibles');
    const k = coefficient(dt, etat.demiVie);
    for (let i = 0; i < intensites.length; i++) {
      const a = borner(intensites[i]);
      intensites[i] = a + (borner(cible[i]) - a) * k;
      couleur(intensites[i], rgba, i * 4);
    }
    return rgba;
  }

  // Echantillonnage bilineaire de l'intensite (UV normalisees, bords bloques).
  // A combiner avec couleur(v, sortie, decalage) pour un agrandissement doux.
  function echantillonner(etat, u, v) {
    const w = etat.largeur, h = etat.hauteur, a = etat.intensites;
    const x = borner(u) * (w - 1), y = borner(v) * (h - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
    const tx = x - x0, ty = y - y0;
    const p = borner(a[y0 * w + x0]), q = borner(a[y0 * w + x1]);
    const r = borner(a[y1 * w + x0]), s = borner(a[y1 * w + x1]);
    const haut = p + (q - p) * tx, bas = r + (s - r) * tx;
    return haut + (bas - haut) * ty;
  }

  B.poste['heatmap-overlay'] = Object.freeze({ creer, actualiser, couleur, interpoler, echantillonner });
})(globalThis.BITUME = globalThis.BITUME || {});
