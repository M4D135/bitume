// Arbres-suite2 (9 décembre 2026) : captures à poses imposées d'un circuit au choix,
// ancrées sur le lot forestier le plus proche d'un type donné (0 feuillu, 2 sapin,
// 4 mélèze, 5 palmier). Sert à montrer les nouvelles essences du corail et du baïkal
// et à relever les compteurs du relais T3 (triangles, appels, octets d'atlas).
// Usage : node captures-essences.mjs HTML SORTIE CIRCUIT_ID TYPE_FORET
// (préfixer par xvfb-run -a sous Linux sans écran ; SwiftShader : aucune conclusion FPS)
// CIRCUIT_ID est un id du CATALOGUE de src/jeu.js. Attention : Baie-du-Corail (thème
// corail) est un TRONÇON de « karst-et-lagon » (Boucle des Eaux Dormantes), pas un
// circuit du catalogue ; le thème corail n'y existe que dans ce tronçon et dans la
// fenêtre de la Route sans fin. Le mélèze (thème baikal) se capture sur « baikal ».
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture, capturer} from '../../../../../tools/controle-visuel.mjs';
import {catalogueJeu} from '../../../../../tools/qualification/circuit-catalogue.mjs';
import {installerPassageDetectionBanc} from '../../../../../tools/qualification/banc-detection.mjs';
import {preuvePixels} from '../../../../../tools/qualification/ciel-captures.mjs';

const [html, sortie, circuitId, typeForet] = process.argv.slice(2);
assert(html && sortie && circuitId && typeForet !== undefined,
  'Usage : node captures-essences.mjs HTML SORTIE CIRCUIT_ID TYPE_FORET');
const type = Number(typeForet);
const circuit = catalogueJeu.findIndex(c => c.id === circuitId);
assert(circuit >= 0, 'Circuit inconnu : ' + circuitId);
const poses = [
  {pose: 'mi-distance', distance: 140, elevation: 10},
  {pose: 'lointain', distance: 270, elevation: 10},
  {pose: 'survol', distance: 420, elevation: 24},
];
const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', sortie,
  '--scenario', 'piste', '--taille', '960,600', '--circuit', String(circuit), '--qualite', 'high',
  '--saison', 'ete', '--moment', 'jour', '--meteo', 'sec', '--graine', '18496',
  '--depart', '160', '--retro', 'non', '--vitesse', '0', '--chauffe', '2',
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

o.initialiser = async ({evaluer}) => {
  await evaluer(`(() => {
    const r = BITUME_JEU.rendu, dessiner = r.draw;
    r.draw = function(cam, objets, fx) {
      if (fx) fx = {...fx, time: 1};
      return dessiner.call(this, cam, objets, fx);
    };
    for (const id of ['hud', 'retroviseurs']) document.getElementById(id)?.style.setProperty('visibility', 'hidden');
    return true;
  })()`);
  const sujet = await evaluer(`(() => {
    const S = BITUME_JEU.session, ref = BITUME.circuit.echantillon(S.c, 160);
    const lots = S.sc.decor.lots.filter(l => l.foret && l.typeForet === ${type} && !l.nu);
    lots.sort((a, b) => Math.hypot(a.centre[0] - ref.x, a.centre[2] - ref.z)
      - Math.hypot(b.centre[0] - ref.x, b.centre[2] - ref.z));
    if (!lots.length) throw Error('Aucun lot de type ${type} pour ' + ${JSON.stringify(circuitId)});
    const l = lots[0];
    return {centre: l.centre.slice(), rayon: l.rayon, variante: l.varianteForet, type: l.typeForet};
  })()`);
  return {sujet, prises: poses.map(p => {
    const b = p.elevation * Math.PI / 180;
    return {...p, camera: {
      pos: sujet.centre.map((v, k) => v + (p.distance + sujet.rayon) * [0, Math.sin(b), Math.cos(b)][k]),
      yaw: 0, pitch: -b, fov: 60, roll: 0
    }};
  })};
};

o.avantImage = async ({evaluer, i, rapport}) => {
  const p = rapport.initialisation.prises[i];
  await evaluer(`(() => {
    BITUME_JEU.camera = () => (${JSON.stringify(p.camera)});
    BITUME.foretsOcta.mode = 'octa';
    for (let k = 0; k < 3; k++) __BITUME_CAPTURE.avancer(1000 / 60);
    return true;
  })()`);
  await evaluer('BITUME_JEU.rendu.gpu.device.queue.onSubmittedWorkDone().then(() => true)');
};

o.observer = async ({evaluer}) => ({...await evaluer(`(async () => {
  const J = BITUME_JEU, r = J.rendu;
  await r.gpu.device.queue.onSubmittedWorkDone();
  return {triangles: r.stats.triangles, appels: r.stats.drawCalls, ombres: r.stats.shadows,
    octa: J.session.sc.octas?.[0]?.mesure ? {...J.session.sc.octas[0].mesure} : null,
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
console.log(JSON.stringify({images: rapport.images.length, sujet: rapport.initialisation.sujet,
  observations: rapport.images.map(im => ({fichier: im.fichier, triangles: im.observation.triangles,
    appels: im.observation.appels, octa: im.observation.octa}))}, null, 2));