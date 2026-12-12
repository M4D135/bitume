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

// La recette d'auteur fait le même aller-retour que le biome, sans fonction ni
// champ partagé : le structuredClone reproduit le passage par l'ouvrier.
{
  const dirige = { ...params, decorOptions: { ...decorOptions, nature: 'longues-ombres' } };
  const f = B.routeSansFinFlux.creer({});
  B.routeSansFinFlux.demander(f, { ...cible, cle: 'nature-dirigee' }, dirige);
  while (f.repli) B.routeSansFinFlux.avancerCadre(f);
  const q = f.cuisson, attendu = B.ecologie.creer(graine, q.brut.themeNature, 'longues-ombres');
  assert.deepEqual(q.brut.directionNature, attendu.direction);
  q.brut = structuredClone(q.brut);
  B.routeSansFinFlux.avancerCadre(f);
  assert.equal(q.decor.ecologie.signatureDirection, attendu.signatureDirection);
  for (const [x, z] of [[20, 40], [610, 90], [2200, -50]]) {
    assert.deepEqual(q.decor.ecologie.echantillonner(x, z), attendu.echantillonner(x, z));
    assert.deepEqual(q.decor.ecologie.physique.echantillonner(x, z), B.ecologie.creer(graine, q.brut.themeNature).echantillonner(x, z));
  }
  B.routeSansFinFlux.detruire(f);
}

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

// Le peuplement consomme seulement son temps CPU et supporte le remplacement de la cible
// entre deux tirages. Une longue attente avant l'image suivante ne fait pas avancer le générateur.
const performanceNative = Object.getOwnPropertyDescriptor(globalThis, 'performance');
let horloge = 0;
try {
  Object.defineProperty(globalThis, 'performance', { configurable:true, value:{ now:() => horloge } });
  let appels = 0, ouvertures = 0;
  const faune = { dureeCreation:0 };
  const nouveauFlux = () => {
    const f = B.routeSansFinFlux.creer({
      creerAnimauxEtapes() {
        ouvertures++;
        return (function* () {
          appels++; horloge += 2; yield;
          appels++; horloge += 3; yield;
          appels++; horloge += 1; return faune;
        })();
      },
    });
    f.cuisson = { etape:3, c:{}, decor:{} };
    return f;
  };
  const f = nouveauFlux();
  for (const cout of [2,3,1]) {
    const avant = horloge;
    B.routeSansFinFlux.avancerCadre(f,null,1);
    assert.equal(horloge-avant,cout);
    horloge += 500;
  }
  assert.equal(ouvertures,1);
  assert.equal(appels,3);
  assert.equal(f.cuisson.etape,4);
  assert.equal(f.cuisson.animaux,faune);
  assert.equal(faune.dureeCreation,6);
  B.routeSansFinFlux.detruire(f);

  const remplace = nouveauFlux();
  let libere = 0;
  remplace.cuisson.montage = {world:{dispose(){libere++;}}};
  B.routeSansFinFlux.avancerCadre(remplace,null,1);
  assert.equal(remplace.cuisson.etape,3);
  B.routeSansFinFlux.demander(remplace,{...cible,cle:'autre'},params);
  assert.equal(remplace.cuisson,null);
  B.routeSansFinFlux.detruire(remplace);
  assert.equal(libere,1);
  assert.equal(appels,4);
} finally {
  Object.defineProperty(globalThis, 'performance', performanceNative);
}

// Exécuter le Blob réellement envoyé au navigateur et cloner chaque message avec sa liste de transfert.
const { readdirSync, readFileSync } = await import('node:fs');
const { resolveObjectURL } = await import('node:buffer');
const { createContext, runInContext } = await import('node:vm');
const src = new URL('../src/', import.meta.url);
const contexte = createContext({ performance, console });
runInContext('globalThis.self = globalThis', contexte);
const attendus = new Map();
const sauveDocument = globalThis.document, sauveWorker = globalThis.Worker;
try {
  globalThis.document = { scripts: readdirSync(src, {recursive:true}).filter(f => f.endsWith('.js'))
    .map(f => ({ textContent:'// ---- '+f+' ----\n'+readFileSync(new URL(f,src),'utf8') })) };
  globalThis.Worker = class {
    constructor(url) { this.code = resolveObjectURL(url).text(); }
    postMessage(message) { this.message = message; }
    terminate() {}
  };
  const F = B.routeSansFinFlux, f = F.creer({});
  assert(f.worker);
  runInContext(await f.worker.code, contexte);
  const extraire = contexte.BITUME.solidesPhysX.extraire;
  contexte.BITUME.solidesPhysX.extraire = (c,d) => {
    attendus.set(f.worker.message.id, structuredClone({
      source:c.sourceTrace, obstacles:d.obstacles, abscisses:c.abscissesSource, x:c.x,
    }));
    return extraire(c,d);
  };
  contexte.postMessage = (m, transfer) => {
    const data = structuredClone(m, {transfer});
    if (m.t === 'erreur') throw Error(m.message);
    if (m.t === 'pret') {
      assert.equal(m.res.c.x.byteLength,0);
      assert.equal(m.res.c.abscissesSource.byteLength,0);
      assert.deepEqual(data.res.c.sourceTrace,[]);
      assert.deepEqual(data.res.decorPur.obstacles,[]);
    }
    f.worker.onmessage({data});
  };
  const emettre = (demande) => {
    F.demander(f,demande,params);
    contexte.onmessage({ data:f.worker.message });
    return f.worker.message.id;
  };
  const abandonne = emettre(cible);
  F.avancerCadre(f); F.avancerCadre(f);
  assert(f.recu && !f.cuisson);
  const actif = emettre({...cible,cle:'avec-station',station:{
    debutAbs:sOrigine+50,finAbs:sOrigine+200,garage0:sOrigine+70,garage1:sOrigine+95,cote:-1,
  }});
  assert.notEqual(abandonne,actif);
  let paquets = 0;
  while (f.boite.length) {
    const m = f.boite[0].data;
    if (m.t === 'lots' && m.id === actif) {
      const points = m.geometrie.reduce((n,[,v]) => n+(v instanceof Float64Array ? v.length/8 : v.length),0);
      assert(points <= 512);
      paquets++;
    }
    F.avancerCadre(f);
    if (f.boite.length) assert.equal(f.cuisson,null);
  }
  assert(paquets>1);
  const recu = f.cuisson.brut;
  assert.deepEqual({source:recu.c.sourceTrace,obstacles:recu.decorPur.obstacles,
    abscisses:recu.c.abscissesSource,x:recu.c.x},attendus.get(actif));
  F.detruire(f);
} finally {
  if (sauveDocument === undefined) delete globalThis.document; else globalThis.document = sauveDocument;
  if (sauveWorker === undefined) delete globalThis.Worker; else globalThis.Worker = sauveWorker;
}
