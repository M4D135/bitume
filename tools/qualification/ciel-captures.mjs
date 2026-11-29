#!/usr/bin/env node
// C1 : vraies images des deux HTML, au même endroit, à la même heure et avec la même caméra du jeu.
// Chrome en fenêtre ; Xvfb + Mesa pour la CI, Chrome/Metal sur le Mac de qualification.
// L'horloge commandée assure la comparaison, mais NE MESURE PAS les performances.
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { horlogeCapture, attendreDemarrage } from '../controle-visuel.mjs';
import { argumentsWebGPU, environnementWebGPU } from '../diagnostic-webgpu.mjs';
import { decoderPng, mesurerImage } from '../visuel-images.mjs';
import { argumentsPresentationWebGPU } from './webgpu-presentation.mjs';
import { installerPassageDetectionBanc, releverDetectionBanc } from './banc-detection.mjs';

// Choisis sur les vrais tracés et les vraies caméras (champ cockpit réglé à 60°, vitesse 30 m/s).
// Ce choix géométrique ne prétend pas que le relief ou les arbres laissent l'astre dégagé : lire les PNG.
export const POSITIONS_CIEL = Object.freeze([
  { id: 'forets-du-pacifique', positions: [2150, 4210, 1300] },
  { id: 'marseille', positions: [5100, 3360, 2880] },
  { id: 'karst-et-lagon', positions: [5429, 6659, 4919] },
  { id: 'sierra', positions: [3190, 4030, 4490] },
  { id: 'nord-atlantique', positions: [9730, 5800, 9420] },
  { id: 'route-des-cimes', positions: [3720, 690, 1050] },
  { id: 'larche', positions: [17820, 28780, 19360] },
  { id: 'baikal', positions: [4760, 5070] },
  { id: 'ovale-des-forges', positions: [620, 660] },
]);

export function optionsCiel(args) {
  const valeurs = {};
  const connus = new Set(['avant', 'apres', 'avant-commit', 'sortie', 'circuit', 'depart', 'taille', 'chrome', 'pilote', 'presentation', 'configuration', 'campagne', 'attendre', 'vehicule']);
  for (let i = 0; i < args.length; i += 2) {
    const cle = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !connus.has(cle) || valeurs[cle] !== undefined || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Option inconnue ou incomplète : ' + args[i]);
    valeurs[cle] = args[i + 1];
  }
  for (const cle of ['avant', 'apres', 'avant-commit', 'sortie', 'circuit']) if (!valeurs[cle]) throw new Error('--' + cle + ' requis');
  const circuit = Number(valeurs.circuit), taille = (valeurs.taille || '960,540').split(',').map(Number);
  if (!Number.isInteger(circuit) || !POSITIONS_CIEL[circuit]) throw new Error('Circuit 0 à 8 attendu');
  if (taille.length !== 2 || taille.some(v => !Number.isInteger(v) || v < 320 || v > 4096)) throw new Error('Taille largeur,hauteur invalide');
  if (!/^[a-f0-9]{40}$/.test(valeurs['avant-commit'])) throw new Error('SHA complet du build avant requis');
  const configuration = valeurs.configuration || null;
  if (configuration && (valeurs.pilote || valeurs.presentation)) throw new Error('--configuration remplace --pilote et --presentation');
  if (configuration) argumentsPresentationWebGPU(configuration);
  const pilote = valeurs.pilote || (configuration?.startsWith('vulkan-mesa') ? 'vulkan-mesa' : configuration?.startsWith('swiftshader') ? 'swiftshader' : 'native');
  const campagne = valeurs.campagne || 'principale';
  const vehicule = valeurs.vehicule || 'monoplace';
  if (!['monoplace', '205'].includes(vehicule)) throw new Error('Véhicule monoplace ou 205 attendu');
  argumentsWebGPU(pilote);
  if (!['principale', 'complementaire', 'route', 'pilote'].includes(campagne)) throw new Error('Campagne principale, complementaire, route ou pilote attendue');
  const presentation = valeurs.presentation || (configuration?.endsWith('-blit') ? 'blit' : 'standard');
  if (!['standard', 'blit'].includes(presentation)) throw new Error('Présentation standard ou blit attendue');
  const depart = valeurs.depart === undefined ? null : Number(valeurs.depart), attendre = Number(valeurs.attendre || 180000);
  if (depart !== null && (!Number.isFinite(depart) || depart < 0)) throw new Error('Départ invalide');
  if (!Number.isFinite(attendre) || attendre < 1000 || attendre > 300000) throw new Error('Délai invalide');
  return { avant: path.resolve(valeurs.avant), apres: path.resolve(valeurs.apres), avantCommit: valeurs['avant-commit'],
    sortie: path.resolve(valeurs.sortie), circuit, depart, taille, pilote, presentation, configuration, campagne, attendre, vehicule,
    chrome: valeurs.chrome || process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome') };
}

export function scenariosCiel(o) {
  if (o.campagne === 'route') {
    const scenarios = [];
    for (const moment of ['jour', 'nuit']) for (const etape of ['depart', 'relais-0', 'relais-6'])
      for (const vue of ['poursuite', 'cockpit']) scenarios.push({ nom: `route-${moment}-${etape}-${vue}`, route: { moment, etape, vue } });
    return scenarios;
  }
  const positions = o.depart === null ? POSITIONS_CIEL[o.circuit].positions.slice(0, 2) : [o.depart];
  const commun = { circuit: o.circuit, graine: 31, vitesse: 30, difficulte: 1, tours: 30, pilote: true,
    qualite: 'high', meteo: 'sec', saison: 'ete', retro: 'oui', decor: 'enrichi', moment: 'jour' };
  const scenarios = [];
  if (o.campagne === 'principale' || o.campagne === 'pilote') {
    for (const [i, depart] of positions.entries()) for (const vue of ['poursuite', 'cockpit'])
      scenarios.push({ nom: `jour-${vue}-p${i + 1}`, reference: { ...commun, depart, vue } });
    for (const vue of ['poursuite', 'cockpit']) scenarios.push({ nom: 'nuit-' + vue, reference: { ...commun, depart: positions[0], vue, moment: 'nuit' } });
  }
  if (o.campagne === 'complementaire') {
    const depart = positions[0];
    for (const qualite of ['low', 'medium', 'auto']) scenarios.push({ nom: 'qualite-' + qualite, reference: { ...commun, depart, vue: 'poursuite', qualite } });
    for (const vue of ['arceau', 'nez', 'aileron-avant', 'tele']) scenarios.push({ nom: 'vue-' + vue, reference: { ...commun, depart, vue } });
    for (const partage of ['haut-bas', 'cote']) scenarios.push({ nom: 'partage-' + partage, reference: { ...commun, depart, vue: 'poursuite', vue2: 'cockpit', mode: 'duo', partage } });
    scenarios.push({ nom: 'crepuscule', reference: { ...commun, depart, vue: 'poursuite', moment: 'crepuscule' } });
    for (const temps of [0, 115, 134, 160, 220, 300, 309, 326, 360])
      scenarios.push({ nom: 'cycle-' + String(temps).padStart(3, '0'), reference: { ...commun, depart, vue: 'poursuite', moment: 'cycle' }, temps });
  }
  return o.campagne === 'pilote' ? scenarios.filter(s => s.nom === 'jour-poursuite-p1') : scenarios;
}

// Contrat de J.profil (graphismes.melange) : deux objets vides ou amputés ne
// prouvent pas l'égalité du profil résolu, même si leur palier public est identique.
function profilCompletValide(p, palier) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || p.palier !== palier ||
      !['low', 'medium', 'high'].includes(p.palier) || !['low', 'medium', 'high', 'auto'].includes(p.qualite)) return false;
  const lire = chemin => chemin.split('.').reduce((v, cle) => v?.[cle], p);
  const chaines = ['libelle', 'faune', 'decor.vegetationQualite', 'decor.horizon'];
  const booleens = ['effets.ombres', 'effets.pcss', 'effets.halo', 'effets.reflets', 'effets.retroImages',
    'optimisations.foveal', 'optimisations.raycast', 'decor.matieres', 'decor.vegetation', 'decor.decorCinema', 'decor.foule'];
  const nombres = ['rendu.msaa', 'rendu.shadowMapScale', 'rendu.vignette', 'windStrength', 'lod.bascule',
    'secondaires.retroviseurs.glaces', 'secondaires.retroviseurs.hz', 'secondaires.partage.hz'];
  return chaines.every(c => typeof lire(c) === 'string' && lire(c).length > 0) &&
    booleens.every(c => typeof lire(c) === 'boolean') && nombres.every(c => Number.isFinite(lire(c))) &&
    [['rendu.bloomThreshold', 2], ['groundCover.density', 3], ['groundCover.distance', 2]].every(([c, n]) =>
      Array.isArray(lire(c)) && lire(c).length === n && lire(c).every(Number.isFinite)) &&
    (p.rendu.resolution === 'auto' || (Number.isFinite(p.rendu.resolution) && p.rendu.resolution > 0)) &&
    (p.rendu.plafondPixels === null || (Number.isFinite(p.rendu.plafondPixels) && p.rendu.plafondPixels >= 0));
}

// Comparer les états réellement rendus, y compris le profil résolu, la définition et J2. Une valeur
// absente/non finie n'est jamais une égalité (Math.abs(NaN) > seuil serait faux).
// Les anciens rapports peuvent être relus sans inventer les observations qui leur manquent.
export function comparerObservationsCiel(a, b, { historique = false, j2 = false } = {}) {
  const ecarts = [], limites = [];
  if (!a || !b) return { ecarts: ['observation absente'], limites };
  const nombre = (x, y, cle, seuil = 0) => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x - y) > seuil) ecarts.push(cle);
  };
  const vecteur = (x, y, n, cle, seuil = 1e-7) => {
    if (!Array.isArray(x) || !Array.isArray(y) || x.length !== n || y.length !== n) { ecarts.push(cle); return; }
    for (let i = 0; i < n; i++) nombre(x[i], y[i], `${cle}[${i}]`, seuil);
  };
  const vue = (x, y, prefixe) => {
    if (!x || !y) { ecarts.push(prefixe + ' absente'); return; }
    if (typeof x.vue !== 'string' || x.vue !== y.vue) ecarts.push(prefixe + '.vue');
    for (const cle of ['yaw', 'pitch', 'roll', 'fov']) nombre(x.camera?.[cle], y.camera?.[cle], prefixe + '.camera.' + cle, 1e-8);
    vecteur(x.camera?.pos, y.camera?.pos, 3, prefixe + '.camera.pos');
    for (const cle of ['s', 'd', 'v']) nombre(x.joueur?.[cle], y.joueur?.[cle], prefixe + '.joueur.' + cle, 1e-7);
    vecteur(x.tailleToile, y.tailleToile, 2, prefixe + '.tailleToile', 0);
    if (![...(x.tailleToile || []), ...(y.tailleToile || [])].every(v => Number.isInteger(v) && v > 0)) ecarts.push(prefixe + '.tailleToile invalide');
    vecteur(x.rectangleToile, y.rectangleToile, 4, prefixe + '.rectangleToile');
    if (!(x.rectangleToile?.[2] > 0 && x.rectangleToile?.[3] > 0 && y.rectangleToile?.[2] > 0 && y.rectangleToile?.[3] > 0)) ecarts.push(prefixe + '.rectangleToile invalide');
  };
  vue(a, b, 'J1');
  for (const cle of ['circuit', 'profil']) if (typeof a[cle] !== 'string' || a[cle] !== b[cle]) ecarts.push(cle);
  const graphiquesAbsents = [];
  if (historique && a.profilComplet === undefined && b.profilComplet === undefined) graphiquesAbsents.push('profil résolu complet');
  else if (!profilCompletValide(a.profilComplet, a.profil) || !profilCompletValide(b.profilComplet, b.profil)) ecarts.push('profilComplet absent ou incomplet');
  else if (!isDeepStrictEqual(a.profilComplet, b.profilComplet)) ecarts.push('profilComplet');
  if (historique && a.gpuModeste === undefined && b.gpuModeste === undefined) graphiquesAbsents.push('gpuModeste');
  else if (typeof a.gpuModeste !== 'boolean' || typeof b.gpuModeste !== 'boolean' || a.gpuModeste !== b.gpuModeste) ecarts.push('gpuModeste');
  if (graphiquesAbsents.length) limites.push('Réglages graphiques internes historiques incomplets (' + graphiquesAbsents.join(', ') +
    ' non consignés) : égalité intégrale non certifiable ; seuls les champs enregistrés sont comparables.');
  for (const cle of ['champDemande', 'horloge', 'tempsRendu']) nombre(a[cle], b[cle], cle);
  if (historique && a.vehicule === undefined && b.vehicule === undefined) limites.push('Véhicule non consigné dans cet ancien rapport.');
  else if (typeof a.vehicule !== 'string' || a.vehicule !== b.vehicule) ecarts.push('vehicule');
  if (a.route || b.route) {
    for (const cle of ['graine', 'graineCourse', 'dateFixee']) nombre(a.route?.[cle], b.route?.[cle], 'route.' + cle);
    for (const cle of ['moment', 'theme']) if (typeof a.route?.[cle] !== 'string' || a.route[cle] !== b.route?.[cle]) ecarts.push('route.' + cle);
    if (!a.route?.fenetre || !b.route?.fenetre || JSON.stringify(a.route.fenetre) !== JSON.stringify(b.route.fenetre)) ecarts.push('route.fenetre');
  }
  if (historique && a.secondaires === undefined && b.secondaires === undefined) {
    if (j2) limites.push('Caméra, pose et définition de J2 non consignées : comparabilité limitée à J1.');
  } else if (!Array.isArray(a.secondaires) || !Array.isArray(b.secondaires) || a.secondaires.length !== Number(j2) || b.secondaires.length !== Number(j2)) {
    ecarts.push('nombre de vues secondaires');
  } else if (j2) {
    if (a.secondaires[0].numero !== 2 || b.secondaires[0].numero !== 2) ecarts.push('identité J2');
    vue(a.secondaires[0], b.secondaires[0], 'J2');
  }
  return { ecarts, limites };
}

// Les attentes viennent de la campagne demandée, jamais de la liste que le rapport
// prétend avoir produite : vide, doublon ou scénario manquant ne peuvent réussir.
export function verifierRapportCiel(rapport, options, { historique = false } = {}) {
  const scenarios = scenariosCiel(options), noms = scenarios.map(s => s.nom), erreurs = [], limites = [];
  if (!noms.length || new Set(noms).size !== noms.length) erreurs.push('Scénarios attendus absents ou dupliqués');
  if (rapport.fatal || rapport.erreurs?.length) erreurs.push('La capture rapporte une erreur');
  if (rapport.campagne !== options.campagne || rapport.circuit !== options.circuit) erreurs.push('Campagne ou circuit inattendu');
  const images = Array.isArray(rapport.images) ? rapport.images : [];
  const comparaisons = Array.isArray(rapport.comparaison) ? rapport.comparaison : [];
  if (images.length !== noms.length * 2) erreurs.push(`Images : ${images.length}, attendu ${noms.length * 2}`);
  if (comparaisons.length !== noms.length) erreurs.push(`Paires : ${comparaisons.length}, attendu ${noms.length}`);
  for (const im of images) if (!noms.includes(im.scenario) || !['avant', 'apres'].includes(im.variante)) erreurs.push('Image inattendue : ' + im.scenario + '/' + im.variante);
  for (const p of comparaisons) if (!noms.includes(p.scenario)) erreurs.push('Paire inattendue : ' + p.scenario);
  for (const s of scenarios) {
    const av = images.filter(i => i.scenario === s.nom && i.variante === 'avant');
    const ap = images.filter(i => i.scenario === s.nom && i.variante === 'apres');
    const paires = comparaisons.filter(p => p.scenario === s.nom);
    if (av.length !== 1 || ap.length !== 1 || paires.length !== 1) { erreurs.push(s.nom + ' : image ou paire absente/dupliquée'); continue; }
    if (paires[0].comparable !== true || !Array.isArray(paires[0].ecarts) || paires[0].ecarts.length) erreurs.push(s.nom + ' : paire déclarée non comparable');
    // Une paire identique peut montrer deux fois la mauvaise scène. Confronter aussi
    // l'observation aux demandes : J.reference conserve la vue et le palier manuel ;
    // le scénario de cycle impose son horloge. Auto peut résoudre plusieurs paliers.
    const circuitAttendu = s.route ? 'sans-fin' : POSITIONS_CIEL[options.circuit].id;
    const vueAttendue = s.route?.vue ?? s.reference.vue, qualiteAttendue = s.reference?.qualite ?? 'high';
    for (const im of [av[0], ap[0]]) {
      const o = im.observation;
      if (!o) continue; // Le comparateur ci-dessous signale l'observation absente.
      const cle = s.nom + '/' + im.variante;
      if (o.circuit !== circuitAttendu) erreurs.push(cle + ' : mauvais circuit réel');
      if (o.vue !== vueAttendue) erreurs.push(cle + ' : vue attendue ' + vueAttendue);
      if (!['low', 'medium', 'high'].includes(o.profil) || (qualiteAttendue !== 'auto' && o.profil !== qualiteAttendue)) erreurs.push(cle + ' : palier demandé non rendu');
      if (o.profilComplet && o.profilComplet.qualite !== qualiteAttendue) erreurs.push(cle + ' : qualité du profil résolu inattendue');
      if (s.temps !== undefined && (!Number.isFinite(o.horloge) || Math.abs(o.horloge - s.temps) > 1e-9)) erreurs.push(cle + ' : mauvaise heure du cycle');
      const secondaire = o.secondaires?.find(v => v.numero === 2);
      if (s.reference?.mode === 'duo' && secondaire && secondaire.vue !== s.reference.vue2) erreurs.push(cle + ' : vue J2 attendue ' + s.reference.vue2);
    }
    const resultat = comparerObservationsCiel(av[0].observation, ap[0].observation, { historique, j2: s.reference?.mode === 'duo' });
    for (const e of resultat.ecarts) erreurs.push(s.nom + ' : ' + e);
    for (const l of resultat.limites) limites.push(s.nom + ' : ' + l);
  }
  return { valide: erreurs.length === 0, observationsCompletes: erreurs.length === 0 && limites.length === 0,
    pairesAttendues: noms.length, imagesAttendues: noms.length * 2, scenariosAttendus: noms, erreurs, limites };
}

// Le HUD DOM peut rester visible lorsque Chromium échoue à présenter la toile
// WebGPU. Une région centrale, en dehors du HUD, doit donc contenir de vrais pixels.
// Le seuil « presque exactement RGB 0 » ne confond pas le ciel nocturne avec ce défaut.
export function preuvePixels(buffer, rectangleToile) {
  const im = decoderPng(buffer), [x, y, w, h] = rectangleToile || [0, 0, im.width, im.height];
  const mesure = mesurerImage(im, { x: x + .35 * w, y: y + .30 * h, width: .30 * w, height: .25 * h }, 1, 1);
  const r = mesure.rectangle; let noirsExacts = 0;
  for (let yy = r.y; yy < r.y + r.height; yy++) for (let xx = r.x; xx < r.x + r.width; xx++) {
    const p = (yy * im.width + xx) * im.canaux;
    if (Math.max(im.pixels[p], im.pixels[p + 1], im.pixels[p + 2]) <= 1) noirsExacts++;
  }
  const fractionNoire = noirsExacts / (r.width * r.height);
  return { rectangle: r, dimensions: [im.width, im.height], luminance: mesure.luminance,
    empreinte: mesure.empreinte, fractionNoire, rejetNoir: fractionNoire > .9995 };
}

// Exécutée uniquement par cet outil dans la page du jeu.
export function observationCiel() {
  const J = BITUME_JEU, S = J.session, camera = S.camera, atmosphere = S.nature.ambiance.atmosphere;
  const profilComplet = JSON.parse(JSON.stringify(J.profil));
  const toile = document.getElementById('scene'), rect = toile.getBoundingClientRect();
  const direction = atmosphere.sunDirection.slice(), norme = Math.hypot(direction[0], Math.max(.12, direction[1]), direction[2]);
  const d = [direction[0] / norme, Math.max(.12, direction[1]) / norme, direction[2] / norme];
  const sy = Math.sin(camera.yaw), cy = Math.cos(camera.yaw), sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
  const sr = Math.sin(camera.roll || 0), cr = Math.cos(camera.roll || 0);
  const avant = [sy * cp, sp, -cy * cp], droite0 = [cy, 0, sy], haut0 = [-sy * sp, cp, cy * sp];
  const droite = droite0.map((v, i) => v * cr + haut0[i] * sr), haut = haut0.map((v, i) => v * cr - droite0[i] * sr);
  const dot = a => a.reduce((s, v, i) => s + v * d[i], 0), z = dot(avant), tangent = Math.tan(camera.fov * Math.PI / 360);
  const ndc = [dot(droite) / (z * tangent * rect.width / rect.height), dot(haut) / (z * tangent)];
  const glaces = ['glace-g', 'glace-d', 'glace-g2', 'glace-d2'].map(id => {
    const e = document.getElementById(id); if (!e) return null;
    const r = e.getBoundingClientRect(), style = getComputedStyle(e);
    return { id, affichee: !e.hidden && style.display !== 'none' && style.visibility !== 'hidden' && r.width > 1 && r.height > 1,
      rectangle: [r.x, r.y, r.width, r.height] };
  }).filter(Boolean);
  const secondaires = [];
  if ((S.multi || S.type === 'duo') && S.vueJ2) {
    const V = S.vueJ2, c = V.camera, t = document.getElementById('scene2'), r = t?.getBoundingClientRect();
    const e = S.course.voitures[S.locaux[1]]?.etat;
    secondaires.push({ numero: 2, vue: V.vue,
      camera: c ? { pos: c.pos.slice(), yaw: c.yaw, pitch: c.pitch, roll: c.roll ?? 0, fov: c.fov } : null,
      joueur: e ? { s: e.s, d: e.d, v: e.v } : null,
      tailleToile: t ? [t.width, t.height] : null, rectangleToile: r ? [r.x, r.y, r.width, r.height] : null });
  }
  return { version: document.querySelector('.version-jeu')?.textContent, ecran: J.ecran, visibilitePage: document.visibilityState,
    circuit: S.seance ? 'sans-fin' : J.CATALOGUE[S.i].id, vue: S.vue, champDemande: J.reglages.champ,
    vehicule: S.modeles[S.course.joueur.id]?.vehicule || 'monoplace', vehiculeDemande: J.reglages.vehicule,
    horloge: S.course.horloge, tempsRendu: S.tRendu, reference: S.reference,
    joueur: { s: S.course.joueur.etat.s, d: S.course.joueur.etat.d, v: S.course.joueur.etat.v },
    camera: { pos: camera.pos.slice(), yaw: camera.yaw, pitch: camera.pitch, roll: camera.roll ?? 0, fov: camera.fov }, secondaires,
    atmosphere: { direction, hauteurDeg: Math.asin(d[1]) * 180 / Math.PI,
      azimutFerroDeg: (Math.atan2(d[0], -d[2]) * 180 / Math.PI + 360) % 360,
      night: atmosphere.night, phase: S.nature.ambiance.phase, skyTop: atmosphere.skyTop.slice(), skyBottom: atmosphere.skyBottom.slice() },
    projectionAstre: { ndc, devant: z > 0, centreDansCadre: z > 0 && Math.abs(ndc[0]) < 1 && Math.abs(ndc[1]) < 1,
      limite: 'Projection géométrique seulement : ne détermine pas l’occultation par le décor, les nuages ou le HUD.' },
    profil: profilComplet.palier, profilComplet, gpuModeste: J.gpuModeste,
    qualitesPubliques: BITUME.graphismes.QUALITES.slice(), ombres: { ...J.scene.ombre }, glaces,
    route: S.seance ? { type: S.type, graine: S.seance.graine, graineCourse: S.course.graine, dateFixee: Date.now(),
      moment: S.nature.moment, fenetre: { ...S.c.sansFinFenetre }, theme: S.c.theme,
      soleilRoute: S.c.soleil?.slice(), midi: S.nature.ambiance.midi?.slice(),
      relais: S.nature.ambiance.relais ? { debut: S.nature.ambiance.relais.debut, duree: S.nature.ambiance.relais.duree,
        ancienMidi: S.nature.ambiance.relais.ancien.midi?.slice() } : null,
      streaming: { worker: !!S.fluxSansFin?.worker, pret: S.fluxSansFin?.pret?.cle || null,
        statistiques: S.fluxSansFin?.stats || null } } : null,
    rendu: { triangles: J.rendu.stats.triangles, appels: J.rendu.stats.drawCalls, deviceLost: J.rendu.stats.deviceLost,
      erreurs: J.rendu.stats.errorEvents.slice() }, tailleToile: [toile.width, toile.height], rectangleToile: [rect.x, rect.y, rect.width, rect.height] };
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// Chrome peut publier son port avant d'avoir créé le premier onglet en fenêtre.
// Une liste CDP momentanément vide ne signifie pas que le navigateur a échoué.
export async function attendrePageChrome(lister, delai = 10000) {
  const fin = Date.now() + delai;
  do {
    const cible = (await lister(Math.max(1, Math.min(5000, fin - Date.now())))).find(t => t.type === 'page');
    if (cible) return cible;
    if (Date.now() >= fin) break;
    await pause(Math.min(50, fin - Date.now()));
  } while (Date.now() < fin);
  throw new Error('Première cible de page Chrome absente après le délai de démarrage');
}
const empreinte = fichier => { const b = readFileSync(fichier); return { sha256: createHash('sha256').update(b).digest('hex'), octets: b.length }; };
const echapper = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// La route utilise son vrai préparateur, sa physique et son ouvrier de décor. Aucun astre,
// shader, biome, monde ni caméra n'est remplacé. On attend la cuisson à voiture arrêtée
// pour que la vitesse de la machine ne décide pas quelle fenêtre les deux builds adoptent.
// Cette attente commandée interdit toute conclusion sur la fluidité du streaming en jeu.
async function preparerRoute(o, moment, evaluer, imageCadre) {
  await evaluer(`(() => {
    const J = BITUME_JEU;
    Object.assign(J.reglages, { vehicule: ${JSON.stringify(o.vehicule)}, qualite: 'high', vue: 'poursuite', champ: 60, retro: 'oui', joueursLocaux: 1,
      secousses: 0, vibrations: 'non', cadence: 'ecran', saison: 'ete', moment: ${JSON.stringify(moment)},
      meteo: 'soleil', saisonMode: 'manuel', momentMode: 'manuel', meteoMode: 'manuel' });
    __BITUME_CAPTURE.reinitialiser();
    // L'API officielle référence remet la graineCourse interne à 31. Le préparateur de
    // la route reprend alors exactement 31 pour ses fenêtres, puis 32 pour la course.
    J.reference({ circuit: 0, graine: 31, vitesse: 30, qualite: 'high', vue: 'poursuite', retro: 'oui',
      meteo: 'sec', saison: 'ete', moment: ${JSON.stringify(moment)}, decor: 'enrichi' });
    J.pauseAuto = false; J.mesures = false;
    window.__CIEL_ROUTE_PREPA = { etat: 'attente' };
    J.preparer({ type: 'sans-fin', circuit: 0, conditions: { saison: 'ete', meteo: 'soleil', moment: ${JSON.stringify(moment)} } })
      .then(() => { const S = J.session; S.acc = -1; S.essai = true;
        window.__CIEL_ROUTE_PREPA = { etat: 'pret', type: S.type, graine: S.seance?.graine }; },
        e => { window.__CIEL_ROUTE_PREPA = { etat: 'erreur', message: String(e?.stack || e) }; });
    return true;
  })()`);
  const fin = Date.now() + o.attendre;
  while (Date.now() < fin) {
    const p = await evaluer('window.__CIEL_ROUTE_PREPA');
    if (p.etat === 'erreur') throw new Error('Préparation Route : ' + p.message);
    if (p.etat === 'pret') {
      if (p.type !== 'sans-fin' || p.graine !== 31) throw new Error('Mauvaise séance Route : ' + JSON.stringify(p));
      return;
    }
    await imageCadre(); await pause(10);
  }
  throw new Error('Préparation Route expirée');
}

async function attendreFluxRoute(o, evaluer) {
  const fin = Date.now() + o.attendre;
  while (Date.now() < fin) {
    const p = await evaluer(`(() => {
      const S = BITUME_JEU.session, f = S.fluxSansFin;
      if (!f) throw new Error('Streaming Route absent');
      const enCours = () => !!(f.enVol || f.boite.length || f.recu || f.repli || f.cuisson);
      if (f.pret || !enCours()) return { pret: !!f.pret, attente: false };
      // Même opération incrémentale que la fin d'une image de jeu ; le GPU et la
      // simulation attendent. Le budget 1,5 ms et les vraies étapes sont conservés.
      for (let k = 0; k < 8 && !f.pret && enCours(); k++) BITUME.routeSansFinFlux.avancerCadre(f, S, 1.5);
      return { pret: !!f.pret, attente: !f.pret && enCours(), etape: f.cuisson?.etape ?? null };
    })()`);
    if (!p.attente) return p;
    await pause(10);
  }
  throw new Error('Cuisson réelle de la fenêtre Route expirée');
}

async function atteindreBasculeRoute(o, evaluer, imageCadre) {
  const debut = await evaluer(`(() => { const S = BITUME_JEU.session; return {
    fenetre: { ...S.c.sansFinFenetre }, horloge: S.course.horloge, midi: S.nature.ambiance.midi.slice() }; })()`);
  for (let k = 0; k < 45; k++) {
    await attendreFluxRoute(o, evaluer);
    const etat = await evaluer(`(() => {
      const J = BITUME_JEU, S = J.session; J.avancer(4, true); S.acc = -1;
      return { fenetre: { ...S.c.sansFinFenetre }, horloge: S.course.horloge,
        relais: !!S.nature.ambiance.relais, midi: S.nature.ambiance.midi.slice(),
        s: S.course.joueur.etat.s, termine: S.course.termine, elimine: !!S.course.joueur.sansFin?.elimine };
    })()`);
    const change = JSON.stringify(etat.fenetre) !== JSON.stringify(debut.fenetre);
    if (change && etat.relais) {
      if (etat.midi.some((v, i) => Math.abs(v - debut.midi[i]) > 1e-12)) throw new Error('Le soleil a tourné lors de la bascule Route');
      return { avant: debut, apres: etat, avanceSimulation: etat.horloge - debut.horloge };
    }
    if (etat.termine || etat.elimine) throw new Error('Route terminée avant sa première bascule : ' + JSON.stringify(etat));
    // Une vraie image déclenche la planification ; le travail asynchrone est fini
    // avant le prochain bloc de physique, de manière identique dans les deux builds.
    await imageCadre();
  }
  throw new Error('Aucune bascule Route après 180 secondes de simulation au pas fixe');
}

export async function capturerCiel(o) {
  mkdirSync(o.sortie, { recursive: true });
  if (existsSync(path.join(o.sortie, 'rapport.json'))) throw new Error('Dossier de capture déjà utilisé');
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const rapport = { format: 'bitume-ciel-c1-captures-v1', date: new Date().toISOString(), circuit: o.circuit,
    id: o.campagne === 'route' ? 'sans-fin' : POSITIONS_CIEL[o.circuit].id, campagne: o.campagne, taille: o.taille, pilote: o.pilote, presentation: o.presentation, configuration: o.configuration,
    qualificationMaterielle: false, horloge: 'rAF commandé ; aucune mesure FPS', vehiculeDemande: o.vehicule,
    avant: { commit: o.avantCommit, ...empreinte(o.avant) },
    apres: { commit: execFileSync('git', ['-C', racine, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), ...empreinte(o.apres) },
    images: [], erreurs: [], avertissements: [], comparaison: [], bascules: [],
    limites: ['Les PNG doivent être inspectés : une projection dans le cadre ne prouve pas que l’astre est dégagé.',
      'Cette campagne de captures ne mesure aucune cadence. Les 60 images/s demandent un banc distinct en temps réel sur la machine de référence.',
      'La campagne principale couvre deux vues et deux moments sur chaque circuit. Les cas complémentaires sont sélectionnables séparément.',
      'La campagne route lance la vraie Route sans fin à graine 31 ; la physique et la cuisson sont avancées explicitement, sans mesure de cadence.',
      'Photo n’est pas un palier public : B.graphismes expose low, medium, high et le mode auto. Les rétroviseurs visibles sont conservés dans les captures.'] };
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-ciel-'));
  const argumentsGPU = o.configuration ? argumentsPresentationWebGPU(o.configuration) : [...argumentsWebGPU(o.pilote),
    // Présentation par blit documentée par l'équipe Chrome :
    // https://developer.chrome.com/blog/supercharge-web-ai-testing
    ...(o.presentation === 'blit' ? ['--disable-vulkan-surface'] : [])];
  const argumentsChrome = ['--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + profil,
    '--window-size=' + o.taille.join(','), '--no-first-run', '--no-default-browser-check', '--disable-gpu-watchdog',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...argumentsGPU, 'about:blank'];
  const chrome = spawn(o.chrome, argumentsChrome, { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let lancement = null, termine = false, journal = '', ws, suivant = 0, variante = null;
  const demandes = new Map();
  chrome.on('error', e => { lancement = e; }); chrome.on('exit', () => { termine = true; });
  chrome.stderr.on('data', b => { journal = (journal + b.toString()).slice(-16000); });
  const envoyer = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++suivant, delai = setTimeout(() => { demandes.delete(id); reject(new Error('DevTools expiré : ' + method)); }, o.attendre);
    demandes.set(id, { resolve, reject, delai }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async expression => {
    const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  try {
    let port;
    for (let k = 0; k < 300 && !port; k++) {
      if (lancement) throw lancement; if (termine) throw new Error('Chrome arrêté : ' + journal);
      try { port = Number(readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch {}
      if (!port) await pause(50);
    }
    if (!port) throw new Error('Port Chrome absent');
    const cible = await attendrePageChrome(async delai => (await fetch(`http://127.0.0.1:${port}/json/list`,
      { signal: AbortSignal.timeout(delai) })).json(), Math.min(o.attendre, 10000));
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data), p = demandes.get(m.id);
      if (p) { clearTimeout(p.delai); demandes.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') rapport.erreurs.push({ variante, message: m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text });
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
        rapport[m.params.type === 'error' ? 'erreurs' : 'avertissements'].push({ variante, message: m.params.args.map(v => v.value ?? v.description ?? v.type).join(' ').slice(0, 1200) });
    };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: o.taille[0], height: o.taille[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: horlogeCapture(31) });
    // La première détection précède BITUME_JEU. Passer par le vrai bouton dès
    // l'ouverture du panneau, avant navigation, sans changer l'horloge de capture.
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: '(' + installerPassageDetectionBanc.toString() + ')();' });
    const scenarios = scenariosCiel(o);
    const imageCadre = (lireToile = false) => evaluer(`(async () => {
      __BITUME_CAPTURE.avancer(1000 / 60);
      // Lecture de la vraie toile juste après la soumission, dans la même tâche.
      // Aucun appel draw, remplacement de shader ni montage d'image dans cet outil.
      const toile = ${lireToile} ? document.getElementById('scene').toDataURL('image/png') : null;
      await BITUME_JEU.rendu.gpu.device.queue.onSubmittedWorkDone(); return toile;
    })()`);
    for (const nomVariante of ['avant', 'apres']) {
      variante = nomVariante;
      await envoyer('Page.navigate', { url: pathToFileURL(o[variante]).href });
      await envoyer('Page.bringToFront');
      rapport[variante].demarrage = await attendreDemarrage(evaluer, o.attendre);
      await evaluer("globalThis.__BITUME_BANC_DETECTION__?.arreter('titre'); true");
      rapport[variante].detection = await evaluer('(' + releverDetectionBanc.toString() + ')()');
      await evaluer('(async () => { await FPhysX.init(); if (!FPhysX.status().ready) throw new Error("PhysX absent"); return true; })()');
      rapport[variante].environnement = await evaluer(`(${environnementWebGPU.toString()})(BITUME_JEU.rendu)`);
      const environnement = rapport[variante].environnement;
      const logiciel = environnement.logiciel || /swiftshader|llvmpipe|lavapipe|software/i.test(environnement.gpu);
      rapport.limites.push(`${variante} : adaptateur observé « ${environnement.gpu} », ${logiciel ? 'rendu logiciel, sans qualification de performances matérielles' : 'rendu natif, sans mesure de cadence dans cette campagne de captures'}.`);
      let momentRoute = null, basculeRoute = null;
      for (const s of scenarios) {
        if (s.route) {
          if (momentRoute !== s.route.moment) {
            await preparerRoute(o, s.route.moment, evaluer, imageCadre);
            momentRoute = s.route.moment; basculeRoute = null;
          }
          if (s.route.etape !== 'depart' && !basculeRoute) {
            basculeRoute = await atteindreBasculeRoute(o, evaluer, imageCadre);
            rapport.bascules.push({ variante, moment: momentRoute, ...basculeRoute });
          }
          await evaluer(`(() => { const J = BITUME_JEU, S = J.session;
            J.reglages.vue = ${JSON.stringify(s.route.vue)}; J.reglages.champ = 60;
            S.camCap = null; S.tete = null; S.acc = -1;
            ${basculeRoute ? `S.course.horloge = ${basculeRoute.apres.horloge + (s.route.etape === 'relais-6' ? 6 : 0)};` : ''}
            return true; })()`);
        } else await evaluer(`(() => { const J = BITUME_JEU; __BITUME_CAPTURE.reinitialiser(); J.reglages.vehicule = ${JSON.stringify(o.vehicule)}; J.reference(${JSON.stringify(s.reference)}); J.reglages.champ = 60; J.pauseAuto = false; J.mesures = false; J.session.acc = -1; ${s.temps !== undefined ? `J.session.course.horloge = ${s.temps};` : ''} return true; })()`);
        // L'accumulateur négatif est le gel de pose prévu par la boucle du jeu.
        // Les caméras natives et le véritable shader rendent le même état, sans caméra libre,
        // sans modification d'astre ni d'occultation ; l'heure de course reste figée elle aussi.
        const debutStabilisation = performance.now(), cadresMs = []; let lectureToile;
        for (let k = 0; k < 6; k++) {
          const debutCadre = performance.now(); lectureToile = await imageCadre(k === 5); cadresMs.push(performance.now() - debutCadre);
        }
        const coutStabilisation = { debutNodeMs: debutStabilisation, finNodeMs: performance.now(), cadresMs,
          limite: 'Coût mural de six rAF commandés, avec DevTools et attente de file GPU ; ce ne sont ni des FPS de jeu ni un banc temps réel.' };
        const observation = await evaluer(`(${observationCiel.toString()})()`);
        if (observation.ecran !== 'course' || observation.visibilitePage !== 'visible' || observation.circuit !== rapport.id || observation.vehicule !== o.vehicule)
          throw new Error('Mauvaise scène ou onglet masqué : ' + JSON.stringify(observation));
        if (observation.rendu.deviceLost || observation.rendu.erreurs.length || !(observation.rendu.triangles > 0)) throw new Error('Rendu WebGPU invalide');
        if (observation.route) {
          const r = observation.route;
          if (r.graine !== 31 || r.midi.some((v, i) => Math.abs(v - r.soleilRoute[i]) > 1e-12)) throw new Error('Direction ou graine Route incohérente');
          if (s.route.etape === 'relais-0' && !r.relais) throw new Error('Le vrai relais Route est absent à t = 0');
          // L'horloge au pas fixe accumule des flottants : à 28 + 6 secondes,
          // (t - debut) peut valoir 5,999999999999996. Le mélange a atteint sa
          // borne ; le marqueur disparaîtra au pas suivant. Ne pas confondre
          // cet arrondi avec un fondu réellement plus long que six secondes.
          if (s.route.etape === 'relais-6' && r.relais && observation.horloge - r.relais.debut < r.relais.duree - 1e-9)
            throw new Error('Le vrai relais Route dure encore après six secondes');
        }
        // Laisser au compositeur une présentation réelle, sans avancer l'horloge
        // commandée, puis conserver les deux lectures pour diagnostiquer leur accord.
        await pause(100);
        const fichier = `${variante}-${s.nom}.png`, fichierToile = `${variante}-${s.nom}-toile.png`;
        const capture = await envoyer('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        const png = Buffer.from(capture.data, 'base64');
        if (!lectureToile?.startsWith('data:image/png;base64,')) throw new Error('Lecture PNG de la toile WebGPU absente');
        const pngToile = Buffer.from(lectureToile.split(',')[1], 'base64');
        writeFileSync(path.join(o.sortie, fichier), png); writeFileSync(path.join(o.sortie, fichierToile), pngToile);
        const pixels = preuvePixels(png, observation.rectangleToile), pixelsToile = preuvePixels(pngToile);
        rapport.images.push({ variante, scenario: s.nom, fichier, fichierToile, observation, coutStabilisation, pixels, pixelsToile });
        writeFileSync(path.join(o.sortie, 'rapport-partiel.json'), JSON.stringify(rapport, null, 2) + '\n');
        if (pixels.rejetNoir || pixelsToile.rejetNoir) throw new Error(`Présentation noire : navigateur=${pixels.rejetNoir}, toile=${pixelsToile.rejetNoir}. Les compteurs WebGPU ne valident pas les pixels.`);
        console.log(`${rapport.id} ${variante} ${s.nom} : ${observation.atmosphere.hauteurDeg.toFixed(2)}°, centre dans le cadre ${observation.projectionAstre.centreDansCadre}`);
      }
    }
    for (const s of scenarios) {
      const a = rapport.images.find(i => i.variante === 'avant' && i.scenario === s.nom)?.observation;
      const b = rapport.images.find(i => i.variante === 'apres' && i.scenario === s.nom)?.observation;
      const { ecarts, limites } = comparerObservationsCiel(a, b, { j2: s.reference?.mode === 'duo' });
      rapport.comparaison.push({ scenario: s.nom, comparable: ecarts.length === 0, ecarts, limites });
    }
  } catch (e) { rapport.fatal = e.stack || String(e); }
  finally {
    for (const d of demandes.values()) { clearTimeout(d.delai); d.reject(new Error('Capture terminée')); } demandes.clear();
    try { ws?.close(); } catch {}
    try { process.kill(-chrome.pid, 'SIGKILL'); } catch { try { chrome.kill('SIGKILL'); } catch {} }
    await pause(100); try { rmSync(profil, { recursive: true, force: true }); } catch {}
    rapport.verification = verifierRapportCiel(rapport, o);
    writeFileSync(path.join(o.sortie, 'chrome.log'), journal);
    writeFileSync(path.join(o.sortie, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n');
    const lignes = scenariosCiel(o).map(s => `<h2>${echapper(s.nom)}</h2><div class="paire">${['avant', 'apres'].map(v => {
      const im = rapport.images.find(i => i.variante === v && i.scenario === s.nom);
      return `<figure><figcaption>${v}</figcaption>${im ? `<img src="${echapper(im.fichier)}" alt="${v} ${echapper(s.nom)}">` : '<p>Capture absente</p>'}</figure>`;
    }).join('')}</div>`).join('\n');
    writeFileSync(path.join(o.sortie, 'index.html'), `<!doctype html><html lang="fr"><meta charset="utf-8"><title>BITUME C1 — ${echapper(rapport.id)}</title><style>body{font:16px system-ui;background:#15191f;color:#eee;margin:24px}.paire{display:flex;gap:12px}figure{margin:0;width:50%}img{width:100%}a{color:#9ce}pre{white-space:pre-wrap}</style><h1>C1 — ${echapper(rapport.id)}</h1><p>Mêmes positions, vues, graine et heure. <strong>Aucune mesure FPS.</strong> <a href="rapport.json">Rapport</a></p>${rapport.fatal ? `<pre>${echapper(rapport.fatal)}</pre>` : ''}${lignes}</html>`);
  }
  return rapport;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const r = await capturerCiel(optionsCiel(process.argv.slice(2)));
    console.log(JSON.stringify({ circuit: r.id, images: r.images.length, fatal: r.fatal || null, erreurs: r.erreurs, comparaison: r.comparaison }, null, 2));
    if (!r.verification.valide) process.exitCode = 1;
  } catch (e) { console.error(e.stack || String(e)); process.exitCode = 2; }
}
