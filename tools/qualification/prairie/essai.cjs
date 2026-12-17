'use strict';
// Exécuter avec Node et Playwright. Tout le rendu est local, sans serveur.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES
  ?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
const [jeu,sortie,reference]=process.argv.slice(2);
if(!jeu||!sortie)throw Error('node essai.cjs bitume.html dossier-sortie [dossier-avec-route]');
const fichier=path.resolve(jeu),dest=path.resolve(sortie);
const empreinte=()=>createHash('sha256').update(fs.readFileSync(fichier)).digest('hex');
const hash=empreinte(),errors=[];
const sauver=(nom,o)=>fs.writeFileSync(path.join(dest,nom+'.json'),JSON.stringify(o,null,2)+'\n');
const temoin=reference?JSON.parse(fs.readFileSync(path.resolve(reference,'route.json'),'utf8')):null;
fs.mkdirSync(dest,{recursive:true});
(async()=>{
  const executablePath=process.env.CHROME_PATH || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined);
  const navigateur=await chromium.launch({executablePath,args:[
    ...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu']});
  try{
    const p=await navigateur.newPage({viewport:{width:1710,height:1073},deviceScaleFactor:2,offline:true});
    p.setDefaultTimeout(125000);
    p.on('pageerror',e=>errors.push(String(e).slice(0,320)));
    for(const nom of ['capture-gpu.js','suite.js','analyse.js'])await p.addInitScript({path:path.join(__dirname,nom)});
    await p.goto(pathToFileURL(fichier).href);
    if(empreinte()!==hash)throw Error('Le HTML a changé pendant le chargement.');
    for(let i=0;i<60;i++){
      await p.waitForTimeout(1000);
      if(await p.evaluate(()=>document.getElementById('jeu')?.dataset.fvEcran==='titre'))break;
      if(i>2)await p.keyboard.press('Escape');
    }
    await p.waitForFunction(()=>window.BITUME_JEU?.rendu);
    await p.mouse.move(1510,1010);
    await p.waitForTimeout(1300);
    await p.locator('#titre [data-aller="reglages"]').click();
    await p.locator('#onglet-r-image').click();
    await p.locator('input[name="qualite"][value="max"] + span').click();
    await p.locator('#ouvrir-textures').click();
    await p.waitForFunction(()=>BITUME_JEU.rendu.stats.bootBake.anisotropy===16);
    await p.evaluate(async()=>{
      const J=BITUME_JEU;
      Object.assign(J.reglages,{vue:'cockpit',moment:'crepuscule',saison:'automne',meteo:'pluie',champ:58});
      if(J.reglages.sansReduction!=='oui'||J.reglages.detail!=='ultra')throw Error('Profil maximal inactif');
      await J.preparer({type:'course',circuit:0,conditions:{saison:'automne',moment:'crepuscule',meteo:'pluie',forcePluie:'moderee',vent:'naturel'}});
      J.session.meteo.mouille=.8;J.pilotageAuto=false;J.avancer(6,false);J.session.meteo.t=71;
      if(J.ecran!=='course'||J.session.course.voitures.length!==12)throw Error('Grille de douze absente');
    });
    const {route,...info}=await p.evaluate(ref=>window.__parcoursPrairie(ref),temoin);
    sauver('route',route);sauver('qualification',{hash,info,errors});
    console.log(JSON.stringify({hash,info,droit:route.droit,virage:route.virage,errors}));
    const result=await p.evaluate(()=>window.__analysePrairie());
    sauver('mesure',result);
    for(const [id,s] of Object.entries(result.largeurs))console.log(id,s.suivis,'comparaisons',s.hausse20,'hausses >20 pts',s.tuilesMax,'tuiles max');
    if(errors.length||info.fin.erreurs||info.fin.backend!=='webgpu'||info.fin.msaa!==4||info.fin.largeur!==3420||
      info.fin.hauteur!==2146||info.fin.herbe!=='ultra'||info.fin.sansReduction!=='oui'||info.fin.allegement==='oui'||
      info.fin.grille!==12||result.erreurs.length)throw Error('Qualification incomplète ou anomalie '+result.erreurs.slice(0,8).join(', '));
  }finally{await navigateur.close()}
})().catch(e=>{console.error(String(e).slice(0,1200));process.exitCode=1});
