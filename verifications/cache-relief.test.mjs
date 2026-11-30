import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/cache-relief.js';
for (const nom of ['circuit','couverts','ecologie','saisons','destinations','decor'])
  await import('../src/'+nom+'.js');

test('relief : la copie persistée précède le creusement ; grille et pigments restitués au bit',()=>{
  const C=BITUME.cacheRelief, plans=()=>[new Float32Array(6),new Float32Array(6),null,new Uint8Array(6),null];
  const r={rapport:{}}, a=plans(); let calculs=0;
  C.grille(r,3,2,-350,42,18,a,()=>{calculs++;a[0][4]=127.125;a[1][1]=230.5;a[3][0]=197;});
  const bloc=r.bloc; a[0][4]=23;
  const b=plans(), seconde={bloc,rapport:{}};
  C.grille(seconde,3,2,-350,42,18,b,()=>calculs++);
  assert.equal(calculs,1); assert.equal(seconde.rapport.source,'indexeddb');
  assert.equal(b[0][4],127.125);assert.equal(b[1][1],230.5);assert.equal(b[3][0],197);
  C.grille({bloc,rapport:{}},3,2,-351,42,18,plans(),()=>calculs++);
  C.grille({bloc:bloc.slice(0,-1),rapport:{}},3,2,-350,42,18,plans(),()=>calculs++);
  assert.equal(calculs,3,'une grille tronquée ou déplacée impose le calcul');
});

test('un départ Solo prépare puis recharge le relief du circuit avec ses vrais tampons', () => {
  const B = globalThis.BITUME;
  const c = B.circuit.creer(11,{theme:'foret',longueur:4200});
  const cacheRelief = {rapport:{}};
  const options = {qualite:'low',vegetation:false,saison:'ete',cacheRelief};
  const froid = B.decor.construire(c,options);
  assert.ok(cacheRelief.bloc);
  const chaud = B.decor.construire(c,options);
  assert.equal(cacheRelief.rapport.source,'indexeddb');
  assert.deepEqual(chaud.maillageSol.H,froid.maillageSol.H);
});

test('une grille interrompue reste privée et un cache valide évite de reprendre le relief', () => {
  const C = globalThis.BITUME.cacheRelief;
  const valeurs = new Float32Array(2), cache = {rapport:{}};
  let executions = 0;
  function* calculer() {
    executions++; valeurs[0] = 24;
    yield 'première rangée';
    valeurs[1] = 71;
  }
  const grille = () => C.grilleEtapes(cache,2,1,0,0,18,[valeurs],calculer);
  const interrompue = grille();
  assert.equal(interrompue.next().value,'première rangée');
  interrompue.return();
  assert.equal(cache.bloc,null);
  assert.deepEqual([...grille()],['première rangée']);
  assert.ok(cache.bloc instanceof ArrayBuffer);
  valeurs.fill(0);
  assert.deepEqual([...grille()],[]);
  assert.deepEqual([...valeurs],[24,71]);
  assert.equal(executions,2);
});

test('Val-Brûlé produit les mêmes arbres, surfaces et couleurs en chargeant son relief par étapes', () => {
  const B = globalThis.BITUME;
  const circuit = B.circuit.creer(11,{theme:'foret',longueur:4200});
  const options = {qualite:'low',vegetation:false,saison:'hiver'};
  const direct = B.decor.construire(circuit,options);
  const phases = new Set(), cache = {rapport:{}};
  const travail = B.decor.construireEtapes(circuit,{...options,cacheRelief:cache},{budget:0});
  let etape = travail.next();
  while (!etape.done) {
    phases.add(etape.value);
    etape = travail.next();
  }
  for (const nom of ['route-lots','terrain-altitudes','terrain-tuiles','arbres-bords','arbres-terrain','saison-pigments'])
    assert.ok(phases.has(nom),nom);
  const decor = etape.value;
  assert.deepEqual(decor.arbres,direct.arbres);
  assert.equal(decor.nappes.length,direct.nappes.length);
  for (let k = 0; k < decor.nappes.length; k++) {
    const a = decor.nappes[k], b = direct.nappes[k];
    assert.deepEqual(a.sommets,b.sommets);
    assert.deepEqual(a.indices,b.indices);
    assert.deepEqual(a.surfacesPhysX,b.surfacesPhysX);
    assert.deepEqual(a.herbeTriangles,b.herbeTriangles);
  }
});
