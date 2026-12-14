(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Couleur linéaire du ciel, repère x avant, y haut, z droite.
  // Échantillonnage continu d'une couche basse et de son relief optique.
  // Le disque et les rayons solaires sont traités par les autres effets.
  const borne = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => {
    const t = borne((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const fin = (x, repli) => Number.isFinite(x) ? x : repli;

  function hash(x, z) {
    let h = Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495) ^ 0x175e2639;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function bruit(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    let u = x - i, v = z - j;
    u = u * u * u * (u * (u * 6 - 15) + 10);
    v = v * v * v * (v * (v * 6 - 15) + 10);
    return mix(mix(hash(i, j), hash(i + 1, j), u),
      mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
  }
  // Octaves tournées, déformation lente : pas de quadrillage ni de
  // contour découpé. Les échelles fines suivent les gros bourrelets.
  function laine(x, z) {
    const a = bruit(x * .47 + 13.7, z * .47 - 8.3) - .5;
    const b = bruit(x * .47 - 9.1, z * .47 + 17.4) - .5;
    x += .74 * a; z += .74 * b;
    const u = 1.70 * x - 1.04 * z + 4.7;
    const v = 1.04 * x + 1.70 * z - 6.2;
    const p = 1.65 * u + 1.10 * v - 7.1;
    const q = -1.10 * u + 1.65 * v + 3.4;
    return .44 * bruit(x, z) + .30 * bruit(u, v) +
      .17 * bruit(p, q) + .09 * bruit(1.6 * p - 1.2 * q, 1.2 * p + 1.6 * q);
  }

  // Un tampon emprunté par défaut (valable jusqu'au prochain appel).
  // Un tableau fourni en 4e argument permet de conserver chaque résultat
  // sans allocation interne. Aucune entrée n'est modifiée.
  const rgb = [0, 0, 0];
  function couleur(direction, soleil, couverture, sortie = rgb) {
    if (!sortie || typeof sortie !== 'object') sortie = rgb;
    let x = fin(direction?.[0] ?? direction?.x, 0);
    let y = fin(direction?.[1] ?? direction?.y, 1);
    let z = fin(direction?.[2] ?? direction?.z, 0);
    let m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    if (m === 0) { y = 1; m = 1; }
    x /= m; y /= m; z /= m;
    let l = Math.hypot(x, y, z);
    x /= l; y /= l; z /= l;
    let sx = fin(soleil?.[0] ?? soleil?.x, 1);
    let sy = fin(soleil?.[1] ?? soleil?.y, .16);
    let sz = fin(soleil?.[2] ?? soleil?.z, .24);
    m = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz));
    if (m === 0) { sx = 1; sy = .16; sz = .24; m = 1; }
    sx /= m; sy /= m; sz /= m;
    l = Math.hypot(sx, sy, sz);
    sx /= l; sy /= l; sz /= l;
    const c = borne(fin(couverture, .46));
    const h = Math.max(0, y);
    const t = lisse(0, .92, Math.sqrt(h));
    const d = Math.max(-1, Math.min(1, x * sx + y * sy + z * sz));
    const bas = 1 - lisse(.10, .50, sy);
    const proche = Math.exp(-7 * (1 - d));
    const couronne = Math.exp(-32 * (1 - d));
    const large = Math.exp(-1.65 * (1 - d));
    const horizon = Math.exp(-5.6 * h);
    const chaud = (.64 + .36 * bas) * (.28 + .72 * large);
    const lueur = proche * (.20 + .19 * bas) + large * .045;
    let r = mix(.29, .118, t) + horizon * .19 * chaud + lueur + .085 * couronne;
    let g = mix(.205, .108, t) + horizon * .105 * chaud + lueur * .66 + .075 * couronne;
    let b = mix(.124, .103, t) + horizon * .026 * chaud + lueur * .34 + .047 * couronne;

    if (c > 0) {
      // Intersection d'une voûte avec une couche de nuages. Le terme
      // régularisateur évite la singularité et le scintillement à l'horizon.
      const proj = 3.15 / Math.sqrt(h * h + .23 * .23);
      const u = (x + .24 * z) * proj * .78 + 7.3;
      const v = (z - .17 * x) * proj - 4.1;
      const n = laine(u, v);
      const seuil = mix(.79, .20, c);
      const epaisseur = lisse(seuil - .065, seuil + .15, n);
      const extinction = lisse(.012, .145, h) * lisse(0, .16, c);
      const alpha = epaisseur * extinction * mix(.76, .93, c);
      if (alpha > 0) {
        // Éclairage du volume par une différence de densité en direction
        // du soleil : flanc sombre et rebord illuminé de chaque bourrelet.
        const e = laine(u + .29 * (sx + .24 * sz) * .78, v + .29 * (sz - .17 * sx));
        const pente = n - e;
        const creux = lisse(seuil + .04, seuil + .30, n);
        const face = lisse(-.095, .105, pente);
        const bord = Math.sqrt(epaisseur) * (1 - lisse(.40, .97, epaisseur)) * (.35 + .65 * face);
        const miel = (.18 + .82 * large) * (.74 + .26 * bas);
        const grain = bruit(5.1 * u - 2.3 * v + 3.8, 2.3 * u + 5.1 * v - 9.2);
        const relief = .17 * face + .23 * bord + .085 * grain * (1 - .55 * creux);
        const voile = .16 * horizon * miel;
        const cr = .126 + .16 * (1 - creux) + relief * (.24 + .70 * miel) + voile;
        const cg = .112 + .105 * (1 - creux) + relief * (.20 + .43 * miel) + .63 * voile;
        const cb = .106 + .065 * (1 - creux) + relief * (.17 + .14 * miel) + .31 * voile;
        r = mix(r, cr, alpha); g = mix(g, cg, alpha); b = mix(b, cb, alpha);
      }
    }
    // Sous l'horizon, prolongement continu vers une teinte de brume.
    const dessous = lisse(0, .40, -y);
    sortie[0] = borne(mix(r, .095, dessous));
    sortie[1] = borne(mix(g, .077, dessous));
    sortie[2] = borne(mix(b, .065, dessous));
    return sortie;
  }

  B.poste['ciel-couchant-c'] = { couleur };
})(globalThis.BITUME = globalThis.BITUME || {});
