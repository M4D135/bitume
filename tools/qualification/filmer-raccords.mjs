// node tools/qualification/filmer-raccords.mjs HTML SORTIE. Cimes, premier itinéraire, deux vues à hauteur de voiture.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {horlogeCapture,attendreDemarrage} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';
const [html,sortie]=process.argv.slice(2).map(p=>resolve(p));
const {chromium}=createRequire(import.meta.url)(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const browser=await chromium.launch({executablePath:process.env.BITUME_CHROMIUM||process.env.CHROME,headless:true,args:['--enable-gpu']});
mkdirSync(sortie,{recursive:true});
const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
const rapport={html:html.split('/').pop(),sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),scenes:[],erreurs:[],horloge:'commandée, aucune mesure de débit'};
page.on('pageerror',e=>rapport.erreurs.push(String(e)));page.on('console',e=>{if(e.type()==='error')rapport.erreurs.push(e.text())});
try {
 await page.addInitScript(horlogeCapture(31));await page.addInitScript(installerPassageDetectionBanc);
 await page.goto(pathToFileURL(html).href+'?moteur=webgl2');await attendreDemarrage(x=>page.evaluate(x),90000);
 await page.evaluate(async()=>{await FPhysX.init();BITUME_JEU.pauseAuto=false;});
 for(const vue of ['entree','sortie','entree-survol','sortie-survol']) {
  const scene=await page.evaluate(vue=>{
   const J=BITUME_JEU,B=BITUME,i=J.CATALOGUE.findIndex(c=>c.id==='route-des-cimes');
   J.reglages.vehicule='205';J.reference({circuit:i,graine:31,meteo:'sec',moment:'jour',saison:'ete',qualite:'high',vue:'cockpit',retro:'non',pilote:false,vitesse:0});
   const c=J.session.c,p=c.rallye.chemins[0],entree=vue.startsWith('entree'),feuJ=entree?p.debut:p.fin;
   const route=(s,h)=>B.circuit.point(c,s,p.cote*(B.circuit.largeurA(c,s,p.cote)-1.7),h);
   const terre=(s,h)=>{const a=B.rallye.point(c,p,s);return [a.x,a.y+h,a.z];};
   const ds=16*p.longueur/p.distance;
   let from=entree?route(feuJ-16,1.35):terre(feuJ-ds,1.35);
   let target=entree?terre(feuJ+2*ds,.8):route(feuJ+20,.8);
   if(vue.endsWith('survol')) {
    const s=feuJ+(entree?1:-1)*60*p.longueur/p.distance,q=B.rallye.point(c,p,s);
    target=[q.x,q.y,q.z];
    const cap=q.cap+(entree?1:-1)*.65;
    from=[q.x+Math.sin(cap)*p.cote*55,q.y+34,q.z-Math.cos(cap)*p.cote*55];
   }
   const dx=target[0]-from[0],dy=target[1]-from[1],dz=target[2]-from[2];
   const pose={pos:from,yaw:Math.atan2(dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),fov:66,roll:0};J.camera=()=>pose;
   const gl=J.rendu.gl,debug=gl.getExtension('WEBGL_debug_renderer_info');return {vue,pose,repere:{s:feuJ,target,terminal:p.trace[entree?0:p.trace.length-1]},reference:J.session.reference,render:gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};
  },vue);
  for(let i=0;i<5;i++){await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60));await page.waitForTimeout(70);}
  scene.etat=await page.evaluate(()=>({ecran:BITUME_JEU.ecran,perdu:BITUME_JEU.rendu.gl.isContextLost()}));
  if(scene.etat.ecran!=='course'||scene.etat.perdu)throw Error('État inattendu '+JSON.stringify(scene.etat));
  await page.screenshot({path:join(sortie,vue+'.jpg'),quality:90});rapport.scenes.push(scene);
 }
 if(rapport.erreurs.length)throw Error(JSON.stringify(rapport.erreurs));
} catch(e){rapport.fatal=String(e);process.exitCode=1;}
finally{writeFileSync(join(sortie,'rapport.json'),JSON.stringify(rapport,null,2)+'\n');await browser.close();}
