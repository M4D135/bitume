// Un même point de vue avant et après le montage d'une fenêtre. L'image et
// les solides doivent garder les mêmes objets lorsque l'origine de piste avance.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const charger = createRequire(import.meta.url);
for (const m of ['carene','circuit','route-sans-fin','route-sans-fin-fenetre','route-sans-fin-seance',
  'rallye','destinations','saisons','botanique','ecologie','vegetation','bords','decor']) charger('../src/'+m+'.js');
const B = globalThis.BITUME, F = B.routeSansFinFenetre, graine = 4242;
const f = F.creer(graine, { maxSegments: 4 });

function objetsProches(decor, p) {
  const objets = { troncs: [], bois: [], panneaux: [], cabanes: [], plantes: [] };
  const proche = o => o.p && Math.hypot(o.p[0]-p.x,o.p[2]-p.z) < 150;
  const signature = o => [o.shape,...o.p,...o.s,...(o.r || [])]
    .map(x => typeof x === 'number' ? x.toFixed(3) : x).join(',');
  const pied = o => [o.p[0],o.p[2]].map(x => x.toFixed(3)).join(',');
  const piedsSolides = [], piedsVisibles = [];
  // Le cylindre historique est conservé dans le décor physique, tandis que le rendu
  // ne reçoit que le squelette effilé. Contrôler les deux continuités séparément.
  assert.ok(decor.lotsHerbier, 'lots physiques présents après séparation du dessin');
  for (const lot of decor.lotsHerbier) for (const o of lot.objets) {
    if (o.collision !== 'tronc' || !proche(o)) continue;
    objets.troncs.push(signature(o)); piedsSolides.push(pied(o));
  }
  for (const lot of decor.lots) for (const o of lot.objets) {
    if (!proche(o)) continue;
    assert.notEqual(o.collision, 'tronc', 'le cylindre physique ne double pas le bois visible');
    const famille = o.boisArbre ? 'bois' : o.solidePhysX?.genre === 'publicite' ? 'panneaux'
      : o.collision === 'cabane' ? 'cabanes' : o.shape?.endsWith('-val') ? 'plantes' : null;
    if (famille) objets[famille].push(signature(o));
    if (o.boisArbre) piedsVisibles.push(pied(o));
  }
  assert.deepEqual(piedsVisibles.sort(),piedsSolides.sort(),'un bois visible pour chaque tronc physique, au même pied');
  for (const liste of Object.values(objets)) liste.sort();
  return objets;
}
const construire = c => B.decor.construire(c, { qualite:'low', organique:true, saison:'ete', vegetation:true });
let ancienDecor = construire(f.c), extensions = 0, retraits = 0;
const comptes = { troncs: 0, bois: 0, panneaux: 0, cabanes: 0, plantes: 0 };
for (let s = 0; s < 8000; s += 140) {
  const ancien = f.c, c = F.avancer(f,[s]);
  if (ancien === c) continue;
  if (ancien.sansFinFenetre.k0 !== c.sansFinFenetre.k0) retraits++; else extensions++;
  const pose = trace => B.circuit.echantillon(trace,s-trace.sansFinFenetre.sOrigine);
  const a = pose(ancien), b = pose(c);
  for (const axe of ['x','y','z','cap']) assert.equal(b[axe],a[axe],axe+' au mètre '+s);
  const decor = construire(c), avant = objetsProches(ancienDecor,a), apres = objetsProches(decor,b);
  for (const famille in comptes) {
    assert.deepEqual(apres[famille],avant[famille],famille+' déplacés au mètre '+s);
    comptes[famille] += avant[famille].length;
  }
  ancienDecor = decor;
}
assert.ok(retraits >= 2 && extensions >= 2);
for (const [famille,n] of Object.entries(comptes)) assert.ok(n > 0, famille+' non exercés');
console.log('Raccords mesurés', {extensions,retraits,...comptes});

// Traverser une station, puis regarder dans le rétroviseur 300 m après sa sortie.
const seance = B.routeSansFinSeance.creer({ graine });
B.routeSansFinSeance.avancer(seance,[0],1);
const station = seance.station;
assert.ok(station);
for (let s = 0; s < station.finAbs + 305; s += 10) {
  B.routeSansFinSeance.avancer(seance,[s-seance.cPorteur.sansFinFenetre.sOrigine],1);
  assert.equal(seance.station.debutAbs,station.debutAbs);
}
const plusLoin = station.finAbs + 600;
B.routeSansFinSeance.avancer(seance,[plusLoin-seance.cPorteur.sansFinFenetre.sOrigine],1);
assert.ok(seance.station.debutAbs > station.debutAbs);

// Au palier moyen, l'herbe épouse les triangles du sol. Un masque de circuit
// fermé ou un semis dépendant de la taille de la fenêtre change ces plaques.
const prairie = F.creer(graine, { maxSegments: 4 });
const construirePrairie = c => B.decor.construire(c, { qualite:'medium', organique:true, saison:'ete', vegetation:true });
function tapis(decor, pose) {
  const vue = [];
  for (const lot of decor.lots) for (const o of lot.objets) if (o.groundCover && Math.hypot(o.p[0]-pose.x,o.p[2]-pose.z) < 120) {
    vue.push([o.shape,...o.p.map(x => x.toFixed(3)),...o.s.map(x => x.toFixed(3))].join(','));
  }
  assert.ok(vue.length > 200);
  return vue.sort();
}
let dernierDecor = construirePrairie(prairie.c), nbRaccords = 0;
for (let s = 0; s < 3200 && nbRaccords < 2; s += 140) {
  const ancien = prairie.c, c = F.avancer(prairie,[s]);
  if (c === ancien) continue;
  const p = B.circuit.echantillon(ancien,s-ancien.sansFinFenetre.sOrigine);
  const nouveauDecor = construirePrairie(c);
  assert.deepEqual(tapis(nouveauDecor,p),tapis(dernierDecor,p),'plaques de prairie au mètre '+s);
  dernierDecor = nouveauDecor;
  nbRaccords++;
}
assert.equal(nbRaccords,2);
