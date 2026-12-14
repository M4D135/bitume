(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Lumière DIRECTE normalisée sur le sol (x avant, z droite, mètres).
  // L'ambiance et la couleur du soleil restent à la charge de l'éclairage.
  // Vent scalaire [0,1], temps en secondes ; aucun état ni tableau par appel.
  const borne = a => Math.max(0, Math.min(1, a));
  const doux = a => { const t = borne(a); return t * t * (3 - 2 * t); };
  const fraction = (h, decalage) => ((h >>> decalage) & 255) / 255;

  function hachage(i, j, sel) {
    let h = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77) ^ sel;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function bruit(x, z, sel) {
    const i = Math.floor(x), j = Math.floor(z);
    const s = doux(x - i), t = doux(z - j);
    const a = hachage(i, j, sel) / 4294967295;
    const b = hachage(i + 1, j, sel) / 4294967295;
    const c = hachage(i, j + 1, sel) / 4294967295;
    const d = hachage(i + 1, j + 1, sel) / 4294967295;
    return a + (b - a) * s + (c - a + (d - c - b + a) * s) * t;
  }

  // Deux populations de trouées : larges entre les rameaux, petites entre
  // les feuilles. Le hachage ne dépend ni du temps ni de la position de vue.
  // Support compact : la fenêtre 3 x 3 suffit, même aux limites des cellules.
  function trouees(u, v, taille, sel, souffle, s, c, s2, c2) {
    const x = u / taille, z = v / taille;
    const i = Math.floor(x), j = Math.floor(z);
    const fx = x - i, fz = z - j;
    let ombre = 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = hachage(i + dx, j + dz, sel);
      if ((a & 255) < 70) continue;
      const b = hachage(i + dx, j + dz, sel ^ 0x4ca97213);
      const p = fraction(b, 16) * 2 - 1;
      const q = fraction(b, 24) * 2 - 1;
      const mx = souffle * (.048 * (s * p + c * q) + .019 * s2);
      const mz = souffle * (.038 * (c * p - s * q) + .016 * c2);
      const rx = .19 + .43 * fraction(b, 0);
      const rz = .14 + .35 * fraction(b, 8);
      const xx = fx - dx - (.09 + .82 * fraction(a, 8)) - mx;
      const zz = fz - dz - (.09 + .82 * fraction(a, 16)) - mz;
      if (Math.abs(xx) > .94 || Math.abs(zz) > .94) continue;
      // Cisaillement différent pour chaque trouée et bord à deux lobes.
      const d = (xx + .74 * p * zz + .33 * q * zz * zz) / rx;
      const e = (zz + .48 * q * xx - .28 * p * xx * xx) / rz;
      const r = d * d + e * e;
      const flou = .62 + .42 * fraction(a, 0);
      let lumiere = .84 * doux((1.10 - r) / flou) + .16 * doux((1.54 - r) / 1.54);
      if ((b & 0x80000000) !== 0) {
        const l = (d - .73 * p) * 1.38;
        const m = (e + .82 * q) * 1.45;
        const aile = .78 * doux((1.10 - l * l - m * m) / .96);
        lumiere += (1 - lumiere) * aile;
      }
      const intensite = .49 + .50 * fraction(a, 24);
      // Fondu de sécurité avant le bord du voisinage : pas de couture.
      const bord = doux((.94 - Math.max(Math.abs(xx), Math.abs(zz))) / .15);
      ombre *= 1 - intensite * lumiere * bord;
    }
    return 1 - ombre;
  }

  function eclat(x, z, temps = 0, vent = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const t = Number.isFinite(temps) ? temps : 0;
    const w = Number.isFinite(vent) ? borne(vent) : 0;
    // Projection oblique d'un soleil bas ; axes de l'ellipse non alignés
    // sur la chaussée. Le grain de l'enrobé ne fait pas partie de ce masque.
    let u = (.80 * x - .60 * z) * .65;
    let v = .60 * x + .80 * z;
    if (!Number.isFinite(u) || !Number.isFinite(v)) return 0;
    const s = Math.sin(t * .93), c = Math.cos(t * .93);
    const s2 = Math.sin(t * .43 + .7), c2 = Math.cos(t * .57 + 1.2);
    const souffle = w * (.72 + .28 * s2);
    const couvert = .70 * bruit(u * .16, v * .16, 0x3fc71289) +
      .30 * bruit(u * .49 + 17, v * .49 - 9, 0x161bcea9);
    // Courbure locale des contours et mouvement cohérent d’un rameau.
    const pli = bruit(u * .79, v * .79, 0x3c517df1) - .5;
    const pli2 = bruit(u * .91, v * .91, 0x2fb9d110) - .5;
    u += .73 * pli + .21 * souffle * (pli * c2 + pli2 * s2);
    v += .68 * pli2 + .17 * souffle * (pli2 * c2 - pli * s2);
    const large = trouees(u, v, 2.85, 0x22f40c83, souffle, s, c, s2, c2);
    const fin = trouees(u + .31, v - .49, 1.02, 0x7ac204fd, souffle, s, c, s2, c2);
    const ouverture = doux((couvert - .33) / .32);
    const direct = large * (.10 + .90 * ouverture);
    const detail = fin * (.02 + .49 * ouverture) * (.35 + .65 * large);
    // Des feuilles proches du contour modulent la lumière sans découpe dure.
    const dentelle = bruit(u * 2.8 + 4, v * 3.1 - 8, 0x3e2be846);
    const transmission = .74 + .26 * doux((dentelle - .12) / .72);
    const resultat = (1 - (1 - direct) * (1 - detail)) * transmission;
    return Number.isFinite(resultat) ? borne(resultat) : 0;
  }

  B.poste['taches-lumiere-b'] = { eclat };
})(globalThis.BITUME = globalThis.BITUME || {});
