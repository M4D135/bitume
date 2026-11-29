// Fixtures synthétiques : vérification des gardes, aucune preuve visuelle Mac produite ici.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { deflateSync } from 'node:zlib';
import { DEPARTS_CIEL_CIBLES, TOLERANCE_DEPART_CIEL_METRES, recevoirCielCible } from './ciel-cible-macos.mjs';
import { preuvePixels, scenariosCiel } from './ciel-captures.mjs';
import { DUREE_CIEL_MOUVEMENT, PREPARATION_CIEL_MOUVEMENT, SCENES_CIEL_MOUVEMENT, verifierMouvementCiel,
  memoriserHorlogeNativeCiel, horlogeNativeCielIntacte, preparerCanvasCiel, optionsCielMouvement } from './ciel-mouvement-macos.mjs';

test('le film garde la définition historique par défaut et accepte celle du Mac de référence', () => {
  const options = ['--avant', 'a', '--apres', 'b', '--avant-commit', 'a'.repeat(40),
    '--avant-sha256', 'a'.repeat(64), '--apres-sha256', 'b'.repeat(64), '--sortie', 'films', '--scene', 'ovale'];
  assert.deepEqual(optionsCielMouvement(options).taille, [1280, 720]);
  assert.deepEqual(optionsCielMouvement([...options, '--taille', '1390,1295']).taille, [1390, 1295]);
  assert.throws(() => optionsCielMouvement([...options, '--taille', '1390']), /taille/);
});

const contexte = {};
vm.runInNewContext(readFileSync(new URL('../../src/graphismes.js', import.meta.url), 'utf8'), contexte);
const G = contexte.BITUME.graphismes;
const profil = JSON.parse(JSON.stringify(G.melange('high', 1, { decor: 'high', capacites: G.capacites({ msaa: 4, shadowMapScale: 2 }, true, 1) })));
const clone = x => structuredClone(x), shaAvant = 'a'.repeat(64), shaApres = 'b'.repeat(64), shaVideo = 'c'.repeat(64);
const detection = () => ({ observateur: { installe: true, actif: false, apparitions: 1, clics: 1, origines: ['observateur'], arret: 'titre' },
  cache: { statut: 'interrompu', motif: 'annule' }, erreurCache: null, panneau: { visible: false } });
const env = () => ({ backend: 'webgpu', webgpu: true, logiciel: false, gpu: 'apple', navigateur: 'Chrome-test' });
function observation({ circuit = 'route-des-cimes', depart = 2930, moment = 'jour', vue = 'poursuite', t = 6, taille = [32, 32] } = {}) {
  return { ecran: 'course', visibilitePage: 'visible', circuit, vue, profil: 'high', profilComplet: clone(profil), gpuModeste: true,
    vehicule: 'monoplace', champDemande: 60, horloge: t, tempsRendu: t - 1/120, tempsReelMs: 0,
    camera: { pos: [1, 2, 3], yaw: .2, pitch: -.1, roll: 0, fov: 60 }, joueur: { s: depart, d: 0, v: 30 },
    tailleToile: taille.slice(), rectangleToile: [0, 0, ...taille], secondaires: [],
    reference: { depart, moment, graine: 31, qualite: 'high' },
    atmosphere: { phase: moment, night: moment === 'nuit' ? 1 : 0 }, rendu: { deviceLost: null, erreurs: [], triangles: 100 } };
}
function png(couleur = 80) {
  const crc = b => { let c = 0xffffffff; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; };
  const bloc = (type, b) => { const t = Buffer.from(type), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(b.length); c.writeUInt32BE(crc(Buffer.concat([t, b]))); return Buffer.concat([n, t, b, c]); };
  const h = Buffer.alloc(13); h.writeUInt32BE(32, 0); h.writeUInt32BE(32, 4); h[8] = 8; h[9] = 2;
  const b = Buffer.alloc(32 * (32*3 + 1), couleur); for (let y = 0; y < 32; y++) b[y * 97] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', h), bloc('IDAT', deflateSync(b)), bloc('IEND', Buffer.alloc(0))]);
}
function fixtureFixe() {
  const sortie = mkdtempSync(path.join(tmpdir(), 'bitume-ciel-test-'));
  const o = { campagne: 'principale', circuit: 5, depart: 2930, taille: [32, 32], sortie, sha256Avant: shaAvant, sha256Apres: shaApres };
  const r = { campagne: 'principale', circuit: 5, erreurs: [], horloge: 'rAF commandé ; aucune mesure FPS',
    avant: { sha256: shaAvant, detection: detection(), environnement: env() },
    apres: { sha256: shaApres, detection: detection(), environnement: env() }, images: [], comparaison: [] };
  const bytes = png(), pixels = preuvePixels(bytes);
  for (const s of scenariosCiel(o)) {
    r.comparaison.push({ scenario: s.nom, comparable: true, ecarts: [] });
    for (const variante of ['avant', 'apres']) {
      const im = { scenario: s.nom, variante, fichier: `${variante}-${s.nom}.png`, fichierToile: `${variante}-${s.nom}-toile.png`,
        observation: observation({ moment: s.reference.moment, vue: s.reference.vue }), pixels: clone(pixels), pixelsToile: clone(pixels) };
      for (const f of [im.fichier, im.fichierToile]) writeFileSync(path.join(sortie, f), bytes);
      r.images.push(im);
    }
  }
  return { r, o, fermer: () => rmSync(sortie, { recursive: true, force: true }) };
}
function fixtureFilm(scene = 'ovale') {
  const spec = SCENES_CIEL_MOUVEMENT[scene], taille = [1280, 720];
  const o = { scene, spec, taille, sha256Avant: shaAvant, sha256Apres: shaApres };
  const r = { variantes: {} };
  for (const v of ['avant', 'apres']) {
    const initiale = observation({ circuit: 'ovale-des-forges', depart: 620, moment: spec.moment, vue: spec.vue, t: spec.heureInitiale, taille });
    const a = clone(initiale); a.horloge += 8; a.tempsRendu += 8; a.joueur.s += 200;
    const finPreparation = clone(a); finPreparation.tempsReelMs = 8000;
    const b = clone(a); b.horloge += 12; b.tempsRendu += 12; b.joueur.s += 300; b.tempsReelMs = 12000;
    const livraison = { tempsReelMs: 1050, timecodeMs: 0, octets: 1000 };
    r.variantes[v] = { sha256: v === 'avant' ? shaAvant : shaApres, erreurs: [], detection: detection(), environnement: env(),
      referenceInitiale: { reference: clone(a.reference), heureInitiale: spec.heureInitiale },
      stabilisation: { dureeDemandee: 8, dureeReelleMs: 8000, attentePremiereObservationMs: 1000, limiteAttentePremiereObservationMs: 30000,
        horlogeNative: true, visibilite: [], observations: [initiale, finPreparation] },
      film: { methode: 'HTMLCanvasElement.captureStream + MediaRecorder', horlogeNative: true, dureeDemandee: 12, dureeReelleMs: 12000,
        mime: 'video/webm;codecs=vp8', encodagesDisponibles: ['video/webm;codecs=vp8', 'video/webm;codecs=vp9'],
        debitDemande: 20000000, echantillonnageDemande: 30, visibilite: [], observations: [a, b], erreurs: [],
        encodeur: { appelStartReelMs: 1, evenementStartReelMs: 5, premiereLivraisonBloc: clone(livraison), livraisonsBlocs: [clone(livraison)] } },
      video: { sha256: shaVideo, octets: 1000 }, receptionVideo: { recevable: true, sha256: shaVideo, octets: 1000,
        pixelsToutesImages: { imagesDecodees: 360, imagesNoires: 0, regionsDistinctes: 360 }, echantillonnageFichier: { intervalleMaxMs: 34 } } };
  }
  return { r, o };
}

test('périmètre borné à 36 paires et deux scènes natives de 12 s, Cimes 2930 et Ovale arceau 620', () => {
  assert.equal(DEPARTS_CIEL_CIBLES[5], 2930);
  assert.equal(DEPARTS_CIEL_CIBLES.reduce((n, depart, circuit) => n + scenariosCiel({ campagne: 'principale', depart, circuit }).length, 0), 36);
  assert.deepEqual(Object.keys(SCENES_CIEL_MOUVEMENT), ['ovale', 'cycle']);
  assert.equal(DUREE_CIEL_MOUVEMENT, 12);
  assert.equal(PREPARATION_CIEL_MOUVEMENT, 8);
  assert.equal(SCENES_CIEL_MOUVEMENT.ovale.vue, 'arceau'); assert.equal(SCENES_CIEL_MOUVEMENT.ovale.depart, 620);
  assert.equal(SCENES_CIEL_MOUVEMENT.cycle.heureInitiale, 123);
});

test('quatre paires fixes complètes, seize PNG liés et vrais réglages sont recevables', () => {
  const f = fixtureFixe(); try { const r = recevoirCielCible(f.r, f.o); assert.equal(r.recevable, true, r.erreurs.join('; ')); assert.equal(r.fichiers.length, 16); } finally { f.fermer(); }
});

test('deux côtés identiquement faux ne passent pas pose, moment rendu, visibilité ou ombres', () => {
  for (const changer of [
    x => { x.reference.depart = x.joueur.s = 3720; },
    x => { x.reference.moment = 'cycle'; }, x => { x.atmosphere.phase = 'nuit'; x.atmosphere.night = 1; },
    x => { x.visibilitePage = 'hidden'; }, x => { x.profilComplet.effets.ombres = false; },
    x => { x.profilComplet = {}; }, x => { x.rendu.deviceLost = 'perdu'; },
  ]) {
    const f = fixtureFixe(); try { for (const im of f.r.images) changer(im.observation); assert.equal(recevoirCielCible(f.r, f.o).recevable, false); } finally { f.fermer(); }
  }
});

test('PNG noir, empreinte changée, nom réemployé ou faux passage de détection sont rejetés', () => {
  for (const changer of [
    f => { writeFileSync(path.join(f.o.sortie, f.r.images[0].fichier), png(0)); },
    f => { f.r.images[0].pixels.empreinte = 'fausse'; },
    f => { f.r.images[1].fichier = f.r.images[0].fichier; },
    f => { f.r.avant.detection.observateur.clics = 0; },
    f => { f.r.apres.environnement.gpu = 'autre'; },
  ]) {
    const f = fixtureFixe(); try { changer(f); assert.equal(recevoirCielCible(f.r, f.o).recevable, false); } finally { f.fermer(); }
  }
});

test('film recevable garde explicitement le verdict visuel ouvert et les images non synchronisées', () => {
  const f = fixtureFilm(), r = verifierMouvementCiel(f.r, f.o);
  assert.equal(r.recevable, true, r.erreurs.join('; ')); assert.equal(r.imagesSynchronisees, false); assert.match(r.inspectionVisuelle, /effectuer/);
});

test('film sans progression, masqué, profil modifié, réception dissociée ou trop pauvre est rejeté', () => {
  for (const changer of [
    d => { d.film.horlogeNative = false; }, d => { d.film.visibilite.push({ t: 100, etat: 'hidden' }); },
    d => { d.film.observations[1].profilComplet.rendu.msaa = 4; },
    d => { d.film.observations[1].joueur.s = d.film.observations[0].joueur.s; },
    d => { d.receptionVideo.sha256 = 'd'.repeat(64); },
    d => { d.receptionVideo.pixelsToutesImages.imagesDecodees = 2; },
    d => { d.receptionVideo.echantillonnageFichier.intervalleMaxMs = 12000; },
    d => { d.stabilisation.dureeReelleMs = 0; },
    d => { delete d.stabilisation.attentePremiereObservationMs; },
    d => { d.stabilisation.visibilite.push({ t: 4000, etat: 'hidden' }); },
    d => { d.stabilisation.observations[0].profilComplet.rendu.msaa = 4; },
    d => { d.film.echantillonnageDemande = 60; },
    d => { d.film.mime = 'video/webm;codecs=vp9'; },
    d => { delete d.film.encodeur.premiereLivraisonBloc; },
    d => { d.film.encodeur.premiereLivraisonBloc.tempsReelMs = 13000; },
  ]) {
    const f = fixtureFilm(); changer(f.r.variantes.apres); assert.equal(verifierMouvementCiel(f.r, f.o).recevable, false);
  }
});

test('le cycle doit réellement traverser 134 s pendant les douze secondes natives', () => {
  const f = fixtureFilm('cycle'); assert.equal(verifierMouvementCiel(f.r, f.o).recevable, true);
  f.r.variantes.apres.film.observations[1].horloge = 133;
  assert.equal(verifierMouvementCiel(f.r, f.o).recevable, false);
});

test('la sonde d’horloge mémorise sans remplacement et détecte un rAF substitué', () => {
  const raf = () => 0, c = vm.createContext({ requestAnimationFrame: raf, cancelAnimationFrame() {}, setTimeout() {}, performance: { now() { return 1; } }, Date });
  vm.runInContext('(' + memoriserHorlogeNativeCiel.toString() + ')()', c);
  assert.equal(c.requestAnimationFrame, raf); assert.equal(c.__CIEL_HORLOGE_NATIVE.raf, raf);
  assert.equal(vm.runInContext('(' + horlogeNativeCielIntacte.toString() + ')()', c), false);
  c.__CIEL_HORLOGE_NATIVE.native = true; // Simulacre explicite de fonctions natives pour le contrôle d’identité.
  assert.equal(vm.runInContext('(' + horlogeNativeCielIntacte.toString() + ')()', c), true);
  c.requestAnimationFrame = () => 1;
  assert.equal(vm.runInContext('(' + horlogeNativeCielIntacte.toString() + ')()', c), false);
});

test('la préparation attend un état rendu valide puis observe huit secondes complètes', async () => {
  let maintenant = 0, prochainId = 0, appels = 0;
  const images = new Map(), minuteries = new Map(), ecoutes = new Set();
  const S = {}, J = { session: S, ecran: 'course', rendu: { stats: { triangles: 100 } } };
  const raf = fn => { const id = ++prochainId; images.set(id, fn); return id; };
  const c = vm.createContext({ BITUME_JEU: J,
    performance: { now: () => maintenant }, Date: { now: () => 1700000000000 + maintenant },
    requestAnimationFrame: raf, cancelAnimationFrame: id => images.delete(id),
    setTimeout: (fn, delai) => { const id = ++prochainId; minuteries.set(id, { fn, fin: maintenant + delai }); return id; },
    clearTimeout: id => minuteries.delete(id),
    document: { visibilityState: 'visible', addEventListener: (nom, fn) => ecoutes.add(fn), removeEventListener: (nom, fn) => ecoutes.delete(fn) } });
  const avancerRaf = ms => {
    maintenant += ms;
    for (const [id, x] of [...minuteries]) if (x.fin <= maintenant) { minuteries.delete(id); x.fn(); }
    const liste = [...images.values()]; images.clear(); for (const fn of liste) fn(maintenant);
  };
  const observer = () => {
    appels++;
    assert.ok(S.camera && Number.isFinite(S.camera.yaw) && Number.isFinite(S.tRendu), 'observation prématurée');
    return { horloge: maintenant / 1000, profilComplet: clone(profil), gpuModeste: true };
  };
  const preparer = vm.runInContext('(' + preparerCanvasCiel.toString() + ')', c);
  const promesse = preparer(8, observer, () => true);
  assert.equal(appels, 0);
  avancerRaf(1000); await Promise.resolve();
  assert.equal(appels, 0, 'premier rAF sans caméra : attendre');
  S.camera = { pos: [1, 2, 3], yaw: NaN, pitch: 0, fov: 60 }; S.tRendu = 2; S.vue = 'arceau';
  avancerRaf(1000); await Promise.resolve();
  assert.equal(appels, 0, 'caméra encore non finie : attendre');
  S.camera.yaw = 0;
  avancerRaf(1000); await Promise.resolve();
  assert.equal(appels, 1, 'première observation après le rendu valide');
  for (let i = 0; i < 8; i++) { avancerRaf(1000); await Promise.resolve(); }
  const r = await promesse;
  assert.equal(r.attentePremiereObservationMs, 3000);
  assert.equal(r.dureeReelleMs, 8000);
  assert.equal(r.observations[0].tempsReelMs, 0);
  assert.equal(r.observations.at(-1).tempsReelMs, 8000);
  assert.equal(c.requestAnimationFrame, raf);
  assert.equal(images.size, 0); assert.equal(minuteries.size, 0); assert.equal(ecoutes.size, 0);
});

test('la pose demandée tolère un millimètre de reprojection mais garde les deux variantes égales', () => {
  assert.equal(TOLERANCE_DEPART_CIEL_METRES, 0.001);
  const memeEcart = fixtureFixe();
  try {
    for (const im of memeEcart.r.images) im.observation.joueur.s += 0.0005;
    const r = recevoirCielCible(memeEcart.r, memeEcart.o);
    assert.equal(r.recevable, true, r.erreurs.join('; '));
    assert.equal(r.ecartsDepart.length, 8);
    assert.ok(r.ecartsDepart.every(x => Math.abs(x.ecartMetres - 0.0005) < 1e-9));
  } finally { memeEcart.fermer(); }
  for (const changer of [
    im => { im.observation.joueur.s += 0.002; },
    im => { if (im.variante === 'apres') im.observation.joueur.s += 0.0005; },
    im => { im.observation.reference.depart += 0.0005; },
  ]) {
    const f = fixtureFixe();
    try {
      for (const im of f.r.images) changer(im);
      assert.equal(recevoirCielCible(f.r, f.o).recevable, false);
    } finally { f.fermer(); }
  }
});
