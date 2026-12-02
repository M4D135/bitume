// Le premier détour des Cimes montait à 24 % : la F1 sèche et la 205 dans la
// boue restaient au pied malgré quatre appuis. Traversées réelles de l'approche
// asphaltée à la sortie, avec le pilote du banc rallye et la boucle course complète.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {chargerPhysX} from './helpers/physx-runtime.mjs';
import {catalogueJeu,creerCircuitCatalogue} from '../tools/qualification/circuit-catalogue.mjs';
const require=createRequire(import.meta.url);
for(const f of ['circuit','rallye','carene','bords','route-sans-fin','route-sans-fin-fenetre','couverts',
 'route-des-cimes-decor','larche-relief','coniferes-alpins','pietraporzio-data','argentera-data','pietraporzio',
 'larche-vinadio-decor','marseille-decor','destinations','virages','botanique','ecologie','saisons','vegetation',
 'bosquets','baikal','batiments','lieux','lagon','ovale-forges-decor','signalisation-course','equipe-stands',
 'conduite','degats','contacts','obstacles','course','solides-physx','physique','decor'])require('../src/'+f+'.js');
const B=globalThis.BITUME,X=globalThis.FPhysX=await chargerPhysX(),dt=1/120;
const c=creerCircuitCatalogue(B,catalogueJeu.find(x=>x.id==='route-des-cimes'));
const decor=B.decor.construire(c,{qualite:'high',organique:true,saison:'ete',vegetation:false,decorCinema:true});
c.obstacles=B.obstacles.creer(decor.obstacles);
const chemin=c.rallye.chemins[0],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
try {
 for(const [vehicule,pluie,pneus,vise] of [['f1',0,'slicks',10],['205',0,'slicks',10],['205',.75,'pluie',6]]){
  B.meteo={actuel:{pluie}};
  const co=B.course.creer(c,{mode:'chrono',vehicule,rivaux:0}),e=co.joueur.etat;
  co.phase='course';Object.assign(e,B.pneus.creerEtat(pneus,{seance:31,voiture:co.joueur.id}));
  // Pose de départ uniquement, avant la création du corps physique. Ensuite,
  // aucun s/d/xyz ni vitesse n'est écrit : seulement les commandes du conducteur.
  e.s=chemin.debut-20;e.d=chemin.cote*(B.circuit.largeurA(c,e.s,chemin.cote)-1.7);e.psi=e.beta=0;e.v=6;
  const p=B.physique.installer(co,decor),ph=e._physx,corrections={setPose:0,setVelocity:0,setAngularVelocity:0};
  for(const nom of Object.keys(corrections)){
   const fn=p.world[nom];p.world[nom]=function(...args){corrections[nom]++;return fn.apply(this,args);};
  }
  let pas=0,arret=0,dernierS=e.s,dernier=[ph.x,ph.y,ph.z],distance=0,ecart=0,hauteur=ph.y,terre=0,quatreAppuis=0;
  const secteurs=new Set(),ev=[];
  try {
   for(;pas<400/dt;pas++){
    const suivant=e.s+Math.max(4,Math.abs(e.v)*.8)*(chemin.longueur/chemin.distance);
    let x,z;
    if(suivant>=chemin.debut && suivant<chemin.fin)({x,z}=B.rallye.point(c,chemin,suivant));
    else {const q=B.circuit.point(c,suivant,chemin.cote*(B.circuit.largeurA(c,suivant,chemin.cote)-1.7));x=q[0];z=q[2];}
    const erreur=angle(Math.atan2(z-ph.z,x-ph.x)-ph.cap),distanceCible=Math.hypot(x-ph.x,z-ph.z);
    const courbure=2*Math.sin(erreur)/Math.max(2,distanceCible);
    const cmd={gaz:clamp(.45+(vise-e.v)*.5,0,1),frein:clamp((e.v-vise-1)*.4,0,1),
     volant:clamp(B.conduite.volantPour(e,courbure),-1,1),boite:'auto',aide:.2,guidage:0};
    if(vehicule==='f1'){
     cmd.directionDirecte=true;cmd.volant=clamp(Math.atan(ph.wheelbase*courbure)/.36,-1,1);cmd.aide=.8;
    }
    B.course.pas(co,cmd,dt,ev);
    distance+=Math.hypot(ph.x-dernier[0],ph.y-dernier[1],ph.z-dernier[2]);dernier=[ph.x,ph.y,ph.z];
    assert(Math.abs(e.s-dernierS)<8,'progression continue');dernierS=e.s;
    assert.equal(e.repositionnements,0,'aucun replacement pendant la traversée');
    assert(!ev.some(x=>['choc','accident','retour','casse'].includes(x.type)),'aucun choc ni récupération sur le chemin');
    arret=Math.abs(e.v)<.5 ? arret+dt : 0;
    assert(arret<15,vehicule+' bloquée dans la montée à s='+e.s);
    hauteur=Math.max(hauteur,ph.y);
    if(ph.rallye?.chemin===chemin){
     terre++;ecart=Math.max(ecart,Math.abs(ph.rallye.d));
     secteurs.add(Math.min(19,Math.floor(20*(e.s-chemin.debut)/chemin.longueur)));
     if(ph.contacts.every(w=>w.surface==='terre'&&w.load>0))quatreAppuis++;
    }
    if(e.s>=chemin.fin+20 && !ph.rallye && ph.contacts.every(w=>w.surface==='piste'&&w.load>0))break;
   }
   assert(pas<400/dt,vehicule+' rejoint le bitume après la sortie');
   assert.equal(secteurs.size,20,'tout le détour est parcouru');
   assert(hauteur>Math.max(...chemin.trace.map(q=>q.y))-2,'le sommet réel est franchi');
   assert(distance>chemin.distance+30,'distance réellement roulée, approche et sortie comprises');
   assert(ecart<chemin.largeur/2,'la voiture reste sur la terre');
   assert(quatreAppuis>.9*terre,'quatre roues portent sur la terre pendant la traversée');
   assert.equal(p.placements,0);assert(Object.values(corrections).every(n=>n===0),'aucune pose ou vitesse imposée');
   console.log(vehicule,pluie?'boue/pneus pluie':'sec',((pas+1)*dt).toFixed(2)+' s',distance.toFixed(2)+' m',
    ecart.toFixed(3)+' m latéral',quatreAppuis+' pas à quatre appuis, aucun replacement');
  } finally {B.physique.liberer(co);}
 }
} finally {X.dispose();}
