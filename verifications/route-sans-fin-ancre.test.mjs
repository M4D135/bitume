// Faire évoluer le gouverneur entre deux préparations, avec les fonctions réellement appelées par le jeu.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const charger = createRequire(import.meta.url);
charger('../src/graphismes.js');
charger('../src/saisons.js');
const B = globalThis.BITUME;
B.public = {};
const jeu = readFileSync(new URL('../src/jeu.js',import.meta.url),'utf8');
function extraire(nom) {
  const debut = jeu.indexOf('  function '+nom+'(');
  assert.ok(debut >= 0,nom);
  return jeu.slice(debut,jeu.indexOf('\n  }',debut)+4);
}
const rendu = { setWorld() {}, setLots() {}, setNappes() {} };
let liberes = 0;
const vue = () => ({ liberer() { liberes++; } });
const env = vm.createContext({ B, rendu, retro: { rendu, vuePublic:vue() }, lotsGlaces:()=>[],
  reglages:{ qualite:'auto', saison:'ete', vegetation:'off' }, etatProfils:{ decor:'low' },
  capacitesRendu:{}, decorEnrichi:true, directionNatureReference:null, scene:null, OMBRE:32, profondeurOmbre:()=>0,
  noterBascule:()=>0, performance, curseurMaintien:0, curseurMaintienRetro:0 });
vm.runInContext(['voeuDecor','parametresFluxSansFin','installerPrepareSansFin','lotsPrincipaux'].map(extraire).join('\n'),env);
const initial = env.voeuDecor('ete'), publicDepart = {}, vueDepart = vue();
const session = { conditions:{saison:'ete'}, sc:env.scene = {voeuDecor:initial, public:publicDepart, vuePublic:vueDepart} };
const depart = env.parametresFluxSansFin(session);
assert.equal(depart.ancre,'low');
assert.equal(depart.vegetationQualite,'off');
env.etatProfils.decor = 'high';
env.reglages.vegetation = 'high';
function avancer(k0) {
  const params = env.parametresFluxSansFin(session);
  assert.deepEqual(params.decorOptions,depart.decorOptions);
  session.sc = env.installerPrepareSansFin(0,{ c:{sansFinFenetre:{k0}}, decor:{atmosphere:{},lots:[]}, params });
  assert.equal(session.sc.voeuDecor,initial);
}
avancer(0);
assert.equal(session.sc.public,publicDepart);
assert.equal(session.sc.vuePublic,vueDepart);
assert.equal(liberes,0);
avancer(1);
assert.equal(session.sc.public,null);
assert.equal(env.retro.vuePublic,null);
assert.equal(liberes,2);
// Une nouvelle séance bénéficie du nouveau choix graphique en partant.
assert.equal(env.parametresFluxSansFin(null).decorOptions.qualite,'high');
assert.equal(env.parametresFluxSansFin(null).decorOptions.vegetationQualite,'high');

// Les deux contextes préparent les objets de la future scène sans la rendre visible.
let temps = 0;
const appels = [];
function moteurTest(nom) {
  const ouvrir = (type, liste) => ({
    liste, preparer(i) { appels.push([nom,type,i]); },
    liberer() { appels.push([nom,type,'libre']); },
  });
  return {preparerNappesEnAttente: liste => ouvrir('terrain',liste),
    preparerLotsEnAttente: liste => ouvrir('lots',liste)};
}
const principal = moteurTest('principal'), miroir = moteurTest('miroir');
const source = [{centre:[9999,0,0]}, {centre:[30,0,0]}, {centre:[390,0,0]}];
const decorFutur = {lots:source, nappes:[{},{},{}], atmosphere:{}};
const b = {routeSansFinSeance:{REPRISE_DECOR:1500,RECUL_STATION:450},circuit:{echantillon:(_c,s)=>({x:s,z:0})}};
const moteurEnAttente = vm.createContext({B:b,rendu:principal,retro:{rendu:miroir},
  performance:{now:()=>++temps},lotsGlaces:d=>d.lots.slice()});
vm.runInContext(['preparerRenduSansFin','lotsPrincipaux'].map(extraire).join('\n'),moteurEnAttente);
const seance = {seance:{},course:{c:{longueur:1550,sansFinFenetre:{sOrigine:0}},
  voitures:[{humain:true,etat:{s:20,_physx:{x:20,z:0}}}]}};
const attente = moteurEnAttente.preparerRenduSansFin({},decorFutur,seance);
assert.equal(appels.length,0);
assert(!attente.avancer(.5));
assert.equal(appels.length,1);
while(!attente.avancer(.5)) {}
for (const vue of ['principal','miroir']) {
  assert.deepEqual(appels.filter(([v,t])=>v===vue&&t==='terrain').map(a=>a[2]),[0,1,2]);
  assert.deepEqual(appels.filter(([v,t])=>v===vue&&t==='lots').map(a=>a[2]),[1,2]);
}
assert.notEqual(attente.glaces.liste,attente.principal.liste);
attente.liberer();
assert.equal(appels.filter(a=>a[2]==='libre').length,4);
assert(attente.avancer(.5));

// La future station détermine où ce monde sera réellement adopté. Sur cette graine,
// la première fenêtre finit à 2806 m mais les stands restent visibles jusqu'à 1970 m.
for (const m of ['circuit','route-sans-fin','route-sans-fin-fenetre','route-sans-fin-seance']) charger('../src/'+m+'.js');
const piste = B.routeSansFinSeance.creer({graine:18496});
B.routeSansFinSeance.avancer(piste,[0],1);
const memeStation = B.routeSansFinSeance.anticiper(piste,[260]);
const futureStation = B.routeSansFinSeance.anticiper(piste,[830]);
assert.equal(memeStation.cleStation,piste.cleStation);
assert.notEqual(futureStation.cleStation,piste.cleStation);

function abscissesPreparees(courant,stationCible,positions) {
  const abscisses = [];
  moteurEnAttente.B = {...B,circuit:{echantillon:(c,s)=>{
    abscisses.push(s);
    return {x:s,z:0};
  }}};
  const session = {seance:courant,course:{c:courant.c,voitures:positions.map(s => ({humain:true,etat:{s}}))}};
  const preparation = moteurEnAttente.preparerRenduSansFin({},decorFutur,session,stationCible);
  preparation.liberer();
  return abscisses;
}
assert.deepEqual(abscissesPreparees(piste,memeStation.cleStation,[830]),[1306]);
assert.deepEqual(abscissesPreparees(piste,futureStation.cleStation,[830,430]),[1970,1570]);
assert.deepEqual(abscissesPreparees(piste,null,[830]),[1970]);
const decalee = {...piste,c:{...piste.c,sansFinFenetre:{sOrigine:900}}};
assert.deepEqual(abscissesPreparees(decalee,futureStation.cleStation,[530,110]),[1070,650]);
assert.deepEqual(abscissesPreparees({...decalee,station:null,cleStation:null},null,[530]),[1306]);
