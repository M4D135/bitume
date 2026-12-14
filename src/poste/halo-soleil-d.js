(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Halo additif en RGB linéaire. Les deux angles sont exprimés en radians :
  // distance angulaire à l'astre et élévation au-dessus de l'horizon.
  const PORTEE = .56, BAS = -.045, HAUT = .65;
  const N = 384, H = 64, H2 = 32, COEUR = .008, C = 160, LEVER = .018;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const lisse = (a, b, x) => {
    const t = borne((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  function analytique(a, h, rgb) {
    const jour = lisse(BAS, LEVER, h);
    const haut = lisse(.015, HAUT, h);
    // Disque de 0,53 degré, lèvre optique douce, pas d'anneau artificiel.
    const disque = .65 * (1 - lisse(.0038, .0057, a));
    // Un coeur arrondi, puis une auréole à diffusion exponentielle.
    const proche = .20 * Math.exp(-(Math.hypot(a, .003) - .003) / mix(.024, .015, haut));
    const q = a / mix(.091, .045, haut);
    const aerosol = .115 * Math.pow(1 + q * q, -1.65);
    const r = a / mix(.215, .135, haut);
    const poussiere = .035 * Math.exp(-r * r);
    const bord = jour * (1 - lisse(.39, PORTEE, a));
    rgb[0] = bord * (disque + proche + aerosol + poussiere);
    rgb[1] = bord * (disque * mix(.96, .99, haut) + proche * mix(.70, .88, haut)
      + aerosol * mix(.57, .73, haut) + poussiere * mix(.60, .78, haut));
    rgb[2] = bord * (disque * mix(.84, .96, haut) + proche * mix(.32, .64, haut)
      + aerosol * mix(.20, .43, haut) + poussiere * mix(.30, .55, haut));
    return rgb;
  }

  // Palette immuable, préparée une fois au chargement. Échantillonnage
  // fin près du disque, quadratique au-delà, resserré au lever du soleil.
  // Deux arguments : une valeur RGB stable, sans création d'objet à l'appel.
  // Un troisième argument (tampon du moteur préalloué) permet le profil
  // analytique continu exact ; seule cette surcharge écrit dans le tampon.
  const noir = Object.freeze([0, 0, 0]);
  const largeur = C + N + 1;
  const table = new Array(largeur * (H + H2 + 1));
  for (let j = 0; j <= H + H2; j++) {
    const h = j <= H ? mix(BAS, LEVER, j / H) : mix(LEVER, HAUT, (j - H) / H2);
    for (let i = 0; i < largeur; i++) {
      const u = (i - C) / N;
      const a = i <= C ? COEUR * i / C : COEUR + (PORTEE - COEUR) * u * u;
      table[j * largeur + i] = Object.freeze(analytique(a, h, [0, 0, 0]));
    }
  }

  function profil(angle, hauteurSoleil, sortie) {
    const a = Number.isFinite(angle) ? Math.min(PORTEE, Math.abs(angle)) : PORTEE;
    const h = Number.isFinite(hauteurSoleil) ? borne(hauteurSoleil, BAS, HAUT) : BAS;
    if (sortie !== undefined) return analytique(a, h, sortie);
    if (a === PORTEE || h === BAS) return noir;
    const i = a <= COEUR ? Math.round(C * a / COEUR)
      : C + Math.round(N * Math.sqrt((a - COEUR) / (PORTEE - COEUR)));
    const j = h <= LEVER ? Math.round(H * (h - BAS) / (LEVER - BAS))
      : H + Math.round(H2 * (h - LEVER) / (HAUT - LEVER));
    return table[j * largeur + i];
  }

  // Transmission lente du couvert : une respiration irrégulière, jamais un
  // stroboscope. Temps en secondes, gain scalaire à multiplier au RGB.
  const phase = (t, periode) => 2 * Math.PI * (t % periode) / periode;
  function scintille(temps) {
    const t = Number.isFinite(temps) ? temps : 0;
    return .945 + .032 * Math.sin(phase(t, 7.9) + .61)
      + .016 * Math.sin(phase(t, 13.7) + 2.1) + .007 * Math.sin(phase(t, 4.7) - .8);
  }

  B.poste['halo-soleil-d'] = { profil, scintille };
})(globalThis.BITUME = globalThis.BITUME || {});
