// node tools/qualification/t3-octa-variantes.mjs HTML SORTIE
// Captures A/B dans une seule page : pour chaque pose de t3-octa-vues, les modes du diagnostic T3
// (BITUME.foretsOcta.mode) se succèdent au même cadrage. Un suffixe « +sansloin » coupe l'ombre
// lointaine précalculée du moteur pour cette prise (diagnostic seulement).
// Variables : T3_MODES (maillage,octa), T3_POSES (toutes), T3_SAISON (ete), T3_CIRCUIT, T3_PLUIE=oui,
// T3_MOMENT (jour, crepuscule ou nuit).
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture, capturer} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';

const [html, sortie] = process.argv.slice(2);
if (!html || !sortie) throw Error('Usage : node tools/qualification/t3-octa-variantes.mjs HTML SORTIE');
const env = process.env, pluie = env.T3_PLUIE === 'oui';
const circuits = {'grand-huit': [9, 0], marseille: [1, 1], 'nord-atlantique': [4, 2]};
const [circuit, type] = circuits[env.T3_CIRCUIT || 'grand-huit'];
const toutes = ['cockpit', 'proche', 'avant-seuil', 'apres-seuil', 'lointain', 'rotation-44', 'rotation-46', 'contrechamp', 'plongee'];
const poses = env.T3_POSES ? env.T3_POSES.split(',') : toutes;
const modes = (env.T3_MODES || 'maillage,octa').split(',');
assert(poses.every(p => toutes.includes(p)), 'Pose inconnue');
const prises = poses.flatMap(pose => modes.map(mode => ({pose, mode})));
const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', sortie, '--scenario', 'piste',
  '--angle', 'native', '--taille', '1280,800', '--circuit', String(circuit), '--saison', env.T3_SAISON || 'ete', '--meteo', pluie ? 'pluie' : 'sec', '--moment', env.T3_MOMENT || 'jour',
  '--graine', '18496', '--depart', '160', '--retro', 'oui', '--vitesse', '0', '--images', String(prises.length), '--chauffe', '16',
  '--pas', String(1 / 60), '--attendre', '120000']);
o.referenceJeu.pilote = false;
o.avantNavigation = ({envoyer}) => envoyer('Page.addScriptToEvaluateOnNewDocument', {source: '(' + installerPassageDetectionBanc.toString() + ')()'});
function cible(type) {
  const J = BITUME_JEU, S = J.session, ref = BITUME.circuit.echantillon(S.c, 160);
  const lots = S.sc.decor.lots.filter(l => l.foret && l.lisiere && l.typeForet === type);
  lots.sort((a, b) => Math.hypot(a.centre[0] - ref.x, a.centre[2] - ref.z) - Math.hypot(b.centre[0] - ref.x, b.centre[2] - ref.z));
  const lot = lots[0]; if (!lot) throw Error('Parcelle de l’essence demandée introuvable');
  return {centre: lot.centre.slice(), rayon: lot.rayon, v: lot.varianteForet};
}
o.initialiser = async ({evaluer}) => {
  await evaluer(`(async()=>{const fin=performance.now()+30000;
    while(document.getElementById('glace-g').width===300 && performance.now()<fin)await new Promise(r=>setTimeout(r,20));
    if(document.getElementById('glace-g').width===300)throw Error('Moteur des glaces indisponible');
  })()`);
  // Diagnostic : l'option ombreLoin du moteur est lue à chaque appel de draw.
  await evaluer(`(()=>{const r=BITUME_JEU.rendu,draw=r.draw;r.draw=function(cam,objets,fx){
    return draw.call(this,cam,objets,globalThis.__T3_SANS_LOIN&&fx?{...fx,ombreLoin:false}:fx);};return true;})()`);
  const sujet = await evaluer('(' + cible.toString() + ')(' + type + ')');
  const limite = 135 + 8 * sujet.v;
  const cadrages = {proche: [15, 0, 20], 'avant-seuil': [limite - 1, 0, 10], 'apres-seuil': [limite + 1, 0, 10], lointain: [270, 0, 10],
    'rotation-44': [270, 44, 10], 'rotation-46': [270, 46, 10], contrechamp: [270, 180, 10], plongee: [270, 85, 64]};
  const camera = pose => {
    if (pose === 'cockpit') return null;
    const [dist, az, el] = cadrages[pose], a = az * Math.PI / 180, b = el * Math.PI / 180, r = dist + sujet.rayon;
    const pos = sujet.centre.map((v, k) => v + r * [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)][k]);
    return {pos, yaw: -a || 0, pitch: -b, fov: 60, roll: 0};
  };
  return {sujet, prises: prises.map(p => ({...p, camera: camera(p.pose)}))};
};
o.avantImage = async ({evaluer, i, rapport}) => {
  const p = rapport.initialisation.prises[i], [mode, option] = p.mode.split('+');
  await evaluer(`BITUME_JEU.camera=${p.camera ? '()=>(' + JSON.stringify(p.camera) + ')' : 'null'};
    BITUME.foretsOcta&&(BITUME.foretsOcta.mode=${JSON.stringify(mode)});globalThis.__T3_SANS_LOIN=${option === 'sansloin'};true`);
  await evaluer('for(let i=0;i<3;i++)__BITUME_CAPTURE.avancer(1000/60);true');
  if (p.pose !== 'cockpit') await evaluer("for(const id of ['hud','retroviseurs'])document.getElementById(id)?.style.setProperty('visibility','hidden');true");
};
o.observer = async ({evaluer, i, rapport}) => ({...rapport.initialisation.prises[i], ...await evaluer(`(async()=>{
  const J=BITUME_JEU,r=J.rendu;await r.gpu.device.queue.onSubmittedWorkDone();
  return {triangles:r.stats.triangles,appels:r.stats.drawCalls,octa:J.session.sc.octas?.[0]?.mesure?{...J.session.sc.octas[0].mesure}:null,
    ombresPhoto:r.stats.ombresPhoto?{...r.stats.ombresPhoto}:null,erreurs:r.stats.errorEvents};
})()`)});
const r = await capturer(o);
assert(!r.fatal, r.fatal); assert.deepEqual(r.erreurs, []); assert.equal(r.environnement.logiciel, false);
console.log(JSON.stringify(r.images.map(im => ({fichier: im.fichier, ...im.observation, camera: undefined})), null, 0));
