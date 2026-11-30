// Comparer la recette CPU et la scène livrée par le transport de la Route sans fin.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const charger = createRequire(import.meta.url);
for (const m of ['carene','circuit','route-sans-fin','route-sans-fin-fenetre','obstacles',
  'saisons','ecologie','destinations','decor','solides-physx','graphismes','route-sans-fin-flux']) charger('../src/'+m+'.js');
const B = globalThis.BITUME, R = B.routeSansFin, graine = 10;
const k0 = 3, sOrigine = [0,1,2].reduce((s,k) => s+R.pointsSegment(k,graine).profil.L,0);
const cible = { cle:'nature', graine, k0, k1:4, sOrigine };
const decorOptions = { saison:'hiver', qualite:'low', vegetation:false, organique:true };
const params = { decorOptions, avecAnimaux:false, brumeMin:.00145 };
const flux = B.routeSansFinFlux.creer({});
B.routeSansFinFlux.demander(flux,cible,params);
while (flux.repli) B.routeSansFinFlux.avancerCadre(flux);
assert.ok(flux.cuisson);
const q = flux.cuisson;
const direct = B.decor.construire(q.c,decorOptions);
assert.equal(q.c.theme,'montagne');
assert.equal(direct.saison.theme,'cote');
q.brut = structuredClone(q.brut);
B.routeSansFinFlux.avancerCadre(flux);
// Le centre est en coordonnées monde, y compris dans cette fenêtre dont k0 vaut 3.
// Les moteurs utilisent les bornes originales dès la première image après le raccord.
assert.ok(direct.nappes.some(n => n.centre && n.rayon > 0));
assert.deepEqual(q.decor.nappes.map(n => [n.centre,n.rayon]),direct.nappes.map(n => [n.centre,n.rayon]));
assert.deepEqual(q.decor.saison,direct.saison);
assert.equal(q.decor.ecologie.biome,direct.ecologie.biome);
for (const [x,z] of [[20,40],[610,90],[2200,-50]]) {
  assert.deepEqual(q.decor.ecologie.echantillonner(x,z),direct.ecologie.echantillonner(x,z));
}
const ciel = B.graphismes.atmosphere(direct.atmosphere);
assert.deepEqual(q.decor.atmosphere,{...ciel,fogDensity:Math.max(ciel.fogDensity||.0006,params.brumeMin)});
assert.equal(q.brut.c.obstacles, undefined);
const indexDirect = B.obstacles.creer(direct.obstacles);
assert.ok(indexDirect.objets.length > 0);
while (q.etape === -2.5) B.routeSansFinFlux.avancerCadre(flux, null, .1);
assert.deepEqual(q.c.obstacles, indexDirect);
B.routeSansFinFlux.detruire(flux);

// Un prochain décor peut déjà être demandé pendant le retrait. Une sortie de course
// doit aussi finir un monde à moitié libéré et tous ceux encore en attente.
const retrait = B.routeSansFinFlux.creer({});
let vivants = 96, partiels = 0, finaux = 0;
const monde = {
  disposeStep(n) { partiels++; vivants -= Math.min(vivants,n); return vivants === 0; },
  dispose() { finaux++; vivants = 0; },
};
B.routeSansFinFlux.recyclerMonde(retrait,monde);
B.routeSansFinFlux.avancerCadre(retrait,null,0);
assert.equal(vivants,64);
assert.equal(partiels,1);
assert.equal(finaux,0);
B.routeSansFinFlux.recyclerMonde(retrait,{dispose(){finaux++;}});
B.routeSansFinFlux.detruire(retrait);
assert.equal(vivants,0);
assert.equal(finaux,2);
