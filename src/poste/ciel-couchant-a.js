(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  function doux(a, b, x) {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  // Deux formes de vecteurs, sans copie ni normalisation en place.
  function axe(v, i, nom) {
    const n = v == null ? undefined : (v[i] === undefined ? v[nom] : v[i]);
    return Number.isFinite(n) ? n : 0;
  }
  function hachage(x, y, z) {
    let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x27d4eb2d)
      ^ Math.imul(z, 0x85ebca77) ^ 0x437ce2a9;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function bruit(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const u = doux(0, 1, x - i), v = doux(0, 1, y - j), w = doux(0, 1, z - k);
    return mix(mix(mix(hachage(i, j, k), hachage(i + 1, j, k), u),
      mix(hachage(i, j + 1, k), hachage(i + 1, j + 1, k), u), v),
    mix(mix(hachage(i, j, k + 1), hachage(i + 1, j, k + 1), u),
      mix(hachage(i, j + 1, k + 1), hachage(i + 1, j + 1, k + 1), u), v), w);
  }
  // Bruit volumique sur la direction, sans atlas, pôles ni couture azimutale.
  function laine(u, v, w) {
    const a = bruit(u, v, w);
    const x = 1.74 * u - 1.15 * w + 12.6, y = 2.03 * v + 3.2, z = 1.15 * u + 1.74 * w - 7.3;
    return .56 * a + .28 * bruit(x, y, z) + .11 * bruit(2.07 * z + 6, 2.03 * y - 11, -2.07 * x - 2)
      + .05 * bruit(4.23 * x - 17, 4.11 * y + 12, 4.23 * z + 23);
  }
  // RVB linéaire [0,1]. Le disque, le halo fin et les rayons sont des postes séparés.
  // direction et soleil : vecteurs du spectateur vers la voûte et vers le soleil.
  // couverture : 0 = clair, 1 = maximum de nuages bas. Le quatrième argument
  // facultatif est le tampon du moteur : aucune allocation pendant son emploi.
  function couleur(direction, soleil, couverture, sortie) {
    let x = axe(direction, 0, 'x'), y = axe(direction, 1, 'y'), z = axe(direction, 2, 'z');
    let m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    if (m === 0) { x = 0; y = 1; z = 0; }
    else { x /= m; y /= m; z /= m; m = Math.hypot(x, y, z); x /= m; y /= m; z /= m; }
    let sx = axe(soleil, 0, 'x'), sy = axe(soleil, 1, 'y'), sz = axe(soleil, 2, 'z');
    m = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz));
    if (m === 0) { sx = .969; sy = .247; sz = 0; }
    else { sx /= m; sy /= m; sz /= m; m = Math.hypot(sx, sy, sz); sx /= m; sy /= m; sz /= m; }
    const c = Number.isFinite(couverture) ? clamp(couverture) : .35;
    const h = Math.max(0, y);
    const p = Math.max(-1, Math.min(1, x * sx + y * sy + z * sz));
    const az = x * sx + z * sz;
    const chaud = 1 - doux(.12, .73, sy);
    const horizon = Math.exp(-5.4 * h);
    const avant = doux(-.62, .83, az);
    const or = horizon * (.34 + .66 * avant) * (.55 + .45 * chaud);
    const diffusion = Math.exp(7.5 * (p - 1)) * (.68 + .32 * chaud);
    const aureole = Math.exp(69 * (p - 1));
    let r = mix(.155, .58, horizon), v = mix(.142, .385, horizon), b = mix(.132, .235, horizon);
    r += .14 * or + .19 * diffusion;
    v += .055 * or + .14 * diffusion;
    b -= .025 * or; b += .09 * diffusion;
    r = mix(r, 1, .84 * aureole); v = mix(v, .93, .84 * aureole); b = mix(b, .79, .84 * aureole);

    if (c > 0) {
      const couche = doux(-.04, .075, y) * (1 - doux(.30, .64, h));
      if (couche > 0) {
        // Les nuages sont larges horizontalement, plus denses verticalement.
        // Le domaine sur la sphère reste régulier même derrière la caméra.
        const u = (x * .91 + z * .414) * 4.3 + 8.3;
        const t = h * 13.0 + 1.8;
        const w = (z * .91 - x * .414) * 5.2 - 3.7;
        const du = .64 * (bruit(u * .57 - 9, t * .55, w * .57 + 3) - .5);
        const dv = .52 * (bruit(u * .63 + 4, t * .61 + 8, w * .63 - 13) - .5);
        const n = laine(u + du, t + dv, w - .37 * du);
        const seuil = mix(.76, .33, c);
        const voile = doux(seuil - .085, seuil + .135, n) * couche * doux(0, .28, c);
        const coeur = doux(seuil + .005, seuil + .19, n);
        const relief = bruit(u + .42 * (sx * .91 + sz * .414), t + .28,
          w + .42 * (sz * .91 - sx * .414)) - bruit(u, t, w);
        const lumiere = clamp(.29 + .31 * avant + .30 * diffusion - .29 * coeur + .84 * relief);
        const lointain = 1 - doux(.025, .24, h);
        const cr = mix(mix(.13, .80, lumiere), r, .34 * lointain);
        const cv = mix(mix(.117, .59, lumiere), v, .34 * lointain);
        const cb = mix(mix(.109, .405, lumiere), b, .34 * lointain);
        r = mix(r, cr, voile * .92); v = mix(v, cv, voile * .92); b = mix(b, cb, voile * .92);
      }
    }
    const sous = doux(-.35, 0, y);
    const rgb = sortie === undefined ? [0, 0, 0] : sortie;
    rgb[0] = clamp(mix(.16, r, sous)); rgb[1] = clamp(mix(.125, v, sous)); rgb[2] = clamp(mix(.10, b, sous));
    return rgb;
  }

  B.poste['ciel-couchant-a'] = {
    couleur,
    // Une instance par passe/caméra. Le résultat est emprunté jusqu'au prochain
    // appel; fournir un tampon distinct si plusieurs couleurs doivent coexister.
    creer() {
      const rgb = [0, 0, 0];
      return { couleur(direction, soleil, couverture, sortie = rgb) {
        return couleur(direction, soleil, couverture, sortie);
      } };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
