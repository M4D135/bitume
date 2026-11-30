// Rejouer deux cuissons identiques, à travers les mêmes entrées que la préparation de la route sans fin.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const charger = createRequire(import.meta.url);
for (const f of ['circuit','carene','rallye','route-sans-fin','route-sans-fin-fenetre','botanique',
  'saisons','ecologie','vegetation','bords','lieux','destinations','obstacles','decor','solides-physx'])
  charger('../src/'+f+'.js');
const B = globalThis.BITUME, S = B.solidesPhysX;

function cuire(extrait, pasStatique = 0) {
  const appels = [], chauffes = [];
  const monde = {
    addBox(...a) { return appels.push(['boite', ...a]); },
    addTriangleMesh(...a) { return appels.push(['maillage', ...a]); },
    addCompound(...a) { return appels.push(['compose', ...a]); },
    step(dt) {
      assert.equal(dt, 1 / 120);
      assert(appels.every(a => a[0] !== 'compose'), 'aucun mobile ne peut avancer pendant la chauffe');
      chauffes.push(appels.length);
    }
  };
  const m = S.creerMontage(monde), curseur = { iNappe: 0, iStatique: 0, iMobile: 0 };
  let tranches = 1;
  while (!S.insererTranche(m, extrait, curseur, 0, pasStatique)) tranches++;
  return { appels, ids:m.ids, acteurs:m.acteurs, statistiques:m.statistiques, mobiles:m.mobiles, tranches, chauffes };
}

function comparer(extrait) {
  const attendu = cuire(extrait), transferts = [];
  const paquet = S.empaqueterStatiques(extrait.statiques, tampon => transferts.push(tampon));
  const recu = structuredClone({ ...extrait, statiques:paquet }, { transfer:transferts });
  assert(transferts.every(b => b.byteLength === 0), 'les trois tables et les indices quittent réellement l’ouvrier');
  assert.deepEqual(cuire(recu), attendu);
  // Le même Worker reçoit d’autres fenêtres et réutilise les indices des primitives FERRO.
  for (const {g} of extrait.statiques) if (g.indices) assert(g.indices.length && g.vertices.length);
}
const c = B.routeSansFinFenetre.construire({ graine:18496, k0:0, k1:3, sOrigine:0 });
c.stands = { debut:1312, fin:1520, garage0:1386, garage1:1438, cote:-1, vitesse:11 };
B.circuit.preparerStands(c);
const decor = B.decor.construire(c, { qualite:'medium', saison:'ete', vegetation:true, vegetationQualite:'medium', organique:true });
c.obstacles = B.obstacles.creer(decor.obstacles);
const trajet = S.extraire(c,decor);
assert(trajet.statiques.length>500 && trajet.nappes.length>10);
assert(trajet.statiques.some(x=>x.g.vertices) && trajet.statiques.some(x=>x.g.half));
comparer(trajet);

// Maillage libre à indices décalés, instances partageant la table, surfaces distinctes et mobile convexe.
const ind = new Uint16Array([9,0,1,2,9]).subarray(1,4), sommets = new Float32Array([0,0,0, 1,0,0, 0,1,0]);
const g = { pos:[Math.PI,-0,1/3], quaternion:[0,0,Math.SQRT1_2,Math.SQRT1_2], vertices:sommets, indices:ind };
const info = { groupe:1, genre:'maillage', source:'primitive' };
const segments = [
  { g, info:{...info,index:0} },
  { g, info:{...info,index:1,surface:undefined} },
  { g, info:{...info,index:2,surface:null} },
  { g, info:{...info,index:3,surface:'terre'} },
  { g:{...g,indices:[0,1,2]}, info:{genre:'mobile-support',groupe:2,index:4,source:'obstacle'} }
];
const mobile = { shape:'chargement', p:[4,5,6], r:[.01,.02,.03], s:[2,4,3],
  mobilePhysX:{genre:'caisse',masse:35,sections:[[[0,0,0],[1,0,0],[0,1,0],[0,0,1]]]} };
comparer({statiques:segments,nappes:[],mobilesModeles:[mobile],statistiques:{complements:4,obstaclesHistoriques:1}});
comparer({statiques:[],nappes:[],mobilesModeles:[mobile],statistiques:{}});
const fixePuisMobile = {...trajet, statiques:S.empaqueterStatiques(trajet.statiques,()=>{}), mobilesModeles:[mobile]};
const avant = cuire(fixePuisMobile), apres = cuire(fixePuisMobile, 1/120);
assert.deepEqual(avant.chauffes,[]);
assert.deepEqual(apres.appels,avant.appels);
assert.deepEqual(apres.acteurs,avant.acteurs);
assert(apres.chauffes.length>2);
assert(apres.chauffes.every((n,i)=> n>0 && (i===0 || n>apres.chauffes[i-1])));
assert.equal(apres.chauffes.at(-1),trajet.statiques.length+trajet.nappes.length);
assert.deepEqual(cuire({statiques:[],nappes:[],mobilesModeles:[mobile],statistiques:{}},1/120).chauffes,[]);

console.log(trajet.statiques.length+' descripteurs du raccord, maillages libres et mobile identiques après transfert');
