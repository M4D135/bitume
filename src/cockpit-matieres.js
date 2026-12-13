/* BITUME — matières du cockpit, sans texture ni changement de maillage.
   Les recettes FERRO sont opt-in ; les outils sans moteur gardent un cuir mat
   et un tissu non métallique. Le métal brossé et la peinture restent ceux du moteur. */
(function (B) {
  'use strict';
  const moteur = globalThis.FRender || globalThis.window?.FRender;
  const recettes = moteur?.materials || {};
  // Catalogue FERRO 0.3.63 : planche et volant gainés d'alcantara, combinaison et gants en tissu ignifugé, bottes
  // en cuir grainé ; sans ces matières, le cuir fin et le tissu tissé des recettes, puis le mat et le tissu unis.
  const fini = (...noms) => noms.map(n => recettes[n]).find(Number.isFinite);
  const cuir = fini('alcantara', 'fineLeather') ?? 7;
  const tissu = fini('nomexSuit', 'wovenFabric') ?? 18;
  const cuirGraine = fini('grainedLeather', 'fineLeather') ?? 7;
  const metal = 0;

  // Seulement à la préparation du modèle. L'animation réutilise ensuite les
  // mêmes objets, matières et tableaux dans le cockpit et tous les LOD extérieurs.
  function habitacle(H) {
    const planche = H.planche;
    if (typeof planche?.[Symbol.iterator] === 'function') {
      for (const piece of planche) {
        try {
          const objet = piece?.objet;
          if (objet && typeof objet === 'object') objet.mat = cuir;
        } catch {
          // Une pièce illisible ou non modifiable est ignorée.
        }
      }
    }
    H.jante.objet.mat = cuir;
    for (const piece of H.moyeu) piece.objet.mat = cuir;
    H.ruban.objet.mat = tissu;
    for (const main of H.mains) {
      for (const piece of main.pieces) piece.objet.mat = tissu;
      for (const piece of main.tubes) piece.objet.mat = tissu;
      for (const piece of main.boules) piece.objet.mat = tissu;
    }
    return H;
  }
  function pilote(corps) {
    for (const piece of corps) if (piece.pilote && piece.mat === 18) piece.mat = tissu;
  }
  B.cockpitMatieres = Object.freeze({ cuir, tissu, cuirGraine, metal, habitacle, pilote });
})(globalThis.BITUME = globalThis.BITUME || {});
