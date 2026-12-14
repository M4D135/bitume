(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Angles en radians, hauteur signée, temps en secondes. RGB linéaire additif.
  // Le halo est une PSF atmosphérique, pas un disque solaire ni une couronne.
  // L'occultation réelle et l'asymétrie azimutale appartiennent au feuillage.
  const LIMITE = .54, BAS = -.12, HAUT = 1.10, DEFAUT = .105;
  const NA = 640, N0 = 64, N1 = 32, N2 = 64, NH = N0 + N1 + N2;
  const saturer = x => Math.max(0, Math.min(1, x));
  const lisse = x => { x = saturer(x); return x * x * (3 - 2 * x); };
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const noir = Object.freeze([0, 0, 0]);

  // Échantillonnage plus serré près de l'horizon et du centre solaire.
  function hauteurIndice(i) {
    if (i <= N0) return BAS + .15 * i / N0;
    if (i <= N0 + N1) return .03 + .25 * (i - N0) / N1;
    return .28 + (HAUT - .28) * (i - N0 - N1) / N2;
  }
  function indiceHauteur(h) {
    if (h <= .03) return Math.round(N0 * (h - BAS) / .15);
    if (h <= .28) return N0 + Math.round(N1 * (h - .03) / .25);
    return N0 + N1 + Math.round(N2 * (h - .28) / (HAUT - .28));
  }

  function evaluer(a, h, out) {
    const bas = lisse((h - BAS) / .15), haut = 1 - lisse((h - .28) / .82);
    const force = bas * haut;
    const chaud = 1 - lisse((h + .035) / .34);
    const bord = 1 - lisse((a - .27) / (LIMITE - .27));
    const u = a / .0069, v = a / (.029 + .014 * chaud);
    const coeur = .63 * Math.exp(-.5 * u * u);
    const diffusion = .29 / ((1 + v * v) * Math.sqrt(1 + .14 * v * v));
    const distance = Math.sqrt(a * a + .000064) - .008;
    const voile = .08 * Math.exp(-distance / (.112 + .035 * chaud));
    const f = force * bord;
    out[0] = saturer(f * (coeur + diffusion + voile));
    out[1] = saturer(f * (coeur * (.98 - .055 * chaud) + diffusion * (.76 - .28 * chaud) + voile * (.57 - .19 * chaud)));
    out[2] = saturer(f * (coeur * (.92 - .16 * chaud) + diffusion * (.46 - .32 * chaud) + voile * (.29 - .20 * chaud)));
    return out;
  }

  // API à deux paramètres : couleurs immuables, calculées une seule fois.
  // La troisième sortie facultative permet l'évaluation continue exacte dans
  // un tableau appartenant à l'appelant, sans allocation et sans cache mutable.
  const table = new Array((NA + 1) * (NH + 1));
  for (let j = 0; j <= NH; j++) {
    const h = hauteurIndice(j);
    for (let i = 0; i <= NA; i++) {
      const x = i / NA;
      table[j * (NA + 1) + i] = i === NA || j === 0 || j === NH
        ? noir : Object.freeze(evaluer(LIMITE * x * x, h, [0, 0, 0]));
    }
  }

  function profil(angle, hauteurSoleil, sortie = undefined) {
    const a = Math.abs(fini(angle, LIMITE));
    const h = borne(fini(hauteurSoleil, DEFAUT), BAS, HAUT);
    if (a >= LIMITE || h <= BAS || h >= HAUT) {
      if (sortie) { sortie[0] = 0; sortie[1] = 0; sortie[2] = 0; return sortie; }
      return noir;
    }
    if (sortie) return evaluer(a, h, sortie);
    return table[indiceHauteur(h) * (NA + 1) + Math.round(NA * Math.sqrt(a / LIMITE))];
  }

  // Balancement de plusieurs masses de feuilles, sans horloge ni état.
  // Fréquences non commensurables ; amplitude modeste, pas de flash.
  function scintille(temps) {
    const t = fini(temps, 0);
    return .94 + .030 * Math.sin(.57 * t + .31)
      + .019 * Math.sin(.57 * Math.SQRT2 * t + 2.17)
      + .011 * Math.sin(.27 * t - .83);
  }

  B.poste['halo-soleil-b'] = { profil, scintille };
})(globalThis.BITUME = globalThis.BITUME || {});
