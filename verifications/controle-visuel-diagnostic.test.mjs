import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { capturer, optionsCapture } from '../tools/controle-visuel.mjs';
import { optionsDiagnosticCapture, optionsCasDiagnostic, executerDiagnosticCapture } from '../tools/qualification/diagnostic-capture-webgpu.mjs';

const dossier = () => mkdtempSync(path.join(tmpdir(), 'bitume-diagnostic-test-'));
function pngSimule(niveau = 90) {
  const bloc = (nom, data) => {
    const type = Buffer.from(nom), taille = Buffer.alloc(4), crc = Buffer.alloc(4); taille.writeUInt32BE(data.length);
    let c = 0xffffffff;
    for (const b of Buffer.concat([type, data])) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
    crc.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([taille, type, data, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(960); ihdr.writeUInt32BE(540, 4); ihdr[8] = 8; ihdr[9] = 2;
  const pixels = Buffer.alloc(540 * (960 * 3 + 1), niveau); for (let y = 0; y < 540; y++) pixels[y * (960 * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(pixels)), bloc('IEND', Buffer.alloc(0))]).toString('base64');
}
function fauxChrome(root, lectureFinaleImpossible = false, { detruire = true, perteFinale = false, imagesDistinctes = false,
  erreurCapturePreuve = false, restaurationImpossible = false, toileNoire = false, presentationNoire = false } = {}) {
  const binaire = path.join(root, 'faux-chrome.mjs'), trace = path.join(root, 'commandes.jsonl');
  const png = pngSimule(), noir = pngSimule(0), pngs = Array.from({ length: 8 }, (_, i) => pngSimule(70 + 15 * i));
  writeFileSync(binaire, `#!${process.execPath}
import { createReadStream, createWriteStream, appendFileSync } from 'node:fs';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
if (!process.argv.includes('--remote-debugging-pipe') || process.argv.some(a=>a.startsWith('--remote-debugging-port'))) process.exit(8);
const entree=createReadStream('',{fd:3}), sortie=createWriteStream('',{fd:4});
const scripts=[]; let tampon='', c, metriques={width:960,height:540};
const ecrire=m=>sortie.write(JSON.stringify(m)+'\\0');
async function recevoir(m){
 appendFileSync(${JSON.stringify(trace)},JSON.stringify({methode:m.method,source:m.params?.source,expression:m.params?.expression,clip:m.params?.clip})+'\\n');
 let result={};
 if(m.method==='Target.getTargets')result={targetInfos:[{type:'page',targetId:'page'}]};
 if(m.method==='Target.attachToTarget')result={sessionId:'session'};
 if(m.method==='Emulation.setDeviceMetricsOverride')metriques=m.params;
 if(m.method==='Page.addScriptToEvaluateOnNewDocument')scripts.push(m.params.source);
 if(m.method==='Page.navigate'){
  c=vm.createContext({performance,innerWidth:metriques.width,innerHeight:metriques.height,devicePixelRatio:1,
   __BITUME_DIAGNOSTIC_WEBGPU_SIGNAL:payload=>ecrire({method:'Runtime.bindingCalled',sessionId:'session',params:{name:'__BITUME_DIAGNOSTIC_WEBGPU_SIGNAL',executionContextId:1,payload}})});
  vm.runInContext(\`
   window=globalThis;
   class GPUDevice {
    constructor(){this.label='principal';this.features=new Set();this.lost=new Promise(r=>this.perdre=r);this.queue={onSubmittedWorkDone:()=>Promise.resolve()};}
    destroy(){this.perdre({reason:'destroyed',message:'Device was destroyed.'});}
    addEventListener(){}
   }
   class GPUAdapter {requestDevice(){return Promise.resolve(new GPUDevice());}}
   Object.assign(globalThis,{GPUDevice,GPUAdapter});
  \`,c);
  for(const s of scripts)vm.runInContext(s,c);
  await vm.runInContext(\`(async()=>{
   const device=await new GPUAdapter().requestDevice();
   const stats={backend:'webgpu',deviceLost:false,contextLost:false,errorEvents:[]};
   const panneau={hidden:true,querySelector:t=>({textContent:t==='h2'?'Périphérique interrompu':'Device was destroyed.'})};
   __bitume_test_pas=0; __bitume_test_exports=[];
   const pngs=${JSON.stringify(pngs)};
   const scene={hidden:false,getBoundingClientRect:()=>({x:0,y:0,right:innerWidth,bottom:innerHeight,width:innerWidth,height:innerHeight}),toDataURL:()=>{
    __bitume_test_exports.push({pas:__bitume_test_pas,isolation:!!document.getElementById('__bitume_preuve_toile_style')});
    return 'data:image/png;base64,'+(${JSON.stringify(toileNoire)}?'${noir}':${JSON.stringify(imagesDistinctes)}?pngs[__bitume_test_pas%pngs.length]:'${png}');}};
   const styles=new Map();
   document={visibilityState:'visible',querySelector:()=>({textContent:'Vtest'}),getElementById:id=>id==='scene'?scene:id==='erreur'?panneau:styles.get(id),
    createElement:()=>({remove(){styles.delete(this.id);}}),head:{append:style=>styles.set(style.id,style)}};
   getComputedStyle=()=>({display:'block',visibility:'visible'});
   navigator={userAgent:'Chrome simulé pour le test de transport'};
   FPhysX={init:async()=>{},status:()=>({ready:true,version:'test'})};
   BITUME_JEU={ecran:'titre',reglages:{},session:null,chargement:{enCours:false,voile:false},CATALOGUE:[{id:'plaines-du-centre'}],
    rendu:{stats,gpu:{device,context:{},adapter:{info:{vendor:'google',description:'swiftshader'},isFallbackAdapter:true}}},
    reference(o){const ref={...o,circuitId:this.CATALOGUE[o.circuit].id};this.ecran='course';
     this.session={type:'course',i:o.circuit,essai:true,reference:ref,course:{phase:'course',horloge:1,voitures:[{etat:{s:280,d:0,v:75}}]},meteo:{phase:'clair'}};
     requestAnimationFrame(function liberationSimulee(){__bitume_test_pas++;if(${JSON.stringify(detruire)}){device.destroy();BITUME_JEU.ecran='erreur';panneau.hidden=false;}else requestAnimationFrame(liberationSimulee);});return ref;
    }};
   device.lost.then(()=>{stats.deviceLost=stats.contextLost=true;});
  })()\`,c);
  process.stderr.write('GPU stderr simulé conservé\\n');
 }
 if(m.method==='Runtime.evaluate'){
  if(${JSON.stringify(restaurationImpossible)}&&m.params.expression.includes('function isolerToileCapture')&&m.params.expression.endsWith(')(false)')){
   ecrire({id:m.id,error:{code:-1,message:'restauration du HUD simulée impossible'}});return;
  }
  if(${JSON.stringify(lectureFinaleImpossible)}&&m.params.expression.includes('function releverEtatCapture')){
   ecrire({id:m.id,error:{code:-1,message:'lecture finale simulée impossible'}});return;
  }
  if(${JSON.stringify(perteFinale)}&&m.params.expression.includes('function releverEtatCapture')){
   await vm.runInContext(\`(async()=>{BITUME_JEU.rendu.gpu.device.perdre({reason:'unknown',message:'perte finale simulée'});BITUME_JEU.ecran='erreur';document.getElementById('erreur').hidden=false;await Promise.resolve();})()\`,c);
  }
  try{const value=await vm.runInContext(m.params.expression,c);result={result:{value}};}
  catch(e){result={exceptionDetails:{text:e.message,exception:{description:e.stack}}};}
 }
 if(m.method==='Page.captureScreenshot'){
  const isolee=!!c.document?.getElementById('__bitume_preuve_toile_style');
  if(${JSON.stringify(erreurCapturePreuve)}&&isolee){ecrire({id:m.id,error:{message:'screenshot de preuve simulé impossible'}});return;}
  result={data:${JSON.stringify(presentationNoire)}&&isolee?${JSON.stringify(noir)}:${JSON.stringify(imagesDistinctes)}?${JSON.stringify(pngs)}[c.__bitume_test_pas%8]:${JSON.stringify(png)}};
 }
 if(m.method==='Browser.close'&&c)appendFileSync(${JSON.stringify(trace)},JSON.stringify({stylesRestants:!!c.document?.getElementById('__bitume_preuve_toile_style'),pasRendus:c.__bitume_test_pas,exports:c.__bitume_test_exports})+'\\n');
 ecrire({id:m.id,result});
 if(m.method==='Browser.close')setTimeout(()=>process.exit(0),5);
}
entree.on('data',b=>{tampon+=b.toString();let i;while((i=tampon.indexOf('\\0'))>=0){const m=JSON.parse(tampon.slice(0,i));tampon=tampon.slice(i+1);recevoir(m).catch(e=>{ecrire({id:m.id,error:{message:e.stack}});});}});
`);
  chmodSync(binaire, 0o700); return { binaire, trace };
}

test('capture par vrai transport pipe : sonde avant jeu/horloge, perte corrélée et fatal conservé', async () => {
  const root = dossier();
  try {
    const { binaire, trace } = fauxChrome(root), html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit-id', 'plaines-du-centre', '--vue', 'poursuite', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui']);
    const r = await capturer(o);
    assert.match(r.fatal, /La séquence a quitté la course : erreur\/course/); assert.equal(r.images.length, 0);
    assert.equal(r.diagnosticEchec.panneau.texte, 'Device was destroyed.'); assert.equal(r.diagnosticEchec.rendu.deviceLost, true);
    const device = r.diagnosticWebGPU.peripheriques[0];
    assert.equal(device.id, r.diagnosticWebGPU.peripheriqueActuel); assert.equal(device.perte.raison, 'destroyed');
    assert.match(device.destructions.premier.pile, /liberationSimulee/);
    assert.ok(r.diagnosticWebGPU.fluxCDP.evenements.some(e => e.type === 'device-lost'));
    assert.match(r.stderrChrome, /GPU stderr simulé conservé/);
    assert.ok(r.lancementChrome.arguments.includes('--remote-debugging-pipe'));
    assert.ok(!r.lancementChrome.arguments.some(a => a.startsWith('--remote-debugging-port')));
    const lignes = readFileSync(trace, 'utf8').trim().split('\n').map(JSON.parse);
    const sonde = lignes.findIndex(l => l.source?.includes('function installerSondeWebGPU'));
    const horloge = lignes.findIndex(l => l.source?.includes('Date.now ='));
    const navigation = lignes.findIndex(l => l.methode === 'Page.navigate');
    assert.ok(sonde >= 0 && sonde < horloge && horloge < navigation);
    assert.equal(JSON.parse(readFileSync(path.join(o.sortie, 'rapport.json'))).fatal, r.fatal);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('capture : diagnostic final indisponible ne remplace pas le fatal et garde le flux précoce', async () => {
  const root = dossier();
  try {
    const { binaire } = fauxChrome(root, true), html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui', '--attendre-gpu-par-pas', 'oui']);
    const r = await capturer(o);
    assert.match(r.fatal, /La séquence a quitté la course/);
    assert.match(r.diagnosticEchec.indisponible, /lecture finale simulée impossible/);
    assert.ok(r.diagnosticWebGPU.fluxCDP.evenements.some(e => e.type === 'destroy-appel'));
    assert.ok(r.diagnosticWebGPU.fluxCDP.evenements.some(e => e.type === 'device-lost'));
    assert.ok(r.diagnosticWebGPU.fluxCDP.evenements.some(e => e.type === 'attente-gpu-fin'));
    assert.match(r.stderrChrome, /stderr simulé/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('capture : preuve canvas hors des trois images, présentation comparée et visibilité restaurée', async () => {
  const root = dossier();
  try {
    const { binaire, trace } = fauxChrome(root, false, { detruire: false });
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui']);
    o.preuveToileFinale = true;
    const r = await capturer(o);
    assert.equal(r.fatal, undefined); assert.deepEqual(r.erreurs, []); assert.equal(r.images.length, 3);
    assert.ok(r.images.every(im => im.fichierToile === undefined), 'aucune lecture canvas ajoutée aux images historiques');
    assert.equal(r.preuveToileFinale.horsSequence, true); assert.equal(r.preuveToileFinale.imageSupplementaire, true);
    assert.equal(r.preuveToileFinale.valide, true); assert.ok(Math.abs(r.preuveToileFinale.temps - .5) < 1e-10);
    assert.deepEqual(r.preuveToileFinale.ecart, { moyenne: 0, max: 0 });
    const dernier = readFileSync(trace, 'utf8').trim().split('\n').map(JSON.parse).at(-1);
    assert.equal(dernier.stylesRestants, false);
    const etapes = r.diagnosticWebGPU.evenements.filter(e => e.type === 'etape-diagnostic').map(e => e.etape);
    assert.deepEqual(etapes, ['sequence-historique-terminee', 'preuve-canvas-supplementaire']);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('capture : perte du GPU après image et preuve valides empêche encore un résultat vert', async () => {
  const root = dossier();
  try {
    const { binaire } = fauxChrome(root, false, { detruire: false, perteFinale: true });
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui']);
    o.preuveToileFinale = true;
    const r = await capturer(o);
    assert.equal(r.images.length, 3); assert.equal(r.preuveToileFinale.valide, true);
    assert.ok(r.erreurs.some(e => /courant perdu/.test(e)));
    assert.ok(r.erreurs.some(e => /Panneau d’erreur/.test(e)));
    assert.equal(r.diagnosticFinal.rendu.deviceLost, true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('capture : trois preuves liées à leurs images, même pas, exports distincts et HUD restauré', async () => {
  const root = dossier();
  try {
    const { binaire, trace } = fauxChrome(root, false, { detruire: false, imagesDistinctes: true });
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui', '--preuve-toile-par-image', 'oui']);
    o.observer = ({ evaluer }) => evaluer('({isolation:!!document.getElementById("__bitume_preuve_toile_style"),pas:__bitume_test_pas})');
    const r = await capturer(o);
    assert.equal(r.fatal, undefined); assert.deepEqual(r.erreurs, []); assert.equal(r.images.length, 3);
    assert.equal(r.preuveToileFinale, undefined); assert.equal(r.parametres.preuveToileParImage, true);
    const fichiers = new Set();
    for (const [i, im] of r.images.entries()) {
      const p = im.preuveToile;
      assert.equal(p.image, i); assert.equal(p.temps, im.temps); assert.equal(p.pas, o.pas);
      assert.equal(p.horsSequence, false); assert.equal(p.imageSupplementaire, false);
      assert.equal(p.valide, true); assert.deepEqual(p.erreurs, []); assert.deepEqual(p.ecart, { moyenne: 0, max: 0 });
      assert.deepEqual(im.observation, { isolation: false, pas: i + 2 });
      for (const [f, sha256, octets] of [[p.fichierToile, p.sha256Toile, p.octetsToile], [p.fichierPresentation, p.sha256Presentation, p.octetsPresentation]]) {
        assert.ok(!fichiers.has(f)); fichiers.add(f);
        const contenu = readFileSync(path.join(o.sortie, f));
        assert.equal(contenu.toString('base64'), pngSimule(70 + 15 * (i + 2)));
        assert.equal(createHash('sha256').update(contenu).digest('hex'), sha256); assert.equal(contenu.length, octets);
      }
    }
    const commandes = readFileSync(trace, 'utf8').trim().split('\n').map(JSON.parse), fin = commandes.at(-1);
    assert.equal(fin.stylesRestants, false); assert.equal(fin.pasRendus, 4, 'une chauffe et trois images, aucun pas ajouté');
    assert.deepEqual(fin.exports, [2, 3, 4].map(pas => ({ pas, isolation: false })));
    const screenshots = commandes.filter(c => c.methode === 'Page.captureScreenshot');
    assert.equal(screenshots.length, 6);
    assert.deepEqual(screenshots.map(c => !!c.clip), [false, true, false, true, false, true]);
    const sauve = JSON.parse(readFileSync(path.join(o.sortie, 'rapport.json')));
    assert.deepEqual(sauve.images.map(im => im.preuveToile), r.images.map(im => im.preuveToile));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

for (const cas of ['capture', 'restauration', 'capture-et-restauration']) test('preuve par image : échec de ' + cas + ' conservé et aucune image suivante', async () => {
  const root = dossier();
  try {
    const { binaire, trace } = fauxChrome(root, false, { detruire: false,
      erreurCapturePreuve: cas.includes('capture'), restaurationImpossible: cas.includes('restauration') });
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui', '--preuve-toile-par-image', 'oui']);
    const r = await capturer(o), p = r.images[0].preuveToile;
    assert.match(r.fatal, cas.includes('capture') ? /screenshot de preuve simulé impossible/ : /restauration du HUD simulée impossible/);
    assert.equal(r.images.length, 1); assert.equal(p.valide, false); assert.ok(p.erreurs.length);
    assert.ok(r.erreurs.some(e => /Preuve canvas interrompue|Restauration de la visibilité/.test(e)));
    const commandes = readFileSync(trace, 'utf8').trim().split('\n').map(JSON.parse);
    assert.ok(commandes.some(c => c.expression?.includes('function isolerToileCapture') && c.expression.endsWith(')(false)')));
    assert.equal(commandes.at(-1).stylesRestants, cas.includes('restauration'));
    assert.equal(commandes.at(-1).pasRendus, 2);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

for (const cas of ['toileNoire', 'presentationNoire']) test('preuve par image : ' + cas + ' ne passe pas grâce au screenshot historique', async () => {
  const root = dossier();
  try {
    const { binaire } = fauxChrome(root, false, { detruire: false, [cas]: true });
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui', '--preuve-toile-par-image', 'oui']);
    const r = await capturer(o);
    assert.equal(r.images.length, 3); assert.ok(r.images.every(im => im.vues.scene.noir === 0));
    assert.ok(r.images.every(im => im.preuveToile.valide === false && im.preuveToile.erreurs.length));
    assert.ok(r.erreurs.some(e => cas === 'toileNoire' ? /Canvas WebGPU brut noir/.test(e) : /Présentation du canvas absente/.test(e)));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('preuve par image : la perte finale du périphérique invalide encore trois preuves valides', async () => {
  const root = dossier();
  try {
    const { binaire } = fauxChrome(root, false, { detruire: false, perteFinale: true });
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const o = optionsCapture(['--url', pathToFileURL(html).href, '--sortie', path.join(root, 'capture'), '--chrome', binaire,
      '--scenario', 'piste', '--circuit', '0', '--chauffe', '1', '--images', '3', '--diagnostic-webgpu', 'oui', '--preuve-toile-par-image', 'oui']);
    const r = await capturer(o);
    assert.equal(r.images.length, 3); assert.ok(r.images.every(im => im.preuveToile.valide === true));
    assert.ok(r.erreurs.some(e => /courant perdu/.test(e))); assert.equal(r.diagnosticFinal.rendu.deviceLost, true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('runner diagnostic : même scène complète dans les trois variantes, aucune option pour réduire le cas', () => {
  const base = ['--html', 'dist/bitume.html', '--sortie', '/tmp/diagnostic', '--chrome', 'google-chrome'];
  const variantes = ['headless-historique', 'headless-attente-gpu', 'fenetre-blit'];
  const preparations = variantes.map(variante => optionsCasDiagnostic(optionsDiagnosticCapture([...base, '--variante', variante])));
  for (const { scenario, options } of preparations) {
    assert.equal(scenario.id, 'sillage300-portrait-poursuite'); assert.equal(options.chauffe, 60); assert.equal(options.images, 3);
    assert.equal(options.pas, .1); assert.deepEqual(options.taille, [540, 960]); assert.equal(options.diagnosticWebGPU, true);
    assert.equal(options.preuveToileFinale, true);
    assert.deepEqual(options.referenceJeu, preparations[0].options.referenceJeu);
    assert.equal(options.circuitId, preparations[0].options.circuitId);
    assert.equal(typeof options.initialiser, 'function'); assert.equal(typeof options.avantImage, 'function'); assert.equal(typeof options.observer, 'function');
    assert.ok(options.url.startsWith('file:'));
  }
  assert.equal(preparations[0].options.attendreGPUParPas, false); assert.equal(preparations[0].options.sansInterface, true);
  assert.equal(preparations[1].options.attendreGPUParPas, true); assert.equal(preparations[1].options.sansInterface, true);
  assert.equal(preparations[2].options.sansInterface, false); assert.equal(preparations[2].options.configurationPresentation, 'swiftshader-vulkan-blit');
  assert.throws(() => optionsDiagnosticCapture([...base, '--variante', 'inconnu']), /Variante/);
  assert.throws(() => optionsDiagnosticCapture([...base, '--variante', variantes[0], '--images', '1']), /inconnue/);
});

test('runner diagnostic : avoir recueilli une trace ne valide jamais une capture échouée', async () => {
  const root = dossier();
  try {
    const o = { html: path.join(root, 'jeu.html'), sortie: path.join(root, 'sortie'), chrome: 'absent', variante: 'headless-historique' };
    const fatal = 'Error: cause initiale\n    at jeu';
    const r = await executerDiagnosticCapture(o, async p => ({ fatal, images: [], erreurs: [], avertissements: [],
      circuitId: p.circuitId, environnement: { gpu: 'google swiftshader', resolution: [540, 960, 1] },
      initialisation: { circuitId: p.circuitId, saison: 'ete' }, diagnosticWebGPU: { interceptions: { requestDevice: true, destroy: true },
        peripheriqueActuelSuivi: true, peripheriqueActuel: 1, peripheriques: [{ id: 1, perte: { raison: 'destroyed' } }],
        fluxCDP: { evenements: [], omis: 0, invalides: 0 } } }));
    assert.equal(r.valide, false); assert.equal(r.fatal, fatal); assert.ok(r.erreurs.includes('Error: cause initiale'));
    assert.equal(JSON.parse(readFileSync(path.join(o.sortie, 'rapport.json'))).valide, false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('CLI diagnostic : processus non nul et rapport conservé quand la capture échoue', () => {
  const root = dossier();
  try {
    const html = path.join(root, 'jeu.html'); writeFileSync(html, '<title>fixture transport</title>');
    const { binaire } = fauxChrome(root);
    const r = spawnSync(process.execPath, ['tools/qualification/diagnostic-capture-webgpu.mjs', '--html', html,
      '--sortie', path.join(root, 'sortie'), '--chrome', binaire, '--variante', 'headless-historique'], { encoding: 'utf8', timeout: 15000 });
    assert.equal(r.status, 1, r.stderr); assert.equal(r.error, undefined);
    const rapport = JSON.parse(readFileSync(path.join(root, 'sortie', 'rapport.json')));
    assert.equal(rapport.valide, false); assert.ok(rapport.fatal); assert.ok(rapport.erreurs.length);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
