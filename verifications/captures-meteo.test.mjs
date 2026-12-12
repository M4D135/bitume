import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { optionsMeteo, optionsScenario, preparerEtat, preparerImageMeteo, observerEtat, projeterGlace, SCENARIOS, SCENARIOS_E3, SCENARIOS_PLUIE,
  verifierContrasteSillage, verifierContrasteCarrosserie, verifierRapport } from '../tools/captures-meteo.mjs';
import { optionsCapture } from '../tools/controle-visuel.mjs';
import { catalogueJeu, creerCircuitCatalogue } from '../tools/qualification/circuit-catalogue.mjs';
import { chargerPhysX } from './helpers/physx-runtime.mjs';

test('options de capture bornées, cas explicites et URL valides', () => {
  const base = ['--url', 'file:///tmp/bitume.html', '--sortie', '/tmp/images'];
  assert.equal(optionsMeteo(base).cas.length, 14);
  assert.deepEqual(optionsMeteo([...base, '--cas', 'neige45,duo']).cas, ['neige45', 'duo']);
  assert.equal(optionsMeteo([...base, '--diagnostic-webgpu', 'oui']).diagnosticWebGPU, true);
  for (const suite of [['--cas', 'inconnu'], ['--cas', 'faune-haut-col-ete'], ['--cas', 'faune-haut-col-hiver'], ['--cas', 'duo,duo'],
    ['--taille', '9000,1'], ['--test', 'oui'], ['--chrome'], ['--url', base[1]], ['--diagnostic-webgpu', 'peut-etre']])
    assert.throws(() => optionsMeteo([...base, ...suite]));
  assert.throws(() => optionsMeteo(['--url', 'javascript:alert(1)', '--sortie', '/tmp/a']));
  assert.ok(Math.abs(SCENARIOS.find(s => s.id === 'pluie-spray235').vitesse * 3.6 - 235) < 1e-10);
  assert.ok(SCENARIOS.every(s => s.chauffe >= 0 && s.chauffe <= 120 && (s.images || 2) <= 3));
  assert.equal(optionsCapture([...base, '--images', '2']).images, 2);
  assert.throws(() => optionsCapture([...base, '--images', '1']));
  for (const s of SCENARIOS) {
    const p = optionsScenario(s, 'file:///tmp/bitume.html', '/tmp/qa/' + s.id, { taille: '960,540' });
    assert.equal(p.images, s.pause ? 3 : 2, s.id);
    assert.equal(p.referenceJeu.vitesse, s.vitesse, s.id);
    assert.equal(p.referenceJeu.vue, s.vue || 'cockpit', s.id);
    assert.equal(p.circuitId, s.circuitId, s.id);
    assert.equal(Object.hasOwn(s, 'circuit'), false, 'aucun indice de catalogue figé');
    const avant = optionsScenario(s, 'file:///tmp/temoin.html', '/tmp/avant/' + s.id, { taille: '960,540', diagnosticWebGPU: true });
    assert.deepEqual(avant.referenceJeu, p.referenceJeu, 'mêmes paramètres de scène pour la référence et le candidat');
    assert.equal(avant.circuitId, p.circuitId); assert.equal(avant.diagnosticWebGPU, true);
  }
});

function rapport(s, patch = {}) {
  const eau = s.sec || s.inactif ? 0 : .6;
  const [largeur, hauteur] = (s.taille || '960,540').split(',').map(Number);
  const optique = { backend: 'webgpu', pret: true, erreur: null, erreurs: [], perdu: false, dessins: 60, etapes: 720, copiesScene: 60, pixelsSource: 518400,
    eau, accumulationNeige: 0, embruns: s.spray ? .6 : 0, gouttes: 0, neige: 0 };
  const zones = { scene: { x: 0, y: 0, width: largeur, height: s.duo ? hauteur / 2 : hauteur } };
  if (s.duo) zones.scene2 = { x: 0, y: hauteur / 2, width: largeur, height: hauteur / 2 };
  if (!s.faune && s.qualite !== 'low') {
    if (!s.vue || s.vue === 'cockpit') for (const id of ['glace-g', 'glace-d']) zones[id] = {};
    if (s.duo && (!s.vue2 || s.vue2 === 'cockpit')) for (const id of ['glace-g2', 'glace-d2']) zones[id] = {};
  }
  const positions = [{ id: 0, s: 280, d: 0, v: s.vitesse }, { id: 1, s: 298, d: 0, v: s.vitesse }];
  return { circuitId:s.circuitId, initialisation: { circuitId:s.circuitId, saison:s.saison || 'ete', ouvrage:s.ouvrage || null, positions }, erreurs: [], avertissements: [], environnement: { gpu: 'ANGLE SwiftShader', resolution: [largeur, hauteur, 1] }, images: Array.from({ length: s.images || 2 }, (_, i) => ({
    etat: { zones: structuredClone(zones) },
    observation: { circuitId:s.circuitId, saison:s.saison || 'ete', ouvrage:s.ouvrage || null, gpuErreur: null, gpuPerdu: false, vitres: { j1: structuredClone(optique), j2: structuredClone(optique) },
      j1: { pluie: s.pluie ?? (s.sec ? 0 : s.saison === 'hiver' ? 0 : 1), neige: s.saison === 'hiver' ? 1 : 0, embruns: s.spray ? .6 : 0, abri: !!s.tunnel, qualite: s.qualite || 'high',
        actif: !s.inactif, vitesse: s.vitesse, cockpit: !s.vue || s.vue === 'cockpit', cameraYaw: 0, cameraPitch: 0, cameraRoll: 0 },
      vue: s.vue || 'cockpit', vue2: s.duo ? s.vue2 || 'cockpit' : null, precipitation: { pluie: s.pluie ?? (s.sec ? 0 : 1), mouille: s.mouille ?? (s.sec ? 0 : 1) },
      positions: structuredClone(positions), camera: { pos: [280, 1, 0], yaw: 0, pitch: 0, roll: 0, fov: 60 },
      camera2: s.duo ? { pos: [266, 3, 0], yaw: .4, pitch: .1, roll: 0, fov: 60 } : null,
      visieresVisibles: { j1: !s.sec && !s.inactif, j2: !!s.duo },
      j2: { pluie: 1, neige: 0, embruns: 0, abri: false, qualite: s.qualite || 'high', actif: true, vitesse: 12.5,
        cockpit: !s.vue2 || s.vue2 === 'cockpit', cameraYaw: .4, cameraPitch: .1, cameraRoll: 0 },
      ecran: s.pause && i < 2 ? 'pause' : 'course', temps: s.pause && i < 2 ? 9 : 9.1, ...structuredClone(patch) } })) };
}

test('catalogue actuel : identités explicites et tunnel du Rocher réellement présent, sans dépendre de c.tunnel', () => {
  const tous = [...SCENARIOS, ...SCENARIOS_E3, ...SCENARIOS_PLUIE];
  for (const s of tous) assert.equal(catalogueJeu.filter(k => k.id === s.circuitId).length, 1, s.id);
  for (const s of SCENARIOS.filter(s => s.faune)) {
    assert.equal(s.circuitId, 'route-des-cimes'); assert.equal(s.espece, 'bouquetin');
    assert.equal(s.migration.circuitOrigine, 'haut-col'); assert.equal(s.migration.circuitDestination, s.circuitId);
    assert.equal(s.migration.scenarioOrigine, 'faune-haut-col-' + s.saison);
  }
  const require = createRequire(import.meta.url);
  for (const nom of ['circuit', 'bords']) require('../src/' + nom + '.js');
  const B = globalThis.BITUME, s = SCENARIOS.find(s => s.tunnel), catalogue = [...catalogueJeu].reverse();
  const c = creerCircuitCatalogue(B, catalogue.find(k => k.id === s.circuitId));
  // L'entrée de compatibilité c.tunnel n'est pas l'identité de l'ouvrage demandé.
  const fauxTunnel = c.couverts.find(t => t.nom === 'Tunnel des Échelles');
  const circuit = { ...c, tunnel: fauxTunnel, couverts: [...c.couverts].reverse() };
  function preparer(route = circuit, id = s.circuitId, saison = 'ete') {
    const voitures = Array.from({ length: 4 }, (_, id) => ({ id, etat: {} }));
    const S = { i: catalogue.findIndex(k => k.id === id), suivie: 0, locaux: [0], meteo: {}, course: { c: route, voitures },
      prec: voitures.map(() => ({})), cour: voitures.map(() => ({})) };
    const contexte = vm.createContext({ BITUME: B, BITUME_JEU: { session: S, CATALOGUE: catalogue, reglages: {}, scene: { decor: { saison: { id: saison } } } },
      __BITUME_CAPTURE: { avancer() {} } });
    const init = vm.runInContext(`(${preparerEtat.toString()})(${JSON.stringify(s)})`, contexte);
    return { S, init, F: contexte.__METEO_FIXTURE };
  }
  const { S, init, F } = preparer();
  assert.equal(init.ouvrage.nom, 'Tunnel du Rocher'); assert.equal(init.ouvrage.id, 'cimes-couvert-0');
  assert.equal(B.circuit.dansCouvert(c, S.course.voitures[0].etat.s), null);
  F.entrerTunnel();
  for (const v of S.course.voitures) assert.equal(B.circuit.dansCouvert(c, v.etat.s).id, s.ouvrage.id);
  assert.throws(() => preparer({ ...circuit, couverts: [fauxTunnel] }), /Tunnel requis absent ou ambigu/);
  assert.throws(() => preparer({ ...circuit, couverts: [...c.couverts, c.couverts[0]] }), /Tunnel requis absent ou ambigu/);
  assert.throws(() => preparer(circuit, 'karst-et-lagon'), /Catalogue chargé différent/);
  assert.throws(() => preparer(circuit, s.circuitId, 'hiver'), /Saison construite différente/);
});

test('un rapport météo ne peut valider un autre circuit, une autre saison ou un autre tunnel', () => {
  const s = SCENARIOS.find(s => s.tunnel);
  assert.deepEqual(verifierRapport(rapport(s), s, true), []);
  for (const changer of [r => {r.circuitId = 'karst-et-lagon';}, r => {delete r.initialisation.circuitId;},
    r => {r.initialisation.saison = 'hiver';}, r => {r.initialisation.ouvrage = {...s.ouvrage, nom:'Tunnel des Échelles'};},
    r => {r.images[0].observation.circuitId = 'ovale-des-forges';}, r => {r.images[0].observation.saison = 'hiver';},
    r => {r.images[0].observation.ouvrage = {...s.ouvrage, id:'cimes-couvert-2'};},
    r => {r.comparaison = {comparable:false};}]) {
    const r = rapport(s); changer(r); assert.ok(verifierRapport(r, s, true).length);
  }
});

test('complément E3 explicite : portraits et duo à vues différentes sans élargir la campagne historique', () => {
  const base = ['--url', 'file:///tmp/bitume.html', '--sortie', '/tmp/images'];
  const ids = ['sillage300-portrait-cockpit', 'sillage300-portrait-poursuite', 'duo-vues'];
  assert.deepEqual(SCENARIOS_E3.map(s => s.id), ids);
  assert.deepEqual(optionsMeteo(base).cas, SCENARIOS.map(s => s.id));
  assert.deepEqual(optionsMeteo([...base, '--cas', ids.join(',')]).cas, ids);
  for (const s of SCENARIOS_E3) {
    const p = optionsScenario(s, 'file:///tmp/bitume.html', '/tmp/e3/' + s.id, { taille: '960,540' });
    assert.equal(p.images, 3); assert.equal(p.referenceJeu.vue, s.vue);
    assert.deepEqual(p.taille, s.taille ? [540, 960] : [960, 540]);
    assert.equal(p.referenceJeu.mode, s.duo ? 'duo' : 'solo');
    assert.equal(p.referenceJeu.vue2, s.vue2 || 'cockpit');
  }
  const duo = SCENARIOS_E3.find(s => s.duo);
  assert.equal(optionsScenario({ ...duo, vue: 'poursuite', vue2: 'cockpit' }, base[1], base[3], { taille: '960,540' }).referenceJeu.retro, 'oui');
  assert.throws(() => optionsScenario({ ...duo, duo: false }, base[1], base[3], { taille: '960,540' }), /Seconde vue/);
  assert.throws(() => optionsScenario({ ...duo, vue2: 'helico' }, base[1], base[3], { taille: '960,540' }), /Seconde vue/);
});

test('portraits E3 : viewport et scène réellement verticaux, sillage et vue contrôlés', () => {
  for (const s of SCENARIOS_E3.filter(s => s.taille)) {
    const r = rapport(s); assert.deepEqual(verifierRapport(r, s, true), [], s.id);
    const paysage = structuredClone(r); paysage.environnement.resolution = [960, 540, 1];
    assert(verifierRapport(paysage, s, true).some(e => e.includes('Viewport portrait')));
    const sansTaille = structuredClone(r); delete sansTaille.environnement.resolution;
    assert(verifierRapport(sansTaille, s, true).some(e => e.includes('Viewport portrait')));
    const scenePaysage = structuredClone(r); scenePaysage.images[0].etat.zones.scene = { width: 540, height: 303 };
    assert(verifierRapport(scenePaysage, s, true).some(e => e.includes('Scène portrait')));
    for (const changer of [o => { o.vue = 'helico'; }, o => { o.j1.vitesse = 0; }, o => { o.vitres.j1.eau = 0; }]) {
      const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
      assert(verifierRapport(mauvais, s, true).length, s.id);
    }
  }
});

test('duo E3 : chaque lentille humide reçoit sa caméra et seuls les rétros du cockpit sont visibles', () => {
  const s = SCENARIOS_E3.find(s => s.duo), r = rapport(s);
  assert.deepEqual(verifierRapport(r, s, true), []);
  for (const changer of [
    o => { o.vue2 = 'cockpit'; }, o => { o.j2.cockpit = true; }, o => { o.camera2 = null; },
    o => { o.camera2.pos = [...o.camera.pos]; }, o => { o.j2.cameraYaw = o.camera.yaw; },
    o => { o.j2.cameraPitch = o.camera.pitch; }, o => { o.j2.cameraRoll = NaN; },
    o => { o.j2.pluie = 0; }, o => { o.j2.actif = false; }, o => { o.vitres.j2.eau = 0; },
    o => { o.visieresVisibles.j2 = false; }, o => { delete o.camera2; }
  ]) {
    const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
    assert(verifierRapport(mauvais, s, true).length);
  }
  for (const id of ['glace-g2', 'glace-d2']) {
    const parasite = structuredClone(r); parasite.images[0].etat.zones[id] = {};
    assert(verifierRapport(parasite, s, true).some(e => e.includes('inattendue')));
  }
  for (const id of ['glace-g', 'glace-d']) {
    const manque = structuredClone(r); delete manque.images[0].etat.zones[id];
    assert(verifierRapport(manque, s, true).some(e => e.includes('Rétroviseurs incomplets')));
  }
});

test('rétros hors champ : coins monde, toile préparée et projection CSS sont tous nécessaires', () => {
  const s = SCENARIOS_E3.find(s => s.id === 'sillage300-portrait-cockpit'), r = rapport(s);
  const coins = (cam, gauche, droite, profondeur = -1) => [[gauche, .1], [droite, .1], [droite, -.1], [gauche, -.1]]
    .map(([x, y]) => [cam.pos[0] + x, cam.pos[1] + y, cam.pos[2] + profondeur]);
  for (const im of r.images) {
    im.observation.glaces = {};
    for (const [id, x] of [['glace-g', -3], ['glace-d', 2]]) {
      const c = coins(im.observation.camera, x, x + 1);
      im.observation.glaces[id] = { coins: c, pixels: [512, 256], affichee: true,
        cadre: projeterGlace(c, im.observation.camera, im.etat.zones.scene) };
      delete im.etat.zones[id];
    }
  }
  assert.deepEqual(verifierRapport(r, s, true), [], 'deux toiles intactes et réellement hors cadre');
  for (const [nom, changer] of [
    ['sans preuve', o => { delete o.glaces['glace-g']; }],
    ['toile cachée', o => { o.glaces['glace-g'].affichee = false; }],
    ['toile vide', o => { o.glaces['glace-g'].pixels[0] = 0; }],
    ['coins absents', o => { delete o.glaces['glace-g'].coins; }],
    ['coin non fini', o => { o.glaces['glace-g'].coins[0][0] = NaN; }],
    ['coin derrière la caméra', o => { o.glaces['glace-g'].coins[0][2] = o.camera.pos[2] + 1; }],
    ['toile déplacée', o => { o.glaces['glace-g'].cadre.x += 10; }],
    ['toile réduite', o => { o.glaces['glace-g'].cadre.width = 0; }],
    ['caméra absente', o => { delete o.camera; }]
  ]) {
    const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
    assert(verifierRapport(mauvais, s, true).some(e => e.includes('Rétroviseurs incomplets')), nom);
  }
  const visible = structuredClone(r), im = visible.images[0], g = im.observation.glaces['glace-g'];
  g.coins = coins(im.observation.camera, -.1, .1);
  g.cadre = projeterGlace(g.coins, im.observation.camera, im.etat.zones.scene);
  assert(verifierRapport(visible, s, true).some(e => e.includes('Rétroviseurs incomplets')), 'un rétro cadré ne peut manquer');
  im.etat.zones['glace-g'] = { ...g.cadre };
  assert.deepEqual(verifierRapport(visible, s, true), []);

  const camera = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 90 }, zone = { x: 0, y: 540, width: 960, height: 540 };
  const c = coins(camera, -.1, .1), p = projeterGlace(c, camera, zone);
  assert(Math.abs(p.x - 453) < 1e-9 && Math.abs(p.y - 783) < 1e-9, 'projection décalée dans la moitié J2');
  assert(Math.abs(p.width - 54) < 1e-9 && Math.abs(p.height - 54) < 1e-9, 'taille physique projetée');
});

test('erreurs de page, GL et repli optique silencieux empêchent la qualification', () => {
  const s = SCENARIOS[0];
  assert.deepEqual(verifierRapport(rapport(s), s, true), []);
  assert.ok(verifierRapport(rapport(s, { gpuErreur: 'GPUValidationError' }), s, true).some(e => e.includes('WebGPU')));
  assert.ok(verifierRapport(rapport(s, { vitres: { j1: { backend: 'canvas2d' } } }), s, true).some(e => e.includes('inactive')));
  assert.ok(verifierRapport(rapport(s, { vitres: { j1: { backend: 'webgpu', erreurs: 1 } } }), s, true).some(e => e.includes('visière')));
  for (const mauvais of [{ erreur: 'shader invalid' }, { pret: false }, { dessins: 0 }, { copiesScene: 0 }, { pixelsSource: 0 }]) {
    const r = rapport(s); Object.assign(r.images[0].observation.vitres.j1, mauvais);
    assert.ok(verifierRapport(r, s, true).length, JSON.stringify(mauvais));
  }
  assert.ok(verifierRapport(rapport(s, { vitresGPU: { j1: { present: true, erreur: 1282, perdu: false } } }), s, true).some(e => e.includes('WebGPU')));
  const noir = rapport(s); noir.images[0].vues = { scene: { noir: 1, luminance: 0 } };
  assert.ok(verifierRapport(noir, s, true).some(e => e.includes('noire')));
  assert.deepEqual(verifierRapport(rapport(s, { vitres: null }), s, false), []); // le build ancien n'a pas le diagnostic
  const r = rapport(s); r.erreurs.push('Shader invalid');
  assert.ok(verifierRapport(r, s, true).some(e => e.includes('Erreur page')));
});

test('nuage rival, neige, tunnel et seconde vue sont vraiment exercés', () => {
  for (const s of SCENARIOS.filter(s => ['pluie-spray235', 'neige45', 'tunnel', 'duo'].includes(s.id))) {
    const r = rapport(s); assert.deepEqual(verifierRapport(r, s, true), []);
    if (s.spray) r.images[0].observation.j1.embruns = 0;
    if (s.tunnel) r.images[0].observation.j1.abri = false;
    if (s.saison === 'hiver') r.images[0].observation.j1.pluie = 1;
    if (s.duo) delete r.images[0].etat.zones['glace-g2'];
    assert.ok(verifierRapport(r, s, true).length > 0, s.id);
  }
});

test('pause figée puis reprise vérifiées sur l’horloge observée', () => {
  const s = SCENARIOS.find(s => s.pause), r = rapport(s);
  assert.deepEqual(verifierRapport(r, s, true), []);
  r.images[1].observation.temps += .1;
  assert.ok(verifierRapport(r, s, true).some(e => e.includes('Horloge')));
});

test('les rétroviseurs suivent le profil réel : absents en Légère, deux par joueur en Fine', () => {
  createRequire(import.meta.url)('../src/graphismes.js');
  const G = globalThis.BITUME.graphismes;
  assert.equal(G.PROFILS.low.effets.retroImages, false);
  assert.equal(G.PROFILS.low.secondaires.retroviseurs.glaces, 0);
  assert.equal(G.PROFILS.high.effets.retroImages, true);
  assert.equal(G.PROFILS.high.secondaires.retroviseurs.glaces, 2);
  const legere = SCENARIOS.find(s => s.id === 'legere'), r = rapport(legere);
  assert.deepEqual(verifierRapport(r, legere, true), []);
  for (const id of ['glace-g', 'glace-d', 'glace-g2', 'glace-d2']) {
    const parasite = structuredClone(r); parasite.images[0].etat.zones[id] = {};
    assert.ok(verifierRapport(parasite, legere, true).some(e => e.includes('inattendue')), id);
  }
  const mauvaisProfil = structuredClone(r); mauvaisProfil.images[0].observation.j1.qualite = 'high';
  assert.ok(verifierRapport(mauvaisProfil, legere, true).some(e => e.includes('Qualité')));
  for (const id of ['pluie-grille', 'duo']) {
    const s = SCENARIOS.find(s => s.id === id), complet = rapport(s);
    assert.deepEqual(verifierRapport(complet, s, true), []);
    for (const glace of ['glace-g', 'glace-d', ...(s.duo ? ['glace-g2', 'glace-d2'] : [])]) {
      const manque = structuredClone(complet); delete manque.images[0].etat.zones[glace];
      assert.ok(verifierRapport(manque, s, true).some(e => e.includes('Rétroviseurs incomplets')), id + '/' + glace);
    }
  }
});

test('sillage à 300 km/h : vitesse, humidité, vrais dépôts, vue et poses sont observés', () => {
  for (const s of SCENARIOS.filter(s => s.controleSillage)) {
    assert(Math.abs(s.vitesse * 3.6 - 300) < 1e-10);
    const r = rapport(s); assert.deepEqual(verifierRapport(r, s, true), [], s.id);
    for (const changer of [
      o => { o.j1.vitesse = 60; }, o => { o.vue = 'autre'; }, o => { o.positions[1].s += .1; },
      o => { o.camera = null; }, o => { o.camera.pos[1] = NaN; }
    ]) {
      const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
      assert(verifierRapport(mauvais, s, true).length, s.id);
    }
    if (s.spray) for (const changer of [
      o => { o.j1.embruns = 0; }, o => { o.precipitation.mouille = 0; }, o => { o.precipitation.pluie = .1; },
      o => { o.vitres.j1.eau = 0; }, o => { o.visieresVisibles.j1 = false; }
    ]) {
      const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
      assert(verifierRapport(mauvais, s, true).length, s.id);
    }
  }
});

test('le témoin sec et l’hélico sous pluie restent sans dépôts ; les autres contrôles graphiques demeurent', () => {
  for (const id of ['sillage300-sec', 'sillage300-helico']) {
    const s = SCENARIOS.find(s => s.id === id), r = rapport(s);
    // Le préchauffage peut avoir dessiné une fois, puis la visière vide reste masquée.
    for (const im of r.images) Object.assign(im.observation.vitres.j1, { dessins: 1, copiesScene: 1, etapes: 0 });
    assert.deepEqual(verifierRapport(r, s, true), []);
    for (const changer of [
      o => { o.vitres.j1.eau = .001; }, o => { o.vitres.j1.embruns = .001; },
      o => { o.vitres.j1.gouttes = 1; }, o => { o.visieresVisibles.j1 = true; },
      o => { o.vitres.j1.erreur = 'shader'; }, o => { o.gpuErreur = 'GPUValidationError'; }
    ]) {
      const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
      assert(verifierRapport(mauvais, s, true).length, id);
    }
    if (s.inactif) for (const changer of [o => { o.j1.actif = true; }, o => { o.precipitation.pluie = 0; }, o => { o.vitres.j1.pret = false; }]) {
      const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
      assert(verifierRapport(mauvais, s, true).length, id);
    }
  }
});

test('contraste humide/sec : mêmes poses, même caméra, même horloge, apport distinct de la visière', () => {
  const a = rapport(SCENARIOS.find(s => s.id === 'sillage300')), b = rapport(SCENARIOS.find(s => s.id === 'sillage300-sec'));
  assert.deepEqual(verifierContrasteSillage(a, b), []);
  for (const changer of [
    r => { r.initialisation.positions[1].s++; }, r => { r.images[0].observation.positions[0].d = 2; },
    r => { r.images[0].observation.camera.pos[1] += 1; }, r => { r.images[0].observation.temps += .1; },
    r => { r.images[0].observation.vitres.j1.eau = .1; }, r => { r.images[0].observation.j1.embruns = .1; }
  ]) {
    const mauvais = structuredClone(b); changer(mauvais); assert(verifierContrasteSillage(a, mauvais).length);
  }
  assert(verifierContrasteSillage(a, null).length);
});

test('préparation du témoin : seule l’humidité change, aucune implantation d’effet n’est remplacée', () => {
  const preparer = id => {
    const voitures = Array.from({ length: 4 }, (_, i) => ({ id: i, etat: {} }));
    const S = { i:0, suivie: 0, locaux: [0], meteo: {}, course: { c: { longueur: 1000 }, voitures }, prec: voitures.map(() => ({})), cour: voitures.map(() => ({})) };
    const B = { circuit: { echantillon: (c, s) => ({ x: s, z: 0, y: 0, cap: 0, pente: 0, devers: 0 }) }, traces: { pas() {} } };
    const pas = B.traces.pas;
    const avancer = () => 1;
    const contexte = { BITUME_JEU: { session: S, CATALOGUE:[{id:'forets-du-pacifique'}], scene:{decor:{saison:{id:'ete'}}},
      reglages: { annoncesVirages: 'non' }, ecran: 'course' }, BITUME: B, __BITUME_CAPTURE: { avancer } };
    const c = vm.createContext(contexte), s = SCENARIOS.find(s => s.id === id);
    const initialisation = vm.runInContext(`(${preparerEtat.toString()})(${JSON.stringify(s)})`, c);
    assert.equal(B.traces.pas, pas);
    assert.equal(S.acc, -1); assert.equal(initialisation.poseFigee, true);
    assert.equal(contexte.BITUME_JEU.reglages.annoncesVirages, 'ecran', 'le nouveau défaut Non ne retire pas le HUD des témoins météo');
    assert.equal(initialisation.annoncesVirages, 'ecran');
    assert.equal(S.course.voitures[1].etat.s, 298);
    return { initialisation: JSON.parse(JSON.stringify(initialisation)), S };
  };
  const a = preparer('sillage300'), b = preparer('sillage300-sec');
  assert.deepEqual(a.initialisation.positions, b.initialisation.positions);
  assert.equal(a.S.meteo.pluie, 0); assert.equal(b.S.meteo.pluie, 0);
  assert.equal(a.S.meteo.nuage, b.S.meteo.nuage);
  assert.equal(a.S.meteo.mouille, 1); assert.equal(b.S.meteo.mouille, 0);
});

// Fixtures de diagnostic, pas des preuves de pixels. La chronologie ci-dessous vient du vrai
// modèle optique et du véritable observerEtat : aucune formule d'impact n'est réimplémentée ici.
function rapportPluie(s) {
  const r = rapport(s), humide = !s.sec && !s.inactif;
  for (const [i, im] of r.images.entries()) {
    const o = im.observation, force = s.forces?.[i] ?? s.pluie ?? (s.sec ? 0 : 1);
    const lentille = graine => ({ graine, emis: humide ? 8 + i : 0, impactsDessines: humide ? 1 : 0,
      forceMax: humide ? .3 : 0, sourceCourante: true, pool: 112, uniformes: 128,
      gouttesDessinees: humide ? 5 : 0, temps: 8 + i / 10 });
    o.j1.pluie = o.precipitation.pluie = force;
    if (s.duo) o.j2.pluie = force;
    o.pluie = { forceDemandee: force, pluieFixe: force, lentilles: { j1: lentille(11) }, impact: null,
      carrosserie: null, cameraPrescrite: null, tempsRendu: 8 + i / 10 };
    if (s.duo) o.pluie.lentilles.j2 = lentille(29);
    if (s.carrosserie) {
      r.initialisation.cameraPrescrite = { poste: [.95, 1.1, -1.05], cible: [.7, .38, -.30], fov: 40 };
      o.camera = { pos: [280.95, 1.1, -1.05], yaw: .7, pitch: -.4, roll: 0, fov: 40 };
      Object.assign(o.j1, { cameraYaw: .7, cameraPitch: -.4 });
      o.pluie.cameraPrescrite = structuredClone(o.camera);
      o.pluie.carrosserie = { humide: s.sec ? 0 : .98, pluie: force, actives: s.sec ? 0 : 189,
        age: 8.1 + i / 10, revisions: 81 + i, pool: 192,
        dessineesSujet: s.sec ? 0 : 180, dessineesTotal: s.sec ? 0 : 180 };
      o.temps = 8.1 + i / 10;
    }
  }
  if (!s.instantsImpact) return r;

  const require = createRequire(import.meta.url);
  require('../src/vitre.js'); require('../src/visiere-optique.js');
  const O = globalThis.BITUME.visiereOptique, e = O.creerEtat({ graine: 4 });
  const c = { actif: true, qualite: 'high', pluie: 1, neige: 0, embruns: 0, intensite: 1,
    cockpit: false, largeur: 960, hauteur: 540, vitesse: 0 };
  let temps = 0;
  const avancer = () => { O.avancerEtat(e, 1 / 120, c); temps += 1 / 120; };
  for (let n = 0; n < 1200 && !e.depots.stats.impactsEmis; n++) avancer();
  const indice = e.depots.gouttes.findIndex(p => p.vivant && p.impactForce > 0);
  assert(indice >= 0, 'la fixture attend une arrivée de pluie native');
  const p = e.depots.gouttes[indice];
  avancer(); // premier échantillon après naissance, quand le vrai tampon GPU contient l'impact
  const origine = temps, identite = p.phase;
  for (const [i, instant] of s.instantsImpact.entries()) {
    while (temps < origine + instant - 1e-8) avancer();
    const o = r.images[i].observation;
    const S = { i:0, vitreContexte: o.j1, camera: o.camera, vue: s.vue, sortie: [],
      meteo: { pluie: 1, pluieFixe: 1, mouille: 1, t: temps }, tRendu: temps };
    const context = {};
    const toile = { hidden: false, getContext: type => type === 'webgpu' ? context : null };
    const environnement = {
      BITUME_JEU: { session: S, CATALOGUE:[{id:s.circuitId}], scene:{decor:{saison:{id:s.saison || 'ete'}}},
        rendu: { stats: { errorEvents: [], deviceLost: false }, gpu: { context } }, vitres: { j1: o.vitres.j1 }, ecran: 'course' },
      __METEO_FIXTURE: { qualificationPluie: true, controleSillage: true, positions: () => r.initialisation.positions,
        forceDemandee: 1, instantDemande: instant,
        lentilles: { j1: { e: { simulation: e }, contexte: S.vitreContexte, depart: 0 } },
        impact: { indice, identite, naissance: origine - 1 / 120, origine } },
      document: { getElementById: id => id === 'vitre' ? toile : null },
      getComputedStyle: () => ({ display: 'block', visibility: 'visible' })
    };
    const observation = vm.runInNewContext(`(${observerEtat.toString()})()`, environnement);
    r.images[i].observation = JSON.parse(JSON.stringify(observation));
  }
  return r;
}

test('pluie ciblée : six scénarios explicites, 17 images et diagnostics complets acceptés', () => {
  const ids = ['pluie-forces-arceau', 'pluie-impact-arceau', 'pluie-duo-cockpit-arceau',
    'pluie-arceau-sec', 'carrosserie-pluie', 'carrosserie-sec'];
  assert.deepEqual(SCENARIOS_PLUIE.map(s => s.id), ids);
  assert.equal(SCENARIOS_PLUIE.reduce((n, s) => n + (s.images || 2), 0), 17);
  const args = ['--url', 'file:///tmp/bitume.html', '--sortie', '/tmp/pluie', '--cas', ids.join(',')];
  assert.deepEqual(optionsMeteo(args).cas, ids);
  assert.throws(() => optionsMeteo(args.map(v => v === 'file:///tmp/bitume.html' ? 'http://localhost/bitume.html' : v)), /HTML exact/);
  for (const s of SCENARIOS_PLUIE) {
    assert.deepEqual(verifierRapport(rapportPluie(s), s, true), [], s.id);
    const vide = rapportPluie(s); vide.images = [];
    assert(verifierRapport(vide, s, true).length, s.id + ' ne doit pas valider une série vide');
    const incomplet = rapportPluie(s); incomplet.images.pop();
    assert(verifierRapport(incomplet, s, true).length, s.id + ' exige chaque image');
  }
});

test('pluie arceau : une lentille inactive, masquée ou sans arrivée ne prouve pas la pluie', () => {
  const s = SCENARIOS_PLUIE.find(s => s.id === 'pluie-forces-arceau'), r = rapportPluie(s);
  for (const [nom, changer] of [
    ['diagnostic absent', o => { delete o.pluie; }],
    ['mauvaise vue', o => { o.vue = 'poursuite'; }],
    ['lentille inactive', o => { o.j1.actif = false; }],
    ['lentille masquée', o => { o.visieresVisibles.j1 = false; }],
    ['aucune arrivée', o => { o.pluie.lentilles.j1.emis = 0; }],
    ['autre source', o => { o.pluie.lentilles.j1.sourceCourante = false; }],
    ['pluie absente', o => { o.j1.pluie = 0; }],
    ['mauvaise force', o => { o.precipitation.pluie = 1; }],
    ['tampon absent', o => { o.pluie.lentilles.j1.uniformes = 0; }]
  ]) {
    const mauvais = structuredClone(r); changer(mauvais.images[0].observation);
    assert(verifierRapport(mauvais, s, true).length, nom);
  }
  const sec = SCENARIOS_PLUIE.find(s => s.id === 'pluie-arceau-sec'), temoin = rapportPluie(sec);
  temoin.images[0].observation.pluie.lentilles.j1.impactsDessines = 1;
  assert(verifierRapport(temoin, sec, true).length, 'un impact ne doit pas être accepté sur le témoin sec');
  const duo = SCENARIOS_PLUIE.find(s => s.duo), double = rapportPluie(duo);
  double.images[0].observation.pluie.lentilles.j2.emis = 0;
  assert(verifierRapport(double, duo, true).length, 'J1 ne peut pas servir de preuve pour J2');
});

test('chronologie native : naissance, couronne puis perle doivent appartenir à la même goutte', () => {
  const s = SCENARIOS_PLUIE.find(s => s.instantsImpact), r = rapportPluie(s);
  assert.deepEqual(verifierRapport(r, s, true), []);
  for (const [nom, image, changer] of [
    ['impact absent', 1, o => { o.pluie.impact = null; }],
    ['image de naissance absente', 0, o => { o.pluie.impact.instant = 1 / 30; }],
    ['tampon absent', 1, o => { o.pluie.impact.indiceUniforme = -1; }],
    ['couronne absente', 1, o => { o.pluie.impact.uniforme[1] = 0; }],
    ['phase incohérente', 2, o => { o.pluie.impact.uniforme[0] = 0; }],
    ['impact persistant', 4, o => { o.pluie.impact.uniforme[1] = .2; }],
    ['perle absente après impact', 4, o => { o.pluie.impact.perle[3] = 0; }],
    ['particule réutilisée', 3, o => { o.pluie.impact.identiteCourante += .1; }],
    ['autre goutte cohérente isolément', 3, o => { o.pluie.impact.indice++; o.pluie.impact.identite++; o.pluie.impact.identiteCourante++; }],
    ['horloge figée', 2, o => { o.pluie.impact.instant = 0; }]
  ]) {
    const mauvais = structuredClone(r); changer(mauvais.images[image].observation);
    assert(verifierRapport(mauvais, s, true).length, nom);
  }
  const sansPhases = structuredClone(r);
  for (const im of sansPhases.images) im.observation.pluie.impact = null;
  assert(verifierRapport(sansPhases, s, true).length, 'cinq images de pluie ne remplacent pas les cinq phases observées');
});

test('le pilote CDP avance l’impact natif par commandes bornées et garde les limites de recherche', async () => {
  const require = createRequire(import.meta.url);
  for (const nom of ['vitre', 'visiere-optique', 'cadence']) require('../src/' + nom + '.js');
  const O = globalThis.BITUME.visiereOptique, C = globalThis.BITUME.cadence;
  const s = SCENARIOS_PLUIE.find(s => s.instantsImpact), r = rapportPluie(s);
  const origineCourse = 6 - 1 / 120, cadence = C.creer({ mode: 'ecran' });
  const simulation = O.creerEtat({ graine: 0 }), e = { simulation, stats: simulation.depots.stats };
  const voitures = [{ id: 0, etat: {} }], o = r.images[0].observation;
  const S = { i:0, suivie: 0, locaux: [0], course: { horloge: 6, c: { longueur: 1000 }, voitures },
    prec: [{}], cour: [{}], sortie: [], meteo: { t: 0 }, tRendu: origineCourse,
    camera: o.camera, vue: s.vue, vitreContexte: { ...o.j1, largeur: 960, hauteur: 540, intensite: 1 } };
  const B = { circuit: { echantillon: (c, x) => ({ x, z: 0, y: 0, cap: 0, pente: 0, devers: 0 }) },
    vitre: { mettreAJour: (e, dt, c) => O.avancerEtat(e.simulation, dt, c) } };
  const context = {}, toile = { hidden: false, getContext: type => type === 'webgpu' ? context : null };
  let tempsMs = 1000, pasCommande = null, optiqueArretee = false;
  const commandes = [];
  const environnement = { BITUME: B,
    BITUME_JEU: { session: S, CATALOGUE:[{id:s.circuitId}], scene:{decor:{saison:{id:s.saison || 'ete'}}},
      reglages: {}, ecran: 'course', rendu: { stats: { errorEvents: [], deviceLost: false }, gpu: { context } }, vitres: { j1: o.vitres.j1 } },
    document: { getElementById: id => id === 'vitre' ? toile : null },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    __BITUME_CAPTURE: { avancer(ms) {
      if (pasCommande !== null) {
        assert(++pasCommande <= 1, 'une commande CDP ne doit pas enchaîner plusieurs rendus');
        assert.equal(ms, s.pas * 1000, 'recherche et alignement gardent leur pas de 1/120 s');
      }
      const f = C.image(cadence, tempsMs += ms, { actif: false, echelle: 1 });
      if (f.rendre) {
        // Même contrat que jeu.js : acc < 0 gèle co.horloge et tRendu, mais pas dtImage.
        S.tRendu = S.course.horloge - 1 / 120;
        S.meteo.t += f.dt;
        if (!optiqueArretee) B.vitre.mettreAJour(e, f.dt, S.vitreContexte);
      }
    } }
  };
  const contexte = vm.createContext(environnement);
  r.initialisation = JSON.parse(JSON.stringify(vm.runInContext(`(${preparerEtat.toString()})(${JSON.stringify(s)})`, contexte)));
  const evaluer = async expression => {
    pasCommande = 0;
    const impactAvant = !!contexte.__METEO_FIXTURE.impact;
    try {
      const valeur = vm.runInContext(expression, contexte);
      commandes.push({ pas: pasCommande, impactAvant, impactApres: !!contexte.__METEO_FIXTURE.impact });
      // Même frontière JSON que Runtime.evaluate(returnByValue) ; le coût du rendu n'est pas simulé.
      return JSON.parse(JSON.stringify(valeur));
    } finally { pasCommande = null; }
  };
  const poses = JSON.stringify(S.cour);
  for (let i = 0; i < s.images; i++) {
    await preparerImageMeteo(s, i, evaluer);
    if (i === 0) {
      const trouve = commandes.findIndex(c => !c.impactAvant && c.impactApres);
      assert(trouve >= 0, 'une vraie arrivée doit être sélectionnée');
      assert.equal(trouve, commandes.length - 1, 'la recherche s’arrête au pas qui trouve l’impact, avant le PNG');
      assert(commandes.reduce((n, c) => n + c.pas, 0) <= 960, 'recherche bornée à huit secondes');
    }
    environnement.__BITUME_CAPTURE.avancer(s.pas * 1000);
    r.images[i].observation = JSON.parse(JSON.stringify(vm.runInContext(`(${observerEtat.toString()})()`, contexte)));
    assert.equal(S.tRendu, origineCourse, 'l’horloge de course doit rester figée dans ce témoin');
    assert.equal(JSON.stringify(S.cour), poses, 'le banc ne doit pas déplacer les voitures pour avancer l’eau');
    if (i === 0) {
      const debut = commandes.length;
      optiqueArretee = true;
      await assert.rejects(preparerImageMeteo(s, 1, evaluer),
        /Instant de l’impact non atteint/, 'une optique réellement arrêtée doit rester un échec');
      assert.equal(commandes.slice(debut).reduce((n, c) => n + c.pas, 0), 60, 'alignement arrêté après exactement 60 pas');
      optiqueArretee = false;
    }
  }
  assert.deepEqual(verifierRapport(r, s, true), []);
  const debut = commandes.length;
  contexte.__METEO_FIXTURE.impact = null;
  optiqueArretee = true;
  await assert.rejects(preparerImageMeteo(s, 0, evaluer), /Aucun impact natif récent et cadré en huit secondes/);
  assert.equal(commandes.slice(debut).reduce((n, c) => n + c.pas, 0), 960, 'recherche sans arrivée arrêtée après exactement 960 pas');
});

test('carrosserie : gouttes présentes dans le rendu et témoin sec sans eau, à mêmes poses', () => {
  const sh = SCENARIOS_PLUIE.find(s => s.id === 'carrosserie-pluie');
  const ss = SCENARIOS_PLUIE.find(s => s.id === 'carrosserie-sec');
  const humide = rapportPluie(sh), sec = rapportPluie(ss);
  assert.deepEqual(verifierContrasteCarrosserie(humide, sec), []);
  assert.deepEqual(humide.images[0].observation.positions, sec.images[0].observation.positions);
  assert(verifierContrasteCarrosserie(humide, null).length, 'témoin obligatoire');
  for (const [nom, cote, changer] of [
    ['eau simulée mais aucune goutte dessinée', 'humide', o => { o.pluie.carrosserie.dessineesSujet = 0; }],
    ['carrosserie sèche sous pluie', 'humide', o => { o.pluie.carrosserie.humide = 0; }],
    ['témoin avec gouttes', 'sec', o => { o.pluie.carrosserie.dessineesSujet = 1; }],
    ['témoin mouillé', 'sec', o => { o.pluie.carrosserie.humide = .5; }],
    ['lentille parasite', 'humide', o => { o.visieresVisibles.j1 = true; }],
    ['autre caméra', 'sec', o => { o.camera.pos[0] += 1; }],
    ['pose différente', 'sec', o => { o.positions[0].d += .2; }],
    ['temps différent', 'sec', o => { o.temps += .1; }],
    ['durée de mouillage différente', 'sec', o => { o.pluie.carrosserie.age += .1; }]
  ]) {
    const a = structuredClone(humide), b = structuredClone(sec);
    changer((cote === 'humide' ? a : b).images[0].observation);
    assert(verifierContrasteCarrosserie(a, b).length, nom);
  }
  for (const [s, reference] of [[sh, humide], [ss, sec]]) {
    const manque = structuredClone(reference); manque.images[0].observation.pluie.carrosserie = null;
    assert(verifierRapport(manque, s, true).length, s.id + ' exige un état carrosserie');
  }
  const insuffisant = structuredClone(humide);
  insuffisant.images[0].observation.pluie.carrosserie.actives = 1;
  assert(verifierRapport(insuffisant, sh, true).length, 'une goutte isolée ne qualifie pas le mouillage demandé');
});

test('bouquetins des Cimes été/hiver : population, sol, obstacles et dessin natifs, sans ancres cinéma faune', async () => {
  const require = createRequire(import.meta.url);
  for (const nom of ['carene', 'circuit', 'route-des-cimes', 'ecologie', 'saisons', 'botanique', 'vegetation', 'bords', 'decor',
    'ambiance', 'animaux', 'obstacles', 'solides-physx', 'cinema']) require('../src/' + nom + '.js');
  const B = globalThis.BITUME, X = await chargerPhysX();
  const c = creerCircuitCatalogue(B, catalogueJeu.find(k => k.id === 'route-des-cimes'));
  const fonctions = { preparer:B.cinema.preparer, camera:B.cinema.camera, valider:B.cinema.valider, poseAnimal:B.animaux.poseAnimal, dessiner:B.animaux.dessiner };
  for (const s of SCENARIOS.filter(s => s.faune)) {
    const decor = B.decor.construire(c, { qualite:'high', saison:s.saison });
    c.obstacles = B.obstacles.creer(decor.obstacles);
    const E = B.animaux.creer(c, decor, { saison:s.saison }), poses = E.cour.slice();
    assert(E.groupes.some(g => g.cle === 'bouquetin'));
    const world = X.createWorld({ fixedStep:1/120, maxSubSteps:1, contacts:true }), solids = B.solidesPhysX.installer(world, c, decor);
    try {
      const voitures = Array.from({ length:4 }, (_, id) => ({ id, etat:{} }));
      const S = { i:catalogueJeu.findIndex(k => k.id === s.circuitId), suivie:0, locaux:[0], course:{ c, voitures, physique:{world,solids} },
        animaux:E, tRendu:0, meteo:{t:0}, prec:voitures.map(() => ({})), cour:voitures.map(() => ({})), sortie:[], vue:'cockpit' };
      const J = { session:S, CATALOGUE:catalogueJeu, scene:{decor}, reglages:{}, ecran:'course',
        rendu:{ gpu:{context:{canvas:{width:960,height:540}}}, stats:{errorEvents:[],deviceLost:false} } };
      const contexte = vm.createContext({BITUME:B, BITUME_JEU:J, __BITUME_CAPTURE:{avancer() {}}, document:{getElementById:() => null}});
      const preparer = scenario => vm.runInContext(`(${preparerEtat.toString()})(${JSON.stringify(scenario)})`, contexte);
      assert.throws(() => preparer({...s, espece:'espece-absente'}), /Population requise absente/);
      const init = preparer(s), F = contexte.__METEO_FIXTURE;
      assert.equal(S.cinema.ancres.faune, undefined, 'la préparation ne dépend plus des anciennes ancres supprimées');
      assert.equal(init.faune.ancre.espece, 'bouquetin'); assert.equal(init.faune.saison, s.saison);
      assert.deepEqual(E.cour, poses, 'aucune pose animale déplacée');
      S.camera = J.camera();
      const ctx = {vue:0, qualite:'high', camera:S.camera, hauteur:540, aspect:16/9, nuit:0, pluie:0};
      B.animaux.selectionnerVues(E, [ctx]);
      B.animaux.dessiner(E, 0, ctx, S.sortie);
      const o = vm.runInContext(`(${observerEtat.toString()})()`, contexte), a = o.faune;
      assert.equal(a.ancre.espece, 'bouquetin'); assert.equal(a.saison, s.saison);
      assert.equal(a.solVisible, true); assert.equal(a.cadreLibre, true);
      assert(Math.abs(a.animal.y - a.groundY) <= .08); assert(a.camera.pos[1] > a.cameraGroundY + .6);
      assert(a.objetsCible > 0 && a.lodCible > 0 && a.statistiques.vue.animaux > 0);
      assert(a.projection.profondeur > 0 && Math.abs(a.projection.x) < .9 && Math.abs(a.projection.y) < .8);
      const r = rapport(s, {faune:JSON.parse(JSON.stringify(a))});
      assert.deepEqual(verifierRapport(r, s, true), []);
      for (const changer of [a => {a.ancre.espece='marmotte';}, a => {a.saison='automne';}, a => {a.solVisible=false;},
        a => {a.cadreLibre=false;}, a => {a.objetsCible=0;}, a => {a.lodCible=0;}, a => {a.statistiques.vue.animaux=0;},
        a => {a.projection.x=2;}, a => {a.projection.profondeur=-1;}, a => {a.camera.pos[1]=a.cameraGroundY;},
        a => {a.animal.y+=1;}]) {
        const mauvais=structuredClone(r); changer(mauvais.images[0].observation.faune);
        assert.ok(verifierRapport(mauvais, s, true).length);
      }
      const avant = JSON.stringify(F.faune.ancre); preparer(s);
      assert.equal(JSON.stringify(contexte.__METEO_FIXTURE.faune.ancre), avant, 'ancre déterministe à population identique');
    } finally {B.solidesPhysX.liberer(solids); world.dispose();}
  }
  assert.equal(B.cinema.preparer, fonctions.preparer); assert.equal(B.cinema.camera, fonctions.camera);
  assert.equal(B.cinema.valider, fonctions.valider); assert.equal(B.animaux.poseAnimal, fonctions.poseAnimal); assert.equal(B.animaux.dessiner, fonctions.dessiner);
});

test('la CI conserve la couverture une fois, nomme les scènes migrées et construit la base exacte comme témoin', () => {
  const yaml = readFileSync(new URL('../.github/workflows/visuel-meteo.yml', import.meta.url), 'utf8');
  const cas = [...yaml.matchAll(/^\s+cas: ([a-z0-9,-]+)$/gm)].flatMap(m => m[1].split(','));
  const complements = new Set(SCENARIOS_E3.map(s => s.id)), historiques = new Set(SCENARIOS.map(s => s.id));
  assert.equal(new Set(cas).size, cas.length);
  assert.deepEqual(cas.filter(id => !complements.has(id)).sort(), [...historiques].sort());
  assert(cas.every(id => historiques.has(id) || complements.has(id)));
  for (const cas of ['pluie-grille', 'pluie-spray235', 'tunnel']) assert.ok(yaml.includes('cas: ' + cas + '\n'));
  assert.match(yaml, /cas: neige45,pause-reprise,legere/);
  assert.match(yaml, /cas: duo,sec,faune-cimes-ete,faune-cimes-hiver/);
  assert.match(yaml, /ref: \$\{\{ github.event.pull_request.base.sha \|\| 'main' \}\}/);
  assert.match(yaml, /path: temoin/);
  assert.match(yaml, /python3 temoin\/construire.py/);
  assert.match(yaml, /git -C temoin rev-parse HEAD > qualification\/TEMOIN.txt/);
  assert.match(yaml, /--avant "file:\/\/\$GITHUB_WORKSPACE\/temoin\/dist\/bitume.html"/);
  assert.doesNotMatch(yaml, /git show f41614/);
  assert.match(yaml, /git diff --exit-code -- VERSION.json SIZE.json dist\/bitume.html/);
});
