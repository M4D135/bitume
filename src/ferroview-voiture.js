/* BITUME — passage neutre du véhicule d'exposition FerroView. */
(function (B) {
  'use strict';

  // voiture.modele(livree) définit seul les formes, couleurs et matériaux.
  // Aucune correspondance de noms ni palette locale : la présentation garde
  // aussi les futurs profils d'ailes et matériaux multicouches du modèle.
  // Ces fonctions conservent les hooks de FerroView sans créer de géométrie.
  function enregistrer() { return false; }

  function appliquer(objets) {
    if (!Array.isArray(objets)) throw new TypeError('appliquer attend les objets du véhicule d’exposition');
    // Aucun objet lu, cloné ou réécrit, y compris les instances mises en cache
    // par voiture.poser. Le retour compte les retouches : il reste à zéro.
    return 0;
  }

  function compter() { return { formes: 0, triangles: 0 }; }
  B.ferroviewVoiture = { enregistrer, appliquer, compter };
})(globalThis.BITUME = globalThis.BITUME || {});
