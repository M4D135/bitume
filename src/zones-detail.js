/* BITUME — zones de détail autour du joueur (David, 14/12/2026).
   « Pour tous les éléments, selon la distance, comme une zone autour du joueur » : cinq zones concentriques, du très haut détail
   au très bas. Chaque famille d'éléments y lit ses distances au lieu de porter les siennes ; ce qui est loin est flou et léger,
   et se précise à l'approche. Les rayons dépendent de la qualité choisie (palier du profil graphique) : ceux de David, 100, 500,
   1 000, 3 000 et 5 000 m, sont ceux de la qualité la plus haute. À grande vitesse, les fondus s'allongent pour que rien ne
   change d'un coup dans ce qui défile. */
(function (B) {
  'use strict';
  const NOMS = Object.freeze(['tres-haut', 'haut', 'moyen', 'bas', 'tres-bas']);
  // Rayon extérieur de chaque zone, en mètres.
  const RAYONS = Object.freeze({
    ultra: Object.freeze([100, 500, 1000, 3000, 5000]), high: Object.freeze([80, 380, 800, 2400, 4000]),
    medium: Object.freeze([55, 240, 520, 1500, 2600]), low: Object.freeze([35, 150, 320, 900, 1600]) });
  // Distance d'affichage choisie par le joueur (Réglages → Image, « Distance d'affichage ») : elle étire ou resserre toutes les zones.
  let echelle = 1; const regles = new Map();
  function regler(e) { echelle = e > 0 ? e : 1; regles.clear(); }
  function rayons(palier) { const r = RAYONS[palier] || RAYONS.high; if (echelle === 1) return r; let s = regles.get(r); if (!s) regles.set(r, s = Object.freeze(r.map(v => v * echelle))); return s; }
  // Numéro de la zone d'une distance : 0 (très haut) à 4 (très bas), 5 au-delà de la dernière.
  function zone(distance, palier) { const r = rayons(palier); let i = 0; while (i < 5 && distance > r[i]) i++; return i; }
  // Largeur du fondu entre deux zones : un cinquième du rayon au repos, jusqu'au double à 290 km/h.
  const fondu = (rayon, vitesse = 0) => rayon * .2 * (1 + Math.min(1, Math.abs(vitesse) / 80));
  // Détail continu d'une distance : 5 au centre, 0 au bord de la dernière zone, sans marche. Pour les fondus et le flou.
  function detail(distance, palier, vitesse = 0) {
    const r = rayons(palier); let d = 0;
    for (let i = 0; i < 5; i++) { const f = fondu(r[i], vitesse), t = (r[i] + f / 2 - distance) / f; d += t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
    return d;
  }
  B.zonesDetail = Object.freeze({ NOMS, RAYONS, rayons, regler, zone, fondu, detail });
})(globalThis.BITUME = globalThis.BITUME || {});
