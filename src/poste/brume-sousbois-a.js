(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Densité d'extinction en m^-1, coordonnées monde en mètres, temps en secondes.
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const lisse = t => t * t * (3 - 2 * t);
  const melange = (a, b, t) => a + (b - a) * t;

  function hachage(x, z) {
    let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ 0x71c7a19b;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Bruit de valeur C1, sans tables mutables ni allocation par échantillon.
  function bruit(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = lisse(x - i), v = lisse(z - j);
    return melange(melange(hachage(i, j), hachage(i + 1, j), u),
      melange(hachage(i, j + 1), hachage(i + 1, j + 1), u), v);
  }

  function densite(x, y, z, temps) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || y <= 0 || y >= 4) return 0;
    const t = Number.isFinite(temps) ? borne(temps, -1e9, 1e9) : 0;
    // Une seule advection lente : les nappes se déplacent sans bouillir.
    const a = borne(x, -1e9, 1e9) - .13 * t, b = borne(z, -1e9, 1e9) - .047 * t;
    const u = .91 * a + .414608249 * b, v = -.414608249 * a + .91 * b;
    const courbe = 1.8 * (bruit(u / 33 + 91, v / 17 - 43) - .5);
    const large = bruit(u / 21, (v + courbe) / 5.2);
    const pli = bruit(u / 5.7 + 37, v / 2.1 - 19);
    const detail = bruit(u / 2.3 - 11, v / .92 + 71);
    const nappe = lisse(borne((.61 * large + .30 * pli + .09 * detail - .31) / .42, 0, 1));
    const hauteur = .80 + 1.0 * large;
    const pliVertical = (y - (.58 + .32 * pli)) / .38;
    const couche = .74 * Math.exp(-y / hauteur) + .26 * Math.exp(-pliVertical * pliVertical);
    const pied = lisse(borne(y / .34, 0, 1));
    const plafond = 1 - lisse(borne((y - 2.4) / 1.6, 0, 1));
    return (.004 + .045 * nappe) * couche * pied * plafond;
  }

  // Soleil : élévation normalisée (sinus), ou direction monde [x,y,z].
  function elevation(soleil) {
    if (Number.isFinite(soleil)) return borne(soleil, -1, 1);
    if (soleil && Number.isFinite(soleil[0]) && Number.isFinite(soleil[1]) && Number.isFinite(soleil[2])) {
      const n = Math.hypot(soleil[0], soleil[1], soleil[2]);
      if (n > 0 && Number.isFinite(n)) return borne(soleil[1] / n, -1, 1);
    }
    return .17;
  }

  // Palette RGB linéaire immuable, préparée une seule fois. La profondeur
  // est la distance géométrique en mètres, pas l'alpha de la brume.
  const ND = 128, NS = 64;
  const palette = new Array((ND + 1) * (NS + 1));
  for (let j = 0; j <= NS; j++) {
    const h = -.2 + 1.2 * j / NS;
    const jour = lisse(borne((h + .16) / .26, 0, 1));
    const haut = lisse(borne((h - .14) / .68, 0, 1));
    for (let i = 0; i <= ND; i++) {
      const p = i / ND;
      const r = melange(.19, .40, p), g = melange(.129, .264, p), b = melange(.082, .148, p);
      palette[j * (ND + 1) + i] = Object.freeze([
        melange(.052, melange(r, r * .88, haut), jour),
        melange(.057, melange(g, r * .77, haut), jour),
        melange(.064, melange(b, r * .59, haut), jour)
      ]);
    }
  }

  function couleur(profondeur, soleil) {
    const d = Number.isFinite(profondeur) ? Math.max(0, profondeur) : profondeur === Infinity ? Infinity : 0;
    const i = Math.round(ND * (1 - Math.exp(-d / 29)));
    const j = Math.round(NS * borne((elevation(soleil) + .2) / 1.2, 0, 1));
    return palette[j * (ND + 1) + i];
  }

  B.poste['brume-sousbois-a'] = { densite, couleur };
})(globalThis.BITUME = globalThis.BITUME || {});
