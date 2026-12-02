// node tools/qualification/capturer-colonies.mjs HTML SORTIE [rapport.json des mêmes cadrages]
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {horlogeCapture,attendreDemarrage} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';
const [html,sortie,reprise]=process.argv.slice(2).map(p=>resolve(p));
if(!html||!sortie)throw Error('Indiquer le HTML et le dossier de captures');
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const browser=await chromium.launch({executablePath:process.env.BITUME_CHROMIUM||process.env.CHROME,headless:true,args:['--enable-gpu']});
mkdirSync(sortie,{recursive:true});
const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
const rapport={sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),scenes:[],erreurs:[]};
page.on('pageerror',e=>rapport.erreurs.push(String(e)));
try{
  const precedents=reprise?JSON.parse(readFileSync(reprise)).scenes:[];
  await page.addInitScript(horlogeCapture(31));await page.addInitScript(installerPassageDetectionBanc);
  await page.goto(pathToFileURL(html).href+'?moteur=webgl2');await attendreDemarrage(x=>page.evaluate(x),180000);
  await page.evaluate(async()=>{await FPhysX.init();BITUME_JEU.pauseAuto=false;});
  for(const id of ['cockpit','pature','bande','prairie']){
    const scene=await page.evaluate(({id,ancien,circuitCockpit,paturage})=>{
      const J=BITUME_JEU,B=BITUME,conduite=id==='cockpit';
      const circuit=J.CATALOGUE.findIndex(c=>c.id===(conduite||id==='pature'?circuitCockpit:'grand-huit'));
      const reg={circuit,graine:31,meteo:'sec',moment:'jour',saison:'ete',qualite:'high',faune:'high',vue:'cockpit',retro:'oui',pilote:false,vitesse:conduite?18:0,depart:ancien?.reference.depart??(id==='pature'?paturage.depart:822)};
      J.reglages.vehicule='f1';J.reference(reg);
      let repere=ancien?.repere||null,pose=ancien?.pose||null;
      if(conduite&&!ancien){
        const E=J.session.animaux,c=J.session.course.c,monde=J.session.course.physique.world;
        let note=Infinity;
        for(const h of E.colonies.patures.sites){
          // Un conducteur voit le troupeau depuis la chaussée, à travers les
          // vrais colliders et le terrain. La caméra du jeu reste celle du cockpit.
          for(let depart=0;depart<c.longueur;depart+=10){
            const p=B.circuit.echantillon(c,depart),dx=h.x-p.x,dz=h.z-p.z,dist=Math.hypot(dx,dz);
            if(dist<23||dist>80)continue;
            const face=dx*Math.cos(p.cap)+dz*Math.sin(p.cap),cote=Math.abs(-dx*Math.sin(p.cap)+dz*Math.cos(p.cap));
            if(face<22||cote/face>.67)continue;
            const sol=B.animaux.solExact(E.G.T,h.x,h.z),dy=sol+1-p.y-1.10;
            const long=Math.hypot(dx,dy,dz),score=long/Math.max(.7,h.groupe.md.rig?.longueur||1)+4*Math.abs(cote/face-.46)+Math.max(0,.06-dy/face)*120+Math.max(0,.26-cote/face)*30;
            if(score>=note)continue;
            let visible=true;
            for(let u=.1;u<1;u+=.1)if(B.animaux.solExact(E.G.T,p.x+dx*u,p.z+dz*u)>p.y+1.10+dy*u-.10){visible=false;break;}
            if(!visible||monde.raycast([p.x,p.y+1.1,p.z],[dx/long,dy/long,dz/long],long-1,{mask:3,staticOnly:true}).hit)continue;
            repere={depart,cible:[h.x,sol+1,h.z],espece:h.groupe.cle,individus:h.n,distance:dist};note=score;
          }
        }
        if(!repere)throw Error('Aucun pâturage visible du cockpit');
        J.reference({...reg,depart:repere.depart});
      }else if(id==='pature'&&!pose){
        repere=paturage;
        const T=J.session.animaux.G.T,p=B.circuit.echantillon(J.session.course.c,repere.depart);
        const cible=repere.cible,d=Math.hypot(p.x-cible[0],p.z-cible[2]);
        const x=cible[0]+(p.x-cible[0])*15/d,z=cible[2]+(p.z-cible[2])*15/d;
        const y=B.animaux.solExact(T,x,z)+1.55,dx=cible[0]-x,dz=cible[2]-z;
        pose={pos:[x,y,z],yaw:Math.atan2(dx,-dz),pitch:Math.atan2(cible[1]-y,15),fov:48,roll:0};
      }else if(!conduite&&!pose){
        const cible=id==='bande'?J.session.animaux.colonies.sites.find(s=>s.n>0):J.session.nature.faune.colonies.sites.find(s=>s.jour>0);
        const recul=id==='bande'?10:3.2;
        const oeil=[cible.x+recul,cible.y+.5,cible.z+recul*.75];
        const dx=cible.x-oeil[0],dy=cible.y-oeil[1],dz=cible.z-oeil[2];
        pose={pos:oeil,yaw:Math.atan2(dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),fov:48,roll:0};
      }
      if(pose)J.camera=()=>pose;
      const gl=J.rendu.gl,debug=gl.getExtension('WEBGL_debug_renderer_info');
      return {id,pose,repere,reference:J.session.reference,renderer:gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};
    },{id,paturage:rapport.scenes[0]?.repere,ancien:precedents.find(s=>s.id===id),circuitCockpit:precedents.find(s=>s.id===id)?.reference.circuitId||process.env.BITUME_CIRCUIT_FAUNE||'nord-atlantique'});
    for(let i=0;i<7;i++){await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60));await page.waitForTimeout(45);}
    scene.etat=await page.evaluate(()=>{
      const J=BITUME_JEU,S=J.session;
      return {ecran:J.ecran,perdu:J.rendu.gl.isContextLost(),vitesse:S.course.joueur.etat.v,s:S.course.joueur.etat.s,
        oiseaux:S.animaux?.colonies?.vues[0]?.stats,brouteurs:S.animaux?.colonies?.patures?.vues[0]?.stats,
        insectes:S.nature?.faune?.colonies?.vues[0]?.stats,triangles:J.rendu.stats.triangles};
    });
    if(scene.etat.ecran!=='course'||scene.etat.perdu)throw Error('État inattendu '+JSON.stringify(scene.etat));
    await page.screenshot({path:join(sortie,id+'.jpg'),quality:94});rapport.scenes.push(scene);
  }
  if(rapport.erreurs.length)throw Error(rapport.erreurs.join('\n'));
}catch(e){rapport.fatal=e.message;process.exitCode=1;console.error(e.message);}
finally{writeFileSync(join(sortie,'rapport.json'),JSON.stringify(rapport,null,2)+'\n');await browser.close();}
