const {chromium}=require("playwright"), fs=require('node:fs'), path=require('node:path');
const W=__dirname, dest=path.join(W,process.argv[3]), errors=[];
fs.mkdirSync(dest,{recursive:true});
(async()=>{
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu']});
try {
const p=await browser.newPage({viewport:{width:1710,height:1073},deviceScaleFactor:2,offline:true});
p.setDefaultTimeout(125000);p.on("pageerror",e=>errors.push(String(e).slice(0,320)));
if(process.env.AJOUT)await p.addInitScript({path:path.resolve(process.env.AJOUT)});
if(process.env.PROFILE)await p.addInitScript({path:path.join(W,'timestamp.js')});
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

await p.keyboard.press('Escape');
await p.waitForFunction(()=>window.BITUME_JEU.ecran==='titre');
if(!await p.locator('[data-aller="course"]').isVisible())await p.locator('[data-ouvrir-titre="solo"]').click();
await p.locator('[data-aller="course"]').press('Enter');
await p.waitForFunction(()=>BITUME_JEU.ecran==='preparation');
const bilan=[];
await p.evaluate(()=>{
 const cible=document.getElementById('p-apercu-suiv');
 cible.addEventListener('click',()=>{window.debutClic=performance.now();window.imageAvant=BITUME_JEU.ferroview.ile?.images||0;window.pointsAvant=BITUME_JEU.ferroview.ile?.presentation?.points;},{capture:true});
});
for(let i=0;i<=18;i++){
 const v=await p.evaluate(async prev=>{
   const j=window.BITUME_JEU,fin=performance.now()+15000;
   let ile,id;
   for(;;){
     ile=j.ferroview?.ile;id=j.CATALOGUE[j.reglages.circuit]?.id;
     if(id && id!==prev && ile?.statut==='prete'&&ile.dessinee&&ile.presentation?.points&&
        (!prev || ile.images>window.imageAvant && ile.presentation.points!==window.pointsAvant))break;
     if(performance.now()>fin)throw Error('Nouvelle carte absente '+JSON.stringify([id,ile?.images,ile?.presentation?.points,window.imageAvant,window.pointsAvant]));
     await new Promise(requestAnimationFrame);
   }
   await j.rendu.gpu.device.queue.onSubmittedWorkDone();
   const h=performance.now(),b=document.getElementById('p-apercu-suiv'),r=b.getBoundingClientRect();
   const glyph=b.querySelector('svg path')??b.querySelector('svg'),g=glyph?.getBoundingClientRect();
   return {id,stats:ile.presentation,cadre:ile.cadragePresentation,avant:window.imageAvant,image:ile.images,nom:j.CATALOGUE[j.reglages.circuit].nom,ile:ile.statut,dessin:ile.dessinee,
    ms:window.debutClic>0?h-window.debutClic:null,centrage:g?[(g.x+g.width/2-r.x)/r.width,(g.y+g.height/2-r.y)/r.height]:null,
    cible:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),rendu:j.rendu.stats.backend,perte:j.rendu.stats.deviceLost,erreurs:j.rendu.stats.errorEvents.length};
 },bilan.at(-1)?.id||null);
 bilan.push(v);console.log(v.id,v.ms,v.centrage,v.cible);
 if(i===18)break;
 if(i<9){await p.waitForTimeout(330);await p.screenshot({path:dest+'/'+i+'.jpg',quality:88});}else await p.waitForTimeout(70);await p.locator('#p-apercu-suiv').click();
}
fs.writeFileSync(dest+'/mesure.json',JSON.stringify({bilan,errors},null,2));
// La Corniche est une épreuve ouverte, avec départ et arrivée distincts.
if(new Set(bilan.map(v=>v.id)).size!==9||bilan.slice(9).some((v,i)=>v.id!==bilan[i].id||v.stats.points!==bilan[i].stats.points||v.stats.triangles!==bilan[i].stats.triangles)||bilan.some(v=>!v.stats.points||v.stats.ouvert!==(v.id==='marseille')||v.stats.segments!==v.stats.points-Number(v.stats.ouvert))||bilan.some(v=>!v.cible||v.erreurs||v.perte)||errors.length)throw Error('Échec du tour des neuf tracés');
}finally{await browser.close()}})().catch(e=>{console.error(String(e).slice(0,320));process.exitCode=1})
