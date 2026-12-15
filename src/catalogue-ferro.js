/* BITUME — l'hôte choisit les finitions et les pigments. FERRO World fournit
   la matière de référence, FERRO les identifiants locaux du rendu. */
(function(B){
  'use strict';
  const {FerroWorld: monde, FerroSurfaces: surfaces, FRender: rendu}=globalThis;
  const associer=(support,finish)=>surfaces.resolve(monde.materials[support],rendu.materials,{finish});
  const decor=Object.freeze({
    galvanise:associer('iron','galvanizedSteel'),
    brosse:associer('iron','brushedStainless'),
    planches:associer('plank'),
    ponton:associer('plank','greyDeckWood'),
    tronc:associer('branch','fissuredBark'),
    calcaire:associer('stone'),
    argile:associer('clay','ochreClay')
  });
  // Plusieurs finitions peuvent partager une cuisson (feuilles et carbone).
  // Dimensions uniquement pour les couches qui ont bien la recette annoncée.
  const recettes=new Map(surfaces.recipes.map(r=>[r.name,r])),motifs=[];
  for(const s of surfaces.compare(rendu)){
    if(s.present&&s.sameParams&&Number.isInteger(s.localLayer)){
      motifs[s.localLayer]=recettes.get(s.name).tileMetres;
    }
  }
  // Litière et sable sont des finitions de sol sans matériau physique dans World.
  const sols=Object.freeze({litiere:rendu.materials.leafLitter,sable:rendu.materials.coralSand});
  B.catalogueFerro=Object.freeze({decor,sols,motifs:Object.freeze(motifs)});
})(globalThis.BITUME=globalThis.BITUME||{});
