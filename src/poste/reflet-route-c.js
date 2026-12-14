(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x longitudinal (avant), z transversal (droite), en mètres.
  // Film : couverture relative d'eau 0..1, pas une profondeur en mètres.
  // Rugosité perceptuelle 0..1 ; le moteur conserve son modèle de réflexion.
  const borne = t => Math.max(0, Math.min(1, t));
  const coord = t => Number.isFinite(t) ? Math.max(-1e7, Math.min(1e7, t)) : 0;
  const eau = t => Number.isFinite(t) ? borne(t) : 0;
  const lisse = t => t * t * (3 - 2 * t);
  function seuil(a, b, t) { return lisse(borne((t - a) / (b - a))); }
  function hash(i, j, sel) {
    let h = Math.imul(i, 0x1f123bb5) ^ Math.imul(j, 0x5f356495) ^ sel;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function bruit(x, z, sel) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = lisse(x - i), v = lisse(z - j);
    const a = hash(i, j, sel), b = hash(i + 1, j, sel);
    const c = hash(i, j + 1, sel), d = hash(i + 1, j + 1, sel);
    const p = a + (b - a) * u;
    return p + (c + (d - c) * u - p) * v;
  }

  // Deux tailles de granulats et deux orientations : les sommets arrondis
  // émergent du film sans quadrillage répétitif ni seuil discontinu.
  function microrelief(x, z) {
    const gros = bruit(x * 38 + z * 17, z * 38 - x * 17, 0x51af);
    const fin = bruit(x * 79 - z * 29, z * 79 + x * 29, 0x9fe5);
    return .66 * seuil(.14, .88, gros) + .34 * fin;
  }

  function relief(x, z, grain) {
    // Dépressions métriques irrégulières et traces longitudinales déformées :
    // les creux retiennent l'eau ; les bosses de granulat émergent en premier.
    const courbe = .24 * (bruit(x * .24, z * .68, 0x46c9) - .5);
    const u = z + courbe;
    const plaque = bruit(x * .91, z * 1.12, 0x223b);
    const trace = bruit(x * .55, u * 3.6, 0x77de);
    const raccord = bruit(x * 3.4, u * 8.3, 0x1327);
    return .38 * plaque + .23 * trace + .18 * raccord + .21 * grain;
  }
  function couverture(x, z, m, grain) {
    if (m === 0) return 0;
    const h = relief(x, z, grain);
    // Niveau d'eau relatif : les petits creux se connectent progressivement.
    const niveau = .13 + .65 * m;
    // Pellicule mince sur les bords, pores et aspérités encore visibles
    // même lorsque les dépressions sont remplies.
    const cuvette = seuil(-.16, .15, niveau - h);
    return cuvette * seuil(0, .13, m) * (.96 + .04 * (1 - grain));
  }
  function film(x, z, mouille) {
    const m = eau(mouille);
    if (m === 0) return 0;
    x = coord(x); z = coord(z);
    return couverture(x, z, m, microrelief(x, z));
  }
  function rugosite(x, z, mouille) {
    x = coord(x); z = coord(z);
    const grain = microrelief(x, z);
    const f = couverture(x, z, eau(mouille), grain);
    const sec = .71 + .24 * grain;
    const lustrage = .075 + .24 * grain;
    return sec + (lustrage - sec) * f;
  }
  B.poste['reflet-route-c'] = { rugosite, film };
})(globalThis.BITUME = globalThis.BITUME || {});
