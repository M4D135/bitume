(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x suit la marche, z traverse la chaussée, coordonnées en mètres.
  // Film = couverture optique normalisée, non une épaisseur en millimètres.
  // Rugosité perceptuelle [0,1] ; le matériau garde son grain à l'état sec.
  const borne = v => v <= 0 ? 0 : v >= 1 ? 1 : v;
  const lisser = v => { const t = borne(v); return t * t * (3 - 2 * t); };
  const eau = v => Number.isFinite(v) ? borne(v) : 0;
  const metre = v => Number.isFinite(v) ? Math.max(-1e8, Math.min(1e8, v)) : 0;
  const melange = (a, b, t) => a + (b - a) * t;

  function h(x, z, sel) {
    let n = Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495) ^ sel;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  // Bruit de valeur C1, sans stockage ni allocation. Sels indépendants.
  function bruit(x, z, sel) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = x - i, v = z - j;
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return melange(melange(h(i, j, sel), h(i + 1, j, sel), a),
      melange(h(i, j + 1, sel), h(i + 1, j + 1, sel), a), b);
  }

  function reserve(x, z) {
    // Cuvettes larges + traces allongées, déformées par le drainage local.
    const devers = (bruit(x * .36, z * .68, 0x16a32b) - .5) * .42;
    const travers = z + devers;
    const nappe = bruit(x * .48, z * .83, 0x735f19);
    const sillon = bruit(x * .40, travers * 4.5, 0x5c821d);
    const rupture = bruit(x * 2.4, travers * 8.5, 0x8be741);
    const grainEau = bruit(x * 5.2, travers * 12.5, 0x2d0b93);
    const pore = bruit(x * 19, z * 19, 0x293d53);
    return .27 * nappe + .40 * sillon + .18 * rupture + .10 * grainEau + .05 * pore;
  }

  function couverture(x, z, m) {
    if (m === 0) return 0;
    // Les creux se remplissent avant que le mouillage général soit maximal.
    const charge = .70 * m + .44 * m * (1 - m);
    return lisser((reserve(x, z) + charge - 1.015) / .37);
  }

  function film(x, z, mouille) {
    return couverture(metre(x), metre(z), eau(mouille));
  }

  function rugosite(x, z, mouille) {
    x = metre(x); z = metre(z);
    const m = eau(mouille);
    const f = couverture(x, z, m);
    const grain = bruit(x * 45, z * 45, 0x6bbfa1);
    const sec = .77 + .17 * grain;
    const humide = .09 + .13 * grain;
    // Humidité interstitielle : même sans nappe libre, l'enrobé se polit peu.
    const fond = sec - .07 * m;
    const optique = f * (1.55 - .55 * f);
    return melange(fond, humide, optique);
  }

  B.poste['reflet-route-a'] = { rugosite, film };
})(globalThis.BITUME = globalThis.BITUME || {});
