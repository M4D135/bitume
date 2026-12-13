// Les gardes de cette campagne doivent refuser une image portant un faux état d'abri,
// un repli optique silencieux ou une mauvaise étape, même si un PNG a été produit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { SCENARIOS_COUVERTS, optionsCouverts, optionsScenarioCouvert, installerEtatCouverts, observerCouverts, verifierCouvert } from '../tools/captures-couverts.mjs';
import { chargerPhysX } from './helpers/physx-runtime.mjs';
import { catalogueJeu, creerCircuitCatalogue } from '../tools/qualification/circuit-catalogue.mjs';

const cas = id => SCENARIOS_COUVERTS.find(s => s.id === id);
function rapport(s) {
  const phases = ['entree-exterieure','entree-interieure','centre','sortie-interieure','sortie-exterieure'];
  return {
    circuitId:s.circuitId, build: { sha256:'a'.repeat(64) }, source:{ commit:'b'.repeat(40) },
    environnement:{ webgpu:true, physx:{ ready:true } },
    initialisation:{ posePrescrite:true, circuitId:s.circuitId, section:s.ouvrage, galerie:s.galerie || null }, erreurs:[], avertissements:[],
    images:Array.from({length:s.images||2},(_,i)=>{
      const sousToit=!s.portails||i>0&&i<4, abri=!s.dessus&&sousToit, interieur=abri&&s.type==='tunnel';
      const eau=s.portails?[.65,.25,.1,.04,.55][i]:0;
      const optique={ backend:'webgpu',pret:true,erreur:null,erreurs:0,perdu:false,eau,embruns:0,gouttes:0,
        etapes:s.dessus?0:90+i*90,dessins:30,copiesScene:30,pixelsSource:518400 };
      const j1={ camera:[0,s.dessus?12:1.2,0],abri,interieur,abriVisiere:abri,visiereActive:!s.dessus,
        lumiere:interieur?1.31:1,lampes:interieur?4:0,type:abri?s.type:null,section:abri?s.ouvrage.id || null:null,
        sectionNom:abri?s.ouvrage.nom:null,pluie:1,vue:s.dessus?'helico':'cockpit' };
      const zones={scene:{}};
      if(!s.dessus)Object.assign(zones,{'glace-g':{},'glace-d':{}});
      if(s.duo)Object.assign(zones,{scene2:{},'glace-g2':{},'glace-d2':{}});
      return {etat:{zones},vues:{scene:{noir:.1,luminance:.2},scene2:{noir:.1,luminance:.2}},observation:{
        circuitId:s.circuitId,etapeId:s.portails?phases[i]:s.dessus?'dessus-toit':'interieur',gpuErreur:null,gpuPerdu:false,
        pluie:1,j1,j2:s.duo?{...j1,type:'galerie',section:s.galerie.id,sectionNom:s.galerie.nom,interieur:false,lumiere:1}:null,
        sol:{hit:true,y:0,surface:'piste'},toit:{hit:sousToit,y:sousToit?6.4:null,genre:sousToit?'voute-'+s.type:null},yRoute:0,abscisse:0,
        survol:s.dessus?{sujetS:80,sujetSousCouvert:false,terrainY:8,surfaceY:8,regardLibre:true,cadreLibre:true}:null,
        vitres:{j1:optique,j2:s.duo?structuredClone(optique):null},
        vitresGPU:{j1:{present:true,erreur:0,perdu:false},j2:{present:true,erreur:0,perdu:false}},
        visieresVisibles:{j1:!s.dessus&&eau>0,j2:false}
      }};
    })
  };
}

test('six scènes distinctes et vingt-quatre images, tous les portails vus dedans et dehors',()=>{
  const base=['--url','file:///tmp/bitume.html','--sortie','/tmp/couverts'];
  const o=optionsCouverts(base);
  assert.equal(o.cas.length,6);
  assert.equal(SCENARIOS_COUVERTS.reduce((n,s)=>n+(s.images||2),0),24);
  assert.deepEqual(SCENARIOS_COUVERTS.filter(s=>s.portails).map(s=>s.id),
    ['larche-reinardas-portails','cimes-rocher','cimes-echelles','cimes-galerie']);
  for(const s of SCENARIOS_COUVERTS) {
    const p=optionsScenarioCouvert(s,o);
    assert.equal(p.images,s.images||2);assert.equal(p.circuitId,s.circuitId);
    assert.equal(Object.hasOwn(s,'circuit'),false);assert.equal(Object.hasOwn(s,'ordinal'),false);
    assert.equal(p.referenceJeu.mode,s.duo?'duo':'solo');
    assert.equal(p.referenceJeu.vue,s.dessus?'helico':'cockpit');
    assert.equal(p.referenceJeu.meteo,'pluie');
  }
  assert.equal(optionsScenarioCouvert(SCENARIOS_COUVERTS[0],{...o,diagnosticWebGPU:true}).diagnosticWebGPU,true);
  assert.equal(optionsCouverts([...base,'--diagnostic-webgpu','oui']).diagnosticWebGPU,true);
  for(const suite of [ ['--cas','cimes-rocher,cimes-rocher'], ['--cas','haut-col-portails'], ['--cas','ailleurs'], ['--cas',''], ['--angle','faux'], ['--diagnostic-webgpu','peut-etre'],
    ['--taille','9000,1'], ['--chrome'], ['--url','file:///deux.html'] ])assert.throws(()=>optionsCouverts([...base,...suite]));
  assert.throws(()=>optionsCouverts(['--url','https://example.com/bitume.html','--sortie','/tmp/couverts']));
});

test('les rapports complets des six scènes passent sans confondre galerie et tunnel',()=>{
  for(const s of SCENARIOS_COUVERTS)assert.deepEqual(verifierCouvert(rapport(s),s),[],s.id);
});

test('un autre build, une scène inconnue ou un moteur absent ne peut être qualifié',()=>{
  const s=cas('larche-reinardas-portails');
  for(const changer of [ r=>{r.build=null;}, r=>{r.source=null;}, r=>{r.environnement.webgpu=false;},
    r=>{r.environnement.physx.ready=false;},r=>{r.circuitId='autre';},r=>{r.initialisation.circuitId='autre';},r=>{r.initialisation.section={...r.initialisation.section,nom:'autre'};},r=>{r.images.pop();},
    r=>{r.fatal='Arrêt Chromium';},r=>{r.erreurs.push('erreur script');},r=>{r.avertissements.push('GL_INVALID_OPERATION');} ]) {
    const r=rapport(s);changer(r);assert.ok(verifierCouvert(r,s).length);
  }
});

test('une visière absente, en repli ou qui ne rend pas la pluie extérieure est refusée',()=>{
  const s=cas('larche-reinardas-portails');
  for(const changer of [ o=>{o.vitres=null;},o=>{o.vitres.j1.backend='canvas2d';},o=>{o.vitres.j1.pret=false;},
    o=>{o.vitres.j1.erreurs=1;},o=>{o.vitres.j1.erreur='shader';},o=>{o.vitres.j1.perdu=true;},
    o=>{o.vitresGPU.j1.erreur=1282;},o=>{o.vitresGPU.j1.present=false;},o=>{o.vitresGPU.j1.perdu=true;},
    o=>{o.vitres.j1.eau=0;},o=>{o.vitres.j1.dessins=0;},o=>{o.vitres.j1.copiesScene=0;},o=>{o.vitres.j1.pixelsSource=0;},
    o=>{o.visieresVisibles.j1=false;},o=>{o.j1.pluie=0;},o=>{o.j1.visiereActive=false;} ]) {
    const r=rapport(s);changer(r.images[0].observation);assert.ok(verifierCouvert(r,s).length);
  }
});

test('les cinq phases refusent eau constante, reprises absentes et faux abri aux portails',()=>{
  const s=cas('larche-reinardas-portails');
  for(const changer of [ r=>{r.images[1].observation.etapeId='centre';},
    r=>{r.images[1].observation.vitres.j1.eau=.8;},r=>{r.images[4].observation.vitres.j1.eau=.04;},
    r=>{r.images[2].observation.j1.abriVisiere=false;},r=>{r.images[1].observation.toit.hit=false;},
    r=>{r.images[4].observation.toit.hit=true;},r=>{r.images[4].observation.j1.lumiere=1.31;},
    r=>{r.images[2].observation.j1.lampes=0;} ]) {
    const r=rapport(s);changer(r);assert.ok(verifierCouvert(r,s).length);
  }
});

test('galerie au jour, deux vues indépendantes et caméra au-dessus du toit',()=>{
  const galerie=cas('cimes-galerie');
  for(const i of [0,1,2,3,4]) {
    const r=rapport(galerie);r.images[i].observation.j1.lumiere=1.31;
    assert.ok(verifierCouvert(r,galerie).length);
  }
  const duo=cas('cimes-deux-vues');
  for(const changer of [o=>{o.j2=o.j1;},o=>{o.j2=null;},o=>{o.j2.lumiere=NaN;},o=>{o.vitres.j2.backend='canvas2d';}]) {
    const r=rapport(duo);changer(r.images[0].observation);assert.ok(verifierCouvert(r,duo).length);
  }
  for(const joueur of ['j1','j2'])for(const champ of ['eau','embruns','gouttes']) {
    const r=rapport(duo);r.images[0].observation.vitres[joueur][champ]=.2;
    assert.ok(verifierCouvert(r,duo).length,'apport sous le toit '+joueur+'/'+champ);
  }
  const dessus=cas('cimes-dessus-toit');
  for(const changer of [o=>{o.j1.camera[1]=5;},o=>{o.j1.abriVisiere=true;},o=>{o.j1.visiereActive=true;},
    o=>{o.vitres.j1.gouttes=1;},o=>{o.visieresVisibles.j1=true;},o=>{o.j1.vue='poursuite';},
    o=>{o.survol=null;},o=>{o.survol.sujetSousCouvert=true;},o=>{o.survol.sujetS=o.abscisse;},
    o=>{o.survol.terrainY=20;},o=>{o.survol.surfaceY=20;},o=>{o.survol.surfaceY=null;},
    o=>{o.survol.regardLibre=false;},o=>{o.survol.cadreLibre=false;}]) {
    const r=rapport(dessus);changer(r.images[0].observation);assert.ok(verifierCouvert(r,dessus).length);
  }
});

test('une roche au-dessus de la route ou un sol hors chaussée ne valide pas un ouvrage',()=>{
  for(const s of SCENARIOS_COUVERTS) {
    const i=s.portails?2:0;
    for(const genre of [null,'rocher','mur-tunnel','voute-'+(s.type==='tunnel'?'galerie':'tunnel')]) {
      const r=rapport(s);r.images[i].observation.toit.genre=genre;
      assert.ok(verifierCouvert(r,s).length,s.id+' / faux toit '+genre);
    }
    for(const surface of [null,'herbe','vibreur']) {
      const r=rapport(s);r.images[i].observation.sol.surface=surface;
      assert.ok(verifierCouvert(r,s).length,s.id+' / faux appui '+surface);
    }
  }
});

test('géométrie, image noire et rétroviseurs restent contrôlés pour toutes les scènes',()=>{
  for(const s of SCENARIOS_COUVERTS)for(const changer of [
    r=>{r.images[0].observation.sol.hit=false;},r=>{r.images[0].observation.sol.y=3;},
    r=>{r.images[0].observation.yRoute=NaN;},r=>{r.images[0].observation.j1.camera=null;},
    r=>{r.images[0].observation.j1.lumiere=NaN;},r=>{r.images[0].vues.scene={noir:1,luminance:0};},
    r=>{delete r.images[0].etat.zones.scene;}
  ]) {const r=rapport(s);changer(r);assert.ok(verifierCouvert(r,s).length,s.id);}
  for(const s of SCENARIOS_COUVERTS.filter(s=>!s.dessus))for(const id of ['glace-g','glace-d',...(s.duo?['glace-g2','glace-d2','scene2']:[])]) {
    const r=rapport(s);delete r.images[0].etat.zones[id];assert.ok(verifierCouvert(r,s).length,s.id+'/'+id);
  }
});

test('les poses prescrites suivent les vrais ouvrages du catalogue, même réordonnés',()=>{
  const require=createRequire(import.meta.url);
  for(const f of ['circuit','couverts','bords'])require('../src/'+f+'.js');
  const B=globalThis.BITUME, catalogue=[...catalogueJeu].reverse();
  const circuits=new Map(['route-des-cimes','larche'].map(id=>[id,creerCircuitCatalogue(B,catalogueJeu.find(k=>k.id===id))]));
  const fonctions={echantillon:B.circuit.echantillon,liste:B.couverts.liste,position:B.couverts.position};
  function preparer(s,c=circuits.get(s.circuitId),cataloguePage=catalogue) {
    const voitures=Array.from({length:4},(_,id)=>({id,etat:{}}));
    const S={i:catalogue.findIndex(k=>k.id===s.circuitId),suivie:0,locaux:s.duo?[0,1]:[0],course:{c,voitures},
      prec:voitures.map(()=>({})),cour:voitures.map(()=>({})),vueJ2:s.duo?{}:null};
    const contexte=vm.createContext({BITUME:B,BITUME_JEU:{session:S,CATALOGUE:cataloguePage}});
    const init=vm.runInContext(`(${installerEtatCouverts.toString()})(${JSON.stringify(s)})`,contexte);
    return {S,init,G:contexte.__COUVERTS_CAPTURE};
  }
  for(const s of SCENARIOS_COUVERTS.filter(s=>!s.dessus)) {
    const c=circuits.get(s.circuitId), p=preparer(s), t=p.init.section;
    assert.equal(t.nom,s.ouvrage.nom);if(s.ouvrage.id)assert.equal(t.id,s.ouvrage.id);
    assert.ok(t.fin>t.debut);assert.ok(t.debut>0&&t.fin<c.longueur);
    if(s.portails) {
      assert.deepEqual(Array.from(p.init.etapes,e=>e.abri),[false,true,true,true,false]);
      for(let i=0;i<5;i++) {
        p.G.etape(i);const pose=p.S.cour[0],position=[pose.x,pose.y+1.2,pose.z];
        assert.equal(B.couverts.abri(c,position),i>0&&i<4,s.id+' / phase '+i);
        assert.ok(Math.abs(B.circuit.ecart(c,p.S.course.voitures[0].etat.s,p.G.abscisse))<1e-8,'pose prescrite à la précision du modulo métrique');
      }
      assert.throws(()=>p.G.etape(5));
    }
    if(s.duo) {
      const position=v=>[v.x,v.y+1.2,v.z];
      assert.equal(B.couverts.position(c,position(p.S.cour[0])).couvert.nom,s.ouvrage.nom);
      assert.equal(B.couverts.position(c,position(p.S.cour[1])).couvert.nom,s.galerie.nom);
    }
    const absents={...c,couverts:c.couverts.filter(t=>t.nom!==s.ouvrage.nom)};
    assert.throws(()=>preparer(s,absents),/Ouvrage requis absent ou ambigu/);
    const doubles={...c,couverts:[...c.couverts,c.couverts.find(t=>t.nom===s.ouvrage.nom)]};
    assert.throws(()=>preparer(s,doubles),/Ouvrage requis absent ou ambigu/);
    assert.throws(()=>preparer(s,c,[]),/Catalogue chargé différent/);
  }
  const migration=cas('larche-reinardas-portails').migration;
  assert.equal(migration.circuitOrigine,'haut-col');assert.equal(migration.circuitDestination,'larche');
  assert.equal(migration.scenarioOrigine,'haut-col-portails');
  assert.equal(catalogueJeu.some(k=>k.id==='haut-col'),false);
  assert.equal(B.circuit.echantillon,fonctions.echantillon);
  assert.equal(B.couverts.liste,fonctions.liste);assert.equal(B.couverts.position,fonctions.position);
});

test('Reinardas remplace Haut-Col avec cinq phases sur ses vrais sol et toit PhysX',async()=>{
  const require=createRequire(import.meta.url);
  for(const f of ['circuit','couverts','carene','botanique','ecologie','saisons','bords','decor','obstacles','solides-physx'])require('../src/'+f+'.js');
  const B=globalThis.BITUME,s=cas('larche-reinardas-portails'),c=creerCircuitCatalogue(B,catalogueJeu.find(k=>k.id===s.circuitId));
  const decor=B.decor.construire(c,{qualite:'high',vegetation:false,saison:'ete'});
  c.obstacles=B.obstacles.creer(decor.obstacles);
  const X=await chargerPhysX(),world=X.createWorld({fixedStep:1/120,maxSubSteps:1,contacts:true});
  const solids=B.solidesPhysX.installer(world,c,decor);
  try {
    const voitures=Array.from({length:4},(_,id)=>({id,etat:{}}));
    const S={i:catalogueJeu.findIndex(k=>k.id===s.circuitId),suivie:0,locaux:[0],course:{c,voitures,physique:{world,solids}},
      prec:voitures.map(()=>({})),cour:voitures.map(()=>({})),meteo:{pluie:1,t:0},tRendu:0};
    const J={session:S,CATALOGUE:catalogueJeu,scene:{decor},rendu:{gpu:{},stats:{errorEvents:[],deviceLost:false}}};
    const contexte=vm.createContext({BITUME:B,BITUME_JEU:J,document:{getElementById:()=>null}});
    const init=vm.runInContext(`(${installerEtatCouverts.toString()})(${JSON.stringify(s)})`,contexte),G=contexte.__COUVERTS_CAPTURE;
    assert.equal(init.section.nom,'Galleria Reinardas');assert.equal(init.section.debut,24609.5);assert.equal(init.section.fin,24777.7);
    for(let i=0;i<5;i++) {
      G.etape(i);const p=S.cour[0],abri=i>0&&i<4;
      S.camera={pos:[p.x,p.y+1.2,p.z]};S.vue='cockpit';S.lumiere=abri?1.32:1;S.vitreContexte={pluie:1,abri,actif:true};
      const o=vm.runInContext(`(${observerCouverts.toString()})()`,contexte);
      assert.equal(o.circuitId,'larche');assert.equal(o.j1.abri,abri);assert.equal(o.j1.interieur,abri);
      assert.equal(o.sol.surface,'piste');assert.ok(Math.abs(o.sol.y-o.yRoute)<.16);
      assert.equal(o.toit.hit,abri,'rayon de toit de la phase '+i);
      if(abri){assert.equal(o.toit.genre,'voute-tunnel');assert.equal(o.j1.sectionNom,'Galleria Reinardas');assert.ok(o.toit.y-o.yRoute>5&&o.toit.y-o.yRoute<8);}
    }
  } finally {B.solidesPhysX.liberer(solids);world.dispose();}
});

test('le survol réel des Cimes garde le sujet hors tunnel et les sondes sur sa vraie voûte',async()=>{
  const require=createRequire(import.meta.url);
  for(const f of ['circuit','couverts','route-des-cimes','carene','botanique','ecologie','saisons','bords','decor','obstacles','solides-physx','cinema'])require('../src/'+f+'.js');
  const B=globalThis.BITUME,c=creerCircuitCatalogue(B,catalogueJeu.find(k=>k.id==='route-des-cimes'));
  B.bords.limites(c,B.bords.planifier(c));
  const decor=B.decor.construire(c,{qualite:'high',vegetation:false,saison:'ete'});
  c.obstacles=B.obstacles.creer(decor.obstacles);
  const X=await chargerPhysX(),world=X.createWorld({fixedStep:1/120,maxSubSteps:1,contacts:true});
  const solids=B.solidesPhysX.installer(world,c,decor);
  const fonctions={echantillon:B.circuit.echantillon,couvert:B.circuit.dansCouvert,liste:B.couverts.liste,
    position:B.couverts.position,sol:decor.sol,raycast:world.raycast,valider:B.cinema.valider};
  try {
    const s=cas('cimes-dessus-toit'),voitures=Array.from({length:4},(_,id)=>({id,etat:{}}));
    const S={i:catalogueJeu.findIndex(k=>k.id===s.circuitId),suivie:0,locaux:[0],course:{c,voitures,physique:{world,solids}},
      prec:voitures.map(()=>({})),cour:voitures.map(()=>({})),meteo:{pluie:1,t:0},tRendu:0};
    const catalogue=catalogueJeu;
    const J={session:S,CATALOGUE:catalogue,scene:{decor},rendu:{gpu:{context:{canvas:{width:960,height:540}}},stats:{errorEvents:[],deviceLost:false}}};
    const contexte=vm.createContext({BITUME:B,BITUME_JEU:J,document:{getElementById:()=>null}});
    const init=vm.runInContext(`(${installerEtatCouverts.toString()})(${JSON.stringify(s)})`,contexte),G=contexte.__COUVERTS_CAPTURE;
    const t=G.section,centre=t.debut+B.couverts.longueur(c,t)/2,q=B.circuit.echantillon(c,centre);
    assert.equal(G.abscisse,centre,'les sondes physiques restent au centre de l’ouvrage');
    assert.equal(init.survol.sondeS,centre);
    assert.equal(B.circuit.dansCouvert(c,voitures[0].etat.s,8),null,'le vrai garde du rendu doit garder helico');
    assert.notEqual(voitures[0].etat.s,centre,'le sujet n’est plus confondu avec les sondes');
    const camera=J.camera(),sujet=S.cour[0],cible=[sujet.x,sujet.y+.65,sujet.z];
    assert.ok(camera.pos[1]>decor.sol(camera.pos[0],camera.pos[2])+20);
    assert.ok(camera.pos[1]>init.survol.surfaceY+20);
    assert.equal(B.cinema.valider(G.survol.cinema,camera,cible,null,0,16/9),true,'plan proche et regard libres');
    // Cette pose était la fixture de la CI refusée : le sujet déclenchait DANS_LA_ROCHE,
    // et la hauteur nominale du toit ne représentait pas le relief dessiné au-dessus.
    const anciennePos=[q.x,q.y+t.hauteur+4,q.z];
    assert.ok(B.circuit.dansCouvert(c,centre,8),'l’ancienne position du sujet force le repli');
    assert.ok(anciennePos[1]<Math.max(decor.sol(q.x,q.z),init.survol.surfaceY),'l’ancienne caméra entre dans le relief réel');
    const ancienneCamera=B.cinema.viser(anciennePos,[q.x,q.y+.65,q.z],60);
    assert.equal(B.cinema.valider(G.survol.cinema,ancienneCamera,ancienneCamera.cible,null,0,16/9),false);
    S.camera=camera;S.vue='helico';S.lumiere=1;S.vitreContexte={pluie:1,abri:false,actif:false};
    const o=vm.runInContext(`(${observerCouverts.toString()})()`,contexte);
    assert.equal(o.survol.sujetSousCouvert,false);assert.equal(o.survol.regardLibre,true);assert.equal(o.survol.cadreLibre,true);
    assert.equal(o.sol.surface,'piste');assert.equal(o.toit.genre,'voute-tunnel');
    assert.ok(Math.abs(o.sol.y-q.y)<.16);assert.ok(o.toit.y-q.y>5&&o.toit.y-q.y<8);
    assert.equal(o.abscisse,centre);assert.ok(o.j1.camera[1]>o.survol.surfaceY+.6);
    G.etape(1);
    assert.equal(G.abscisse,centre);assert.equal(B.circuit.dansCouvert(c,voitures[0].etat.s,8),null);
    assert.equal(B.circuit.echantillon,fonctions.echantillon);assert.equal(B.circuit.dansCouvert,fonctions.couvert);
    assert.equal(B.couverts.liste,fonctions.liste);assert.equal(B.couverts.position,fonctions.position);
    assert.equal(decor.sol,fonctions.sol);assert.equal(world.raycast,fonctions.raycast);assert.equal(B.cinema.valider,fonctions.valider);
  } finally {B.solidesPhysX.liberer(solids);world.dispose();}
});
