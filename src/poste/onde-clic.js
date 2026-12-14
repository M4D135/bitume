(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const duree = .300, rayonMax = 60;
  const epaisseurInitiale = 3.2, epaisseurFinale = .65;
  const opaciteMax = .78;
  const couleur = Object.freeze([1, .48, .07]); // RGB linéaire
  const fini = (v, defaut) => Number.isFinite(v) ? v : defaut;
  const saturer = v => Math.min(1, Math.max(0, v));
  const adoucir = v => { const t = saturer(v); return t * t * (3 - 2 * t); };
  const progression = temps => saturer(fini(temps, 0) / duree);
  const actif = temps => Number.isFinite(temps) && temps >= 0 && temps < duree;
  const rayon = temps => rayonMax * progression(temps);
  const epaisseur = temps => epaisseurInitiale + (epaisseurFinale - epaisseurInitiale) * progression(temps);
  const opacite = temps => actif(temps) ? opaciteMax * (1 - progression(temps)) : 0;

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const x = fini(o.x, 0), y = fini(o.y, 0);
    // Temps écoulé depuis le clic en secondes ; positions et distances en pixels.
    function evaluer(temps, distance) {
      if (!actif(temps) || !Number.isFinite(distance) || distance < 0) return 0;
      const p = progression(temps), r = rayonMax * p;
      const demi = .5 * (epaisseurInitiale + (epaisseurFinale - epaisseurInitiale) * p);
      const d = Math.abs(distance - r);
      // Couverture sous-pixel et courte frange lumineuse, sans disque rempli.
      const interieur = Math.max(0, demi - .5);
      const exterieur = demi + .5;
      const limite = exterieur + 1.6 - .8 * p;
      if (d >= limite) return 0;
      const coeur = 1 - adoucir((d - interieur) / (exterieur - interieur));
      const halo = 1 - adoucir((d - interieur) / (limite - interieur));
      return opaciteMax * (1 - p) * (.84 * coeur + .16 * halo);
    }
    function pixel(temps, px, py) {
      if (!Number.isFinite(px) || !Number.isFinite(py)) return 0;
      return evaluer(temps, Math.hypot(px - x, py - y));
    }
    // Sorties scalaires, configuration immuable : aucune allocation par échantillon.
    return Object.freeze({ x, y, duree, rayonMax, epaisseurInitiale, epaisseurFinale,
      opaciteMax, couleur, actif, rayon, epaisseur, opacite, evaluer, pixel });
  }
  B.poste['onde-clic'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
