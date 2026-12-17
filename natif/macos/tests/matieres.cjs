// node natif/macos/tests/matieres.cjs [--decor]  (aucun fichier produit)
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('../../../src/ferro/render-shared.js');
require('../../../src/textures.js');
const {noms,groupes,lecture}=globalThis.BITUME.textures;
const {materialLibrary,materials}=globalThis.FRender;
const lire=nom=>fs.readFileSync(path.resolve(__dirname,'..',nom),'utf8');
const definition=lire('Definition.hpp'),metal=lire('Piste.metal');
function tableau(nom){
  return JSON.parse('['+definition.split(nom+'[]={')[1].split('};')[0]+']');
}
assert.equal(noms.length,47);
assert.deepEqual(tableau('nomsMatieres'),noms);
assert.deepEqual(tableau('nomsFamilles'),groupes.map(g=>g[1]));
const familles=tableau('familleMatiere');
assert.equal(familles.length,noms.length);
for(const [i,[,,indices]] of groupes.entries())for(const k of indices)assert.equal(familles[k],i,noms[k]);

// Les lignes compactes de Metal sont complétées par des zéros en fin de ligne.
const table=JSON.parse(metal.match(/recettesFerro\[30\]\[8\]\s*=\s*([^;]+);/)[1]
  .replaceAll('{','[').replaceAll('}',']'));
const inverse=[];
noms.forEach((_,i)=>inverse[lecture(i)]=i);
const recettes=Array.from({length:30},()=>Array(8).fill(0));
for(const {id,layer,name} of materialLibrary){
  assert(Number.isInteger(id*8),name);
  recettes[Math.floor(id)][(id*8)%8]=inverse[layer];
}
assert.deepEqual(table.map(l=>l.concat(Array(8-l.length).fill(0))),recettes);
assert.equal(inverse[46],43);
assert.deepEqual([materials.rustySteel,materials.oliveBark,materials.leafLitter]
  .map(id=>table[Math.floor(id)][id*8%8]),[32,42,44]);
console.log(noms.length,'réglages,',groupes.length,'familles,',materialLibrary.length,'recettes FERRO conformes');

if(process.argv.includes('--decor')){
  const {catalogue,circuit,paysage,sousBois,pigment}=require('../decor.cjs');
  for(const {id,name} of materialLibrary)assert.equal((pigment(0,0,0,id)>>>24)/8,id,name);
  for(const k of catalogue.filter(k=>k.theme==='foret')){
    const c=circuit(k),d=paysage(c,'automne'),lots=sousBois(c,d);
    const poses=lots.flatMap(l=>l.objets),humus=poses.filter(o=>o.shape==='humus-val');
    assert(humus.length>0&&2*humus.length===poses.length);
    assert(humus.every(o=>o.mat===materials.leafLitter));
    assert.equal(sousBois(c,{...d,saison:{neige:true}}).length,0);
    console.log(k.id,humus.length,'fougères avec litière,',lots.length,'lots, aucun sous la neige');
  }
}
