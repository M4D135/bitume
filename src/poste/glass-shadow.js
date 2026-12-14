(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Ombre projetée sur le plan récepteur (pixels, x droite, y bas).
  // La lumière est un vecteur vers la source, z positif au-dessus du plan.
  // RGB linéaire non prémultiplié ; composer une seule fois avec alpha.
  const couleur = Object.freeze([.024, .020, .017]);
  const nombre = (v, d) => Number.isFinite(v) ? v : d;
  const borne = (v, min, max) => Math.min(max, Math.max(min, v));
  const doux = t => t * t * (3 - 2 * t);

  // Distance signée à un rectangle arrondi, sans allocation.
  function distance(x, y, cx, cy, demiL, demiH, r) {
    const dx = Math.abs(x - cx) - demiL + r;
    const dy = Math.abs(y - cy) - demiH + r;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
  }
  function couverture(d, flou) {
    return doux(borne(.5 - d / (2 * flou), 0, 1));
  }

  // creer réserve le tampon ; calculer ne modifie que le tampon fourni.
  // Pas d'état caché, de temporisation ou de dépendance au moteur.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    return calculer({ couleur, x: 0, y: 0, demiL: 0, demiH: 0, rayon: 0,
      decalageX: 0, decalageY: 0, flou: 0, flouContact: 0, flouAmbiant: 0,
      alpha: 0, alphaContact: 0, alphaAmbiant: 0, marge: 0 },
    o.x, o.y, o.largeur, o.hauteur, o.rayon, o.elevation,
    o.lumiereX, o.lumiereY, o.lumiereZ, o.force);
  }
  function calculer(sortie, x, y, largeur, hauteur, rayon, elevation, lx, ly, lz, force) {
    const h = borne(nombre(elevation, 12), 0, 512);
    const w = borne(nombre(largeur, 320), 0, 8192);
    const a = borne(nombre(hauteur, 100), 0, 8192);
    const intensite = borne(nombre(force, 1), 0, 1);
    // Normalisation robuste et limitation de la projection rasante (2,5 h).
    lx = nombre(lx, -.55); ly = nombre(ly, -.72); lz = nombre(lz, 1);
    const e = Math.max(Math.abs(lx), Math.abs(ly), Math.abs(lz), 1e-12);
    lx /= e; ly /= e; lz /= e;
    const horizontal = Math.hypot(lx, ly);
    const z = Math.max(lz, horizontal / 2.5, 1e-12);
    sortie.x = borne(nombre(x, 0), -1e6, 1e6);
    sortie.y = borne(nombre(y, 0), -1e6, 1e6);
    sortie.demiL = w * .5; sortie.demiH = a * .5;
    sortie.rayon = borne(nombre(rayon, 14), 0, Math.min(w, a) * .5);
    sortie.decalageX = -h * lx / z; sortie.decalageY = -h * ly / z;
    sortie.flou = 2 + h * .43;
    sortie.flouContact = 1.1 + h * .16;
    sortie.flouAmbiant = 5 + h * .70;
    const visible = w > 0 && a > 0 ? intensite : 0;
    sortie.alpha = visible * .56 / (1 + h * .011);
    sortie.alphaContact = visible * .24 / (1 + h * .075);
    sortie.alphaAmbiant = visible * .105 / (1 + h * .018);
    sortie.marge = Math.max(Math.hypot(sortie.decalageX, sortie.decalageY) + sortie.flou,
      sortie.flouContact, sortie.flouAmbiant);
    return sortie;
  }

  // Trois lobes analytiques : projection directe, occlusion de contact et
  // pénombre ambiante. Union alpha, jamais une addition qui sature.
  function echantillon(s, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
    const d = distance(x, y, s.x, s.y, s.demiL, s.demiH, s.rayon);
    const p = distance(x, y, s.x + s.decalageX, s.y + s.decalageY, s.demiL, s.demiH, s.rayon);
    const direct = s.alpha * couverture(p, s.flou);
    const contact = s.alphaContact * couverture(d, s.flouContact);
    const ambiant = s.alphaAmbiant * couverture(d, s.flouAmbiant);
    return 1 - (1 - direct) * (1 - contact) * (1 - ambiant);
  }
  B.poste['glass-shadow'] = { creer, calculer, echantillon };
})(globalThis.BITUME = globalThis.BITUME || {});
