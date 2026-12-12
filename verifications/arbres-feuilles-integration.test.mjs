// Le décor rendu doit encore se cuire dans PhysX et traverser le transport des bosquets.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {chargerPhysX} from './helpers/physx-runtime.mjs';
const require=createRequire(import.meta.url);
for(const f of ['ferro/render-shared','solides-physx','circuit','couverts','carene','botanique','ecologie','saisons','vegetation','bosquets','bords','decor'])require('../src/'+f+'.js');
const B=globalThis.BITUME, X=await chargerPhysX();
let controles=0;
const ok=(n,f)=>{f();controles++;console.log('ok '+n);};
const c=B.circuit.creer(11,{theme:'foret',longueur:2400});
const base={qualite:'high',organique:true,vegetation:true,vegetationQualite:'medium',arbres:40,saison:'ete'};
const direct=B.decor.construire(c,base),progressif=B.decor.construire(c,{...base,decorProgressif:true});
const arbre=o=>o.collision==='tronc';
ok('les troncs solides gardent la primitive FERRO connue de PhysX, les organes restent visuels',()=>{
  const monde=X.createWorld({fixedStep:1/120,maxSubSteps:1,contacts:true});
  const montage=B.solidesPhysX.installer(monde,c,direct);
  assert(montage.ids.length>0);
  const objets=direct.lotsHerbier.flatMap(l=>l.objets);
  const troncs=objets.filter(arbre);assert(troncs.length>0);assert(troncs.every(o=>o.shape==='cylinder'));
  const feuilles=objets.filter(o=>o.boisArbre||o.partieArbre==='feuillage');assert(feuilles.length>0);
  assert(feuilles.every(o=>!o.collision&&!o.solidePhysX));
  monde.step(1/120);
  const p=B.circuit.echantillon(c,600),hit=monde.raycast([p.x,p.y+2,p.z],[0,-1,0],4,{mask:1,staticOnly:true});
  assert(hit.hit,'la chaussée demeure interrogeable après cuisson du décor détaillé');
  B.solidesPhysX.liberer(montage);assert.equal(monde._bodies.size,0);monde.dispose();
});
const bosquets=d=>d.lots.filter(l=>l.bosquets);
const copie=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!['tampon','tamponLoin','paquet','paquetLoin'].includes(k)));
ok('les groupes conservent bois et feuilles dans le transport et la préparation différée',()=>{
  const a=bosquets(direct),b=bosquets(progressif);assert(a.length>0);assert.equal(a.length,b.length);
  for(let k=0;k<a.length;k++) {
    const transport=structuredClone(B.bosquets.serialiser(b[k]));
    const rendu=B.bosquets.rehydrater(transport);assert.equal(rendu.objets.length,0);
    const ombre=rendu.objetsOmbreLointaine().map(copie);rendu.preparerLoin();
    assert.deepEqual(rendu.loin.map(copie),a[k].loin.map(copie));assert.deepEqual(ombre,rendu.loin.map(copie));
    rendu.preparerDetail();assert.deepEqual(rendu.objets.map(copie),a[k].objets.map(copie));
    assert.deepEqual(rendu.centre,a[k].centre);assert.equal(rendu.rayon,a[k].rayon);
    assert.equal(rendu.objets.filter(o=>o.boisArbre).length,rendu.objets.filter(o=>!o.boisArbre).length);
  }
});
ok('en hiver les bosquets caducs gardent leur bois aux mêmes poses, sans feuilles',()=>{
  const hiver=B.decor.construire(c,{...base,saison:'hiver'}),a=bosquets(direct).flatMap(l=>l.objets),b=bosquets(hiver).flatMap(l=>l.objets);
  assert(b.length>0);assert(b.every(o=>o.boisArbre));
  assert.deepEqual(b.map(o=>[o.shape,o.p,o.s,o.r]),a.filter(o=>o.boisArbre).map(o=>[o.shape,o.p,o.s,o.r]));
});
ok('tous les modèles et leurs variantes sont enregistrés, les bosquets restent dans leur enveloppe',()=>{
  const formes=globalThis.FRender.shared.shapes;
  for(const d of [direct,progressif])for(const l of d.lots)for(const o of l.objets.concat(l.loin||[]))
    if(o.shape.startsWith('arbre-')||o.shape.startsWith('bosquet-'))assert(formes.has(o.shape),o.shape);
  for(const e of ['rond','sapin','pin'])for(let v=0;v<B.bosquets.VARIANTES;v++)for(const loin of [false,true]) {
    let n=0;
    for(const bois of [false,true])for(const t of B.bosquets.forme(e,loin,v,bois)) {
      n++;for(const p of t.slice(0,3))assert(p.every(x=>Number.isFinite(x)&&Math.abs(x)<=.500001),`${e}/${v}/${loin}`);
    }
    assert(n<(loin?1500:6000),'budget de cinq arbres dans un bosquet');
  }
});
ok('au premier plan le réglage de végétation sélectionne le modèle botanique indépendamment des collisions',()=>{
  const arbresRendus=d=>d.lots.flatMap(l=>l.objets).filter(o=>o.boisArbre&&o.shape.startsWith('arbre-'));
  const leger=B.decor.construire(c,{...base,qualite:'low',vegetationQualite:'low'});
  const fin=B.decor.construire(c,{...base,qualite:'low',vegetationQualite:'ultra'});
  assert(arbresRendus(leger).some(o=>o.shape.includes('-proche-low')));
  assert(arbresRendus(fin).some(o=>o.shape.includes('-proche-high')));
  assert.deepEqual(fin.obstacles.filter(o=>o.genre==='tronc'),leger.obstacles.filter(o=>o.genre==='tronc'));
  const lots=leger.lots.filter(l=>l.bosquets);
  assert(lots.length>0);
  for(const l of lots){
    assert(l.objets.length && l.loin.length);
    assert(l.objets.every(o=>!o.shape.endsWith('-loin')));
    assert(l.loin.every(o=>o.shape.endsWith('-loin')));
  }
});
ok('les palmes, les stipes et les arbustes ont deux maillages ouverts et des normales sortantes',()=>{
  require('../src/ovale-forges-decor.js');
  const formes=globalThis.FRender.shared.shapes;
  for(const nom of ['alizes-palmes','alizes-stipe','alizes-arbuste']) {
    const proche=formes.get(nom),loin=formes.get(nom+'-loin');
    // Contour constant (David, 12/12/2026) : le lointain garde tous les éléments qui portent la silhouette ;
    // il reste nettement moins cher que le proche (verifications/lod-contour.test.mjs contrôle l'enveloppe).
    assert(proche.length>=1.7*loin.length && loin.length>0);
    for(const t of proche.concat(loin)){
      for(const p of t.slice(0,3))assert(p.every(v=>Number.isFinite(v)&&Math.abs(v)<=.500001));
      for(const n of t.slice(3))assert(Math.abs(Math.hypot(...n)-1)<1e-8);
      if(nom==='alizes-stipe')assert(t[0][0]*t[3][0]+t[0][2]*t[3][2]>0);
    }
  }
  assert(formes.get('alizes-palmes').length+formes.get('alizes-stipe').length<=3000);
  assert(formes.get('alizes-palmes-loin').length+formes.get('alizes-stipe-loin').length<=600);
});
console.log(JSON.stringify({controles,bosquets:bosquets(direct).length}));
