// Rejoue les deux défauts du 4 décembre à poses et horloge imposées.
// Usage : node tools/qualification/lumiere-bords-captures.mjs HTML SORTIE vegetation|bords
// PILOTE_WEBGPU=native pour une inspection matérielle ; vulkan-mesa dans GitHub Actions.
// Sous Linux sans écran, préfixer la commande par xvfb-run -a.
// Ce scénario ne mesure ni les FPS ni la limite de coût sur le Mac M5.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture, capturer} from '../controle-visuel.mjs';
import {catalogueJeu} from './circuit-catalogue.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';
import {preuvePixels} from './ciel-captures.mjs';

const [html, sortie, cas] = process.argv.slice(2);
assert(html && sortie && ['vegetation', 'bords'].includes(cas), 'Usage : HTML SORTIE vegetation|bords');
const vegetation = cas === 'vegetation';
const circuit = catalogueJeu.findIndex(c => c.id === (vegetation ? 'grand-huit' : 'route-des-cimes'));
assert(circuit >= 0, 'Circuit de référence absent');
const ecarts = [-30, -12, -6, 0, 6, 12, 30];
const prises = vegetation
  ? ['octa', 'maillage', 'octa-sans-ombres-ferro'].flatMap(mode => ecarts.map(ecart => ({mode, ecart})))
  : ['versant', 'sous-chaussee', 'virage-9', 'virage-10'].map(pose => ({pose}));
const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', sortie,
  '--scenario', 'piste', '--taille', '960,600', '--circuit', String(circuit), '--qualite', 'high',
  '--saison', 'ete', '--moment', vegetation ? 'jour' : 'nuit', '--meteo', 'sec', '--graine', '18496',
  '--depart', vegetation ? '160' : '3100', '--retro', 'non', '--vitesse', '0', '--chauffe', '2',
  '--images', String(prises.length), '--pas', String(1 / 60), '--attendre', '240000']);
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
      // Figer la phase graphique sans faire reculer l'horloge de simulation.
      if (fx) fx = {...fx, time: 1};
      const options = globalThis.__LUMIERE_SANS_OMBRES && fx
        ? {...fx, shadows: false, ombreLoin: false, ombreProche: null, contacts: null} : fx;
      return dessiner.call(this, cam, objets, options);
    };
    for (const id of ['hud', 'retroviseurs']) document.getElementById(id)?.style.setProperty('visibility', 'hidden');
    return true;
  })()`);
  if (vegetation) {
    const sujet = await evaluer(`(() => {
      const B = BITUME, S = BITUME_JEU.session, ref = B.circuit.echantillon(S.c, 160);
      const lots = S.sc.decor.lots.filter(l => l.foret && l.lisiere && l.typeForet === 0 && !l.nu);
      lots.sort((a, b) => Math.hypot(a.centre[0] - ref.x, a.centre[2] - ref.z)
        - Math.hypot(b.centre[0] - ref.x, b.centre[2] - ref.z));
      if (!lots.length) throw Error('Aucun houppier de référence');
      const l = lots[0]; return {centre: l.centre.slice(), rayon: l.rayon, variante: l.varianteForet};
    })()`);
    const b = 10 * Math.PI / 180;
    return {sujet, prises: prises.map(p => {
      const distance = 135 + 8 * sujet.variante + p.ecart;
      return {...p, distance, camera: {
        pos: sujet.centre.map((v, k) => v + (distance + sujet.rayon) * [0, Math.sin(b), Math.cos(b)][k]),
        yaw: 0, pitch: -b, fov: 60, roll: 0
      }};
    })};
  }
  const cibles = await evaluer(`(() => {
    const c = BITUME_JEU.session.c, e9 = BITUME.circuit.echantillon(c, 2942), e10 = BITUME.circuit.echantillon(c, 3359);
    return {e9, e10};
  })()`);
  const viser = (pos, cible, fov = 60) => {
    const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2];
    return {pos, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov, roll: 0};
  };
  const cameras = [
    viser([1339, 182.2, -2142.55], [1323, 202, -2183.51]),
    viser([1340, 198, -2160], [1323, 204, -2183.51]),
    viser([cibles.e9.x, cibles.e9.y + 1.2, cibles.e9.z], [1323, 202, -2183.51]),
    viser([cibles.e10.x, cibles.e10.y + 1.2, cibles.e10.z], [1323, 202, -2183.51])
  ];
  return {cibles, prises: prises.map((p, i) => ({...p, camera: cameras[i]}))};
};

o.avantImage = async ({evaluer, i, rapport}) => {
  const p = rapport.initialisation.prises[i];
  await evaluer(`(() => {
    BITUME_JEU.camera = () => (${JSON.stringify(p.camera)});
    BITUME.foretsOcta.mode = ${JSON.stringify(p.mode === 'maillage' ? 'maillage' : 'octa')};
    // L'ombre propre de l'atlas d'imposteur demeure ; seules les cartes FERRO sont coupées.
    globalThis.__LUMIERE_SANS_OMBRES = ${p.mode === 'octa-sans-ombres-ferro'};
    // Garder une horloge monotone ; le crochet de rendu fixe la phase du vent.
    for (let k = 0; k < 3; k++) __BITUME_CAPTURE.avancer(1000 / 60);
    return true;
  })()`);
  await evaluer('BITUME_JEU.rendu.gpu.device.queue.onSubmittedWorkDone().then(() => true)');
};
o.observer = async ({evaluer, i, rapport}) => ({...rapport.initialisation.prises[i], ...await evaluer(`(async () => {
  const J = BITUME_JEU, r = J.rendu;
  await r.gpu.device.queue.onSubmittedWorkDone();
  return {triangles: r.stats.triangles, appels: r.stats.drawCalls, ombres: r.stats.shadows,
    octa: J.session.sc.octas?.[0]?.mesure ? {...J.session.sc.octas[0].mesure} : null,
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
assert.equal(rapport.images.length, prises.length);
assert(rapport.images.every(im => im.observation.erreurs.length === 0), 'Erreur WebGPU pendant les captures');
assert(rapport.images.every(im => !im.preuvePixels.rejetNoir && im.preuveToile && !im.preuveToile.rejetNoir),
  'Présentation noire : les compteurs WebGPU ne valident pas les pixels');
if (vegetation) assert(rapport.images.some(im => im.observation.octa?.arbres > 0), 'Aucun imposteur réellement dessiné');
console.log(JSON.stringify({cas, images: rapport.images.length, environnement: rapport.environnement,
  build: rapport.build, limites: rapport.limites}, null, 2));
