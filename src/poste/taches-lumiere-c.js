(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const clamp = t => t < 0 ? 0 : t > 1 ? 1 : t;
  const doux = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const melange = (a, b, t) => a + (b - a) * t;
  const hash = (i, j, sel) => {
    let h = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77) ^ sel;
    h = Math.imul(h ^ h >>> 16, 0x7feb352d);
    h = Math.imul(h ^ h >>> 15, 0x846ca68b);
    return (h ^ h >>> 16) >>> 0;
  };
  const octet = (h, decalage) => ((h >>> decalage) & 255) / 255;

  function bruit(x, z, sel) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return .5;
    const i = Math.floor(x), j = Math.floor(z);
    const u = doux(x - i), v = doux(z - j);
    return melange(melange(octet(hash(i, j, sel), 0), octet(hash(i + 1, j, sel), 0), u),
      melange(octet(hash(i, j + 1, sel), 0), octet(hash(i + 1, j + 1, sel), 0), u), v);
  }

  // Projection au sol des ouvertures dans la canopée. Deux échelles de
  // trouées, chacune ancrée en coordonnées monde. Pas de texture ni de cache.
  function trouees(x, z, pas, sel, souffleX, souffleZ, rafale, fine) {
    x /= pas; z /= pas;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const i = Math.floor(x), j = Math.floor(z);
    const fx = x - i, fz = z - j;
    let ombre = 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const h = hash(i + dx, j + dz, sel);
      if (octet(h, 24) < (fine ? .28 : .13)) continue;
      const k = hash(i + dx, j + dz, sel ^ 0x3c6ef372);
      const phase = octet(k, 24) * 2 - 1;
      const centreX = .12 + .76 * octet(h, 0) + souffleX * (.55 + .45 * phase);
      const centreZ = .12 + .76 * octet(h, 8) + souffleZ * phase;
      const a = fx - dx - centreX, b = fz - dz - centreZ;
      if (Math.abs(a) > .84 || Math.abs(b) > .84) continue;
      // Rayons rasants : majoritairement obliques, sans orientation unique.
      const pente = -.10 + 1.30 * octet(k, 0);
      const cos = 1 / Math.sqrt(1 + pente * pente), sin = pente * cos;
      const grand = (fine ? .20 : .31) + .28 * octet(h, 16);
      const petit = grand * (.39 + .39 * octet(k, 8));
      const u = (a * cos + b * sin) / grand;
      let v = (b * cos - a * sin) / petit;
      if (Math.abs(u) > 1.3 || Math.abs(v) > 1.7) continue;
      // Les feuilles voisines échancrent le contour sans facettes.
      v += .19 * phase * (u * u - .22) + .13 * u * (octet(k, 16) - .5);
      const q = u * u + v * v;
      const penombre = doux((1.19 - q) / .86);
      const coeur = doux((.78 - q) / .46);
      const intensite = (.54 + .45 * octet(h, 24)) * (1 + .10 * rafale * phase);
      // Un second interstice de feuille mord le bord de la première ellipse.
      const uu = u - .31 * phase, vv = v + .26 * (2 * octet(k, 16) - 1);
      const echancrure = doux(1 - (uu * uu * 1.7 + vv * vv * 2.4) / .70);
      const lumiere = clamp(intensite * (.42 * penombre + .48 * coeur + .18 * echancrure));
      ombre *= 1 - lumiere;
    }
    return 1 - ombre;
  }

  B.poste['taches-lumiere-c'] = {
    // x, z en mètres ; temps en secondes ; vent scalaire normalisé [0,1].
    // Retour : transmission de lumière directe, linéaire et sans teinte.
    eclat(x, z, temps = 0, vent = 0) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
      const t = Number.isFinite(temps) ? temps % 1e100 : 0;
      const v = Number.isFinite(vent) ? clamp(vent) : 0;
      const sx = v * (.042 * Math.sin(.73 * t) + .016 * Math.sin(1.71 * t));
      const sz = v * (.038 * Math.sin(.53 * t + .8) + .014 * Math.sin(1.19 * t));
      const rafale = v * Math.sin(.87 * t);
      // Irrégularité des contours projetés, stable même caméra en mouvement.
      const wx = x + .24 * (bruit(x * .82, z * .68, 0x243f6a88) - .5);
      const wz = z + .22 * (bruit(x * .64, z * .91, 0x9b05688c) - .5);
      const large = trouees(wx, wz, 2.8, 0x154ca9d3, sx, sz, rafale, false);
      const petit = trouees(wx, wz, .94, 0x6837b129, sx * 1.2, sz * 1.2, rafale, true);
      const canopee = doux((bruit(x * .18, z * .23, 0x293d41e7) - .16) / .70);
      const direct = (1 - (1 - large) * (1 - (.30 + .36 * large) * petit)) * (.34 + .66 * canopee);
      if (direct === 0) return 0;
      const grain = bruit(x * 2.7 + sx, z * 3.2 + sz, 0x7f4a7c15);
      const decoupe = .66 + .34 * doux((grain - .14) / .65);
      return clamp(direct * decoupe);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
