(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const ECHELLE = .3, OPACITE = .15, PERIODE = 8, TAU = 2 * Math.PI;
  const lisser = t => t * t * (3 - 2 * t);
  const borner = t => Math.max(0, Math.min(1, t));

  function melanger(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return (n ^ (n >>> 16)) >>> 0;
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    let graine = 46;
    if (Number.isFinite(o.graine)) graine = o.graine >>> 0;
    else if (typeof o.graine === 'string') {
      graine = 2166136261;
      for (let i = 0; i < o.graine.length; i++) graine = Math.imul(graine ^ o.graine.charCodeAt(i), 16777619) >>> 0;
    }
    const phase = TAU * melanger(graine) / 4294967296;

    // u, v : coordonnées normalisées de la projection sous le verre (0..1).
    // temps en secondes ; alpha linéaire à composer par le moteur.
    // Aucun objet ni tableau créé par échantillon, aucun état temporel caché.
    function echantillonner(u, v, temps = 0) {
      if (!Number.isFinite(u) || !Number.isFinite(v) || !Number.isFinite(temps) || u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
      const t = TAU * (((temps % PERIODE) + PERIODE) % PERIODE) / PERIODE;
      const x = u / ECHELLE, y = v / ECHELLE;
      // Déformation continue, non affine : les frontières des cellules se courbent.
      const a = x + .26 * Math.sin(3.4 * y + t + phase) + .085 * Math.sin(5.5 * x + 4.1 * y - 2 * t);
      const b = y + .26 * Math.sin(3.1 * x - t + phase) + .075 * Math.sin(5.8 * y - 3.7 * x + 2 * t);
      const ix = Math.floor(a), iy = Math.floor(b);
      let d1 = Infinity, x1 = 0, y1 = 0;
      for (let j = iy - 1; j <= iy + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) {
        const h = melanger(graine ^ Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca6b));
        const sx = i + .5 + .55 * ((h & 65535) / 65535 - .5);
        const sy = j + .5 + .55 * ((h >>> 16) / 65535 - .5);
        const dx = a - sx, dy = b - sy, d = dx * dx + dy * dy;
        if (d < d1) { d1 = d; x1 = sx; y1 = sy; }
      }
      // Distance à la bissectrice la plus proche, y compris aux jonctions triples.
      let distance = Infinity;
      for (let j = iy - 1; j <= iy + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) {
        const h = melanger(graine ^ Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca6b));
        const sx = i + .5 + .55 * ((h & 65535) / 65535 - .5);
        const sy = j + .5 + .55 * ((h >>> 16) / 65535 - .5);
        const ex = sx - x1, ey = sy - y1, e2 = ex * ex + ey * ey;
        if (e2 > 0) {
          const d = ((a - sx) ** 2 + (b - sy) ** 2 - d1) / (2 * Math.sqrt(e2));
          distance = Math.min(distance, d);
        }
      }
      // Concentration lumineuse variable : filament fin et pénombre diffuse.
      const foyer = .5 + .5 * Math.sin(4.7 * a + 3.3 * b - t + phase) * Math.sin(3.9 * b - 2.8 * a + t);
      const coeur = 1 - lisser(borner(distance / (.025 + .022 * foyer)));
      const halo = 1 - lisser(borner(distance / (.09 + .035 * foyer)));
      const bord = lisser(borner(Math.min(u, 1 - u, v, 1 - v) / .025));
      return OPACITE * bord * (.70 + .30 * foyer) * (.84 * coeur + .16 * halo);
    }
    return Object.freeze({ echelle: ECHELLE, opacite: OPACITE, periode: PERIODE, echantillonner });
  }

  B.poste['caustic-pattern'] = Object.freeze({ creer, ...creer() });
})(globalThis.BITUME = globalThis.BITUME || {});
