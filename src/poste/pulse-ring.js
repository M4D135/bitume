(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // FerroView : anneau analytique en pixels d'interface, temps en ms.
  const DUREE = 1500;
  const RAYON_DEFAUT = 12;
  const COULEUR = Object.freeze([1, .49, .085]); // RGB linéaire, ambre chaud.
  const borne = x => Math.max(0, Math.min(1, x));
  const positif = (x, repli) => Number.isFinite(x) ? Math.max(0, x) : repli;

  // Les fonctions scalaires sont pures. Le mode non bouclé expose le dernier
  // instant (1500 ms) ; le mode cyclique recommence à cet instant.
  function phase(tempsMs, boucle = true) {
    const t = positif(tempsMs, 0);
    return boucle ? (t % DUREE) / DUREE : Math.min(t / DUREE, 1);
  }
  function rayon(r0, p) {
    return positif(r0, RAYON_DEFAUT) + 20 * borne(Number.isFinite(p) ? p : 0);
  }
  function opacite(p) {
    return .8 * (1 - borne(Number.isFinite(p) ? p : 0));
  }
  function epaisseur(p) {
    return 2 - 1.5 * borne(Number.isFinite(p) ? p : 0);
  }

  // Distance radiale au centre du cercle ; l'épaisseur est centrée sur rayon.
  // Couverture anti-crénelée, indépendante de l'opacité de l'animation.
  function couverture(distance, r, e, aa = 1) {
    if (!Number.isFinite(distance) || distance < 0 || !Number.isFinite(r) || r < 0 || !Number.isFinite(e) || e <= 0) return 0;
    const largeur = Number.isFinite(aa) && aa > 0 ? aa : 1;
    const delta = distance - r, demi = e * .5;
    const dehors = borne(.5 + (demi - delta) / largeur);
    const interieur = r - demi;
    // Un trou sous-pixel naît sans saut de couverture au passage r=e/2.
    const poids = borne(2 * interieur / largeur);
    const trou = interieur > 0 ? borne(.5 + (-demi - delta) / largeur) * poids * poids : 0;
    return borne(dehors - trou);
  }

  // Exemple : const s = creer({ rayonInitial: 12 }); evaluer(750, 12, s);
  // Un seul objet de sortie par instance ; aucun état global ni allocation
  // dans evaluer. Le résultat dépend exclusivement du temps et des arguments.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const r0 = positif(o.rayonInitial, RAYON_DEFAUT);
    return { rayon: r0, opacite: .8, epaisseur: 2 };
  }
  function evaluer(tempsMs, r0, sortie, boucle = true) {
    const p = phase(tempsMs, boucle);
    sortie.rayon = rayon(r0, p);
    sortie.opacite = opacite(p);
    sortie.epaisseur = epaisseur(p);
    return sortie;
  }

  B.poste['pulse-ring'] = Object.freeze({
    dureeMs: DUREE, couleur: COULEUR, creer, phase, rayon, opacite, epaisseur,
    couverture, evaluer
  });
})(globalThis.BITUME = globalThis.BITUME || {});
