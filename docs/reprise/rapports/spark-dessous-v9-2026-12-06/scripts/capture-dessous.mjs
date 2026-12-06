// Mission spark-dessous-v9-2026-12-06 : captures à des poses imposées, pour comparer la capture
// de David (0.2.446), 0.2.447 (soutenementsLacets) et la branche courante, ainsi que la plage
// VIDE hors-lacets avant/après extension du soutènement.
//
//   PILOTE_WEBGPU=native node capture-dessous.mjs HTML SORTIE POSES.json
//
// POSES.json : [{ nom, pos:[x,y,z], cible:[x,y,z], fov? }] ou { nom, pos, yaw, pitch, fov }.
// Scénario « piste », route-des-cimes, nuit, été, sec, qualité high, voiture à l'arrêt ;
// le HUD et les rétroviseurs sont cachés, la phase du vent est figée (comme lumiere-bords).
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture, capturer} from '../../../../../tools/controle-visuel.mjs';
import {catalogueJeu} from '../../../../../tools/qualification/circuit-catalogue.mjs';
import {installerPassageDetectionBanc} from '../../../../../tools/qualification/banc-detection.mjs';
import {preuvePixels} from '../../../../../tools/qualification/ciel-captures.mjs';

const [html, sortie, posesFichier] = process.argv.slice(2);
assert(html && sortie && posesFichier, 'Usage : capture-dessous.mjs HTML SORTIE POSES.json');
mkdirSync(resolve(sortie), {recursive: true});
const poses = JSON.parse(readFileSync(resolve(posesFichier), 'utf8'));
// Circuit, départ et moment par défaut : route-des-cimes, nuit (contexte de la capture de David) ;
// CAPTURE_CIRCUIT / CAPTURE_DEPART / CAPTURE_MOMENT permettent de viser marseille ou l'ovale.
const circuitId = process.env.CAPTURE_CIRCUIT || 'route-des-cimes';
const circuit = catalogueJeu.findIndex(c => c.id === circuitId);
assert(circuit >= 0, circuitId + ' absent du catalogue');
const departSession = process.env.CAPTURE_DEPART || '3100';
const moment = process.env.CAPTURE_MOMENT || 'nuit';

const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', sortie,
  '--scenario', 'piste', '--taille', '1240,800', '--circuit', String(circuit), '--qualite', 'high',
  '--saison', 'ete', '--moment', moment, '--meteo', 'sec', '--graine', '18496',
  '--depart', departSession, '--retro', 'non', '--vitesse', '0', '--chauffe', '2',
  '--images', String(poses.length), '--pas', String(1 / 60), '--attendre', '240000']);
o.angle = process.env.PILOTE_WEBGPU || 'swiftshader';
assert(['native', 'swiftshader', 'vulkan-mesa'].includes(o.angle), 'Pilote WebGPU inconnu');
o.sansInterface = false;
o.configurationPresentation = {native: 'native', swiftshader: 'swiftshader-vulkan-blit', 'vulkan-mesa': 'vulkan-mesa-blit'}[o.angle];
o.captureToile = true;
o.referenceJeu.pilote = false;
o.avantNavigation = ({envoyer}) => envoyer('Page.addScriptToEvaluateOnNewDocument', {
  source: '(' + installerPassageDetectionBanc.toString() + ')()'
});

const viser = (pos, cible, fov = 60) => {
  const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2];
  return {pos, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov, roll: 0};
};
const cameraDe = p => p.cible ? viser(p.pos, p.cible, p.fov ?? 60)
  : {pos: p.pos, yaw: p.yaw, pitch: p.pitch, fov: p.fov ?? 60, roll: p.roll ?? 0};

o.initialiser = async ({evaluer}) => {
  await evaluer(`(() => {
    const r = BITUME_JEU.rendu, dessiner = r.draw;
    r.draw = function(cam, objets, fx) {
      // Figer la phase graphique sans faire reculer l'horloge de simulation.
      if (fx) fx = {...fx, time: 1};
      const options = globalThis.__DESSOUS_SANS_OMBRES && fx
        ? {...fx, shadows: false, ombreLoin: false, ombreProche: null, contacts: null} : fx;
      return dessiner.call(this, cam, objets, options);
    };
    for (const id of ['hud', 'retroviseurs']) document.getElementById(id)?.style.setProperty('visibility', 'hidden');
    return true;
  })()`);
  return {prises: poses.map(p => ({nom: p.nom, camera: cameraDe(p)}))};
};

o.avantImage = async ({evaluer, i, rapport}) => {
  const prise = rapport.initialisation.prises[i];
  await evaluer(`(() => {
    BITUME_JEU.camera = () => (${JSON.stringify(prise.camera)});
    globalThis.__DESSOUS_SANS_OMBRES = ${poses[i].sansOmbres === true};
    for (let k = 0; k < 3; k++) __BITUME_CAPTURE.avancer(1000 / 60);
    return true;
  })()`);
  await evaluer('BITUME_JEU.rendu.gpu.device.queue.onSubmittedWorkDone().then(() => true)');
};

o.observer = async ({evaluer, i}) => ({nom: poses[i].nom, ...await evaluer(`(async () => {
  const J = BITUME_JEU, r = J.rendu;
  await r.gpu.device.queue.onSubmittedWorkDone();
  return {triangles: r.stats.triangles, appels: r.stats.drawCalls,
    soutenements: J.session.sc.decor.nappes.filter(n => n.surfaceType === 'soutenement').length,
    erreurs: r.stats.errorEvents.slice()};
})()`)});

const rapport = await capturer(o);
for (const im of rapport.images) {
  im.preuvePixels = preuvePixels(readFileSync(resolve(sortie, im.fichier)));
  im.preuveToile = im.fichierToile ? preuvePixels(readFileSync(resolve(sortie, im.fichierToile))) : null;
}
writeFileSync(resolve(sortie, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n');
assert(!rapport.fatal, rapport.fatal);
assert.deepEqual(rapport.erreurs, []);
assert.equal(rapport.images.length, poses.length);
assert(rapport.images.every(im => im.observation.erreurs.length === 0), 'Erreur WebGPU pendant les captures');
assert(rapport.images.every(im => !im.preuvePixels.rejetNoir && im.preuveToile && !im.preuveToile.rejetNoir),
  'Présentation noire : les compteurs WebGPU ne valident pas les pixels');
console.log(JSON.stringify({images: rapport.images.map(im => ({fichier: im.fichier, nom: im.observation?.nom,
  soutenements: im.observation?.soutenements, triangles: im.observation?.triangles,
  rejetNoir: im.preuvePixels.rejetNoir})), build: rapport.build, environnement: rapport.environnement}, null, 2));