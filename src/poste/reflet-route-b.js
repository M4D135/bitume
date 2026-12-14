(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x : sens de la marche, z : travers de la route, en mètres.
  // Film normalisé [0,1] et rugosité perceptuelle [0,1], pas une hauteur
  // géométrique. Même champ pour les deux, sans état ni allocation par appel.
  const borne = t => Math.max(0, Math.min(1, t));
  const humide = t => Number.isFinite(t) ? borne(t) : 0;
  const coord = t => Number.isFinite(t) ? Math.max(-1e8, Math.min(1e8, t)) : 0;
  const mix = (a, b, t) => a + (b - a) * t;
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const seuil = (a, b, t) => fade(borne((t - a) / (b - a)));

  function h(x, z, sel) {
    let n = Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(z | 0, 0x85ebca77) ^ sel;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Bruit de valeur interpolé C2 : aucune rupture aux limites des cellules.
  function bruit(x, z, sel) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = fade(x - i), v = fade(z - j);
    return mix(mix(h(i, j, sel), h(i + 1, j, sel), u),
      mix(h(i, j + 1, sel), h(i + 1, j + 1, sel), u), v);
  }

  function eau(x, z, m) {
    if (m === 0) return 0;
    // Dévers et ornières sans périodicité ; les traînées dérivent latéralement.
    const v = z + .92 * (bruit(x * .21, z * .68, 0xa542) - .5);
    const u = x + 1.2 * (bruit(x * .19, z * .95, 0xb031) - .5);
    const bassin = bruit(u * .36 + v * .28, v * .69 - u * .16, 0x47d1);
    const trace = bruit(u * .21, v * 3.8, 0xc07d);
    const cassure = bruit(u * 1.65, v * 2.45, 0x8917);
    const filet = bruit(u * .58 + v * .17, v * 9.2, 0x1e92);
    const drain = .43 * bassin + .34 * trace + .15 * cassure + .08 * filet;
    const hauteur = m * .86 + (drain - .5) * 1.03 - .25;
    // Le bord de la plaque sèche s'effiloche en petits îlots, pas en lignes.
    const pore = bruit(u * 3.2 + v * 1.4, v * 4.7 - u * .8, 0xafe3);
    const evacuation = seuil(.15, .41, .70 * bassin + .15 * cassure + .10 * filet + .05 * pore);
    return seuil(0, .55, hauteur) * mix(.025, 1, evacuation) * seuil(0, .27, m);
  }

  B.poste['reflet-route-b'] = {
    film(x, z, mouille) {
      return eau(coord(x), coord(z), humide(mouille));
    },
    rugosite(x, z, mouille) {
      x = coord(x); z = coord(z);
      const f = eau(x, z, humide(mouille));
      // Les grains restent perceptibles au travers de la pellicule mince.
      const grain = bruit(x * 23, z * 29, 0x6481);
      const granulat = bruit(x * 7.3, z * 9.1, 0x531d);
      const sec = .68 + .19 * grain + .08 * granulat;
      const lisse = .095 + .055 * granulat + .018 * grain;
      return mix(sec, lisse, f);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
