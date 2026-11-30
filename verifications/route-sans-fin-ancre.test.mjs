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
  capacitesRendu:{}, decorEnrichi:true, scene:null, OMBRE:32, profondeurOmbre:()=>0,
  noterBascule:()=>0, performance, curseurMaintien:0, curseurMaintienRetro:0 });
vm.runInContext(['voeuDecor','parametresFluxSansFin','installerPrepareSansFin'].map(extraire).join('\n'),env);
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
