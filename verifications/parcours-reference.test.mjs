import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { PROTOCOLE, optionsParcours, creerPlan, verifierReference, verifierObservation, jugerVisuel, jugerCadence, resumerParcours, analyserMemoire, comparerParcours, empreinte } from '../tools/qualification/parcours-reference-modele.mjs';
import { observerParcours } from '../tools/qualification/parcours-reference.mjs';

const html = fileURLToPath(new URL('../src/index.html', import.meta.url));
const args = ['--html', html, '--sortie', '/tmp/parcours-test-ne-pas-creer'];
const o = optionsParcours(args);
const plan = creerPlan(o, [{ id: 'autre' }, { id: 'forets-du-pacifique' }]), cas = plan[0];
const neutre = { prairie: 1, fleurs: 1, boisementDecoratif: 1, clairieres: 0, echelle: 1 };
const dirigee = { prairie: 1.1, fleurs: .8, boisementDecoratif: 1.15, clairieres: .25, echelle: 1.35 };
const sig = '1.1/0.8/1.15/0.25/1.35';
const ref = () => ({ ...cas.reference, circuitId: cas.circuitId, meteo: 'soleil', nature: neutre, directionNature: '' });
function observation() {
  return { reference: ref(), ecran: 'course', type: 'course', phase: 'course', essai: true,
    vehicule: 'monoplace', backend: 'webgpu', deviceLost: false, errorEvents: [], longueur: 9400,
    joueur: { s: 810, d: 0, v: 44 }, visibilite: 'visible', distanceDepuisDepart: 10, apresChauffe: true,
    glaces: { gauche: true, droite: true },
    nature: { attendue: neutre, installee: neutre, signature: '', signatureAttendue: '', signatureScene: '' } };
}
function capture() {
  const vue = (x, y, w, h, n) => ({ rectangle: { x, y, width: w, height: h }, empreinte: 'pixels-' + n, blocs: [0.2,0.5], couleurs: [0.4,0.5,0.2] });
  return { scenario: 'piste', erreurs: [], alertes: [], parametres: { ...cas.reference, images: 3, pas: .05 }, referenceJeu: ref(),
    horloge: { mode: 'raf-commande', pasMs: 50, performancesQualifiees: false },
    environnement: { navigateur: 'Chrome identique', gpu: 'GPU identique', resolution: [960,540,1], webgpu: true, backend: 'webgpu', physx: { ready: true, version: '5' } },
    images: Array.from({ length: 3 }, (_, i) => ({ temps: (i+1)*.05, etat: { horloge: 6+i*.05, joueurs: [{ id: 0, s: 800+i*2, d: 0, v: 44 }] },
      vues: { scene: vue(0,0,960,540,i), 'glace-g': vue(0,100,80,40,i), 'glace-d': vue(800,100,80,40,i) }, observation: observation() })) };
}
function cadence() {
  return { id: cas.id, cycle: 1, horloge: 'raf-reel', erreurs: [], debut: observation(), observations: [{ ...observation(), distanceDepuisDepart: 800 }],
    environnement: { navigateur: 'Chrome identique', gpu: 'GPU identique', resolution: [960,540,1], backend: 'webgpu', logiciel: false, physx: { ready: true } },
    profil: { qualite: 'medium' },
    fin: { ecran: 'titre', deviceLost: false, errorEvents: [], reglagesRestaures: true },
    banc: { reference: ref(), complete: true, interrompu: false, duree: 20, images: 1200, p95: 16.7, p99: 18,
      renduPrincipal: { images: 600, p95: 16, p99: 18, pire: 22 } } };
}
const materiel = { ...o, fenetre: true };
function rapport() {
  const c = capture(), b = cadence();
  b.verdict = jugerCadence(b, cas, materiel);
  return { format: 'bitume-parcours-reference', formatVersion: 1, protocole: { empreinte: empreinte(PROTOCOLE) },
    build: { sha256: 'une-empreinte' }, versions: { physique: 'p64' }, configuration: { taille: [960,540] }, plan: [structuredClone(cas)],
    contexte: { machine: 'poste-reference', systeme: 'linux', architecture: 'x64' },
    visuel: [{ id: cas.id, rapport: c, verdict: jugerVisuel(c, cas, 3) }], cadence: [b] };
}

test('protocole : identifiant pilote, deux secteurs, quatre couples et qualité fixe', () => {
  assert.equal(plan.length, 8);
  assert.deepEqual(new Set(plan.map(c => c.reference.depart)), new Set([800,5200]));
  assert.equal(plan.every(c => c.reference.circuit === 1 && c.circuitId === 'forets-du-pacifique'), true);
  assert.equal(new Set(plan.map(c => c.id)).size, 8);
  assert.deepEqual(new Set(plan.map(c => c.reference.meteo + '-' + c.reference.vue)), new Set(PROTOCOLE.conditions));
  assert.equal(plan.every(c => c.vehicule === 'monoplace' && c.reference.qualite === 'medium' && c.reference.retro === 'oui'), true);
  assert.throws(() => creerPlan(o, [{ id: 'autre' }]), /pilote absent/);
});
test('options : page locale, bornes, doublons et conditions explicites', () => {
  const mauvais = [['--qualite','auto'], ['--duree','NaN'], ['--duree','0'], ['--cycles','1'], ['--chauffe','-1'], ['--images','2'],
    ['--departs','800,800'], ['--conditions','sec-cockpit,sec-cockpit'], ['--nature','invente'], ['--axe','nature']];
  for (const ajout of mauvais) assert.throws(() => optionsParcours([...args,...ajout]));
  assert.throws(() => optionsParcours(['--url','http://localhost:9000','--sortie','/tmp/x']), /file/);
  assert.throws(() => optionsParcours([...args, '--html', html]), /répétée/);
  assert.throws(() => optionsParcours([...args,'--inconnu','1']), /inconnue/);
  const cible = optionsParcours([...args,'--departs','5200','--conditions','pluie-poursuite','--mode','endurance']);
  assert.equal(creerPlan(cible,[{id:'forets-du-pacifique'}]).length,1);
});
test('référence : des paramètres demandés ne suffisent pas si le jeu a installé autre chose', () => {
  assert.deepEqual(verifierReference(ref(),cas), []);
  for (const [cle,valeur] of [['circuitId','marseille'],['meteo','pluie'],['qualite','auto'],['vue','poursuite'],['graine',7],['retro','non'],['depart',0]])
    assert.ok(verifierReference({...ref(),[cle]:valeur},cas).length,cle);
});
test('santé : refus explicite d’une mauvaise scène, F1 absente, perte GPU ou nature non construite', () => {
  assert.deepEqual(verifierObservation(observation(),cas),[]);
  const autres = [{ecran:'titre'}, {type:'demo'}, {essai:false}, {vehicule:'205'}, {backend:'webgl2'}, {deviceLost:true},
    {errorEvents:['validation failed']}, {joueur:{s:NaN,d:0,v:1}}, {longueur:800}, {glaces:{gauche:true,droite:false}},
    {nature:{...observation().nature,installee:dirigee}}, {nature:{...observation().nature,signatureScene:'mauvaise'}}];
  for (const alt of autres) assert.ok(verifierObservation({...observation(),...alt},cas).length,JSON.stringify(alt));
});
test('captures : mouvement et vues doivent être prouvés, alertes visuelles restent à examiner', () => {
  const c=capture(); assert.equal(jugerVisuel(c,cas,3).statut,'sain');
  c.alertes=[{type:'blocs-fugitifs',image:1,vue:'scene'}];
  assert.equal(jugerVisuel(c,cas,3).statut,'a-examiner');
  assert.equal(jugerVisuel(c,cas,3).performancesMateriellesQualifiees,false);
  c.images.at(-1).etat=structuredClone(c.images[0].etat);
  assert.match(jugerVisuel(c,cas,3).erreurs.join(' '),/figée/);
  delete c.images[1].vues['glace-d'];
  assert.match(jugerVisuel(c,cas,3).erreurs.join(' '),/rétroviseurs/);
  assert.match(jugerVisuel(c,cas,4).erreurs.join(' '),/incomplet/);
});
test('cadence : seules les images principales déterminent le respect du budget', () => {
  const c=cadence(); c.banc.p95=5;
  let v=jugerCadence(c,cas,materiel); assert.equal(v.performancesMateriellesQualifiees,true); assert.equal(v.budgetTenu,true);
  c.banc.renduPrincipal.p95=35;
  v=jugerCadence(c,cas,materiel); assert.equal(v.performancesMateriellesQualifiees,true); assert.equal(v.budgetTenu,false);
});
test('cadence : glaces exigées après chauffe, sans faux refus avant le premier rendu', () => {
  const c=cadence();c.debut.glaces={gauche:false,droite:false};c.debut.apresChauffe=false;
  c.observations.unshift({...observation(),apresChauffe:false,glaces:{gauche:false,droite:false}});
  assert.equal(jugerCadence(c,cas,materiel).statut,'sain');
  assert.equal(jugerCadence(c,cas,materiel).performancesMateriellesQualifiees,true);
  c.observations[1].glaces.droite=false;
  assert.match(jugerCadence(c,cas,materiel).erreurs.join(' '),/rétroviseurs/);
  c.observations.splice(1);
  assert.equal(jugerCadence(c,cas,materiel).performancesMateriellesQualifiees,false,'absence de preuve après chauffe');
  c.debut.backend='webgl2';
  assert.equal(jugerCadence(c,cas,materiel).statut,'echec','la santé du périphérique reste exigée dès le départ');
});
test('cadence : logiciel, fenêtre cachée, headless ou échantillon court ne qualifient jamais le GPU matériel', () => {
  const logiciel=cadence(); logiciel.environnement.gpu='Vulkan SwiftShader';
  const cache=cadence(); cache.observations[0].visibilite='hidden';
  const court=cadence(); court.banc.duree=3;
  const incomplet=cadence(); incomplet.banc.renduPrincipal.images=50;
  for (const c of [logiciel,cache,court,incomplet]) {
    const v=jugerCadence(c,cas,materiel); assert.equal(v.performancesMateriellesQualifiees,false); assert.equal(v.budgetTenu,null);
  }
  assert.equal(jugerCadence(cadence(),cas,o).performancesMateriellesQualifiees,false);
});
test('cadence : GPU identifié et logiciel explicitement faux sont nécessaires à toute qualification', () => {
  for (const modifier of [c=>delete c.environnement, c=>delete c.environnement.logiciel,
    c=>c.environnement.gpu='Adaptateur non identifié', c=>c.environnement.gpu='', c=>c.environnement.backend='webgl2']) {
    const c=cadence();modifier(c);const v=jugerCadence(c,cas,materiel);
    assert.equal(v.performancesMateriellesQualifiees,false);assert.equal(v.budgetTenu,null);
  }
});
test('verdict global : un dépassement du budget est un refus, même si la course est saine', () => {
  const r=rapport();r.cadence[0].verdict.budgetTenu=false;
  const v=resumerParcours(r);assert.equal(v.statut,'budget-depasse');assert.equal(v.qualifications.sante,'sain');assert.equal(v.qualifications.cadence,'budget-depasse');
  r.cadence[0].verdict.budgetTenu=null;r.cadence[0].verdict.performancesMateriellesQualifiees=false;
  assert.equal(resumerParcours(r).qualifications.cadence,'materiel-non-qualifie');
});
test('cadence : interruption, zéro rendu, mauvaise horloge, état non restauré sont des échecs', () => {
  for (const modifier of [c=>c.banc.complete=false,c=>c.banc.interrompu=true,c=>c.banc.renduPrincipal.images=0,
    c=>c.horloge='raf-commande',c=>c.fin.reglagesRestaures=false,c=>c.fin.deviceLost=true]) {
    const c=cadence();modifier(c);const v=jugerCadence(c,cas,materiel);
    assert.equal(v.statut,'echec');assert.equal(v.performancesMateriellesQualifiees,false);
  }
});
test('mémoire : valeur absente différente de zéro, croissance suspecte distincte d’une fuite prouvée', () => {
  assert.equal(analyserMemoire([{octets:null},{octets:0}]).statut,'non-mesure');
  const baisse=analyserMemoire([{octets:100},{octets:80},{octets:0}]);
  assert.equal(baisse.delta,-100);assert.equal(baisse.apres,0);assert.equal(baisse.statut,'observe');
  const hausse=analyserMemoire([100,110,120,130].map(octets=>({octets})));
  assert.equal(hausse.statut,'a-examiner');assert.equal(hausse.croissanceContinue,true);
  assert.match(hausse.limites.join(' '),/ni VRAM/);
});
test('comparaison : seul le build peut changer sans changer le protocole', () => {
  const a=rapport(),b=structuredClone(a);b.build.sha256='autre-build';
  const c=comparerParcours(a,b);assert.equal(c.comparable,true);assert.equal(c.performancesComparables,true);assert.equal(c.cadences[0].deltaP95,0);
  b.versions.physique='p65';assert.equal(comparerParcours(a,b).comparable,false);
});
test('comparaison : mouvement, rétros et GPU incompatibles sont détectés', () => {
  for (const modifier of [b=>b.visuel[0].rapport.images[1].etat.joueurs[0].s+=1,
    b=>delete b.visuel[0].rapport.images[1].vues['glace-g'],
    b=>b.visuel[0].rapport.environnement.gpu='autre GPU']) {
    const a=rapport(),b=structuredClone(a);modifier(b);assert.equal(comparerParcours(a,b).comparable,false);
  }
  const a=rapport(),b=structuredClone(a);b.cadence[0].environnement.gpu='autre GPU';
  const c=comparerParcours(a,b);assert.equal(c.performancesComparables,false);assert.equal(c.cadences[0].deltaP95,null);
  b.cadence[0].environnement.gpu=a.cadence[0].environnement.gpu;b.contexte.machine='autre-poste';
  assert.equal(comparerParcours(a,b).performancesComparables,false);
});
test('comparaison nature : variation annoncée seule ; aucune exemption de météo ou trajectoire', () => {
  const a=rapport(),b=structuredClone(a);
  b.plan[0].reference.nature='longues-ombres';
  b.visuel[0].rapport.parametres.nature='longues-ombres';
  for (const r of [b.visuel[0].rapport.referenceJeu,b.cadence[0].banc.reference]) {r.nature=dirigee;r.directionNature=sig;}
  assert.equal(comparerParcours(a,b).comparable,false);
  assert.equal(comparerParcours(a,b,'nature').comparable,true);
  assert.equal(comparerParcours(a,b,'nature').performancesComparables,true);
  b.visuel[0].rapport.referenceJeu.meteo='pluie';
  assert.equal(comparerParcours(a,b,'nature').comparable,false);
});
test('comparaison : preuve vide ou cadence sous logiciel ne donnent aucune fausse conclusion de performance', () => {
  const a=rapport(),b=structuredClone(a);b.cadence[0].verdict.performancesMateriellesQualifiees=false;
  assert.equal(comparerParcours(a,b).performancesComparables,false);
  b.cadence[0].verdict.performancesMateriellesQualifiees=true;b.cadence[0].observations[0].distanceDepuisDepart=600;
  assert.equal(comparerParcours(a,b).performancesComparables,false);
  a.visuel=[];a.cadence=[];b.visuel=[];b.cadence=[];
  assert.equal(comparerParcours(a,b).comparable,false);
});
test('observation sérialisée : lit le décor réel, pas une recette seulement annoncée', () => {
  const s=observation();
  const contexte={globalThis:null,BITUME:{ecologie:{normaliserDirection:()=>neutre,signatureDirection:()=>''}},
    BITUME_JEU:{session:{type:'course',essai:true,reference:ref(),course:{phase:'course',c:{longueur:9400},joueur:{etat:s.joueur,roule:820},voitures:Array(12)}},
      ecran:'course',versions:{vehicule:'monoplace'},rendu:{stats:{backend:'webgpu',deviceLost:false,errorEvents:[]}},
      scene:{directionNature:'',decor:{ecologie:{direction:dirigee,signatureDirection:sig}}},chargement:{tardives:{n:0}}},
    document:{visibilityState:'visible',getElementById:()=>({hidden:false,getBoundingClientRect:()=>({x:10,y:10,right:20,bottom:20,width:10,height:10})})},
    getComputedStyle:()=>({display:'block',visibility:'visible'}),innerWidth:960,innerHeight:540};
  contexte.globalThis=contexte;
  const resultat=vm.runInNewContext('('+observerParcours.toString()+')("origine")',contexte);
  assert.ok(verifierObservation(resultat,cas).some(e=>e.includes('nature')));
  assert.equal(resultat.voitures,12);
  contexte.__BITUME_PARCOURS_CHAUFFE_JUSQUA__=100;
  contexte.BITUME_JEU.session.banc={dessins:[50]};
  assert.equal(vm.runInNewContext('('+observerParcours.toString()+')("origine")',contexte).apresChauffe,false,'un rendu antérieur à la fin de chauffe ne suffit pas');
  contexte.BITUME_JEU.session.banc.dessins.push(150);
  assert.equal(vm.runInNewContext('('+observerParcours.toString()+')("origine")',contexte).apresChauffe,true,'rendu principal réel après chauffe attesté');
});
