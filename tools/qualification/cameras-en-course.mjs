// node tools/qualification/cameras-en-course.mjs HTML DOSSIER [monoplace|205]
// Six vues et regard arrière via le bouton nord et l'axe vertical du stick droit du Gamepad standard.
// BITUME_ARRIERE_UNIFIE=oui vérifie le nouveau point unique et l’absence de la voiture suivie dans le rendu.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {horlogeCapture,attendreDemarrage} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';

const [fichier,dossier,uneVoiture]=process.argv.slice(2);
assert(fichier&&dossier,'Indiquer le HTML et le dossier de photos.');
const html=resolve(fichier),sortie=resolve(dossier);mkdirSync(sortie,{recursive:true});
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const browser=await chromium.launch({executablePath:process.env.BITUME_CHROMIUM||process.env.CHROME,headless:true,args:['--enable-gpu','--disable-gpu-watchdog']});
const rapport={html:basename(html),sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),vehicules:[],erreurs:[]};
const garder=()=>writeFileSync(join(sortie,'rapport.json'),JSON.stringify(rapport,null,2)+'\n');
async function cadres(page,n){
  for(let i=0;i<n;i++)await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60));
}
function manetteStandard(){
  const boutons=Array.from({length:17},()=>({pressed:false,touched:false,value:0}));
  const pad={index:0,id:'Standard Gamepad',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:boutons,timestamp:1};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad,null,null,null]});
  window.entreeCamera=(nom,valeur)=>{
    if(nom==='regard')pad.axes[3]=valeur;
    if(nom==='vue')Object.assign(boutons[3],{pressed:!!valeur,touched:!!valeur,value:valeur});
    pad.timestamp++;
  };
}
function observer(){
  const J=BITUME_JEU,moteur=J.rendu,draw=moteur.draw;
  moteur.draw=function(cam,objets,...suite){
    const r=draw.call(this,cam,objets,...suite);
    if(cam?.pos){
      const S=J.session,p=S.cour[S.course.joueur.id],M=BITUME.voiture.attitude(p.cap,p.tangage,p.roulis);
      const delta=[cam.pos[0]-p.x,cam.pos[1]-p.y,cam.pos[2]-p.z],direction=[Math.sin(cam.yaw)*Math.cos(cam.pitch),Math.sin(cam.pitch),-Math.cos(cam.yaw)*Math.cos(cam.pitch)];
      const local=v=>M.map(c=>c[0]*v[0]+c[1]*v[1]+c[2]*v[2]);
      const options=suite[0],contacts=options?.contacts;let contactVoiture=0;
      for(let i=0;i<(contacts?.nombre||0);i++){
        const a=i*24,b=contacts.boites;
        if(Math.hypot(b[a]-p.x,b[a+2]-p.z)<3)contactVoiture=Math.max(contactVoiture,b[a+3]);
      }
      const m=S.modeles[S.course.joueur.id].objetsRendu,sortie=new Set(objets),carrosserie=new Set();
      for(const table of m?.tables||[])for(const o of table?.objets||[])if(sortie.has(o))carrosserie.add(o);
      const main=m?.habitacle||m?.pilote?.habitacle;
      const mains=main?.mains?.reduce((nb,h)=>nb+h.pieces.filter(piece=>sortie.has(piece.objet)).length,0)||0;
      const overlays=objets.filter(o=>o.overlay).length;
      window.lectureCamera={rendu:{piecesCarrosseriePropre:carrosserie.size,piecesMains:mains,overlays,
        contactVoiture,ombreProche:!!options?.ombreProche,prepassHabitacle:!!options?.prepassOpaqueOverlay},oeil:[...cam.pos],oeilVoiture:local(delta),directionVoiture:local(direction),fov:cam.fov,near:cam.near,far:cam.far,
        yaw:cam.yaw,pitch:cam.pitch,roll:cam.roll||0,vue:J.reglages.vue,arriere:S.regardArriere,camArriere:!!cam.regardArriere,
        s:S.course.joueur.etat.s,phase:S.course.phase,reference:!!S.reference,banc:!!S.banc,
        glaces:['g','d','c'].filter(k=>!document.getElementById('glace-'+k).hidden)};
    }
    return r;
  };
}
try{
  for(const vehicule of uneVoiture?[uneVoiture]:['monoplace','205']){
    const page=await browser.newPage({viewport:{width:1120,height:700},deviceScaleFactor:1});
    page.on('pageerror',e=>rapport.erreurs.push(String(e)));
    page.on('console',e=>{if(e.type()==='error')rapport.erreurs.push(e.text());});
    await page.addInitScript(horlogeCapture(31));await page.addInitScript(installerPassageDetectionBanc);await page.addInitScript(manetteStandard);
    await page.goto(pathToFileURL(html).href+'?moteur=webgl2');await attendreDemarrage(x=>page.evaluate(x),180000);
    await page.evaluate(async vehicule=>{
      await FPhysX.init();
      const J=BITUME_JEU;J.pauseAuto=false;
      Object.assign(J.reglages,{vehicule,vue:'cockpit',demo:'non',qualite:'high',vegetation:'profil',retro:'oui',saison:'ete',moment:'jour',meteo:'soleil',secousses:0});
      const circuit=J.CATALOGUE.findIndex(c=>c.id==='grand-huit');
      J.preparer({type:'course',circuit,conditions:{meteo:'soleil',moment:'jour',saison:'ete'}})
        .then(()=>{window.coursePrete=true;},e=>{window.coursePrete=String(e);});
    },vehicule);
    const fin=Date.now()+180000;
    while(!await page.evaluate(()=>window.coursePrete)&&Date.now()<fin){await cadres(page,1);await page.waitForTimeout(20);}
    assert.equal(await page.evaluate(()=>window.coursePrete),true);
    const seance=await page.evaluate(()=>{
      const J=BITUME_JEU,S=J.session,co=S.course,B=BITUME,gl=J.rendu.gl,r=gl.getExtension('WEBGL_debug_renderer_info');
      // Placer le peloton sur la même ligne droite entre versions. La longue grille retient les voitures pendant les photos.
      for(const v of co.voitures){const e=v.etat,ordre=v===co.joueur?0:v.id+1;e.s=572-ordre*9;e.d=ordre===0?0:ordre%2===1?-2:2;e.v=0;e.psi=e.beta=e.omega=0;co.sAvant[v.id]=e.s;}
      B.physique.repositionner(co);
      return {type:S.type,vehicule:co.vehicule||'monoplace',circuit:J.CATALOGUE[S.i].id,
        gpu:gl.getParameter(r?r.UNMASKED_RENDERER_WEBGL:gl.RENDERER),saison:J.reglages.saison,qualite:J.reglages.qualite,glaces:J.reglages.retro};
    });
    assert.equal(seance.vehicule,vehicule);assert.equal(seance.type,'course');
    await page.evaluate(observer);await cadres(page,8);
    const entree=async(nom,v)=>page.evaluate(([n,x])=>entreeCamera(n,x),[nom,v]);
    const lire=()=>page.evaluate(()=>window.lectureCamera);
    const cases={vehicule,seance,poses:[]};rapport.vehicules.push(cases);
    for(let i=0;i<6;i++){
      await cadres(page,28);
      const avant=await lire(),vue=avant.vue;
      assert(!avant.reference&&!avant.banc&&!avant.arriere);
      assert(!cases.poses.some(p=>p.vue===vue),'Le cycle répète une vue avant sa sixième entrée.');
      const photo=async s=>{const nom=vehicule+'-'+vue+'-'+s+'.jpg';await page.screenshot({path:join(sortie,nom),quality:85});return nom;};
      const fichier=await photo('normal');await entree('regard',1);await cadres(page,4);
      const arriere=await lire();assert(arriere.arriere&&arriere.camArriere&&arriere.vue===vue,'Regard arrière non activé pour '+vue);
      const fichierArriere=await photo('arriere');await entree('regard',0);await cadres(page,3);
      const retour=await lire();assert(!retour.arriere&&!retour.camArriere&&retour.vue===vue,'Retour incomplet pour '+vue);
      const ecart=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
      const restauration={positionLocaleMetres:ecart(avant.oeilVoiture,retour.oeilVoiture),
        directionLocale:ecart(avant.directionVoiture,retour.directionVoiture),champDegres:Math.abs(avant.fov-retour.fov)};
      cases.poses.push({vue,avant,arriere,retour,restauration,fichier,fichierArriere});garder();
      assert(restauration.positionLocaleMetres<.02&&restauration.directionLocale<.01&&restauration.champDegres<.1,'La pose avant maintien ne revient pas.');
      if(process.env.BITUME_ARRIERE_UNIFIE==='oui'){
        const premiere=cases.poses[0].arriere,preuve=arriere.rendu;
        assert(ecart(premiere.oeilVoiture,arriere.oeilVoiture)<.01&&Math.abs(arriere.oeilVoiture[2])<.01,'Ancrage arrière décentré ou dépendant de la vue.');
        assert(arriere.directionVoiture[0]<-.98&&ecart(premiere.directionVoiture,arriere.directionVoiture)<.01,'Le regard ne suit pas l’axe arrière.');
        assert(!preuve.piecesCarrosseriePropre&&!preuve.piecesMains&&!preuve.overlays&&!preuve.prepassHabitacle,'Éléments d’habitacle dans le regard arrière.');
        assert(!preuve.ombreProche&&preuve.contactVoiture<.00001,'Ombre de la voiture suivie soumise dans le regard arrière.');
      }
      await entree('vue',1);await cadres(page,2);await entree('vue',0);await cadres(page,2);
    }
    assert.equal((await lire()).vue,cases.poses[0].vue,'Le cycle ne revient pas à sa vue initiale.');
    await page.close();
  }
  assert.equal(rapport.erreurs.length,0);
}catch(e){rapport.fatal=e.stack||String(e);console.error(rapport.fatal);process.exitCode=1;}
finally{garder();await browser.close();}
