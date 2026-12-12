import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { installerSondeWebGPU, avancerCaptureWebGPU, releverEtatCapture, collecteurDiagnosticWebGPU, LIAISON_DIAGNOSTIC_WEBGPU,
  erreursSanteCapture, mesurerPreuveToile, isolerToileCapture } from '../tools/qualification/sonde-webgpu.mjs';
import { horlogeCapture, optionsCapture, resoudreCircuitCapture, attendreDemarrage, capturer } from '../tools/controle-visuel.mjs';
import { comparerSequences } from '../tools/visuel-images.mjs';

const plain = v => JSON.parse(JSON.stringify(v));
function pngRGB(width, height, pixel, niveau = 6) {
  const bloc = (nom, data) => {
    const type = Buffer.from(nom), longueur = Buffer.alloc(4), crc = Buffer.alloc(4); longueur.writeUInt32BE(data.length);
    let c = 0xffffffff;
    for (const b of Buffer.concat([type, data])) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
    crc.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([longueur, type, data, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const donnees = Buffer.alloc(height * (width * 3 + 1));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * (width * 3 + 1) + 1 + x * 3, rgb = pixel(x, y); donnees[i] = rgb[0]; donnees[i + 1] = rgb[1]; donnees[i + 2] = rgb[2];
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(donnees, { level: niveau })), bloc('IEND', Buffer.alloc(0))]);
}
function contexte({ installer = true } = {}) {
  let t = 20;
  const signaux = [], c = vm.createContext({ performance: { now: () => ++t, timeOrigin: 123000 },
    __BITUME_DIAGNOSTIC_WEBGPU_SIGNAL: p => signaux.push(JSON.parse(p)) });
  vm.runInContext(`
    window = globalThis;
    class GPUDevice {
      constructor(label = '') { this.label = label; this.ecouteurs = []; this.lost = new Promise(r => this.perdre = r); this.resultat = {}; }
      destroy(...args) {
        if (!(this instanceof GPUDevice)) throw globalThis.erreurReceveur;
        this.appelNatif = { receveur: this, args };
        if (this.exception) throw this.exception;
        this.perdre({ reason: 'destroyed', message: 'Device was destroyed.' }); return this.resultat;
      }
      addEventListener(type, fn) { this.ecouteurs.push({ type, fn }); }
      emettre(e) { for (const x of this.ecouteurs) if (x.type === 'uncapturederror') x.fn(e); }
    }
    class GPUAdapter {
      requestDevice(...args) {
        this.appelNatif = { receveur: this, args };
        if (this.exception) throw this.exception;
        return this.promesse;
      }
    }
    Object.assign(globalThis, { GPUDevice, GPUAdapter, erreurReceveur: new TypeError('receveur natif invalide') });
    d = new GPUDevice('principal'); a = new GPUAdapter(); a.promesse = Promise.resolve(d);
  `, c);
  if (installer) vm.runInContext(`(${installerSondeWebGPU.toString()})()`, c);
  return { c, signaux, etat: () => plain(c.__BITUME_DIAGNOSTIC_WEBGPU.instantane(c.d)) };
}

test('sonde : this, arguments, GPUDevice résolu et retour de destroy sont conservés', async () => {
  const { c, etat } = contexte();
  const descriptor = { get requiredFeatures() { throw new Error('le diagnostic ne doit pas lire le descriptor'); } };
  const p = c.a.requestDevice(descriptor, 'argument supplémentaire');
  assert.notEqual(p, c.a.promesse, 'continuation diagnostique documentée, pas de fausse identité de promesse');
  assert.equal(await p, c.d);
  assert.equal(c.a.appelNatif.receveur, c.a);
  assert.equal(c.a.appelNatif.args[0], descriptor);
  assert.equal(c.a.appelNatif.args[1], 'argument supplémentaire');
  assert.equal(c.d.destroy(descriptor, 7), c.d.resultat);
  assert.equal(c.d.appelNatif.receveur, c.d); assert.equal(c.d.appelNatif.args[0], descriptor); assert.equal(c.d.appelNatif.args[1], 7);
  await Promise.resolve();
  const e = etat();
  assert.equal(e.peripheriqueActuel, 1); assert.equal(e.peripheriques[0].destructions.appels, 1);
  assert.equal(e.peripheriques[0].perte.raison, 'destroyed');
  assert.match(e.peripheriques[0].destructions.premier.pile, /GPUDevice.destroy/);
  assert.ok(e.peripheriques[0].perte.tempsMs >= e.peripheriques[0].destructions.premier.tempsMs);
});

test('sonde : exceptions synchrones et motifs de rejet natifs sont réémis sans substitution', async () => {
  const { c, etat } = contexte(), natif = new Error('échec natif');
  c.a.exception = natif;
  assert.throws(() => c.a.requestDevice(), e => e === natif);
  delete c.a.exception;
  c.a.promesse = Promise.reject(natif);
  await assert.rejects(c.a.requestDevice(), e => e === natif);
  c.a.promesse = Promise.resolve(c.d); await c.a.requestDevice();
  c.d.exception = natif;
  assert.throws(() => c.d.destroy(), e => e === natif);
  assert.throws(() => c.GPUDevice.prototype.destroy.call({}), e => e === c.erreurReceveur);
  const e = etat(); assert.equal(e.compteurs.rejets, 1); assert.equal(e.compteurs.pertes, 0);
  assert.equal(e.peripheriques[0].destructions.exceptions, 1);
});

test('sonde : deux périphériques restent distingués, une perte déjà résolue est observable sans destroy JS', async () => {
  const { c, etat } = contexte();
  c.d.perdre({ reason: 'unknown', message: 'perte avant résolution de requestDevice' });
  await c.a.requestDevice(); await Promise.resolve();
  const autre = new c.GPUDevice('retro'); c.a.promesse = Promise.resolve(autre); await c.a.requestDevice();
  c.a.promesse = Promise.resolve(c.d); await c.a.requestDevice();
  const e = etat();
  assert.equal(e.compteurs.demandes, 3); assert.equal(e.compteurs.peripheriques, 2);
  assert.equal(e.peripheriqueActuel, 1); assert.equal(c.__BITUME_DIAGNOSTIC_WEBGPU.identifier(autre), 2);
  assert.equal(e.peripheriques[0].perte.raison, 'unknown'); assert.equal(e.peripheriques[0].destructions.appels, 0);
  assert.equal(e.peripheriques[1].perte, null);
});

test('sonde : temps réel capturé avant horloge déterministe et pile du véritable appelant', async () => {
  const { c, etat } = contexte(); await c.a.requestDevice();
  const origine = etat().origineEpochMs;
  vm.runInContext(horlogeCapture(17), c);
  c.performance.now = () => -999;
  vm.runInContext('function liberationDuRenderer() { d.destroy(); } liberationDuRenderer();', c);
  await Promise.resolve();
  const e = etat(), appel = e.peripheriques[0].destructions.premier;
  assert.match(appel.pile, /liberationDuRenderer/);
  assert.ok(appel.tempsMs > 20); assert.equal(e.origineEpochMs, origine);
  assert.notEqual(vm.runInContext('Date.now()', c), origine);
  assert.ok(e.evenements.every((x, i, a) => !i || x.tempsMs >= a[i - 1].tempsMs && x.ordre > a[i - 1].ordre));
});

test('sonde : erreurs WebGPU observées sans annuler ni remplacer les observateurs du jeu', async () => {
  const { c, etat } = contexte(); await c.a.requestDevice();
  let jeu = 0, annulations = 0;
  c.d.addEventListener('uncapturederror', () => jeu++);
  c.d.emettre({ error: new Error('validation native'), preventDefault() { annulations++; } });
  assert.equal(jeu, 1); assert.equal(annulations, 0);
  assert.equal(etat().compteurs.erreursWebGPU, 1);
  assert.equal(etat().evenements.at(-1).erreur.message, 'validation native');
});

test('sonde : compteurs de saturation explicites, buffers et flux CDP bornés, installation idempotente', async () => {
  const { c, etat, signaux } = contexte(); await c.a.requestDevice();
  const wrapper = c.GPUDevice.prototype.destroy;
  vm.runInContext(`(${installerSondeWebGPU.toString()})()`, c);
  assert.equal(c.GPUDevice.prototype.destroy, wrapper);
  for (let i = 0; i < 600; i++) c.d.destroy();
  for (let i = 0; i < 70; i++) { c.a.promesse = Promise.resolve(new c.GPUDevice('x'.repeat(10000))); await c.a.requestDevice(); }
  await Promise.resolve();
  const e = etat();
  assert.equal(e.evenements.length, e.maximum.evenements); assert.ok(e.compteurs.evenementsOmis > 0);
  assert.equal(signaux.length, e.maximum.signaux); assert.ok(e.compteurs.signauxOmis > 0);
  assert.equal(e.peripheriques.length, e.maximum.peripheriques); assert.equal(e.compteurs.peripheriquesOmis, 7);
  assert.ok(e.peripheriques.every(p => p.label.length <= 256));
  assert.match(e.peripheriques[0].destructions.premier.pile, /GPUDevice.destroy/);
});

test('sonde : prototypes absents ou non modifiables déclarés sans casser la page', () => {
  const c = vm.createContext({ performance: { now: () => 1 } });
  vm.runInContext(`(${installerSondeWebGPU.toString()})()`, c);
  assert.deepEqual(plain(c.__BITUME_DIAGNOSTIC_WEBGPU.instantane()).interceptions, { requestDevice: false, destroy: false });
  const { c: f } = contexte({ installer: false });
  Object.freeze(f.GPUDevice.prototype);
  assert.doesNotThrow(() => vm.runInContext(`(${installerSondeWebGPU.toString()})()`, f));
  const e = plain(f.__BITUME_DIAGNOSTIC_WEBGPU.instantane());
  assert.equal(e.interceptions.destroy, false); assert.equal(e.compteurs.erreursSonde, 1);
});

test('pas : export du canvas dans la tâche de soumission, puis attente réelle sans pas supplémentaire', async () => {
  const ordre = []; let terminer;
  const attente = new Promise(r => terminer = r);
  const device = { queue: { onSubmittedWorkDone() { ordre.push('attente'); return attente; } } };
  const c = vm.createContext({ __BITUME_CAPTURE: { avancer(ms) { ordre.push('pas'); return { temps: ms }; } },
    BITUME_JEU: { rendu: { gpu: { device } } }, document: { getElementById() { return { toDataURL() { ordre.push('toile'); return 'png'; } }; } } });
  const p = vm.runInContext(`(${avancerCaptureWebGPU.toString()})(100, true, true)`, c);
  let fini = false; p.then(() => fini = true);
  assert.deepEqual(ordre, ['pas', 'toile', 'attente']); await Promise.resolve(); assert.equal(fini, false);
  terminer(); assert.deepEqual(plain(await p), { horloge: { temps: 100 }, toile: 'png' }); assert.equal(ordre.length, 3);
});

test('pas : sans diagnostic, chemin synchrone et aucune lecture de queue ; rejet natif conservé avec attente', async () => {
  const natif = new Error('queue perdue'), c = vm.createContext({ __BITUME_CAPTURE: { avancer: () => ({ temps: 1 }) },
    BITUME_JEU: { rendu: { gpu: { get device() { throw new Error('ne pas lire'); } } } } });
  const sans = vm.runInContext(`(${avancerCaptureWebGPU.toString()})(100, false, false)`, c);
  assert.equal(typeof sans.then, 'undefined');
  c.BITUME_JEU.rendu.gpu = { device: { queue: { onSubmittedWorkDone: () => Promise.reject(natif) } } };
  await assert.rejects(vm.runInContext(`(${avancerCaptureWebGPU.toString()})(100, true, false)`, c), e => e === natif);
});

test('démarrage : l’attente optionnelle est appelée et terminée après chaque rAF de préparation', async () => {
  const ordre = []; let n = 0;
  const evaluer = async () => { ordre.push('observation'); return { pret: ++n === 3 }; };
  await attendreDemarrage(evaluer, 1000, async () => ordre.push('pause'), async () => {
    ordre.push('pas'); await Promise.resolve(); ordre.push('gpu-termine');
  });
  assert.deepEqual(ordre, ['observation', 'pas', 'gpu-termine', 'pause', 'observation', 'pas', 'gpu-termine', 'pause', 'observation']);
});

test('diagnostic fatal : panneau, séance et stats observés sans lire ni attendre une promesse lost', () => {
  const c = vm.createContext({ document: { visibilityState: 'visible', getElementById(id) { return id === 'erreur'
    ? { hidden: false, querySelector: tag => ({ textContent: tag === 'h2' ? 'Périphérique interrompu' : 'Device was destroyed.' }) } : null; } },
    BITUME_JEU: { ecran: 'erreur', rendu: { gpu: { device: { get lost() { throw new Error('ne pas attendre'); } } },
      stats: { backend: 'webgpu', deviceLost: true, contextLost: true, errorEvents: ['validation'] } },
      session: { type: 'course', i: 3, essai: true, course: { phase: 'course' }, reference: { circuitId: 'test' } } } });
  c.__BITUME_REFERENCE = c.BITUME_JEU.session;
  const e = vm.runInContext(`(${releverEtatCapture.toString()})()`, c);
  assert.equal(e.ecran, 'erreur'); assert.equal(e.rendu.deviceLost, true); assert.equal(e.panneau.texte, 'Device was destroyed.');
  assert.equal(e.session.referenceConservee, true); assert.equal(e.sonde, null);
});

test('garde finale : perte tardive du périphérique courant refusée, anciens devices libérés ignorés', () => {
  const sain = { ecran: 'course', panneau: { visible: false }, rendu: { present: true, backend: 'webgpu', deviceLost: false, contextLost: false, errorEvents: [] } };
  const sonde = { peripheriqueActuel: 7, peripheriques: [{ id: 2, perte: { raison: 'destroyed', message: 'ancien renderer' } }, { id: 7, perte: null }] };
  assert.deepEqual(erreursSanteCapture(sain, sonde), []);
  sonde.peripheriques[1].perte = { raison: 'unknown', message: 'tardive' };
  assert.ok(erreursSanteCapture(sain, sonde).some(e => /courant.*unknown/.test(e)));
  sonde.peripheriques[1].perte = null;
  assert.ok(erreursSanteCapture({ ...sain, rendu: { ...sain.rendu, deviceLost: true } }, sonde).some(e => /courant perdu/.test(e)));
  assert.ok(erreursSanteCapture({ ...sain, ecran: 'erreur' }, sonde).length);
});

test('preuve canvas : le HUD blanc ne valide pas une toile noire ; canvas et présentation sont comparés', () => {
  const noir = pngRGB(80, 100, () => [0, 0, 0]);
  const hud = pngRGB(80, 100, (_x, y) => y < 5 ? [255, 255, 255] : [0, 0, 0]);
  const scene = pngRGB(80, 100, (x, y) => [40 + x, 60 + y, 80]);
  assert.equal(mesurerPreuveToile(noir, hud).valide, false);
  assert.ok(mesurerPreuveToile(noir, hud).erreurs.includes('Canvas WebGPU brut noir'));
  assert.equal(mesurerPreuveToile(scene, noir).valide, false);
  assert.ok(mesurerPreuveToile(scene, noir).erreurs.some(e => /Présentation/.test(e)));
  assert.equal(mesurerPreuveToile(scene, scene).valide, true);
});

test('preuve canvas : isolation CSS réversible sans toucher au canvas ni à la simulation', () => {
  const elements = new Map(), scene = { getBoundingClientRect: () => ({ x: 0, y: 0, width: 540, height: 960, right: 540, bottom: 960 }) };
  elements.set('scene', scene);
  const c = vm.createContext({ innerWidth: 540, innerHeight: 960, document: {
    getElementById: id => elements.get(id), createElement: () => ({ remove() { elements.delete(this.id); } }),
    head: { append: style => elements.set(style.id, style) }
  } });
  assert.deepEqual(plain(vm.runInContext(`(${isolerToileCapture.toString()})(true)`, c)), { x: 0, y: 0, width: 540, height: 960, scale: 1 });
  assert.match(elements.get('__bitume_preuve_toile_style').textContent, /#scene.*visible/);
  vm.runInContext(`(${isolerToileCapture.toString()})(false)`, c);
  assert.equal(elements.size, 1); assert.equal(elements.get('scene'), scene);
});

test('preuve canvas : SHA-256 des fichiers complets distingue deux encodages des mêmes pixels', () => {
  const pixel = (x, y) => [40 + x, 60 + y, 80], a = pngRGB(80, 100, pixel, 0), b = pngRGB(80, 100, pixel, 9);
  const p = mesurerPreuveToile(a, b), hash = png => createHash('sha256').update(png).digest('hex');
  assert.equal(p.valide, true); assert.deepEqual(p.ecart, { moyenne: 0, max: 0 });
  assert.equal(p.toile.empreinte, p.presentation.empreinte, 'pixels identiques après décodage');
  assert.notEqual(p.sha256Toile, p.sha256Presentation, 'les octets compressés font partie de la preuve');
  assert.equal(p.sha256Toile, hash(a)); assert.equal(p.sha256Presentation, hash(b));
  assert.equal(p.octetsToile, a.length); assert.equal(p.octetsPresentation, b.length);
});

test('flux CDP : derniers événements sauvegardés même sans page, messages invalides et surcharge bornés', () => {
  const collecteur = collecteurDiagnosticWebGPU();
  for (let i = 0; i < 300; i++) collecteur.recevoir({ method: 'Runtime.bindingCalled', params: {
    name: LIAISON_DIAGNOSTIC_WEBGPU, executionContextId: 7, payload: JSON.stringify({ type: 'destroy-appel', tempsMs: i }) } });
  for (const payload of ['{', 'x'.repeat(17000), JSON.stringify({ type: 'a', tempsMs: 'non' })])
    collecteur.recevoir({ method: 'Runtime.bindingCalled', params: { name: LIAISON_DIAGNOSTIC_WEBGPU, payload } });
  collecteur.recevoir({ method: 'Runtime.bindingCalled', params: { name: 'autre', payload: '{}' } });
  const e = collecteur.instantane(); assert.equal(e.evenements.length, 256); assert.equal(e.omis, 44); assert.equal(e.invalides, 3);
  assert.equal(e.evenements[0].tempsMs, 44); assert.equal(e.evenements[0].contexteExecution, 7);
  e.evenements.length = 0; assert.equal(collecteur.instantane().evenements.length, 256);
});

test('CLI : diagnostic explicite, drainage subordonné, circuit stable résolu dans le catalogue réel', () => {
  const base = ['--url', 'file:///tmp/bitume.html', '--sortie', '/tmp/visuel'];
  const o = optionsCapture([...base, '--circuit-id', 'route-des-cimes', '--diagnostic-webgpu', 'oui', '--attendre-gpu-par-pas', 'oui']);
  assert.equal(o.diagnosticWebGPU, true); assert.equal(o.attendreGPUParPas, true); assert.equal(o.circuitId, 'route-des-cimes');
  assert.equal(optionsCapture(base).diagnosticWebGPU, false);
  assert.throws(() => optionsCapture([...base, '--attendre-gpu-par-pas', 'oui']), /exige/);
  assert.throws(() => optionsCapture([...base, '--diagnostic-webgpu', 'peut-etre']), /diagnostic/);
  assert.equal(optionsCapture(base).preuveToileParImage, false);
  assert.equal(optionsCapture([...base, '--diagnostic-webgpu', 'oui', '--preuve-toile-par-image', 'oui']).preuveToileParImage, true);
  assert.throws(() => optionsCapture([...base, '--preuve-toile-par-image', 'oui']), /exige/);
  assert.throws(() => optionsCapture([...base, '--preuve-toile-par-image', 'parfois']), /preuve-toile-par-image/);
  assert.throws(() => optionsCapture([...base, '--circuit-id', 'test', '--circuit', '2']), /exclusifs/);
  for (const scenario of ['pluie', 'tunnel']) assert.throws(() => optionsCapture([...base, '--scenario', scenario, '--circuit-id', '']), /non vide/);
  assert.deepEqual(resoudreCircuitCapture('route-des-cimes', [{ id: 'autre' }, { id: 'route-des-cimes' }]), { circuitId: 'route-des-cimes', indice: 1 });
  assert.throws(() => resoudreCircuitCapture('absent', [{ id: 'autre' }]), /absent/);
  assert.throws(() => resoudreCircuitCapture('double', [{ id: 'double' }, { id: 'double' }]), /ambigu/);
});

test('comparaison A/B : sonde, drainage ou preuve par image différents rendent les captures non comparables', () => {
  const base = { scenario: 'pluie', parametres: { pas: .1 }, horloge: { mode: 'raf-commande' }, environnement: {}, images: [] };
  const sonde = structuredClone(base); Object.assign(sonde.parametres, { diagnosticWebGPU: true, attendreGPUParPas: false });
  assert.ok(comparerSequences(base, sonde).ecarts.includes('parametres'));
  const attente = structuredClone(sonde); attente.parametres.attendreGPUParPas = true;
  assert.ok(comparerSequences(sonde, attente).ecarts.includes('parametres'));
  const preuve = structuredClone(sonde); preuve.parametres.preuveToileParImage = true;
  assert.ok(comparerSequences(sonde, preuve).ecarts.includes('parametres'));
});

test('preuve par image : opt-in booléen, sonde exigée et protocole final distinct avant toute écriture', async () => {
  await assert.rejects(capturer({ preuveToileParImage: 'oui' }), /booléenne/);
  await assert.rejects(capturer({ preuveToileParImage: true }), /exige/);
  await assert.rejects(capturer({ diagnosticWebGPU: true, preuveToileParImage: true, preuveToileFinale: true }), /exclusives/);
});
