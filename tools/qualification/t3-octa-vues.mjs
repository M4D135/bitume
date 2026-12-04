// node tools/qualification/t3-octa-vues.mjs HTML SORTIE SAISON [RAPPORT_TEMOIN]
// T3_PLUIE=oui contrôle aussi les reflets écran sur la chaussée mouillée.
// T3_CIRCUIT=marseille ou nord-atlantique pour vérifier les pins et les sapins.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture,capturer} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';
const [html,sortie,saison,temoin]=process.argv.slice(2);
const pluie=process.env.T3_PLUIE==='oui';
const circuits={'grand-huit':[9,0],marseille:[1,1],'nord-atlantique':[4,2]};
const [circuit,type]=circuits[process.env.T3_CIRCUIT||'grand-huit'];
const poses=['cockpit','proche','avant-seuil','apres-seuil','lointain','rotation-44','rotation-46','contrechamp','plongee'];
const o=optionsCapture(['--url',pathToFileURL(resolve(html)).href+'?moteur=webgpu','--sortie',sortie,'--scenario','piste',
  '--angle','native','--taille','1280,800','--circuit',String(circuit),'--saison',saison,'--meteo',pluie?'pluie':'sec','--graine','18496','--depart','160','--retro','oui',
  '--vitesse','0','--images',String(poses.length),'--chauffe','16','--pas','0.016666666666666666','--attendre','120000']);
o.referenceJeu.pilote=false;
o.avantNavigation=({envoyer})=>envoyer('Page.addScriptToEvaluateOnNewDocument',{source:'('+installerPassageDetectionBanc.toString()+')()'});
function cible(type){
  const J=BITUME_JEU,S=J.session,ref=BITUME.circuit.echantillon(S.c,160);
  const lots=S.sc.decor.lots.filter(l=>l.foret&&l.lisiere&&l.typeForet===type);
  lots.sort((a,b)=>Math.hypot(a.centre[0]-ref.x,a.centre[2]-ref.z)-Math.hypot(b.centre[0]-ref.x,b.centre[2]-ref.z));
  const lot=lots[0];if(!lot)throw Error('Parcelle de l’essence demandée introuvable');
  const [x,y,z]=lot.centre;
  return {centre:[x,y,z],rayon:lot.rayon,v:lot.varianteForet,nu:lot.nu,parcelles:lot.parcelles};
}
o.initialiser=async({evaluer})=>{
  // Le moteur secondaire de reference() se prépare de façon asynchrone.
  // Attendre sa toile avant de laisser avancer l'horloge de simulation.
  await evaluer(`(async()=>{const fin=performance.now()+30000;
    while(document.getElementById('glace-g').width===300 && performance.now()<fin)await new Promise(r=>setTimeout(r,20));
    if(document.getElementById('glace-g').width===300)throw Error('Moteur des glaces indisponible');
  })()`);
  const sujet=await evaluer('('+cible.toString()+')('+type+')');
  const limite=135+8*sujet.v;
  const posesCamera=poses.map((label,i)=>{
    if(i===0)return null;
    const [dist,az,el]=[[15,0,20],[limite-1,0,10],[limite+1,0,10],[270,0,10],[270,44,10],[270,46,10],[270,180,10],[270,85,64]][i-1];
    const a=az*Math.PI/180,b=el*Math.PI/180,r=dist+sujet.rayon;
    const pos=sujet.centre.map((v,k)=>v+r*[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)][k]);
    return {pos,yaw:-a||0,pitch:-b,fov:60,roll:0};
  });
  if(temoin)assert.deepEqual(posesCamera,JSON.parse(readFileSync(temoin)).initialisation.posesCamera);
  return {sujet,posesCamera};
};
o.avantImage=async({evaluer,i,rapport})=>{
  const cam=rapport.initialisation.posesCamera[i];
  await evaluer('BITUME_JEU.camera='+ (cam?'()=>('+JSON.stringify(cam)+')':'null')+';true');
  // Chasser la vue précédente de la chaîne de présentation avant la capture.
  await evaluer('for(let i=0;i<3;i++)__BITUME_CAPTURE.avancer(1000/60);true');
  if(i===1)await evaluer("for(const id of ['hud','retroviseurs'])document.getElementById(id)?.style.setProperty('visibility','hidden');true");
};
o.observer=async({evaluer,i})=>({pose:poses[i],...await evaluer(`(async()=>{
  const J=BITUME_JEU,r=J.rendu;await r.gpu.device.queue.onSubmittedWorkDone();
  const glaces=['g','d'].map(c=>{const toile=document.getElementById('glace-'+c),copie=document.createElement('canvas');
    copie.width=toile.width;copie.height=toile.height;
    const ctx=copie.getContext('2d');ctx.drawImage(toile,0,0);const pixels=ctx.getImageData(0,0,copie.width,copie.height);
    return crypto.subtle.digest('SHA-256',pixels.data).then(buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join(''));});
  return {camera:J.session.camera,triangles:r.stats.triangles,appels:r.stats.drawCalls,octa:J.session.sc.octas?.[0]?.mesure||null,
    miroirs:await Promise.all(glaces),erreurs:r.stats.errorEvents};
})()`)});
const r=await capturer(o);
assert(!r.fatal,r.fatal);assert.deepEqual(r.erreurs,[]);assert.equal(r.environnement.logiciel,false);
if(pluie)assert(r.images.every(im=>im.etat.reflets===true),'Reflets écran inactifs sous la pluie');
if(temoin){
  const avant=JSON.parse(readFileSync(temoin));
  for(const [i,image] of r.images.entries()){
    assert.deepEqual(image.observation.camera,avant.images[i].observation.camera);
    assert.deepEqual(image.observation.erreurs,[]);
  }
  if(saison!=='hiver')assert(r.images.some(im=>im.observation.octa?.arbres>0),'Aucun imposteur affiché');
}
