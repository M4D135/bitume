'use strict';
// Mesure de conduite sans aucune lecture des brins. Employer deux exécutions
// séparées pour les performances et pour la qualification géométrique.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES
  ?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
if(process.argv.length!==4)throw Error('node deluge.cjs bitume.html dossier-sortie');
const dest=path.resolve(process.argv[3]),errors=[];
fs.mkdirSync(dest,{recursive:true});
(async()=>{
const executablePath=process.env.CHROME_PATH || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined);
const browser=await chromium.launch({executablePath,args:[...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu']});
try {
const p=await browser.newPage({viewport:{width:1710,height:1073},deviceScaleFactor:2,offline:true});
p.setDefaultTimeout(125000);p.on("pageerror",e=>errors.push(String(e).slice(0,320)));
await p.goto(require('node:url').pathToFileURL(path.resolve(process.argv[2])).href);
for(let i=0;i<60;i++){
 await p.waitForTimeout(1000);
 if(await p.evaluate(()=>document.getElementById('jeu')?.dataset.fvEcran==='titre'))break;
 if(i>2)await p.keyboard.press('Escape');
}
await p.waitForFunction(()=>window.BITUME_JEU?.rendu);
await p.mouse.move(1510,1010);
await p.waitForTimeout(1300);
console.log('ouverture autonome', await p.evaluate(()=>{const a=document.querySelector('#titre .signature'),r=a.getBoundingClientRect();return {backend:BITUME_JEU.rendu.stats.backend,signature:[r.x,r.y,r.width,r.height],cliquable:a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),rendu:document.querySelector('#jeu').dataset.fvRendu,ecran:BITUME_JEU.ecran};}),errors);

await p.locator('#titre [data-aller="reglages"]').click();
await p.locator('#onglet-r-image').click();
await p.locator('input[name="qualite"][value="max"] + span').click();
await p.locator('#ouvrir-textures').click();
await p.waitForFunction(()=>BITUME_JEU.rendu.stats.bootBake.anisotropy===16);
console.log('reglages',await p.evaluate(()=>{const J=BITUME_JEU;return [J.reglages.sansReduction,J.reglages.allegement,J.reglages.detail,J.reglages.pluie,J.rendu.stats.bootBake.groundSize]}));
const init=await p.evaluate(async ()=>{
 const J=BITUME_JEU;
 Object.assign(J.reglages,{vue:'cockpit',moment:'crepuscule',saison:'automne',meteo:'pluie',forcePluie:'deluge',champ:58});
 console.log('Profil choisi',JSON.stringify(Object.fromEntries(['qualite','definition','sansReduction','detail','anticrenelage','vegetation','ombres','reflets','matieres','retro','horizon','faune','soleil'].map(k=>[k,J.reglages[k]]))));
 if(J.reglages.sansReduction!=='oui'||J.reglages.detail!=='ultra')throw Error('Profil maximal inactif');
 await J.preparer({type:'course',circuit:0,conditions:{saison:'automne',moment:'crepuscule',meteo:'pluie',forcePluie:'deluge',vent:'naturel'}});
 J.session.meteo.mouille=1.0;J.pilotageAuto=false;J.avancer(6,false);
 const c=J.session.course;
 if(J.ecran!=="course"||c.voitures.length!==12)throw Error("Grille de douze absente");
 J.session.meteo.t=71;
 return [J.ecran,c.voitures.length,c.joueur.etat.s,J.session.meteo.mouille,J.reglages.vue,J.reglages.qualite,J.reglages.definition,J.session.type];
});
console.log('course',init,errors);

const result=await p.evaluate(async ()=>{
 const J=BITUME_JEU,r=J.rendu,c=J.session.course;
 if(J.reglages.vegetation!=='ultra'||J.reglages.sansReduction!=='oui'||J.reglages.allegement==='oui'||r.stats.bootBake.anisotropy!==16)throw Error('Profil Max perdu');
 const f=r.draw,ts=[],ds=[],vs=[];let start=false,frames=0;const cpu=[];
 r.draw=function(cam,o,opt){++frames;if(start){ts.push(performance.now());ds.push(c.joueur.etat.s);vs.push(c.joueur.etat.v)}const a=performance.now();try{return f.call(this,cam,o,opt)}finally{if(start)cpu.push(performance.now()-a)}};
 for(let i=0;i<200&&frames<26;i++)await new Promise(requestAnimationFrame);
 J.pilotageAuto=true;J.avancer(.35,true);start=true;
 for(let i=0;i<850&&ts.length<(156);i++)await new Promise(requestAnimationFrame);
 r.draw=f;await r.gpu.device.queue.onSubmittedWorkDone();
 const dt=ts.slice(3).map((t,i)=>t-ts[i+2]).sort((a,b)=>a-b);
 const info={pluie:J.session.meteo.pluie,force:J.reglages.forcePluie,mouille:J.session.meteo.mouille,ipm:dt.length*1000/(ts.at(-1)-ts[2]),p50:dt[Math.floor(dt.length*.5)],p95:dt[Math.floor(dt.length*.95)],premier:ds[2],dernier:ds.at(-1),vMin:Math.min(...vs)*3.6,vMax:Math.max(...vs)*3.6,nb:ts.length,msaa:r.stats.msaa,erreurs:r.stats.errorEvents?.length,width:r.stats.width,height:r.stats.height};
 const stats={};for(const [k,v] of Object.entries(r.stats))if(typeof v!=='object'&&typeof v!=='function')stats[k]=v;
 return {info,ts,ds,vs,cpu,stats,grille:c.voitures.length};
});
console.log(result.info,errors);
fs.writeFileSync(path.join(dest,'mesure.json'),JSON.stringify(result));
const i=result.info;
if(errors.length||i.erreurs||i.nb!==156||i.msaa!==4||i.width!==3420||i.height!==2146||
   result.grille!==12||i.force!=='deluge'||i.pluie!==1||i.mouille!==1||!(i.ipm>0))
   throw Error('Mesure incomplète ou paramètres incorrects');
}finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,320));process.exitCode=1});
