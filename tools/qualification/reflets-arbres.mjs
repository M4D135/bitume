// node tools/qualification/reflets-arbres.mjs HTML DOSSIER [--portee]
// Sauvegarde les deux toiles projetées dans l'habitacle et la vue entière.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {horlogeCapture,attendreDemarrage} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';

import {observerPortee,placerPoursuivants} from './portee-miroirs.mjs';
const [fichier,dossier,option]=process.argv.slice(2);
const portee=option==='--portee';
assert(fichier&&dossier,'Indiquer le HTML et le dossier de sortie');
const html=resolve(fichier),sortie=resolve(dossier);
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const browser=await chromium.launch({executablePath:process.env.BITUME_CHROMIUM||process.env.CHROME,headless:true,args:['--enable-gpu','--disable-gpu-watchdog']});
mkdirSync(sortie,{recursive:true});
const rapport={html:basename(html),sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),scenes:[],erreurs:[]};
try{
  for(const [id,depart,mode] of (portee?[['grand-huit',572,'oui'],['grand-huit',572,'eco'],['grand-huit',572,'ultra']]:[['grand-huit',572,'oui'],['forets-du-pacifique',283,'oui']])){
    const prefixe=portee?id+'-'+mode:id;
    const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
    page.on('pageerror',e=>rapport.erreurs.push(String(e)));
    page.on('console',e=>{if(e.type()==='error')rapport.erreurs.push(e.text());});
    if(portee)await page.addInitScript(observerPortee);
    await page.addInitScript(horlogeCapture(31));
    await page.addInitScript(installerPassageDetectionBanc);
    await page.goto(pathToFileURL(html).href+'?moteur=webgl2');
    await attendreDemarrage(x=>page.evaluate(x),180000);
    await page.evaluate(async({id,depart,mode})=>{
      await FPhysX.init();
      const J=BITUME_JEU;
      J.pauseAuto=false;J.reglages.vehicule='monoplace';J.reglages.demo='non';
      J.reference({circuit:J.CATALOGUE.findIndex(c=>c.id===id),graine:31,meteo:'sec',moment:'jour',saison:'ete',qualite:'high',vue:'cockpit',retro:mode,pilote:false,vitesse:0,depart});
      BITUME.mesures.afficher({gpu:false},J.rendu);
    },{id,depart,mode});
    const disposition=portee?await page.evaluate(placerPoursuivants):undefined;
    for(let i=0;i<32;i++){await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60));await page.waitForTimeout(20);}
    const scene=await page.evaluate(()=>{
      const J=BITUME_JEU,gl=J.rendu.gl,r=gl.getExtension('WEBGL_debug_renderer_info');
      const glaces=['g','d'].map(cote=>{
        const toile=document.getElementById('glace-'+cote),boite=toile.getBoundingClientRect();
        // La copie 2D récupère la texture entière avant sa transformation projective dans l'habitacle.
        const copie=document.createElement('canvas');copie.width=toile.width;copie.height=toile.height;
        const ctx=copie.getContext('2d');ctx.drawImage(toile,0,0);
        const pixels=ctx.getImageData(0,0,copie.width,copie.height).data,couleurs=new Set();
        for(let i=0;i<pixels.length;i+=4*13)couleurs.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
        return {cote,visible:!toile.hidden,position:boite.toJSON(),largeur:copie.width,hauteur:copie.height,couleurs:couleurs.size,png:copie.toDataURL('image/png').split(',')[1]};
      });
      return {soumissions:globalThis.relevesPortee,gpu:gl.getParameter(r?r.UNMASKED_RENDERER_WEBGL:gl.RENDERER),s:J.session.course.joueur.etat.s,reglage:J.reglages.retro,compteurs:J.mesures.vues.retro,glaces};
    });
    assert.equal(scene.reglage,mode);
    if(portee)assert(scene.soumissions?.length>=2,'Les deux vues secondaires doivent avoir dessiné.');assert(scene.compteurs.images>0);
    for(const g of scene.glaces){
      assert(g.visible&&g.position.width>8&&g.position.height>6&&g.couleurs>32,'Image de glace indisponible');
      g.fichier=prefixe+'-glace-'+g.cote+'.png';writeFileSync(join(sortie,g.fichier),Buffer.from(g.png,'base64'));delete g.png;
    }
    const cockpit=prefixe+'-cockpit.jpg';await page.screenshot({path:join(sortie,cockpit),quality:86});
    rapport.scenes.push({id,depart,disposition,cockpit,...scene});await page.close();
  }
  assert.equal(rapport.erreurs.length,0);
}catch(e){rapport.fatal=e.stack||String(e);process.exitCode=1;console.error(rapport.fatal);}
finally{writeFileSync(join(sortie,'rapport.json'),JSON.stringify(rapport,null,2)+'\n');await browser.close();}
