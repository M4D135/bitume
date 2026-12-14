(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Masque d'ensoleillement direct de la route, en mètres (x avant, z droite).
  // 0 = ombre du houppier, 1 = soleil libre ; la lumière ambiante reste au moteur.
  const TAU = 2 * Math.PI;
  const clamp = v => Math.max(0, Math.min(1, v));
  const doux = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
  function hachage(i, j, sel) {
    let h = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77) ^ sel;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // Quatre centres suffisent : même avec le décalage et le vent, le support
  // de chaque ellipse reste strictement à moins d'une maille de son ancrage.
  function trouee(u, v, oscillation, souffle, sel, densite) {
    const i = Math.floor(u), j = Math.floor(v);
    let obscur = 1;
    for (let k = 0; k < 2; k++) for (let l = 0; l < 2; l++) {
      const a = i + k, b = j + l, h = hachage(a, b, sel);
      if ((h & 255) > densite * 255) continue;
      const r = hachage(a, b, sel ^ 0x631da2bf);
      const phase = ((r >>> 24) & 255) * TAU / 256;
      const ox = .42 * (((h >>> 8) & 255) / 255 - .5);
      const oy = .42 * (((h >>> 16) & 255) / 255 - .5);
      const dx = u - a - ox - souffle * Math.sin(oscillation + phase);
      const dy = v - b - oy - .7 * souffle * Math.cos(oscillation + phase);
      const rx = .31 + .31 * ((r & 255) / 255);
      const ry = .22 + .29 * (((r >>> 8) & 255) / 255);
      const cisaillement = .85 * (((r >>> 16) & 255) / 255 - .5);
      const p = dx / rx, q = (dy + cisaillement * dx) / ry;
      const d = p * p + q * q;
      const force = .78 + .22 * ((h >>> 24) / 255);
      obscur *= 1 - force * doux((1 - d) / .92);
    }
    return 1 - obscur;
  }

  function eclat(x, z, temps = 0, vent = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 1e9 || Math.abs(z) > 1e9) return 0;
    const t = Number.isFinite(temps) ? Math.max(-1e12, Math.min(1e12, temps)) : 0;
    const w = Number.isFinite(vent) ? clamp(vent) : 0;
    // Projection oblique du soleil bas, avec trouées étirées et pénombres.
    const u = .91 * x + .414 * z, v = -.414 * x + .91 * z;
    const ond = Math.sin(t * .93), houle = Math.sin(t * .37 + .8);
    const p = u + .24 * Math.sin(v * 1.73 + .3) + .065 * Math.sin(v * 4.1 + u * 2.3) + .11 * w * houle;
    const q = v + .20 * Math.sin(u * 1.41) + .052 * Math.sin(u * 4.7 - v * 1.9) + .09 * w * ond;
    const grandes = trouee(p / 2.50, q / 1.70, t * 1.17, .08 * w, 0x24b1e6d3, .78);
    const petites = trouee(p / .61, q / .46, t * 1.83, .09 * w, 0x46df28a7, .32);
    const couvert = doux(.58 + .36 * Math.sin(u * .57 + Math.sin(v * .91)) + .29 * Math.sin(v * .48 - u * .31 + 1.2));
    const feuilles = trouee(p / .46, q / .37, t * 1.53, .10 * w, 0x51cfe893, .38);
    const lumiere = 1 - (1 - grandes * (.32 + .68 * couvert)) * (1 - petites * .75 * couvert * (.42 + .58 * grandes));
    // Les feuilles à contre-jour effilochent surtout la pénombre, pas le cœur.
    return clamp(lumiere * (1 - .45 * feuilles * (1 - .80 * lumiere)));
  }

  B.poste['taches-lumiere-a'] = { eclat };
})(globalThis.BITUME = globalThis.BITUME || {});
