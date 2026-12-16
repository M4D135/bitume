// node tools/qualification/course-ferro.mjs [dist/bitume.html]
// Un Chrome visible et hors ligne par essai. Les compteurs proviennent du rendu principal de BITUME.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES
  ? process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright' : 'playwright');
const fichier=process.argv[2]||'dist/bitume.html';
const browser=await chromium.launch({channel:'chrome',headless:false,
  args:['--enable-gpu','--disable-background-networking','--window-size=1440,1020']});
try {
  const contexte=await browser.newContext({offline:true,viewport:{width:1440,height:900},deviceScaleFactor:1});
  const page=await contexte.newPage(),erreurs=[];
  page.on('pageerror',e=>erreurs.push(e.message.slice(0,200)));
  page.on('console',m=>{if(m.type()==='error')erreurs.push(m.text().slice(0,200))});
  await page.addInitScript(()=>localStorage.setItem('bitume.reglages',JSON.stringify({demo:'non',qualite:'high'})));
  await page.goto(pathToFileURL(fichier).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!globalThis.BITUME_JEU?.rendu,{},{timeout:95000});
  await page.bringToFront();
  const resultat=await page.evaluate(async()=>{
    const jeu=BITUME_JEU,r=jeu.rendu;
    const visibility=[document.visibilityState];
    document.addEventListener('visibilitychange',()=>visibility.push(document.visibilityState));
    const env={visibility,title:document.title,version:document.querySelector('.version-jeu')?.textContent,
      world:FerroWorld.version,human:globalThis.FerroHuman?.version,head:RADE.humanData.positions.length,
      body:RADE.bodyData.positions.length,backend:r.stats.backend,architecture:r.gpu?.adapter.info.architecture};
    jeu.pauseAuto=false;
    const bench=await jeu.banc({duree:17,chauffe:3,circuit:0,meteo:'sec',qualite:'high',definition:'native',
      vue:'cockpit',retro:'oui',saison:'ete',moment:'jour',decor:'enrichi'});
    if (r.gpu) await r.gpu.device.queue.onSubmittedWorkDone();
    return {env,bench};
  });
  const {bench,env}=resultat;
  assert.equal(bench.interrompu,false);
  assert.ok(bench.duree>=15&&bench.renduPrincipal.images>0);
  assert.equal(bench.fenetre,'1440×900');
  assert.equal(bench.image,bench.fenetre);
  assert.equal(env.backend,'webgpu');
  assert.ok(env.visibility.every(x=>x==='visible'));
  assert.deepEqual(erreurs,[]);
  console.log(JSON.stringify(resultat));
} finally {
  await browser.close();
}
