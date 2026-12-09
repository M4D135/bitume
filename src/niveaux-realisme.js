(function (B) {
  'use strict';
  // BITUME — Niveaux de réalisme (idée LibreCorsa du 28/11/2026, L11, réécrite ici) : arcade, sport,
  // simulation. Préréglages des aides et réglages EXISTANTS uniquement, par les chemins de réglage
  // existants : l'aide au volant (src/jeu.js, `reglages.aide`, valeurs mêmes que les radios « Aucune,
  // Légère, Forte » de la page) et, qui la suit, l'antiblocage — décision David du 18/11/2026 : « antiblocage
  // absent sans aide, léger en Légère, complet en Forte ». Aucun changement au modèle de conduite : rien
  // n'est écrit dans src/conduite.js, seule l'aide existante est préréglée.
  //
  // L'usure et les dégâts n'ont pas de chemin de réglage existant : leurs paramètres sont figés dans
  // src/usure-pneus.js (PARAMS.abrasionParMetre) et src/degats.js (PARAMS.chocRoue, chocCasse, adherPar),
  // deux fichiers hors de ce lot. Les niveaux les laissent donc à leur valeur courante ; le besoin est
  // décrit dans docs/reprise/rapports/jeu-replay-20261209/RAPPORT.md pour l'agent qui les possédera.

  const NIVEAUX = Object.freeze(['arcade', 'sport', 'simulation']);
  // Valeurs existantes de l'aide au volant (radios de la page : 0, 0,35 et 0,7).
  const PRESETS = Object.freeze({
    arcade: Object.freeze({ aide: 0.7 }),        // Forte : rattrape les glisses, antiblocage complet
    sport: Object.freeze({ aide: 0.35 }),        // Légère : la valeur par défaut du jeu
    simulation: Object.freeze({ aide: 0 })       // Aucune : plus d'antiblocage, la caisse se débrouille
  });

  function normaliser(v) { return NIVEAUX.includes(v) ? v : null; }
  function preset(v) { return PRESETS[normaliser(v)] || null; }

  // Applique un niveau par les chemins de réglage existants : l'aide au volant, seule. Rends ce qui a été
  // appliqué, ou null si le niveau est inconnu. Aucun autre réglage n'est écrit.
  function appliquer(reglages, niveau) {
    const p = preset(niveau);
    if (!p || !reglages) return null;
    const appliques = {};
    if (p.aide !== undefined) { reglages.aide = p.aide; appliques.aide = p.aide; }
    return appliques;
  }

  // Le niveau reste tel quel si l'aide est ensuite réglée à la main ; src/jeu.js compare alors la valeur
  // courante au préréglage et passe le choix en « personnalisé » (niveauRealisme à null).
  function estAPres(reglages, niveau) {
    const p = preset(niveau);
    return !p || Math.abs((+reglages.aide || 0) - p.aide) < 1e-9;
  }

  B.niveauxRealisme = { NIVEAUX, PRESETS, normaliser, preset, appliquer, estAPres };
})(globalThis.BITUME = globalThis.BITUME || {});