import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/textures.js';

const T=globalThis.BITUME.textures;
const machine={limite:8192,modeste:false,memoire:8};
const plan=(v={},q='high',max=false,m=machine)=>T.calculer(v,q,max,m);
test('toutes les couches de matière et le granulat de la chaussée ont une famille unique',()=>{
  const indices=T.groupes.flatMap(g=>g[2]).sort((a,b)=>a-b);
  assert.deepEqual(indices,Array.from({length:47},(_,i)=>i));
  assert.equal(T.noms.length,47);
  assert.equal(T.noms[15],'Gomme des pneus');
  assert.equal(T.noms[37],'Cuir grainé');
  const c=plan();
  assert.equal(c.size,512);assert.equal(c.anisotropy,8);
  assert(c.layers.every(l=>l.size===512&&l.tile===1&&l.near===1&&l.far===1));
});
test('les préférences 0.2.514 du granulat restent distinctes des nouveaux sols World',()=>{
  const anciens=T.normaliser({couches:{43:{taille:256,motif:80}}});
  const c=plan(anciens);
  assert.equal(T.noms[43],'Granulat du bitume');
  assert.equal(T.lecture(43),46);
  assert.equal(new Set(T.groupes.flatMap(g=>g[2]).map(T.lecture)).size,47);
  assert.deepEqual(c.layers[46],{size:256,tile:.8,near:1,far:1});
  assert.equal(c.layers[43].size,512);
  anciens.couches[44]={taille:128,motif:140};
  const r=plan(JSON.parse(JSON.stringify(anciens)));
  assert.equal(r.layers[43].size,128);assert.equal(r.layers[43].tile,1.4);
  assert.deepEqual(r.layers[46],c.layers[46]);
});
test('les préférences individuelles priment sur la famille sans modifier les matières voisines',()=>{
  const c=plan({familles:{tissu:{taille:256,pres:-1,loin:1,motif:80}},couches:{21:{taille:128,motif:150}}});
  assert.deepEqual(c.layers[21],{size:128,tile:1.5,near:1,far:1});
  assert.deepEqual(c.layers[37],{size:256,tile:.8,near:.5,far:2});
  assert.equal(c.layers[15].size,512);
  assert.equal(plan({familles:{terrain:{taille:1024}}}).size,1024);
  assert.equal(plan({source:256,familles:{terrain:{taille:1024}}}).layers[4].size,256);
});
test('les niveaux de la pyramide, le pic de cuisson et la limite matérielle déterminent la taille',()=>{
  assert.equal(T.octets(512),46*8*Array.from({length:10},(_,i)=>(512>>i)**2).reduce((a,b)=>a+b));
  assert.equal(plan({},'auto',false,{...machine,modeste:true}).size,256);
  assert.equal(plan({},'high',true).size,1024);
  assert.equal(plan({},'high',true).anisotropy,16);
  assert.equal(plan({budget:8192},'high',true).size,2048);
  assert.equal(plan({budget:8192},'high',true,{...machine,limite:512}).size,512);
  assert.equal(plan({},'high',true,{...machine,memoire:96}).size,4096);
  assert.equal(plan({budget:128,source:2048}).size,256);
});
test('Maximale accepte une définition explicite au-delà de la RAM estimée, dans la limite du GPU',()=>{
  assert.equal(plan({source:4096},'high',true).size,4096);
  assert.equal(plan({source:16384},'high',true).size,8192);
  assert.equal(plan({budget:128,source:4096},'high',true).size,256);
  assert.equal(plan({budget:-1,source:4096}).size,4096);
  assert.equal(plan({budget:-1},'high',true).size,1024);
  assert.equal(plan({source:4096}).size,1024);
  assert.equal(plan({familles:{tissu:{taille:2048}}},'high',true).layers[37].size,2048);
});
test('les réglages rechargés restent finis et la transition est strictement croissante',()=>{
  const r=T.normaliser({source:333,budget:Infinity,filtre:3,proche:212,loin:-8,couches:{15:{taille:999,motif:0,pres:NaN,loin:44}}});
  assert.deepEqual([r.source,r.budget,r.filtre,r.proche,r.loin],[0,0,0,212,213]);
  assert.deepEqual(r.couches[15],{taille:0,motif:25,pres:0,loin:3});
  assert.deepEqual(T.normaliser(JSON.parse(JSON.stringify(r))),r);
});

// 0.2.512 (15/12/2026) — groupes de résolution de FERRO 0.3.91. Mémoire exacte du plan, règle du profil, accord avec le
// moteur, pic affiché et repli quand une allocation est refusée.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const TISSU=[19,20,21,34,35,36,37];
test('au réglage par défaut un seul groupe : Fine 512 px 123 Mio, Maximale 1 024 px 491 Mio',()=>{
  const fine=plan(),maxi=plan({},'high',true);
  assert.deepEqual(fine.definitions,[{taille:512,couches:Array.from({length:46},(_,i)=>i),octets:T.octets(512)}]);
  assert.deepEqual([fine.octets,fine.mio,fine.anisotropy],[T.octets(512),123,8]);
  assert.deepEqual([maxi.size,maxi.definitions.length,maxi.octets,maxi.mio,maxi.anisotropy],[1024,1,T.octets(1024),491,16]);
  assert.equal(plan({},'auto',false,{...machine,modeste:true}).mio,Math.round(T.octets(256)/1048576));
});
test('une famille réduite libère sa mémoire ; une famille relevée n’entraîne plus les autres quand la source suit le profil',()=>{
  const bas=plan({familles:{tissu:{taille:256}}});
  assert.deepEqual(bas.definitions.map(d=>[d.taille,d.couches.length]),[[512,39],[256,7]]);
  assert.equal(bas.octets,T.octetsGroupe(512,39)+T.octetsGroupe(256,7));assert(bas.octets<T.octets(512));
  assert.deepEqual(bas.definitions[1].couches,TISSU);
  const haut=plan({familles:{terrain:{taille:1024}}});
  assert.equal(haut.size,1024);assert.equal(haut.layers[0].size,1024);assert.equal(haut.layers[15].size,512);
  assert.deepEqual(haut.definitions.map(d=>[d.taille,d.couches.length]),[[1024,10],[512,36]]);
  assert.equal(haut.mio,Math.round((T.octetsGroupe(1024,10)+T.octetsGroupe(512,36))/1048576));
  // Source explicite : toutes les matières sans définition propre la suivent, comme avant.
  assert(plan({source:1024,familles:{terrain:{taille:1024}}}).layers.every(l=>l.size===1024));
  // Le granulat (entrée GPU 46) relit le gravier (couche 4) : la couche 4 réside à la plus grande des deux.
  const granulat=plan({familles:{terrain:{taille:256}}});
  assert.equal(granulat.layers[4].size,256);assert(granulat.definitions.find(d=>d.couches.includes(4)).taille===512);
});
test('le plan local est celui du moteur FERRO installé',()=>{
  const context=vm.createContext({});
  for(const file of ['moteur/renderer.js','ferro/webgpu-shaders.js','ferro/webgpu-renderer.js'])vm.runInContext(readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),context);
  const moteur=context.FRenderWebGPU.materialResidence;assert.equal(typeof moteur,'function');assert.equal(globalThis.FRenderWebGPU,undefined);
  const cas=[[{}],[{familles:{tissu:{taille:256}}}],[{familles:{terrain:{taille:2048}},couches:{4:{taille:64}}},'high',true],
    [{couches:{0:{taille:64},6:{taille:128},15:{taille:256},21:{taille:1024}},familles:{piste:{taille:128}}},'high',true],[{source:4096,familles:{decor:{taille:512},bois:{taille:256},metal:{taille:128}}},'high',true]];
  for(const [v,q='high',max=false] of cas){
    const c=plan(v,q,max),p=moteur({size:c.size,layers:c.layers},machine.limite);
    assert.deepEqual(c.definitions,Array.from(p.groups,g=>({taille:g.size,couches:Array.from(g.layers),octets:g.bytes})),JSON.stringify(v));
    assert.equal(c.octets,p.bytes);
  }
});

// Faux panneau : ce que installer() lit et écrit.
function panneau(){
  const elements={},champ={ownerDocument:{createElement:()=>({value:'',textContent:''})},listeners:{},
    querySelector(sel){const id=sel.slice(1);return elements[id]||(elements[id]={id,min:0,max:500,style:{setProperty(k,v){this[k]=v;}},value:'',textContent:'',title:'',disabled:false,options:[],
      replaceChildren(){this.options=[];this.value='';},appendChild(o){this.options.push(o);if(this.options.length===1)this.value=o.value;},addEventListener(){}});},
    addEventListener(type,f){this.listeners[type]=f;}};
  champ.querySelector('#tx-groupe');return {champ,el:id=>elements['tx-'+id]};
}
function moteurFactice({refuse=()=>false}={}){
  const residence={source:512,bytes:T.octets(512),peak:null};
  return {appels:[],stats:{bootBake:{groundSize:512,bytes:{ground:T.octets(512)},residence}},
    materialPlan(c){return {transition:{peak:residence.bytes+(c.octets!==residence.bytes?c.octets+T.octetsGroupe(c.size,1):0),fresh:c.octets!==residence.bytes?c.octets:0}};},
    async setMaterialSampling(c){this.appels.push(c);if(refuse(c))throw Error('Allocation des matières impossible');
      residence.peak=this.materialPlan(c).transition.peak;Object.assign(residence,{source:c.size,bytes:c.octets});this.stats.bootBake.groundSize=c.definitions[0].taille;this.stats.bootBake.bytes.ground=c.octets;return true;}};
}
test('le panneau affiche la mémoire exacte, les définitions et le pic prévu du prochain changement',async()=>{
  const {champ,el}=panneau(),r=moteurFactice(),reglages={qualite:'high',sansReduction:'non',textures:T.normaliser(),texturesMax:T.normaliser()};
  const ui=T.installer({champ,reglages,materiel:()=>machine,moteur:()=>r,sauver(){}});
  ui.afficher();
  assert.equal(el('etat').textContent,'Source 512 px · 123 Mio · filtrage 8×');
  assert.match(el('etat').title,/^Pic de mémoire du prochain changement ≈ 123 Mio\./);
  reglages.textures.familles.tissu.taille=256;ui.afficher();
  assert.equal(el('etat').textContent,'Source 512 px · '+Math.round((T.octetsGroupe(512,39)+T.octetsGroupe(256,7))/1048576)+' Mio en 512 + 256 px · filtrage 8×');
  const prevu=T.octets(512)+T.octetsGroupe(512,39)+T.octetsGroupe(256,7)+T.octetsGroupe(512,1);
  assert.match(el('etat').title,new RegExp('≈ '+Math.ceil(prevu/1048576)+' Mio\\.'));
  await ui.appliquer();
  assert.equal(r.appels.length,1);assert.match(el('etat').title,new RegExp('dernier changement : '+Math.ceil(prevu/1048576)+' Mio'));
});
test('une allocation refusée rétablit le dernier réglage appliqué, sinon garde la source résidente',async()=>{
  const {champ,el}=panneau(),r=moteurFactice({refuse:c=>c.size>=1024}),sauvegardes=[];
  const reglages={qualite:'high',sansReduction:'non',textures:T.normaliser({familles:{tissu:{taille:256}}}),texturesMax:T.normaliser()};
  const ui=T.installer({champ,reglages,materiel:()=>machine,moteur:()=>r,sauver(){sauvegardes.push(JSON.stringify(reglages.textures));}});
  await ui.appliquer();assert.equal(r.appels.length,1);
  reglages.textures.familles.terrain.taille=1024;reglages.textures=T.normaliser(reglages.textures);
  await ui.appliquer();
  assert.equal(r.appels.length,2);assert.equal(reglages.textures.familles.terrain.taille,0,'réglage précédent rétabli');
  assert.equal(reglages.textures.familles.tissu.taille,256);assert.equal(sauvegardes.length,1);
  assert.match(el('etat').textContent,/^Réglage impossible · réglage précédent rétabli \(109 Mio\)$/);
  // Premier changement refusé du profil : la source résidente est gardée et enregistrée.
  const {champ:c2,el:el2}=panneau(),r2=moteurFactice({refuse:c=>c.size>=1024}),reglages2={qualite:'high',sansReduction:'non',textures:T.normaliser({source:2048}),texturesMax:T.normaliser()};
  const ui2=T.installer({champ:c2,reglages:reglages2,materiel:()=>({...machine,memoire:96}),moteur:()=>r2,sauver(){}});
  await ui2.appliquer();
  assert.equal(reglages2.textures.source,512);assert.equal(el2('etat').textContent,'Réglage impossible · source conservée à 512 px');
});
test('le premier atlas suit les petits profils homogènes, sans plafonner les matières finales',async()=>{
  const {champ}=panneau(),r=moteurFactice();
  const reglages={qualite:'auto',sansReduction:'non',textures:T.normaliser(),texturesMax:T.normaliser({source:1024})};
  const m={...machine};
  const ui=T.installer({champ,reglages,materiel:()=>m,moteur:()=>r,sauver(){}});
  assert.equal(ui.tailleInitiale(),512);
  assert.equal(ui.tailleInitiale(true),256);
  m.modeste=true;
  assert.equal(ui.tailleInitiale(),256);
  reglages.qualite='low';
  m.modeste=false;
  assert.equal(ui.tailleInitiale(),256);
  reglages.textures=T.normaliser({source:128});
  assert.equal(ui.tailleInitiale(),128);
  reglages.textures=T.normaliser({source:256,familles:{terrain:{taille:128}}});
  assert.equal(ui.tailleInitiale(),512,'le catalogue mixte conserve la base de secours');
  reglages.qualite='high';reglages.sansReduction='oui';
  assert.equal(ui.tailleInitiale(true),512);
  assert.equal(r.appels.length,0);
  await ui.appliquer();
  assert.equal(r.appels.at(-1).size,1024);
  assert.equal(r.appels.at(-1).anisotropy,16);
});
