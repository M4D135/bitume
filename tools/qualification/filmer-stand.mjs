// node tools/qualification/filmer-stand.mjs HTML SORTIE [f1|205-feu] [circuit]
// BITUME_CHROMIUM ou CHROME peut désigner le navigateur ; Playwright provient de
// CODEX_PRIMARY_RUNTIME_NODE_MODULES ou des dépendances de Node.
// Le placement initial au box sert de point de départ. Le service et le départ suivent le jeu et PhysX à 120 Hz.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {horlogeCapture,attendreDemarrage} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';
const [html,sortie] = process.argv.slice(2,4).map(p=>resolve(p));
assert(html && sortie, 'Fournir le HTML et un répertoire de sortie.');
const mode=process.argv[4]||'f1', circuit=process.argv[5]||'route-des-cimes';
assert(['f1','205-feu'].includes(mode), 'Véhicule inconnu');
const incendie=mode==='205-feu';
const require=createRequire(import.meta.url),{chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const browser=await chromium.launch({executablePath:process.env.BITUME_CHROMIUM||process.env.CHROME,headless:true,args:['--enable-gpu']});
mkdirSync(sortie,{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const rapport={html:basename(html),sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),scenes:[],erreurs:[],
  conditions:(incendie?'205 en feu':'F1')+' au box ('+circuit+'), pneus slicks remplacés par des pluie, réservoir plein, stationnement initial au box. PhysX et pas de course normaux, frein 100 % puis accélérateur 68 %. Caméra fixe et horloge rAF commandée, sans mesure de performances.'};
page.on('pageerror',e=>rapport.erreurs.push(String(e)));page.on('console',e=>{if(e.type()==='error')rapport.erreurs.push(e.text())});
const image=async()=>{await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60));await page.waitForTimeout(45);};
try {
 await page.addInitScript(horlogeCapture(31));await page.addInitScript(installerPassageDetectionBanc);
 await page.goto(pathToFileURL(html).href+'?moteur=webgl2');await attendreDemarrage(x=>page.evaluate(x),90000);
 if (incendie) {
   await page.evaluate(async circuit=>{
     await FPhysX.init();
     const J=BITUME_JEU;
     J.pauseAuto=false;
     J.reglages.vehicule='205';
     J.reference({circuit:J.CATALOGUE.findIndex(c=>c.id===circuit),graine:31,meteo:'sec',
       moment:'jour',saison:'ete',qualite:'high',vue:'poursuite',retro:'non',pilote:false,vitesse:22,depart:1600});
     BITUME.feuMoteur.enflammer(J.session.course.joueur.etat,33);
     J.avancer(.40,false);
   },circuit);
   for(let i=0;i<5;i++) await image();
   rapport.alerte=await page.evaluate(()=>{
     const co=BITUME_JEU.session.course,e=co.joueur.etat,node=document.getElementById('h-box');
     return {fichier:'00-alerte-piste.jpg',texte:node.textContent,visible:!node.hidden&&node.checkVisibility(),
       t:co.temps,s:e.s,d:e.d,v:e.v,feu:e.feu,integrite:e.integriteMoteur,auStand:!!e.stands};
   });
   await page.screenshot({path:join(sortie,rapport.alerte.fichier),quality:93});
   assert(rapport.alerte.visible && !rapport.alerte.auStand && rapport.alerte.feu>0 && rapport.alerte.v>10);
   assert.equal(rapport.alerte.texte,'Rentrez au stand pour réparer');
 }
 rapport.reference=await page.evaluate(async({incendie,circuit})=>{
  await FPhysX.init();const J=BITUME_JEU,B=BITUME;J.pauseAuto=false;
  const i=J.CATALOGUE.findIndex(c=>c.id===circuit);J.reglages.vehicule=incendie?'205':'monoplace';
  const ref=J.reference({circuit:i,graine:31,meteo:'sec',moment:'jour',saison:'ete',qualite:'high',vue:'poursuite',retro:'non',pilote:false,vitesse:0,depart:1600});
  const co=J.session.course,v=co.joueur,e=v.etat,S=co.c.stands;
  Object.assign(e,{s:S.sBox,d:S.dBox,v:0,psi:0,beta:0,omega:0,carburant:72,rapport:1});B.physique.repositionner(co);
  if(incendie)B.feuMoteur.enflammer(e,35);
  if(!B.course.demanderPneus(co,v,'pluie'))throw Error('Choix des pneus refusé');
  const rec=globalThis.standEssai={evenements:[],gaz:false},pas=B.course.pas;
  B.course.pas=(course,cmd,dt,sortie)=>{
    const pilote={...cmd,gaz:rec.gaz ? .68 : 0,frein:rec.gaz?0:1,volant:0,marcheArriere:false};
    const ev=pas(course,pilote,dt,sortie);
    for(const x of ev)if(x.id===v.id && x.type==='stand')rec.evenements.push({phase:x.phase,t:course.horloge});
    return ev;
  };
  const ss=B.circuit.point(co.c,S.sBox,S.dBox,0),cap=B.circuit.echantillon(co.c,S.sBox).cap;
  const tx=Math.cos(cap),tz=Math.sin(cap),cote=S.cote;
  const pt=(x,w,y)=>[ss[0]+tx*x-tz*w*cote,ss[1]+y,ss[2]+tz*x+tx*w*cote];
  const pos=pt(5.2,-6.8,4.0),cible=pt(0,.35,.8),delta=cible.map((n,k)=>n-pos[k]);
  rec.camera={pos,yaw:Math.atan2(delta[0],-delta[2]),pitch:Math.atan2(delta[1],Math.hypot(delta[0],delta[2])),roll:0,fov:57};
  J.camera=()=>rec.camera;
  const gl=J.rendu.gl,debug=gl.getExtension('WEBGL_debug_renderer_info');
  return {...ref,render:gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER),physique:FPhysX.status().version,box:{s:S.sBox,d:S.dBox},camera:rec.camera};
 },{incendie,circuit});
 const observer=()=>page.evaluate(()=>{
   const J=BITUME_JEU,co=J.session.course,v=co.joueur,e=v.etat,st=e.stands,eq=J.session.equipeStands;
   const f=eq.fBox,cote=p=>-(p[0]-f.x)*f.tz+(p[2]-f.z)*f.tx,out=eq.objets;
   const gens=eq.mecs.map(m=>({role:m.role,coin:m.coin,pos:[m.x,m.y,m.z],ecartCentre:cote([m.x,m.y,m.z]),distancePoste:Math.hypot(m.x-m.parc.x,m.z-m.parc.z),
    pistolet:m.pistolet&&out.includes(m.pistolet)?[...m.pistolet.p]:null,
    jet:m.jet?m.jet.filter(o=>out.includes(o)).map(o=>[...o.p]):null,
    neuf:m.neuf&&out.includes(m.neuf.liste[0])?[...m.neuf.liste[0].p]:null,
    use:m.use&&out.includes(m.use.liste[0])?[...m.use.liste[0].p]:null}));
   // Positions mondes des pièces réellement émises à la caméra de réception.
   for(const [i,m] of eq.mecs.entries()) {
     const obs=gens[i],visible=o=>o&&out.includes(o)?[...o.p]:null;
     obs.torse=visible(m.torse);
     obs.jambes=m.membres.map(l=>({botte:visible(l.botte),tibia:visible(l.tibia)}));
     obs.mains=m.membres.map(l=>({gant:visible(l.gant),avantBras:visible(l.avantBras)}));
     const cibles=Object.entries({pistolet:obs.pistolet,pneuNeuf:obs.neuf,pneuUse:obs.use}).filter(([,p])=>p);
     if(cibles.length) for(const main of obs.mains) if(main.gant) {
       main.distancesAuxCentres=Object.fromEntries(cibles.map(([nom,p])=>[nom,Math.hypot(...p.map((x,k)=>x-main.gant[k]))]));
     }
   }
   const moteur=BITUME.feuMoteur.foyers(v)[0],c=eq.car;
   const h=moteur[1]*c.cr-moteur[2]*c.sr, lat=moteur[1]*c.sr+moteur[2]*c.cr, a=moteur[0]*c.cp-h*c.sp;
   const pointMoteur=[c.x+c.tx*a-c.tz*lat,c.y+moteur[0]*c.sp+h*c.cp,c.z+c.tz*a+c.tx*lat];
   for(const m of gens) if(m.jet?.length) m.poudreAuFoyer=Math.min(...m.jet.map(p=>Math.hypot(...p.map((x,k)=>x-pointMoteur[k]))));
   return {guidage:document.getElementById('h-box').textContent,pointMoteur,ecran:J.ecran,perdu:J.rendu.gl.isContextLost(),t:co.temps,phase:st?.phase,tempsService:st?.t,duree:st?.duree,monte:e.pneus,servicePneus:e.servicePneus,feux:{rouge:eq.lampes[1].emissive,vert:eq.lampes[2].emissive},s:e.s,d:e.d,v:e.v,pose:[e._physx.x,e._physx.y,e._physx.z,e._physx.cap],distanceBox:BITUME.circuit.ecart(co.c,eq.box.s,e.s),retour:eq.retour,feu:e.feu||0,poudre:st?.poudre||0,integrite:e.integriteMoteur??1,foyer:BITUME.feuMoteur.foyers(v)[0],gens,evenements:standEssai.evenements};
 });
 const prendre=async(nom,controle)=>{
   for(let i=0;i<3;i++)await image();
   const s=await observer();s.fichier=nom+'.jpg';rapport.scenes.push(s);console.log(nom,s.t,s.phase,s.v,s.distanceBox);
   assert.equal(s.ecran,'course');assert(!s.perdu);await page.screenshot({path:join(sortie,s.fichier),quality:93});controle(s);
 };
 if(incendie) {
   await page.evaluate(()=>BITUME_JEU.avancer(1.95,false));
   await prendre('00-extincteurs-205',s=>{assert.equal(s.phase,'service');assert(s.feu>0&&s.poudre);assert(s.gens.filter(m=>m.role==='extincteur').filter(m=>m.jet?.length&&m.poudreAuFoyer<.85).length===2);assert(s.foyer[0]>0);assert.match(s.guidage,/^Extinction du moteur/);});
 }
 await page.evaluate(()=>{const J=BITUME_JEU;J.avancer(3.35-(J.session.course.joueur.etat.stands?.t||0),false);});
 await prendre('01-echange',s=>{
   assert.equal(s.phase,'service'); assert(s.feux.rouge>0);
   assert(s.gens.some(m=>m.neuf&&m.use)); assert(s.gens.some(m=>m.pistolet));
   if(!incendie) {
     assert.match(s.guidage,/^Changement des roues/);
     const equipeRoues=s.gens.filter(m=>m.role==='pistolet'||m.role==='pneu');
     assert.equal(equipeRoues.length,8);
     assert(equipeRoues.every(m=>m.mains.length===2&&m.mains.every(main=>main.gant&&main.avantBras&&main.distancesAuxCentres)));
   }
 });
 await page.evaluate(()=>{const e=BITUME_JEU.session.course.joueur.etat;BITUME_JEU.avancer(e.stands.duree-e.stands.t+1.15,false);});
 await prendre('02-vert-immobile',s=>{assert.equal(s.phase,'sortie');assert(s.feux.vert>0&&Math.abs(s.v)<.1);assert(s.gens.every(m=>Math.abs(m.ecartCentre)>1.45));assert.equal(s.retour,0);assert.match(s.guidage,/^Feu vert/);});
 await page.evaluate(()=>{standEssai.gaz=true;const J=BITUME_JEU,c=J.session.course.c,e=J.session.course.joueur.etat;for(let i=0;i<160&&BITUME.circuit.ecart(c,c.stands.sBox,e.s)<9;i++)J.avancer(.025,false);});
 await image();await image();
 await page.evaluate(()=>BITUME_JEU.avancer(.7,false));
 await prendre('03-voiture-partie',s=>{assert(s.distanceBox>8&&s.v>1);assert(s.retour>0);assert.equal(s.servicePneus,1);assert.equal(s.monte,'pluie');});
 assert.deepEqual(rapport.erreurs,[]);
} catch(e){rapport.fatal=String(e.stack||e);console.error(rapport.fatal);process.exitCode=1;}
finally{writeFileSync(join(sortie,'rapport.json'),JSON.stringify(rapport,null,2)+'\n');await browser.close();}
