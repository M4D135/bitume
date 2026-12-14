(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x avant, y haut, z droite, distances en mètres, temps en secondes.
  // Densité d'extinction en m^-1 : nappes au sol, sans géométrie ni texture.
  const borne = x => Math.max(0, Math.min(1, x));
  const lisse = x => { x = borne(x); return x * x * (3 - 2 * x); };
  const melange = (a, b, t) => a + (b - a) * t;

  // Bruit de valeur C2, hachage entier non tabulé : pas de petite période
  // de répétition et pas de sommet de cellule visible dans les nappes.
  function hachage(x, z, sel) {
    let h = Math.imul(x, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35) ^ sel;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function bruit(x, z, sel) {
    const i = Math.floor(x), j = Math.floor(z);
    let u = x - i, v = z - j;
    u = u * u * u * (u * (u * 6 - 15) + 10);
    v = v * v * v * (v * (v * 6 - 15) + 10);
    return melange(melange(hachage(i, j, sel), hachage(i + 1, j, sel), u),
      melange(hachage(i, j + 1, sel), hachage(i + 1, j + 1, sel), u), v);
  }

  function densite(x, y, z, temps) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || Math.abs(x) > 1e9 || Math.abs(z) > 1e9 || y < 0 || y >= 3.2) return 0;
    const t = Number.isFinite(temps) ? Math.max(-1e9, Math.min(1e9, temps)) : 0;
    // Advection lente, deux vitesses et deux orientations : les langues
    // de brume se croisent et s'étirent plutôt que de défiler en bandes.
    const a = x * .91 + z * .414 - t * .16;
    const b = z * .91 - x * .414 - t * .055;
    const relief = bruit(a * .071, b * .094, 0x3ac16b23);
    const courbe = bruit(a * .112 + 19.7, b * .073 - 7.3, 0x6a985f21);
    const u = a + 3.4 * (relief - .5);
    const v = b + 4.9 * (courbe - .5);
    const masse = bruit(u * .145 + y * .21, v * .32 - y * .33, 0x53af61c9);
    const fil = bruit(u * .31 + y * .59 - t * .026,
      v * .62 + y * .74 + t * .038, 0x7d3144b7);
    const poche = lisse((.72 * masse + .28 * fil - .33) / .39);
    const hauteur = .29 + 1.18 * relief + .25 * poche;
    const couche = 1 - lisse(y / hauteur);
    // Quelques volutes plus hautes se dissipent progressivement, jamais
    // de frontière rectiligne entre le sol et le sous-bois libre.
    const vague = bruit((a + t * .10) * .19 - y * .23,
      (b - t * .11) * .155 + y * .41, 0x17a24dc3);
    const centre = .37 + .95 * courbe + .17 * (fil - .5);
    const distance = (y - centre) / (.28 + .24 * relief);
    const volute = Math.exp(-distance * distance * 1.65) * lisse((vague - .37) / .51);
    const bordSol = .38 + .62 * lisse(y / .24);
    const plafond = 1 - lisse((y - 1.65) / 1.55);
    return (.008 + .205 * poche) * couche * bordSol + .087 * volute * plafond;
  }

  // Une table de couleurs linéaires, figée au chargement, évite toute
  // allocation au rendu sans renvoyer un triplet mutable partagé.
  // Profondeur = distance traversée en m, soleil = fraction de lumière
  // directe [0,1]. Un vecteur solaire xyz accepte aussi le format moteur.
  const NP = 192, NS = 128;
  const palette = new Array((NP + 1) * (NS + 1));
  for (let p = 0; p <= NP; p++) {
    const voile = p / NP;
    for (let s = 0; s <= NS; s++) {
      const lumiere = lisse(s / NS);
      // Ombres terre/olive, contre-jour miel, distance moins saturée.
      const r = melange(melange(.105, .225, voile), melange(.64, .69, voile), lumiere);
      const v = melange(melange(.090, .195, voile), melange(.36, .49, voile), lumiere);
      const b = melange(melange(.065, .155, voile), melange(.084, .225, voile), lumiere);
      palette[p * (NS + 1) + s] = Object.freeze([r, v, b]);
    }
  }
  Object.freeze(palette);

  function eclairage(soleil) {
    if (Number.isFinite(soleil)) return borne(soleil);
    if (soleil && typeof soleil === 'object') {
      const x = soleil[0] ?? soleil.x, y = soleil[1] ?? soleil.y, z = soleil[2] ?? soleil.z;
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        const n = Math.hypot(x, y, z);
        if (n > 0 && Number.isFinite(n)) return lisse((y / n + .035) / .24);
      }
    }
    return .66;
  }

  function couleur(profondeur, soleil) {
    const p = Number.isFinite(profondeur) ? Math.max(0, profondeur) : profondeur === Infinity ? Infinity : 0;
    const voile = 1 - Math.exp(-p / 24);
    return palette[Math.round(voile * NP) * (NS + 1) + Math.round(eclairage(soleil) * NS)];
  }

  B.poste['brume-sousbois-b'] = { densite, couleur };
})(globalThis.BITUME = globalThis.BITUME || {});
