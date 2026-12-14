(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Halo additif RGB linéaire, angles en radians, temps en secondes.
  const DEG = Math.PI / 180;
  const MAX = .19;
  const MIN_H = -6 * DEG, MAX_H = 60 * DEG;
  const NA = 640, NH = 66;
  const NOIR = Object.freeze([0, 0, 0]);
  const sat = x => Math.max(0, Math.min(1, x));
  function doux(x) { x = sat(x); return x * x * (3 - 2 * x); }
  function gauss(a, r) { const q = a / r; return Math.exp(-q * q); }

  // Table initialisée une fois : échantillonnage quadratique de l'angle,
  // dense au voisinage du disque. Triplets gelés, jamais modifiés ou alloués
  // par profil(). Le masque de visibilité des feuilles relève du moteur.
  const table = new Array(NH + 1);
  for (let j = 0; j <= NH; j++) {
    const h = MIN_H + (MAX_H - MIN_H) * j / NH;
    const jour = doux((h - MIN_H) / (8 * DEG));
    const haut = doux((h - 8 * DEG) / (48 * DEG));
    const ligne = new Array(NA + 1);
    for (let i = 0; i <= NA; i++) {
      const a = MAX * (i / NA) ** 2;
      const bord = 1 - doux((a - .105) / (MAX - .105));
      const coeur = .67 * gauss(a, .0075 - .0015 * haut);
      const couronne = .27 * (1 - .25 * haut) * gauss(a, .028 - .009 * haut);
      const voile = .06 * (1 - .4 * haut) * gauss(a, .091 - .025 * haut);
      const poids = jour * bord;
      ligne[i] = Object.freeze([
        sat(poids * (coeur + couronne + voile)),
        sat(poids * (coeur * (.97 + .02 * haut) + couronne * (.61 + .20 * haut) + voile * (.35 + .29 * haut))),
        sat(poids * (coeur * (.86 + .10 * haut) + couronne * (.23 + .40 * haut) + voile * (.07 + .33 * haut)))
      ]);
    }
    table[j] = ligne;
  }

  B.poste['halo-soleil-a'] = {
    profil(angle, hauteurSoleil) {
      if (!Number.isFinite(angle)) return NOIR;
      const a = Math.abs(angle);
      if (a >= MAX) return NOIR;
      const h = Number.isFinite(hauteurSoleil) ? hauteurSoleil : 10 * DEG;
      if (h <= MIN_H) return NOIR;
      const j = Math.round(sat((h - MIN_H) / (MAX_H - MIN_H)) * NH);
      const i = Math.round(Math.sqrt(a / MAX) * NA);
      return table[j][i];
    },
    scintille(temps) {
      const t = Number.isFinite(temps) ? temps : 0;
      return .94 + .037 * Math.sin(.71 * t) + .015 * Math.sin(.31 * t + 1.6) + .008 * Math.sin(.17 * t + 4);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
