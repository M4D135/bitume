(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Ciel automnal, RGB linéaire : x avant, y haut, z droite.
  // Deux nappes de bruit déformé, sans texture ni motif angulaire répété.
  const borne = x => Math.max(0, Math.min(1, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  function doux(a, b, x) {
    const t = borne((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function composante(v, i, cle, repli) {
    const n = v == null ? undefined : (v[i] === undefined ? v[cle] : v[i]);
    return Number.isFinite(n) ? n : repli;
  }
  function hachage(x, z) {
    let h = Math.imul(x ^ 0x68bc21eb, 0x9e3779b1) ^ Math.imul(z ^ 0x02e5be93, 0x85ebca77);
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function bruit(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    let u = x - i, v = z - j;
    // Interpolation quintique : raccords C2 aux cellules du réseau.
    u = u * u * u * (u * (u * 6 - 15) + 10);
    v = v * v * v * (v * (v * 6 - 15) + 10);
    return lerp(lerp(hachage(i, j), hachage(i + 1, j), u),
      lerp(hachage(i, j + 1), hachage(i + 1, j + 1), u), v);
  }
  function laine(x, z) {
    // Fréquences non harmoniques et axes tournés à chaque octave.
    const a = bruit(x, z);
    const b = bruit(1.71 * x - 1.16 * z + 18.2, 1.16 * x + 1.71 * z - 7.3);
    const c = bruit(-2.97 * x - 2.86 * z - 29.1, 2.86 * x - 2.97 * z + 12.9);
    const d = bruit(7.43 * x + 3.15 * z + 41.4, -3.15 * x + 7.43 * z - 21.7);
    return .43 * a + .29 * b + .18 * c + .10 * d;
  }
  function couleur(direction, soleil, couverture, sortie) {
    // Sans sortie, le résultat est indépendant des autres appels. Le moteur
    // peut passer un RGB préalloué en quatrième argument : zéro allocation.
    let x = composante(direction, 0, 'x', 0);
    let y = composante(direction, 1, 'y', 1);
    let z = composante(direction, 2, 'z', 0);
    let e = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    if (!e) { x = 0; y = 1; z = 0; e = 1; }
    x /= e; y /= e; z /= e;
    let inv = 1 / Math.sqrt(x * x + y * y + z * z);
    x *= inv; y *= inv; z *= inv;
    let sx = composante(soleil, 0, 'x', .94);
    let sy = composante(soleil, 1, 'y', .19);
    let sz = composante(soleil, 2, 'z', .29);
    e = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz));
    if (!e) { sx = .94; sy = .19; sz = .29; e = 1; }
    sx /= e; sy /= e; sz /= e;
    inv = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz);
    sx *= inv; sy *= inv; sz *= inv;
    const c = Number.isFinite(couverture) ? borne(couverture) : .46;
    const h = Math.max(0, y);
    const mu = Math.max(-1, Math.min(1, x * sx + y * sy + z * sz));
    const lointain = Math.exp(-h * 4.8);
    const face = doux(-.42, .96, mu);
    const chaleur = 1 - .38 * doux(.22, .90, sy);
    const halo = Math.exp((mu - 1) * 15) * chaleur;
    const lueur = Math.exp((mu - 1) * 75) * chaleur;
    let r = lerp(.115, .34 + .30 * face * chaleur, lointain) + .24 * halo + .30 * lueur;
    let v = lerp(.103, .23 + .20 * face * chaleur, lointain) + .18 * halo + .28 * lueur;
    let b = lerp(.093, .16 + .10 * face * chaleur, lointain) + .10 * halo + .23 * lueur;

    // Projection plane adoucie à l'horizon : aucune couture d'azimut,
    // pas de singularité au zénith. Les nuages sont bas et étirés par le vent.
    const p = 1 / (.34 + h);
    const u = (x * .91 + z * .42) * p * 2.10 + 7.6;
    const w = (z * .91 - x * .42) * p * 3.26 - 12.1;
    const px = u + .62 * (bruit(u * .54 + 4.7, w * .54 - 11.6) - .5);
    const pz = w + .73 * (bruit(u * .46 - 17.2, w * .46 + 2.9) - .5);
    const nappe = bruit(.49 * px + .31 * pz - 31.7, -.31 * px + .49 * pz + 22.4);
    const n = .88 * laine(px, pz) + .12 * nappe;
    const seuil = lerp(.83, .16, c);
    const densite = doux(seuil - .10, seuil + .15, n);
    const basse = doux(.005, .075, h) * (1 - .94 * doux(.23, .79, h));
    const alpha = densite * basse * doux(0, .13, c) * .86;
    // Eclairage des bords et creux laineux par différence de densité :
    // le côté orienté vers le soleil reçoit davantage de lumière rasante.
    const du = (sx * .91 + sz * .42) * .20;
    const dw = (sz * .91 - sx * .42) * .34;
    const eclaire = doux(-.17, .14, n - (.88 * laine(px + du, pz + dw) + .12 * nappe));
    const bord = (1 - doux(seuil + .055, seuil + .25, n)) * (.36 + .64 * eclaire);
    const relief = bruit(5.18 * px - 2.7 * pz + 11.6, 2.7 * px + 5.18 * pz - 8.3);
    const ombre = .092 * densite * (.55 + .45 * (1 - eclaire)) + .023 * (1 - relief);
    const amb = .166 + .175 * lointain + .09 * face - ombre;
    const or = chaleur * (.095 + .34 * face) * (.29 + .71 * bord);
    r = lerp(r, amb + or, alpha);
    v = lerp(v, amb * .88 + or * .70, alpha);
    b = lerp(b, amb * .83 + or * .43, alpha);

    // Sous l'horizon : prolongement brumeux continu pour les réflexions.
    const dessous = doux(0, .40, -y);
    const rgb = sortie === undefined ? [0, 0, 0] : sortie;
    rgb[0] = borne(lerp(r, .085, dessous));
    rgb[1] = borne(lerp(v, .069, dessous));
    rgb[2] = borne(lerp(b, .055, dessous));
    return rgb;
  }

  B.poste['ciel-couchant-b'] = { couleur };
})(globalThis.BITUME = globalThis.BITUME || {});
