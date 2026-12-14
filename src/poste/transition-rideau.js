(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const BORNE = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const unite = x => BORNE(fini(x, 0), 0, 1);
  function doux(x) {
    const t = BORNE(x, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Expo in-out normalisée : extrémités exactes, symétrie et continuité.
  function easing(t) {
    t = unite(t);
    if (t <= .5) return (Math.pow(2, 20 * t) - 1) / 2046;
    return 1 - (Math.pow(2, 20 * (1 - t)) - 1) / 2046;
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const type = o.type === 'fondu-radial' || o.type === 'volets-plisses' ||
      o.type === 'rideau-horizontal' ? o.type : 'rideau-vertical';
    const duree = BORNE(fini(o.duree, 400), 200, 600); // ms
    const rapport = BORNE(fini(o.rapport, 16 / 9), .25, 8); // largeur / hauteur
    const plis = Math.round(BORNE(fini(o.plis, 10), 4, 24));
    const douceur = BORNE(fini(o.douceur, .009), .001, .04);
    const inverse = o.inverse === true;
    const intensite = unite(fini(o.intensite, .58));
    const rayon = Math.hypot(rapport * .5, .5);
    const ordreMax = .78 + .22 * (plis % 2 ? 1 : (plis - 1) / plis);
    const largeur = type === 'volets-plisses' ? BORNE(douceur * plis * .78 / rapport, .002, .12) :
      type === 'rideau-horizontal' ? douceur / rapport :
      type === 'fondu-radial' ? 3 * douceur / rayon : douceur;

    function progression(ms) {
      return easing(fini(ms, 0) / duree);
    }

    // UV de l'écran : (0,0) en haut à gauche. d = ordre de révélation.
    // Les volets ont des charnières alternées et un léger retard de gauche à droite.
    function distance(u, v) {
      u = unite(u); v = unite(v);
      if (inverse) { u = 1 - u; v = 1 - v; }
      if (type === 'rideau-horizontal') return u;
      if (type === 'fondu-radial') {
        const d = Math.hypot((u - .5) * rapport, v - .5) / rayon;
        return inverse ? 1 - d : d;
      }
      if (type === 'volets-plisses') {
        const s = u * plis, i = Math.min(plis - 1, Math.floor(s));
        const f = s - i, a = i % 2 ? 1 - f : f;
        return (.78 * a + .22 * u) / ordreMax;
      }
      return v;
    }

    function front(p) {
      return p * (1 + 2 * largeur) - largeur;
    }

    // p est la progression DÉJÀ easée, calculable une fois par image.
    // Masque = contribution de l'écran entrant, 0 sortant et 1 entrant.
    function masque(u, v, p) {
      p = unite(p);
      if (p === 0 || p === 1) return p;
      return doux(.5 + (front(p) - distance(u, v)) / (2 * largeur));
    }

    // sortie préallouée (tableau/Float32Array >= 4) par l'appelant :
    // [0] masque, [1] lueur ambre (facteur linéaire),
    // [2] lumière multiplicative sur l'écran sortant, [3] relief signé.
    // Toutes les fonctions sont pures hors écriture explicite dans sortie.
    function echantillon(u, v, p, sortie) {
      p = unite(p);
      if (p === 0 || p === 1) {
        sortie[0] = p; sortie[1] = 0; sortie[2] = 1; sortie[3] = 0;
        return sortie;
      }
      const delta = front(p) - distance(u, v);
      const alpha = doux(.5 + delta / (2 * largeur));
      const bord = Math.abs(delta) / largeur * (type === 'fondu-radial' ? 3 : 1);
      const enveloppe = doux(p / .035) * doux((1 - p) / .035);
      sortie[0] = alpha;
      // Le fondu radial garde une auréole plus douce qu'un rideau mécanique.
      const radial = type === 'fondu-radial';
      sortie[1] = intensite * enveloppe * (radial ? .55 : 1) *
        (.72 * doux(1 - bord / .8) + .28 * doux(1 - bord / 3.2));
      let relief = 0, lumiere = 1;
      if (type === 'volets-plisses') {
        const s = (inverse ? 1 - unite(u) : unite(u)) * plis;
        const i = Math.min(plis - 1, Math.floor(s));
        const pair = i % 2 === 0;
        const minimum = .22 * (pair ? i : i + 1) / plis;
        const maximum = .78 + .22 * (pair ? i + 1 : i) / plis;
        const ouverture = unite((front(p) * ordreMax - minimum) / (maximum - minimum));
        relief = (pair ? 1 : -1) * Math.sin(Math.PI * ouverture) * enveloppe;
        const f = s - i;
        const creux = doux(1 - Math.min(f, 1 - f) * 9);
        lumiere = 1 - .20 * Math.abs(relief) + .12 * relief * (2 * f - 1) - .08 * creux * Math.abs(relief);
      }
      sortie[2] = lumiere;
      sortie[3] = relief;
      return sortie;
    }

    return Object.freeze({ type, duree, rapport, plis, douceur, inverse, intensite,
      progression, masque, echantillon });
  }

  B.poste['transition-rideau'] = { creer, easing };
})(globalThis.BITUME = globalThis.BITUME || {});
