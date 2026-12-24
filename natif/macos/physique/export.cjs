// Assemblage hors ligne du code de jeu. Aucun Node ni serveur dans l'application.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

assert.equal(process.argv.length, 3, 'node physique/export.cjs DOSSIER_RESSOURCES');
const dossier = path.resolve(process.argv[2]);
const racine = path.resolve(__dirname, '../../../src');
const lire = nom => fs.readFileSync(path.join(racine, nom + '.js'), 'utf8');
const jeu = lire('jeu');
const version = jeu.match(/const PHYSIQUE = '(p\d+)'/)[1];
assert.equal(version, 'p65', 'Requalifier le pont Metal pour le nouveau profil de conduite');
const catalogue = vm.runInNewContext(jeu.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1]);
assert.equal(catalogue.length, 9);
const modules = [
  'ferro/physx-runtime', 'ferro/physx', 'ferro/render-shared', 'solides-physx',
  'carene', 'circuit', 'couverts', 'circuit-raccords-data', 'circuit-raccords',
  'route-des-cimes', 'route-des-cimes-decor', 'coniferes-alpins', 'marseille', 'marseille-relief-data',
  'marseille-bati-data', 'marseille-bati', 'marseille-frioul-data', 'marseille-frioul', 'marseille-decor',
  'destinations', 'virages', 'ferro/vehicle-dynamics', 'pneus', 'usure-pneus', 'chaussee', 'conduite',
  'degats', 'contacts', 'obstacles', 'strategie-stands', 'chronometrage', 'course',
  'ecologie', 'saisons', 'soleil', 'bords', 'baikal', 'batiments', 'lieux',
  'lagon', 'ovale-forges-decor', 'decor', 'physique', 'feu-moteur', 'meteo', 'grele', 'niveaux-realisme', 'conditions-course', 'reseau', 'pneus-reseau',
  'trafic-civil', 'mouvements-stand-data', 'mouvements-stand'
];
const morceaux = modules.map(nom => '// ' + nom + '.js\n' + lire(nom));
// Formes sculptées de casque (sans embarquer voiture.js dans physique-p65.js).
const casques = require('../scene.cjs').descripteursCasque();
morceaux.push(`BITUME.voiture = Object.assign(BITUME.voiture || {}, { FORMES: ${JSON.stringify(casques)} });`);
// equipe-stands.js appelle FRender.forme pour inscrire ses volumes sculptés ;
// exposer un réceptacle temporaire pour qu'il émette les noms bitume-stand-*
// présents dans personnages.btd au lieu du repli 'bevel'.
morceaux.push(`(function(){
  const _ancienFR=globalThis.FRender;
  globalThis.FRender={forme(){}};
  // equipe-stands.js
  ${lire('equipe-stands')}
  if(_ancienFR===undefined)delete globalThis.FRender;else globalThis.FRender=_ancienFR;
})();`);
morceaux.push('// pilote-piste.js\n' + lire('pilote-piste'));
// Les pots utilisent les mêmes cotes que la monoplace exportée. Charger
// seulement les deux constantes, sans initialiser les maillages de voiture.js.
const voiture = lire('voiture');
const arriere = voiture.match(/const ARRIERE_126CK = Object\.freeze\((\{[^}]+\})\);/);
const avance = voiture.match(/const AVANCE_ROBE = ([.\d]+);/);
assert(arriere && avance, 'Géométrie des échappements à vérifier');
morceaux.push(`(function(B){
  const globalThis={BITUME:{conduite:B.conduite,carene:B.carene,
    voiture:{ARRIERE_126CK:{...${arriere[1]},...${JSON.stringify(require('../Echappements.cjs').cotes)}},AVANCE_ROBE:${avance[1]}}}};
  ${lire('echappement')}
  B.echappement=globalThis.BITUME.echappement;
})(globalThis.BITUME);`);
morceaux.push(fs.readFileSync(path.join(__dirname,'pots.js'),'utf8'));
morceaux.push('globalThis.catalogueMetal=' + JSON.stringify(catalogue));
// Reproduire empreinte_sources() de construire.py. Les revues du protocole
// portent donc sur le même tracé et les mêmes modules que la page web.
const h = require('node:crypto').createHash('sha256');
function ajouter(nom) {
  h.update(nom+'\0').update(fs.readFileSync(path.resolve(racine,'..',nom))).update('\0');
}
function parcourir(dossier){
  for(const f of fs.readdirSync(path.resolve(racine,'..',dossier),{withFileTypes:true}).sort(
    (a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
    const nom=dossier+'/'+f.name;
    if(f.isDirectory()) parcourir(nom);
    else if(f.isFile()) ajouter(nom);
  }
}
parcourir('src');
ajouter('construire.py');
const revision=h.digest('hex');
const bloc=(debut,fin)=>{
  const i=jeu.indexOf(debut),j=jeu.indexOf(fin,i+1);
  assert(i>=0 && j>i && jeu.indexOf(debut,i+1)<0, 'Contrat salon à revoir : '+debut);
  return jeu.slice(i,j);
};
const protocole=[
  bloc('  const VERSION_CHOIX_PNEUS =','  const nomPilote =').replace('__REVISION_PISTES__',revision),
  bloc('  function pilotesSalle(', '  function majSalon('),
  bloc('  function meteoPourConditions(', '  function surfaceAnnoncee('),
  bloc('  function paireTroll(', '  function statutTrollEnLigne('),
  bloc('  function lireChoixPneusMessage(', '  function refuserVersionPneus('),
  bloc('  function humainsDepartValides(', '  function nouvelleLiaison('),
  bloc('  function envoyerBox(', '  for (const r of document.querySelectorAll(\'input[name="joueursIci"]\'))')
].join('\n');
const salon=fs.readFileSync(path.join(__dirname,'salon.js'),'utf8');
morceaux.push(salon.replace('/* PROTOCOLE */',()=>protocole));
morceaux.push(fs.readFileSync(path.join(__dirname, '../route/physique.js'), 'utf8'));
morceaux.push(fs.readFileSync(path.join(__dirname, 'scene.js'), 'utf8'));
morceaux.push(fs.readFileSync(path.join(__dirname, 'course.js'), 'utf8'));
fs.mkdirSync(dossier, {recursive:true});
fs.writeFileSync(path.join(dossier, 'physique-p65.js'), morceaux.join('\n;\n'));
