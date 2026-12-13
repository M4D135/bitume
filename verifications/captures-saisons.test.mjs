import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { CIRCUITS_SAISONS, optionsSaisons, scenariosSaisons, optionsScenarioSaisons, verifierSaisons, preparerSaisons, foretLibreSaisons, inventorierFeuillesSaisons } from '../tools/captures-saisons.mjs';

test('couverture de tous les circuits du menu et quatre saisons, plus été/hiver sur la roche alpine', () => {
  const o = optionsSaisons(['--url', 'file:///tmp/bitume.html', '--sortie', '/tmp/saisons']);
  const scenes = scenariosSaisons(o); assert.equal(scenes.length, CIRCUITS_SAISONS.length * 4 + 2);
  for (let i = 0; i < CIRCUITS_SAISONS.length; i++) assert.deepEqual(scenes.filter(s => s.circuit === i && !s.alpin).map(s => s.saison), ['printemps', 'ete', 'automne', 'hiver']);
  assert.deepEqual(scenes.filter(s => s.alpin).map(s => [s.id, s.saison]), [['route-des-cimes', 'ete'], ['route-des-cimes', 'hiver']]);
  assert(scenes.every(s => Number.isFinite(s.depart)));
  for (const s of scenes) {
    const p = optionsScenarioSaisons(s, o, '/tmp/' + s.nom);
    assert.equal(p.images, 2); assert.equal(p.referenceJeu.circuit, s.circuit); assert.equal(p.referenceJeu.saison, s.saison);
    assert.equal(p.referenceJeu.meteo, 'sec'); assert.equal(p.referenceJeu.moment, 'jour');
  }
});
test('job ciblé par circuit/palier et options ambiguës refusées', () => {
  const a = ['--url', 'file:///tmp/bitume.html', '--sortie', '/tmp/saisons'];
  const o = optionsSaisons([...a, '--circuits', '8', '--saisons', 'ete,hiver', '--qualite', 'low', '--alpin', 'non']);
  assert.equal(scenariosSaisons(o).length, 2);
  for (const extra of [['--circuits', '8,8'], ['--circuits', '11'], ['--saisons', 'hiver,foo'], ['--alpin', 'peut-etre'], ['--qualite', 'fake']]) assert.throws(() => optionsSaisons([...a, ...extra]));
});
test('le vérificateur refuse une caméra remplacée, les couronnes hivernales et une preuve absente', () => {
  const s = { id: 'route-des-cimes', saison: 'hiver' }, camera = { pos: [1, 2, 3], yaw: .3, pitch: .1, fov: 54 };
  const observation = { saison: s.saison, circuit: s.id, vue: 'poursuite', camera, cameraPrescrite: structuredClone(camera),
    gpuErreur: null, gpuPerdu: false, obstruction: false, foretLibre: true, caducs: 2, branchesNues: 2, couronnesCaduques: 0, sourcesFeuilles: 0,
    feuilles: { eligibles: 0, sources: 0, appariees: 0, manquantes: 0, horsCaducEligible: 0, doublons: 0, invalides: 0 } };
  const r = { build: { sha256: 'a'.repeat(64) }, source: { commit: 'b'.repeat(40) },
    environnement: { webgpu: true, physx: { ready: true } },
    initialisation: { modeleReel: true, controleForet: 'enveloppes-troncs-9-rayons', arbre: { essence: 'feuillu' } }, images: [{ observation }, { observation }] };
  assert.deepEqual(verifierSaisons(r, s), []);
  const faux = structuredClone(r); faux.images[0].observation.camera.pos[0] += 2; assert(verifierSaisons(faux, s).some(e => /Caméra/.test(e)));
  const feuilles = structuredClone(r); feuilles.images[0].observation.couronnesCaduques = 1; assert(verifierSaisons(feuilles, s).some(e => /hivernaux/.test(e)));
  const masque = structuredClone(r); masque.images[0].observation.foretLibre = false; assert(verifierSaisons(masque, s).some(e => /houppier/.test(e)));
  const persistant = structuredClone(r); persistant.initialisation.arbre.essence = 'conifere'; assert(verifierSaisons(persistant, s).some(e => /caduc/.test(e)));
  assert(verifierSaisons({ images: [] }, s).length >= 3);
});

const optionsEnrichies = (qualite, saison) => ({ qualite, saison, organique: true, neigeVolume: true,
  decorProgressif: true, horizon: qualite === 'low' ? 'couloir' : 'complet', decorCinema: qualite === 'low',
  vegetation: qualite !== 'low', vegetationQualite: qualite === 'low' ? 'off' : 'high', matieres: true,
  solsProceduraux: true, pierresProcedurales: true });

test('automne du vrai circuit mixte : chaque source appartient à un caduc du climat éligible', async () => {
  const { B, CATALOGUE_SAISONS, creerCircuitSaisons } = await import('../tools/qualification/saisons-circuits.mjs');
  const require = createRequire(import.meta.url);
  for (const n of ['bosquets', 'forets', 'vegetation']) require('../src/' + n + '.js');
  const c = creerCircuitSaisons(CATALOGUE_SAISONS.find(k => k.id === 'forets-du-pacifique'));
  const d = B.decor.construire(c, optionsEnrichies('high', 'automne'));
  const troncs = d.lotsHerbier.flatMap(l => l.objets).filter(o => o.collision === 'tronc' && o.essenceArbre);
  const caducs = troncs.filter(o => o.essenceArbre === 'feuillu');
  const f = inventorierFeuillesSaisons(d, troncs);
  assert(f.eligibles > 100 && f.eligibles < caducs.length, 'des caducs éligibles et non éligibles coexistent réellement');
  assert(f.profils.foret.eligibles > 0);
  assert(f.profils.pacifique.caducs > 0); assert.equal(f.profils.pacifique.eligibles, 0);
  assert.equal(f.appariees, f.eligibles); assert.equal(f.sources, f.eligibles);
  const s = { id: 'forets-du-pacifique', saison: 'automne' }, camera = { pos: [1, 2, 3], yaw: .3, pitch: .1, fov: 54 };
  const verifier = sourcesFeuilles => {
    const feuilles = inventorierFeuillesSaisons({ saisonA: d.saisonA, sourcesFeuilles }, troncs);
    const observation = { saison: s.saison, circuit: s.id, vue: 'poursuite', camera, cameraPrescrite: camera,
      gpuPerdu: false, obstruction: false, caducs: caducs.length, sourcesFeuilles: sourcesFeuilles.length, feuilles };
    return verifierSaisons({ build: { sha256: 'a'.repeat(64) }, source: { commit: 'b'.repeat(40) },
      environnement: { webgpu: true, physx: { ready: true } }, initialisation: { modeleReel: true },
      images: [{ observation }, { observation }] }, s);
  };
  assert.deepEqual(verifier(d.sourcesFeuilles), []);
  const refuse = sources => assert(verifier(sources).some(e => /feuilles caduques éligibles/.test(e)));
  refuse([]); // Le profil, indépendant des sources, exige toujours l'activité automnale.
  refuse(d.sourcesFeuilles.slice(1));
  refuse([...d.sourcesFeuilles, d.sourcesFeuilles[0]]); // Dépassement et doublon.
  const persistant = troncs.find(o => o.essenceArbre !== 'feuillu'); assert(persistant);
  const nonEligible = caducs.find(o => !d.saisonA(o.p[0], o.p[2]).feuilles); assert(nonEligible);
  for (const interdit of [persistant, nonEligible]) refuse([
    { ...d.sourcesFeuilles[0], x: interdit.p[0], z: interdit.p[2] }, ...d.sourcesFeuilles.slice(1)]);
  refuse([{ ...d.sourcesFeuilles[0], y: NaN }, ...d.sourcesFeuilles.slice(1)]);
  console.log(JSON.stringify({ circuit: c.id, saison: 'automne', caducs: caducs.length, feuilles: f }));
});

for (const [id, qualite] of [['forets-du-pacifique', 'high'], ['route-des-cimes', 'low']])
  test(id + ' enrichi : caméra monde commune, vrai sol hivernal et nouvelle scène PhysX à chaque saison', async () => {
    const { B, CATALOGUE_SAISONS, creerCircuitSaisons } = await import('../tools/qualification/saisons-circuits.mjs');
    const { chargerPhysX } = await import('./helpers/physx-runtime.mjs');
    const require = createRequire(import.meta.url);
    for (const n of ['cinema', 'obstacles', 'solides-physx', 'bosquets', 'forets', 'vegetation']) require('../src/' + n + '.js');
    const X = await chargerPhysX(), sauvegarde = { BITUME_JEU: globalThis.BITUME_JEU, __SAISONS_CAPTURE: globalThis.__SAISONS_CAPTURE };
    const index = CATALOGUE_SAISONS.findIndex(k => k.id === id), c = creerCircuitSaisons(CATALOGUE_SAISONS[index]);
    const scenario = CIRCUITS_SAISONS.find(k => k.id === id);
    let ancrage;
    try {
      for (const saison of ['printemps', 'hiver']) {
        const d = B.decor.construire(c, optionsEnrichies(qualite, saison));
        c.obstacles = B.obstacles.creer(d.obstacles);
        const world = X.createWorld({ fixedStep: 1 / 120, maxSubSteps: 1, contacts: true });
        let montage;
        try {
          montage = B.solidesPhysX.installer(world, c, d);
          globalThis.BITUME_JEU = { CATALOGUE: CATALOGUE_SAISONS, reglages: {}, scene: { decor: d },
            session: { reference: true, course: { c, physique: { world } } } };
          const s = { ...scenario, saison, alpin: false };
          const r = preparerSaisons(s, ancrage);
          if (!ancrage) ancrage = { id, alpin: false, saison, camera: r.camera, cible: r.cible, arbre: r.arbre };
          else {
            assert.deepEqual(r.camera, ancrage.camera, 'égalité stricte de la pose monde malgré la neige');
            assert.deepEqual(r.cible, ancrage.cible);
            assert.equal(r.saisonAncrage, 'printemps');
            assert.equal(r.arbre.p[0], ancrage.arbre.p[0]); assert.equal(r.arbre.p[2], ancrage.arbre.p[2]);
            assert.notEqual(r.deplacementVerticalArbre, 0, 'le sol et le pied hivernaux ne sont pas figés artificiellement');
            assert.notDeepEqual(preparerSaisons(s).camera, ancrage.camera, 'le recalcul ancien changeait réellement la caméra');
            const sousTerre = { ...ancrage, camera: { ...ancrage.camera, pos: [...ancrage.camera.pos] } };
            sousTerre.camera.pos[1] = d.sol(sousTerre.camera.pos[0], sousTerre.camera.pos[2]) - 1;
            assert.throws(() => preparerSaisons(s, sousTerre), /masqu/);
            console.log(JSON.stringify({ circuit: id, qualite, saison, saisonAncrage: r.saisonAncrage,
              deplacementVerticalArbre: r.deplacementVerticalArbre, camera: r.camera }));
          }
          if (id === 'route-des-cimes') {
            assert.equal(r.controleForet, 'enveloppes-troncs-9-rayons');
            preparerSaisons(s, ancrage);
            assert.equal(globalThis.__SAISONS_CAPTURE.verifierForet(r.camera.pos), true);
          }
        } finally { if (montage) B.solidesPhysX.liberer(montage); world.dispose(); }
      }
    } finally {
      X.dispose();
      for (const [cle, valeur] of Object.entries(sauvegarde)) {
        if (valeur === undefined) delete globalThis[cle]; else globalThis[cle] = valeur;
      }
    }
  });

test('Cimes : le cadrage réel masqué est refusé, un caduc dégagé reste identique aux quatre saisons', async () => {
  const { B, CATALOGUE_SAISONS, creerCircuitSaisons } = await import('../tools/qualification/saisons-circuits.mjs');
  const { chargerPhysX } = await import('./helpers/physx-runtime.mjs');
  const require = createRequire(import.meta.url);
  for (const n of ['cinema', 'obstacles', 'solides-physx']) require('../src/' + n + '.js');
  const X = await chargerPhysX(), sauvegarde = { BITUME_JEU: globalThis.BITUME_JEU, __SAISONS_CAPTURE: globalThis.__SAISONS_CAPTURE };
  try {
    for (const qualite of ['low', 'high']) {
      const index = CATALOGUE_SAISONS.findIndex(k => k.id === 'route-des-cimes');
      const c = creerCircuitSaisons(CATALOGUE_SAISONS[index]);
      const ete = B.decor.construire(c, { qualite, vegetation: false, saison: 'ete' });
      // Les 2 600 candidats par défaut sont ceux du jeu capturé, pas une petite forêt de test.
      const arbres = ete.lotsHerbier.flatMap(l => l.objets).filter(o => o.collision === 'tronc' && o.essenceArbre);
      assert(arbres.length > 700, 'vraie densité de la scène capturée');
      // Position observée dans la CI initiale 259ed2b : un persistant emplit le premier plan.
      const ancienSujet = arbres.find(o => Math.hypot(o.p[0] - 776.900039443718, o.p[2] + 722.773084355104) < 1e-7);
      assert(ancienSujet); assert.equal(ancienSujet.essenceArbre, 'feuillu');
      assert.equal(foretLibreSaisons(arbres, ancienSujet, [776.7222220526468, 33.62042304493631, -756.9826756831799]), false);
      c.obstacles = B.obstacles.creer(ete.obstacles);
      const world = X.createWorld({ fixedStep: 1 / 120, maxSubSteps: 1, contacts: true });
      let montage;
      try {
        montage = B.solidesPhysX.installer(world, c, ete);
        let reference;
        for (const saison of B.saisons.IDS) {
          const d = saison === 'ete' ? ete : B.decor.construire(c, { qualite, vegetation: false, saison });
          globalThis.BITUME_JEU = { CATALOGUE: CATALOGUE_SAISONS, reglages: {}, scene: { decor: d },
            session: { reference: true, course: { c, physique: { world } } } };
          const r = preparerSaisons({ id: 'route-des-cimes', circuit: index, saison, depart: 1400, alpin: false });
          assert.equal(r.arbre.essence, 'feuillu');
          assert.equal(r.controleForet, 'enveloppes-troncs-9-rayons');
          assert.equal(globalThis.__SAISONS_CAPTURE.verifierForet(r.camera.pos), true, 'neuf visées PhysX réelles et enveloppes libres');
          const sujet = arbres.find(o => o.p.every((v, k) => v === r.arbre.p[k]));
          assert(sujet);
          assert.equal(foretLibreSaisons(arbres, sujet, r.camera.pos, () => false), false, 'une obstruction physique ne peut être ignorée');
          const h = sujet.s[1] / .84, sol = sujet.p[1] - sujet.s[1] / 2;
          assert(Math.abs(r.cible[1] - sol - h * .6) < 1e-9, 'silhouette centrée plutôt que cime');
          const empreinte = JSON.stringify({ camera: r.camera, cible: r.cible, arbre: r.arbre });
          if (reference) assert.equal(empreinte, reference, 'caméra strictement identique entre les quatre saisons');
          else reference = empreinte;
        }
        const alpin = preparerSaisons({ id: 'route-des-cimes', circuit: index, saison: 'hiver', depart: 4750, alpin: true });
        assert.equal(alpin.controleForet, null); assert.equal(alpin.arbre, null, 'fallback alpin préservé');
      } finally { if (montage) B.solidesPhysX.liberer(montage); world.dispose(); }
    }
  } finally {
    X.dispose();
    for (const [cle, valeur] of Object.entries(sauvegarde)) {
      if (valeur === undefined) delete globalThis[cle]; else globalThis[cle] = valeur;
    }
  }
});
