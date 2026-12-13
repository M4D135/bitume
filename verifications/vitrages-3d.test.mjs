// Vrais modèles, avancement du jeu, sillage et encodeur saute-vent ; périphérique instrumenté.
// Aucun navigateur ni pixel GPU n'est simulé comme une preuve visuelle par cette suite.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { installerSondeVitrages3D, verifierVitrages3D } from '../tools/qualification/vitrages-3d.mjs';
import { SCENARIOS, SCENARIOS_E3, SCENARIOS_PLUIE, observerEtat, expressionInitialisationMeteo,
  verifierRapport, verifierContrasteSillage } from '../tools/captures-meteo.mjs';

const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const bloc = (a, b) => { const i = jeu.indexOf(a), j = jeu.indexOf(b, i); assert(i >= 0 && j > i); return jeu.slice(i, j); };
const sourceMaj = bloc('  function majEauCarrosserie(', '  function poserEauCarrosserie(');
const sourceNeige = bloc('  function precipitationsNeige(', '  function dessinerMeteo(');
const scenario = SCENARIOS_E3.find(s => s.id === 'sillage300-portrait-poursuite');

function banc(s = scenario, espionner = true, sansUniformes = false) {
  const c = vm.createContext({ console, GPUBufferUsage: { VERTEX: 1, UNIFORM: 2, COPY_DST: 4 }, GPUShaderStage: { VERTEX: 1, FRAGMENT: 2 } });
  vm.runInContext('globalThis.window = globalThis', c);
  for (const nom of ['ferro/render-shared', 'carene', 'main', 'humain-donnees', 'humain-corps', 'ferro/vehicle-dynamics',
    'pneus', 'usure-pneus', 'chaussee', 'conduite', 'cockpit-matieres', 'voiture', 'graphismes', 'saute-vent-webgpu', 'sillage']) {
    let source = readFileSync(new URL('../src/' + nom + '.js', import.meta.url), 'utf8');
    if (nom === 'saute-vent-webgpu' && sansUniformes) {
      assert(source.includes('device.queue.writeBuffer(vue.camera,0,u);'));
      source = source.replace('device.queue.writeBuffer(vue.camera,0,u);', '');
    }
    vm.runInContext(source, c, { filename: nom });
  }
  const B = c.BITUME;
  // Le toit n'est pas le sujet de ce banc ; sa géométrie est couverte par les suites PhysX/couverts.
  B.meteo = { abriCouverts: () => false };
  B.circuit = { echantillon: (_c, x) => ({ x, y: 0, z: 0, cap: 0, pente: 0, devers: 0 }) };
  const modeles = [0, 1].map(id => B.voiture.modele({ couleur: [.8, .2, .1], numero: id + 1 }));
  const voitures = [0, 1].map(id => ({ id, etat: { v: id === 1 && s.duo ? 12.5 : s.vitesse, s: 280 + id * 18, d: 0 } }));
  const poses = [0, 1].map(id => ({ x: id * 18, y: 0, z: 0, cap: 0, tangage: 0, roulis: 0 }));
  const pluie = s.pluie ?? (s.sec ? 0 : 1), mouille = s.mouille ?? (s.sec ? 0 : 1);
  const S = { i: 0, suivie: 0, vue: s.vue || 'cockpit', modeles, sortie: [],
    course: { c: { longueur: 4200 }, voitures }, nature: { saison: { theme: 'foret', neige: s.saison === 'hiver' } },
    meteo: { pluie, mouille, t: 0, precipitationsNeige: s.saison === 'hiver' }, sillage: B.sillage.creer(),
    eauCarrosserieTemps: 0, eauCarrosseriePoint: [0, 0, 0], cour: poses.map(p => ({ ...p })), prec: poses.map(p => ({ ...p })) };
  S.camera = { pos: [-6, 2.4, 0], yaw: 0, pitch: 0, roll: 0, fov: 58 };
  if (s.duo) S.vueJ2 = { ...S, indexVue: 1, suivie: 1, vue: s.vue2 || 'cockpit', sortie: [],
    camera: { pos: [12, 2.4, 0], yaw: .1, pitch: .02, roll: 0, fov: 58 } };
  const appels = { transferts: [], dessins: [] };
  const device = {
    queue: { writeBuffer(buffer, offset, data, debut = 0, taille) {
      assert.strictEqual(this, device.queue, 'receveur GPUQueue natif conservé');
      appels.transferts.push(Array.from(data).slice(debut, taille === undefined ? undefined : debut + taille));
    } },
    lost: new Promise(() => {}),
    createBuffer(o) { return { ...o, label: o.label || '', getMappedRange: () => new ArrayBuffer(o.size), unmap() {}, destroy() {} }; },
    createShaderModule: o => o, createBindGroupLayout: o => o, createSampler: o => o,
    createPipelineLayout: o => o, createBindGroup: o => o, createRenderPipeline: o => o
  };
  const pass = { setPipeline() { assert.strictEqual(this, pass); }, setBindGroup() {}, setVertexBuffer() {},
    draw(...args) { assert.strictEqual(this, pass, 'receveur GPURenderPass natif conservé'); appels.dessins.push(args); } };
  let surface;
  const R = { gpu: { device }, stats: { errorEvents: [], deviceLost: false, tonemap: 'agx', exposure: 1 },
    draw(cam, liste, fx) {
      assert.strictEqual(this, R);
      for (const mesh of liste) if (mesh.fx) fx.surfaceGPU.collecter(mesh);
      for (const overlay of [false, true]) fx.surfaceGPU.dessiner(pass, {
        vp: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], oeil: cam.pos, format: 'rgba16float', depthFormat: 'depth24plus',
        samples: 1, largeur: 540, hauteur: 960, sceneCouleur: overlay ? { copieScene: true } : null
      }, overlay);
      return 123;
    } };
  const reglages = { gouttes: 1 }, J = { session: S, rendu: R, reglages, profil: B.graphismes.melange(s.qualite || 'high', 0),
    ecran: 'course', CATALOGUE: [{ id: s.circuitId }], scene: { decor: { saison: { id: s.saison || 'ete' } } },
    get vitres() { return { j1: modeles[S.suivie].surfaceVerre, j2: S.vueJ2 ? modeles[S.vueJ2.suivie].surfaceVerre : null }; } };
  const F = { controleSillage: true, positions: () => voitures.map(v => ({ id: v.id, ...v.etat })),
    qualificationPluie: false, faune: null, tunnel: null };
  const sonde = espionner ? installerSondeVitrages3D(J, B) : null;
  F.vitrages3d = sonde;
  const forme = B.voiture.FORMES.bulle;
  surface = B.sauteVentWebGPU.creer(R.gpu, forme.tri.slice(0, forme.tri.length / 2), R);
  const maj = new Function('B', 'reglages', 'sousLaVoute', sourceNeige + sourceMaj + ';return majEauCarrosserie;')(B, reglages, () => false);
  Object.assign(c, { BITUME_JEU: J, __METEO_FIXTURE: F, __BITUME_CAPTURE: { avancer() {} },
    document: { getElementById: () => null }, getComputedStyle: () => ({ display: 'block' }) });
  function pas(dt = .1) {
    B.sillage.mettreAJour(S.sillage, voitures, poses);
    maj(S, poses, dt, S.meteo); S.meteo.t += dt;
    for (const V of [S, S.vueJ2].filter(Boolean)) {
      V.sortie.length = 0;
      for (let k = 0; k < modeles.length; k++) {
        const p = poses[k], ev = { p: [p.x, p.y, p.z], cap: 0, tangage: 0, roulis: 0, v: voitures[k].etat.v };
        B.voiture.poser(modeles[k], ev, V.sortie, { detail: 'complet' });
      }
      for (const o of V.sortie) if (o.surfaceVerre) o.overlay = V.vue === 'cockpit' && o.surfaceVerre === modeles[V.suivie].surfaceVerre;
      surface.commencer(S.eauCarrosserieTemps, pluie);
      assert.equal(R.draw(V.camera, V.sortie, { surfaceGPU: surface }), 123, 'retour de draw inchangé');
      V.vitreContexte = { pluie: s.saison === 'hiver' ? 0 : pluie, abri: false,
        embruns: B.sillage.exposition(S.sillage, V.camera.pos, mouille, V.suivie) };
    }
  }
  function rapport() {
    for (let k = 0; k < (s.chauffe || 4); k++) pas();
    const r = { circuitId: s.circuitId, erreurs: [], avertissements: [], environnement: { gpu: 'instrumentation logicielle SwiftShader (fixture, aucun pixel)', resolution: (s.taille || '960,540').split(',').map(Number) },
      initialisation: { circuitId: s.circuitId, saison: s.saison || 'ete', positions: c.__METEO_FIXTURE.positions(), contratVitrages: c.__METEO_FIXTURE.vitrages3d?.contrat }, images: [] };
    for (let k = 0; k < (s.images || 2); k++) {
      pas(); const observation = JSON.parse(vm.runInContext(`JSON.stringify((${observerEtat.toString()})())`, c));
      const zones = { scene: { x: 0, y: 0, width: 540, height: 960 } };
      if (s.duo) zones.scene2 = { x: 0, y: 480, width: 540, height: 480 };
      if (!s.vue || s.vue === 'cockpit') zones['glace-g'] = zones['glace-d'] = {};
      if (s.duo && (!s.vue2 || s.vue2 === 'cockpit')) zones['glace-g2'] = zones['glace-d2'] = {};
      r.images.push({ observation, etat: { zones } });
    }
    return r;
  }
  return { c, B, J, S, F, R, surface, sonde, pass, device, pas, rapport, appels };
}

test('poursuite : vraie eau, vraie vitesse, vraie collecte et vrais transferts observés ; aucun état demandé substitué', () => {
  const b = banc(); b.sonde.liberer();
  const init = vm.runInContext(expressionInitialisationMeteo(scenario), b.c);
  assert.equal(init.contratVitrages, 'bitume-vitrages-3d-v1', 'la sonde sérialisée s’installe sans dépendance de module cachée');
  b.sonde = b.c.__METEO_FIXTURE.vitrages3d;
  const r = b.rapport();
  assert.deepEqual(verifierRapport(r, scenario, true), []);
  const v = r.images[0].observation.vitrages3d.vues.j1;
  assert(v.source.mouillage > .8); assert.equal(v.source.vitesse * 3.6, 300);
  assert.equal(v.sourceCourante, true); assert.equal(v.passes[0].sceneCouleur, false);
  assert.equal(v.passes[0].dessins[0].donnees[0].length, 24);
  assert.equal(r.images[0].observation.j1.qualite, undefined, 'la vieille lecture n’est pas repeuplée');
  b.J.session.reference = { qualite: 'high', vitesse: scenario.vitesse };
  b.J.profil = b.B.graphismes.melange('low', 0); b.pas();
  assert(verifierVitrages3D({ ...r.images[0].observation, vitrages3d: b.sonde.observer() }, scenario).includes('Qualité rendue différente du scénario'));
});

test('la sonde ne modifie ni eau, phase, retours, arguments GPU, ni méthodes après libération', () => {
  const a = banc(scenario, false), b = banc();
  const drawObserve = b.R.draw, writeBuffer = b.device.queue.writeBuffer, dessiner = b.surface.dessiner;
  for (let i = 0; i < 3; i++) { a.pas(); b.pas(); }
  assert.deepEqual(JSON.parse(JSON.stringify(b.J.vitres)), JSON.parse(JSON.stringify(a.J.vitres)));
  assert.deepEqual(b.appels, a.appels);
  assert.strictEqual(b.device.queue.writeBuffer, writeBuffer); assert.strictEqual(b.surface.dessiner, dessiner);
  b.B.sauteVentWebGPU.avancer(b.J.vitres.j1, .1, scenario.vitesse, 0, false);
  assert.equal(b.sonde.observer().vues.j1.sourceCourante, false, 'un avancement sans nouveau dessin ne réutilise pas la preuve précédente');
  b.sonde.liberer(); assert.notStrictEqual(b.R.draw, drawObserve);
});

test('la sonde préserve l’arité de dessiner, son receveur, les arguments supplémentaires et le résultat', () => {
  const appels = [], sentinelle = {}, source = { id: 0, vitesse: 0, mouillage: 0, neige: 0, phase: 0 };
  const S = { suivie: 0, sortie: [], modeles: [{ surfaceVerre: source }], course: { voitures: [{ id: 0, etat: { v: 0 } }] } };
  const pass = { draw() { assert.strictEqual(this, pass); return 42; } };
  const vue = { largeur: 540, hauteur: 960 };
  const surface = { collecter: () => false, dessiner() {
    assert.strictEqual(this, surface); assert.strictEqual(arguments[1], vue);
    appels.push(Array.from(arguments)); assert.equal(arguments[0].draw(3), 42);
    return 17;
  } };
  const R = { gpu: { device: { queue: { writeBuffer() {} } } }, draw(_camera, _liste, fx) {
    assert.equal(fx.surfaceGPU.dessiner(pass, vue), 17);
    assert.equal(fx.surfaceGPU.dessiner(pass, vue, false, sentinelle), 17);
    return 23;
  } };
  const J = { session: S, rendu: R, profil: { palier: 'high' }, vitres: { j1: source } };
  const sonde = installerSondeVitrages3D(J, { sauteVentWebGPU: { avancer() {} } });
  try {
    assert.equal(R.draw({ pos: [0, 0, 0] }, S.sortie, { surfaceGPU: surface }), 23);
    assert.deepEqual(appels.map(a => a.length), [2, 4]);
    assert.strictEqual(appels[1][3], sentinelle);
  } finally { sonde.liberer(); }
});

test('contre-exemples : garde chaque lien profil/voiture/avancement/collecte/passe/draw/transfert/dépôt', () => {
  const r = banc().rapport();
  const mutations = [
    ['sonde absente', o => { delete o.vitrages3d; }],
    ['mauvais profil', o => { o.vitrages3d.vues.j1.profil.palier = 'low'; }],
    ['mauvais joueur', o => { o.vitrages3d.vues.j1.source.id = 1; }],
    ['source périmée', o => { o.vitrages3d.vues.j1.sourceCourante = false; }],
    ['vitesse réelle', o => { o.vitrages3d.vues.j1.vitesseVoiture = 60; }],
    ['vitesse d’effet', o => { o.vitrages3d.vues.j1.source.vitesse = 60; }],
    ['avancement absent', o => { o.vitrages3d.vues.j1.avancement.pasPositifs = 0; }],
    ['collecte absente', o => { o.vitrages3d.vues.j1.collectes = []; }],
    ['passe absente', o => { o.vitrages3d.vues.j1.passes = []; }],
    ['pipeline absent', o => { o.vitrages3d.vues.j1.passes[0].pipeline = ''; }],
    ['draw absent', o => { o.vitrages3d.vues.j1.passes[0].dessins = []; }],
    ['uniformes absents', o => { o.vitrages3d.vues.j1.passes[0].dessins[0].uniformes = false; }],
    ['transfert d’instances absent', o => { o.vitrages3d.vues.j1.passes[0].dessins[0].donnees = []; }],
    ['eau GPU étrangère', o => { for (const l of o.vitrages3d.vues.j1.passes[0].dessins[0].donnees) l[3] = 0; }],
    ['eau absente', o => { o.vitrages3d.vues.j1.source.mouillage = 0; }],
    ['lentille parasite', o => { o.visieresVisibles.j1 = true; }],
    ['panache absent', o => { o.j1.embruns = 0; }],
    ['caméra étrangère', o => { o.vitrages3d.vues.j1.camera.pos[0] += 1; }],
    ['GPU perdu', o => { o.gpuPerdu = true; }]
  ];
  for (const [nom, changer] of mutations) {
    const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
    assert(verifierRapport(mauvais, scenario, true).length > 0, nom);
  }
});

test('une méthode qui annonce des dessins sans les émettre ne qualifie pas le vitrage', () => {
  const b = banc(); b.pas();
  b.surface.dessiner = () => ({ drawCalls: 1, instances: 2, triangles: 2 });
  b.pas();
  const o = JSON.parse(vm.runInContext(`JSON.stringify((${observerEtat.toString()})())`, b.c));
  assert(verifierVitrages3D(o, scenario).some(e => e.includes('vrais transferts GPU')));
});

test('deux vitres font aussi 192 octets : leur transfert ne remplace jamais celui des uniformes de caméra', () => {
  const b = banc(scenario, true, true), r = b.rapport();
  assert(r.images[0].observation.vitrages3d.vues.j1.passes[0].transferts.some(t => t.octets === 192));
  assert(verifierRapport(r, scenario, true).some(e => e.includes('vrais transferts GPU')));
});

test('cockpit et duo : copie scène réelle exigée, chaque caméra et vitrage gardent leur joueur', () => {
  for (const s of [SCENARIOS_E3[0], SCENARIOS_E3[2]]) {
    const r = banc(s).rapport(); assert.deepEqual(verifierRapport(r, s, true), []);
    const p = r.images[0].observation.vitrages3d.vues.j1.passes.find(p => p.overlay);
    assert(p.sceneCouleur && p.groupeScene);
    p.sceneCouleur = false;
    assert(verifierRapport(r, s, true).some(e => e.includes('vrais transferts GPU')));
  }
  const s = SCENARIOS_E3[2], r = banc(s).rapport();
  r.images[0].observation.vitrages3d.vues.j2 = structuredClone(r.images[0].observation.vitrages3d.vues.j1);
  assert(verifierRapport(r, s, true).length > 0);
});

test('témoins sec/humide et hélico : dépôts sur la voiture, aucune lentille sur la caméra', () => {
  const humide = SCENARIOS.find(s => s.id === 'sillage300'), sec = SCENARIOS.find(s => s.id === 'sillage300-sec');
  const a = banc(humide).rapport(), b = banc(sec).rapport();
  assert.deepEqual(verifierRapport(a, humide, true), []); assert.deepEqual(verifierRapport(b, sec, true), []);
  assert.deepEqual(verifierContrasteSillage(a, b), []);
  const helico = SCENARIOS.find(s => s.id === 'sillage300-helico'), r = banc(helico).rapport();
  assert.deepEqual(verifierRapport(r, helico, true), []);
  assert(r.images.every(i => i.observation.vitrages3d.vues.j1.source.mouillage > .05 && i.observation.visieresVisibles.j1 === false));
});

test('impact-arceau reste explicitement bloqué sur le vrai nouveau contrat, sans recherche de particule inventée', () => {
  const b = banc(), s = SCENARIOS_PLUIE.find(s => s.instantsImpact);
  assert.throws(() => vm.runInContext(expressionInitialisationMeteo(s), b.c), /impact-arceau bloquée.*pool natif/);
});

test('les trois images historiques de 473819df restent rouges et ne sont pas requalifiées sans observation 3D', () => {
  const fixture = JSON.parse(readFileSync(new URL('fixtures/vitrages-3d-historique-473819df.json', import.meta.url), 'utf8'));
  assert.equal(fixture.rapport.source.commit, '473819df1189c801fa81ce3c30c6148121fc85a7');
  assert.equal(fixture.erreursAttendues.length, 5);
  assert.deepEqual(verifierRapport(fixture.rapport, scenario, true), fixture.erreursAttendues);
});
