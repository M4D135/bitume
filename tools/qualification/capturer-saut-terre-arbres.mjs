// Capture reproductible du saut, des chemins en terre et des arbres, à poses et horloge contrôlées.
// Usage : BITUME_CHROMIUM=/tmp/chromium node tools/qualification/capturer-saut-terre-arbres.mjs \
//   dist/bitume.html /tmp/bitume-captures [saut|terre|arbres|feuillu] [webgl2|webgpu] [rapport-poses.json]
// Ajouter « -hiver » au scénario pour la saison hivernale. Le dernier argument réutilise les poses
// d'un report.json antérieur ; les PNG et le nouveau report.json sont écrits dans le dossier de sortie.
// Playwright est chargé depuis CODEX_PRIMARY_RUNTIME_NODE_MODULES. BITUME_CHROMIUM sélectionne
// l'exécutable Chromium ; à défaut, /tmp/chromium est utilisé comme dans les captures de référence.
// BITUME_ANGLE=native emploie le pilote local ; SwiftShader assure par défaut le rendu logiciel : ces images et compteurs servent à la comparaison visuelle,
// pas à un benchmark ni à une mesure de FPS sur le matériel du joueur. L'horloge est pilotée par le script.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { horlogeCapture, attendreDemarrage } from '../controle-visuel.mjs';
import { installerPassageDetectionBanc } from './banc-detection.mjs';
import { argumentsWebGPU } from '../diagnostic-webgpu.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + '/playwright');
const [html, out, scenario = 'saut', backend = 'webgl2', posesFile] = process.argv.slice(2);
const posesBefore = posesFile ? JSON.parse(readFileSync(posesFile,'utf8')) : null;
mkdirSync(out, { recursive: true });
const logiciel = process.env.BITUME_ANGLE !== 'native';
const feuillu = scenario.startsWith('feuillu');
const report = { html, sha256:createHash('sha256').update(readFileSync(html)).digest('hex'), scenario, backend, errors: [], frames: [], software: logiciel, performanceMeasured: false,
  conditionsDemandees:{graineSeance:31,qualite:'high',meteo:'sec',saison:scenario.endsWith('hiver')?'hiver':'ete',moment:'jour',retro:'non',decor:'enrichi',public:false,cameraLibre:true}};
const browser = await chromium.launch({ executablePath: process.env.BITUME_CHROMIUM || '/tmp/chromium', headless: true,
  args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-sandbox','--disable-gpu-watchdog',...(backend==='webgpu'?argumentsWebGPU(logiciel?'swiftshader':'native'):logiciel?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(180000);
page.on('pageerror', e => report.errors.push(String(e)));
page.on('console', e => { if(e.type()==='error') report.errors.push(e.text()); });
try {
  await page.addInitScript(horlogeCapture(31));
  await page.addInitScript(installerPassageDetectionBanc);
  await page.goto(pathToFileURL(html).href + '?moteur=' + backend, {waitUntil:'domcontentloaded',timeout:180000});
  await attendreDemarrage(x => page.evaluate(x), 180000);
  const i = scenario.startsWith('terre') ? 5 : 9;
  await page.evaluate(async () => { await FPhysX.init(); BITUME_JEU.pauseAuto = false; BITUME_JEU.mesures = false; });
  report.reference=await page.evaluate(({i,scenario,feuillu}) => {
    const J=BITUME_JEU;
    const reference=J.reference({circuit:i,graine:31,vitesse:0,depart:feuillu?163:0,qualite:'high',meteo:'sec',saison:scenario.endsWith('hiver')?'hiver':'ete',moment:'jour',retro:'non',decor:'enrichi',vue:'cockpit',pilote:false});
    J.public.visible=false;
    return reference;
  }, {i,scenario,feuillu});
  report.environment=await page.evaluate(() => {
    const J=BITUME_JEU,gl=J.rendu.gl,debug=gl?.getExtension('WEBGL_debug_renderer_info');
    return {version:document.querySelector('.version-jeu').textContent,backend:J.rendu.stats.backend,
      renderer:gl?.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER),navigateur:navigator.userAgent,
      circuit:J.session.c.id,graineCircuit:J.session.c.graine,croisement:J.session.c.croisement};
  });
  // Sur le Grand Huit, retenir un feuillu Fine réellement placé au bord de la piste.
  // Le repère vient du bois instancié, commun à l'été et à l'hiver.
  if(feuillu) report.sujet=await page.evaluate(()=>{
    const J=BITUME_JEU, c=J.session.c, d=J.session.sc.decor, route=BITUME.circuit.echantillon(c,200);
    const arbres=(d.lotsHerbier||d.lots).flatMap(l=>l.objets)
      .filter(o=>o.boisArbre && /^arbre-feuillu-(nu-)?proche-high/.test(o.shape));
    const distance=o=>Math.hypot(o.p[0]-route.x,o.p[2]-route.z);
    const arbre=arbres.reduce((a,b)=>distance(a)<distance(b)?a:b);
    return {forme:arbre.shape,position:arbre.p,taille:arbre.s,route:[route.x,route.y,route.z]};
  });
  const views = feuillu ? ['feuillu-detail','feuillu-ensemble','feuillu-cockpit'] : scenario.startsWith('terre') ? ['terre-ensemble','terre-roulage'] : scenario.startsWith('arbres') ? ['arbres-proches','arbres-ramure'] : ['saut-ensemble','saut-dessous'];
  for(const name of views) {
    const pose=await page.evaluate(({name,sujet}) => {
      const B=BITUME,J=BITUME_JEU,c=J.session.c;let from,target;
      if(name==='feuillu-cockpit') {J.camera=null;return null;}
      if(name.startsWith('feuillu')) {
        const [x,y,z]=sujet.position, h=sujet.taille[1], [rx,ry,rz]=sujet.route;
        const dist=Math.hypot(rx-x,rz-z), detail=name==='feuillu-detail';
        const recul=detail?h*.87:dist;
        from=[x+(rx-x)*recul/dist,detail?y+h*.16:ry+1.6,z+(rz-z)*recul/dist];
        target=[x,y+h*(detail?.23:.08),z];
      } else if(name.startsWith('terre')) {
        const chemin=c.rallye.chemins[0],s=chemin.debut+chemin.longueur*.48,q=B.rallye.point(c,chemin,s),wide=name==='terre-ensemble',d=wide?-30:0;
        from=[q.x-Math.sin(q.cap)*d,q.y+(wide?20:1.6),q.z+Math.cos(q.cap)*d];
        if(wide)from[1]=Math.max(from[1],J.session.sc.decor.sol(from[0],from[2])+3);
        const ahead=B.rallye.point(c,chemin,s+25);
        target=wide?[q.x,q.y+1,q.z]:[ahead.x,ahead.y+1.4,ahead.z];
      } else {
        const q=B.circuit.echantillon(c,c.croisement.haut),b=B.circuit.echantillon(c,c.croisement.bas);
        if(name==='saut-ensemble') {from=[q.x+42,q.y+21,q.z+48];target=[q.x,q.y-1,q.z];}
        else if(name==='saut-dessous') {from=[b.x-Math.cos(b.cap)*63,b.y+1.5,b.z-Math.sin(b.cap)*63];target=[q.x,q.y-1,q.z];}
        else {
          const d=J.session.sc.decor;
          const trees=(d.lotsHerbier||d.lots).flatMap(l=>l.objets).filter(o=>o.collision==='tronc' && o.s[1]>4 && o.s[1]<18);
          trees.sort((a,z)=>Math.hypot(a.p[0]-b.x,a.p[2]-b.z)-Math.hypot(z.p[0]-b.x,z.p[2]-b.z));
          const t=trees[0];if(!t)throw new Error('No visible tree specimen');
          const ground=t.p[1]-t.s[1]/2,h=t.s[1];
          if(name==='arbres-ramure'){from=[t.p[0]+6,ground+h*.8,t.p[2]+6];target=[t.p[0],ground+h*.75,t.p[2]];}
          else {from=[t.p[0]+14,ground+3.5,t.p[2]+14];target=[t.p[0],ground+h*.6,t.p[2]];}
        }
      }
      const dx=target[0]-from[0],dy=target[1]-from[1],dz=target[2]-from[2];
      const camera={pos:from,yaw:Math.atan2(dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),fov:name==='saut-ensemble'?55:60,roll:0};
      J.camera=()=>camera;
      return camera;
    },{name,sujet:report.sujet});
    const previous=posesBefore?.frames.find(f=>f.name===name);
    if(previous?.pose){Object.assign(pose,previous.pose);await page.evaluate(pose=>{BITUME_JEU.camera=()=>pose;},pose);}
    for(let k=0;k<3;k++) { await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60)); await page.waitForTimeout(70); }
    const state=await page.evaluate(()=>({ecran:BITUME_JEU.ecran,stats:BITUME_JEU.rendu.stats,erreur:document.getElementById('erreur-detail')?.textContent}));
    if(state.ecran==='erreur') throw new Error('Game error: '+JSON.stringify(state));
    if(state.stats.backend!==backend || state.erreur) throw new Error('État de rendu inattendu : '+JSON.stringify(state));
    const file=out+'/'+name+'.png';await page.screenshot({path:file});
    report.frames.push({name,file,pose,state});console.log(name);
  }
} catch(e) {report.fatal=String(e.stack||e);process.exitCode=1;console.error(report.fatal);}
finally {writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
