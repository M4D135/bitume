(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, DEMI = PI / 2, TAU = 2 * PI;
  const borne = (v, min, max) => Math.min(max, Math.max(min, v));
  const fini = (v, defaut) => Number.isFinite(v) ? v : defaut;
  const modulo = (v, p) => {
    const m = v % p;
    if (m === 0) return 0;
    return m < 0 ? (m + p === p ? 0 : m + p) : m;
  };
  const doux = t => t * t * (3 - 2 * t);

  // Dimensions en pixels d'affichage, temps en secondes, distances curvilignes
  // en pixels. Le contour est centré sur x=0,y=0 en haut à gauche de l'élément.
  // Les fonctions de rendu reçoivent leur sortie préallouée par l'appelant.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const largeur = borne(fini(o.largeur, 240), 2, 16384);
    const hauteur = borne(fini(o.hauteur, 96), 2, 16384);
    const rayon = borne(fini(o.rayon, 12), 0, Math.min(largeur, hauteur) / 2);
    const h = largeur - 2 * rayon, v = hauteur - 2 * rayon, q = DEMI * rayon;
    const perimetre = 2 * (h + v) + 4 * q;
    const vitesse = borne(fini(o.vitesse, 120), 1, 2000);
    const longueur = borne(fini(o.longueur, 104), 1, perimetre * .85);
    const phase = modulo(fini(o.phase, 0), 1) * perimetre;
    return Object.freeze({ largeur, hauteur, rayon, h, v, q, perimetre,
      vitesse, longueur, phase, periode: perimetre / vitesse, epaisseur: 1 });
  }

  function avance(c, temps) {
    // Réduction du temps avant multiplication : stable même pour un temps immense.
    return modulo(modulo(fini(temps, 0), c.periode) * c.vitesse + c.phase, c.perimetre);
  }

  // Point et normale extérieure sur le chemin, sens horaire. La distance
  // commence au point tangent haut-gauche (rayon,0). Sortie : [x,y,nx,ny].
  function point(c, distance, out) {
    let s = modulo(fini(distance, 0), c.perimetre);
    const { largeur: w, hauteur: h, rayon: r, h: a, v: b, q } = c;
    let x, y, nx, ny, t;
    if (s < a) { x = r + s; y = 0; nx = 0; ny = -1; }
    else if ((s -= a) < q) {
      t = s / r - DEMI; nx = Math.cos(t); ny = Math.sin(t); x = w - r + r * nx; y = r + r * ny;
    } else if ((s -= q) < b) { x = w; y = r + s; nx = 1; ny = 0; }
    else if ((s -= b) < q) {
      t = s / r; nx = Math.cos(t); ny = Math.sin(t); x = w - r + r * nx; y = h - r + r * ny;
    } else if ((s -= q) < a) { x = w - r - s; y = h; nx = 0; ny = 1; }
    else if ((s -= a) < q) {
      t = s / r + DEMI; nx = Math.cos(t); ny = Math.sin(t); x = r + r * nx; y = h - r + r * ny;
    } else if ((s -= q) < b) { x = 0; y = h - r - s; nx = -1; ny = 0; }
    else {
      t = r > 0 ? borne((s - b) / r, 0, DEMI) + PI : 3 * DEMI;
      nx = Math.cos(t); ny = Math.sin(t); x = r + r * nx; y = r + r * ny;
    }
    out[0] = x; out[1] = y; out[2] = nx; out[3] = ny;
    return out;
  }

  // Distance derrière la tête, enveloppe à bords continus au raccord de boucle.
  function intensite(c, temps, distance) {
    const d = modulo(avance(c, temps) - modulo(fini(distance, 0), c.perimetre), c.perimetre);
    if (d >= c.longueur) return 0;
    const t = d / c.longueur;
    return doux(borne(t / .065, 0, 1)) * (1 - doux(borne((t - .36) / .64, 0, 1)));
  }

  // Couverture analytique d'un trait d'un pixel, avec antialias à +/- 1 px.
  function couverture(ecart) { return Math.max(0, 1 - Math.abs(fini(ecart, 2))); }

  // Échantillon du trait, RGBA linéaire non prémultiplié. Aucune allocation.
  function teinte(c, temps, distance, ecart, out) {
    const i = intensite(c, temps, distance);
    const u = .5 + .5 * Math.cos(TAU * avance(c, temps) / c.perimetre);
    out[0] = 1; out[1] = .20 + .12 * u + .15 * i; out[2] = .006 + .008 * u + .012 * i;
    out[3] = couverture(ecart) * (.018 + .95 * i);
    return out;
  }

  // Projection analytique sur le contour arrondi et distance signée. Pas de
  // tableaux temporaires. Retour RGBA pour un fragment local en pixels.
  function echantillon(c, temps, x, y, out) {
    x = fini(x, -32768); y = fini(y, -32768);
    const w = c.largeur, h = c.hauteur, r = c.rayon, a = c.h, b = c.v, q = c.q;
    const dx = x - w / 2, dy = y - h / 2;
    const ux = Math.abs(dx) - a / 2, uy = Math.abs(dy) - b / 2;
    const ecart = Math.hypot(Math.max(ux, 0), Math.max(uy, 0)) + Math.min(Math.max(ux, uy), 0) - r;
    if (Math.abs(ecart) >= 1) { out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 0; return out; }
    let s;
    if (r > 0 && ux > 0 && uy > 0) {
      const angle = Math.atan2(uy, ux);
      if (dx >= 0) s = dy < 0 ? a + r * (DEMI - angle) : a + q + b + r * angle;
      else s = dy >= 0 ? 2 * a + 2 * q + b + r * (DEMI - angle) : 2 * a + 3 * q + 2 * b + r * angle;
    } else if (ux > uy) {
      s = dx >= 0 ? a + q + borne(y - r, 0, b) : 2 * a + 3 * q + b + borne(h - r - y, 0, b);
    } else {
      s = dy < 0 ? borne(x - r, 0, a) : a + 2 * q + b + borne(w - r - x, 0, a);
    }
    return teinte(c, temps, s, ecart, out);
  }

  B.poste['bord-lumineux'] = { creer, avance, point, intensite, couverture, teinte, echantillon };
})(globalThis.BITUME = globalThis.BITUME || {});
