(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Halo additif en RGB linéaire : angle à l'axe du soleil et élévation
  // géométrique en radians. Les échelles optiques sont superposées, sans anneau artificiel.
  const PI = Math.PI;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function doux(x) {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function gauss(a, sigma) {
    const x = a / sigma;
    return Math.exp(-.5 * x * x);
  }
  function profil(angle, hauteurSoleil, sortie) {
    // La forme à deux arguments retourne une valeur indépendante ; le tampon
    // facultatif, détenu par l'appelant, évite toute allocation dans le rendu.
    const rgb = sortie === undefined ? [0, 0, 0] : sortie;
    const a = Number.isFinite(angle) ? Math.min(PI, Math.abs(angle)) : PI;
    const h = Number.isFinite(hauteurSoleil) ? clamp(hauteurSoleil, -PI / 2, PI / 2) : -PI / 2;
    const visible = doux((h + .055) / .075);
    const bas = 1 - doux((h - .02) / .45);
    const extinction = 1 - .04 * bas;
    // Disque diffus, couronne proche, diffusion vers l'avant dans la brume.
    const coeur = .63 * gauss(a, .0068) * extinction;
    const proche = .090 * gauss(a, .016 + .005 * bas);
    const couronne = .110 * gauss(a, .038 + .012 * bas);
    const x = a / (.070 + .025 * bas);
    const diffusion = .15 / ((1 + x * x) ** 2);
    const voile = .018 * gauss(a, .165 + .030 * bas);
    const bord = 1 - doux((a - .55) / .35);
    const gain = visible * bord;
    rgb[0] = Math.min(1, gain * (coeur + proche + couronne + diffusion + voile));
    rgb[1] = Math.min(1, gain * (coeur * (.995 - .025 * bas) + proche * (.85 - .09 * bas) + couronne * (.75 - .25 * bas) + diffusion * (.64 - .23 * bas) + voile * (.65 - .15 * bas)));
    rgb[2] = Math.min(1, gain * (coeur * (.98 - .075 * bas) + proche * (.60 - .18 * bas) + couronne * (.40 - .26 * bas) + diffusion * (.24 - .16 * bas) + voile * (.35 - .16 * bas)));
    return rgb;
  }
  function scintille(temps) {
    // Transmission de la canopée, non un clignotement : trois fréquences
    // lentes commensurables (période 4096 s), bornées à [0,88 ; 1].
    const t = Number.isFinite(temps) ? temps % 4096 : 0;
    return .94 + .030 * Math.sin(t * (2 * PI * 113 / 4096) + .4)
      + .019 * Math.sin(t * (2 * PI * 251 / 4096) + 1.7)
      + .011 * Math.sin(t * (2 * PI * 359 / 4096) + 3.1);
  }
  B.poste['halo-soleil-c'] = { profil, scintille };
})(globalThis.BITUME = globalThis.BITUME || {});
