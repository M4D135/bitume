// node tools/qualification/t3-ab-page.mjs HTML SORTIE
// Banc A/B dans une seule page : même navigateur, même pose, simulation figée (S.acc < 0).
// Les modes du diagnostic T3 (BITUME.foretsOcta.mode) alternent par blocs d'images dans un ordre
// tiré à chaque tour ; chaque image attend la fin du travail GPU, puis le timestamp WebGPU du
// moteur principal est relevé. Une dérive lente du poste touche alors tous les modes du même tour.
// Variables : T3_TOURS (12), T3_IMAGES (40), T3_CHAUFFE (8), T3_MODES (maillage,octa,sans-couronnes,sans-foret),
// T3_SAISON (ete), T3_CIRCUIT (grand-huit|marseille|nord-atlantique), T3_RETRO (oui), T3_QUALITE (high),
// T3_CAMERA (JSON {pos,yaw,pitch,fov} ; vue du cockpit si absente), T3_POSE (lointain, plongee… : cadrage de
// t3-octa-variantes autour de la parcelle de lisière la plus proche du départ), T3_TAILLE (1280,800),
// T3_FLUX (0 : chaque image attend la fin du GPU ; n : n images en vol, le GPU ne chôme plus entre deux images).
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture, capturer} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';

const [html, sortie] = process.argv.slice(2);
if (!html || !sortie) throw Error('Usage : node tools/qualification/t3-ab-page.mjs HTML SORTIE');
const env = process.env;
const tours = Number(env.T3_TOURS || 12), images = Number(env.T3_IMAGES || 40), chauffe = Number(env.T3_CHAUFFE || 8);
const modes = (env.T3_MODES || 'maillage,octa,sans-couronnes,sans-foret').split(',');
const circuits = {'grand-huit': [9, 0], marseille: [1, 1], 'nord-atlantique': [4, 2]};
assert(circuits[env.T3_CIRCUIT || 'grand-huit'], 'Circuit inconnu');
const [circuit, essence] = circuits[env.T3_CIRCUIT || 'grand-huit'];
const pose = env.T3_POSE || null, flux = Number(env.T3_FLUX || 0);
let camera = env.T3_CAMERA ? JSON.parse(env.T3_CAMERA) : null;
mkdirSync(sortie, {recursive: true});

const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', join(sortie, 'capture'),
  '--scenario', 'piste', '--angle', 'native', '--taille', env.T3_TAILLE || '1280,800', '--circuit', String(circuit),
  '--saison', env.T3_SAISON || 'ete', '--meteo', 'sec', '--graine', '18496', '--depart', '160', '--retro', env.T3_RETRO || 'oui',
  '--qualite', env.T3_QUALITE || 'high', '--vitesse', '0', '--images', '2', '--chauffe', '16', '--pas', String(1 / 60), '--attendre', '120000']);
o.referenceJeu.pilote = false;
o.avantNavigation = ({envoyer}) => envoyer('Page.addScriptToEvaluateOnNewDocument', {source: '(' + installerPassageDetectionBanc.toString() + ')()'});
o.initialiser = async ({evaluer}) => {
  await evaluer(`(async()=>{const fin=performance.now()+30000;
    while(document.getElementById('glace-g').width===300 && performance.now()<fin)await new Promise(r=>setTimeout(r,20));
    if(document.getElementById('glace-g').width===300)throw Error('Moteur des glaces indisponible');
  })()`);
  if (pose) {
    // Même sujet et mêmes cadrages que t3-octa-variantes.mjs.
    const sujet = await evaluer(`(()=>{const S=BITUME_JEU.session,ref=BITUME.circuit.echantillon(S.c,160);
      const lots=S.sc.decor.lots.filter(l=>l.foret&&l.lisiere&&l.typeForet===${essence});
      lots.sort((a,b)=>Math.hypot(a.centre[0]-ref.x,a.centre[2]-ref.z)-Math.hypot(b.centre[0]-ref.x,b.centre[2]-ref.z));
      if(!lots[0])throw Error('Parcelle introuvable');return {centre:lots[0].centre.slice(),rayon:lots[0].rayon,v:lots[0].varianteForet};})()`);
    const cadrages = {lointain: [270, 0, 10], 'rotation-44': [270, 44, 10], contrechamp: [270, 180, 10], plongee: [270, 85, 64], survol: [420, 30, 24]};
    assert(cadrages[pose], 'Pose inconnue');
    const [dist, az, el] = cadrages[pose], a = az * Math.PI / 180, b = el * Math.PI / 180, r = dist + sujet.rayon;
    camera = {pos: sujet.centre.map((v, k) => v + r * [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)][k]), yaw: -a || 0, pitch: -b, fov: 60, roll: 0};
  }
  return {camera};
};
o.avantImage = async ({evaluer, i}) => {
  if (i === 0) await evaluer('BITUME_JEU.camera=' + (camera ? '()=>(' + JSON.stringify(camera) + ')' : 'null') + ';true');
};

// Exécuté dans la page pour un bloc : n images au même état, chacune attendue jusqu'au bout du GPU.
async function bloc({mode, n, chauffe, flux}) {
  const J = globalThis.BITUME_JEU, B = globalThis.BITUME, r = J.rendu, file = r.gpu.device.queue;
  J.session.acc = -1e9;
  const diagnostic = !!B.foretsOcta;
  if (diagnostic) B.foretsOcta.mode = mode;
  // En flux, l'image k attend la fin de l'image k − flux : le GPU enchaîne comme dans le jeu.
  const enVol = [];
  const pas = async () => {
    globalThis.__BITUME_CAPTURE.avancer(1000 / 60); enVol.push(file.onSubmittedWorkDone());
    while (enVol.length > flux) await enVol.shift();
  };
  for (let i = 0; i < chauffe; i++) await pas();
  await r.setProfiling(true);
  const triangles = [], appels = [], mur = [];
  for (let i = 0; i < n; i++) {
    const t = performance.now(); await pas(); mur.push(performance.now() - t);
    triangles.push(r.stats.triangles); appels.push(r.stats.drawCalls);
  }
  await Promise.all(enVol.splice(0)); await new Promise(res => setTimeout(res, 30));
  const p = await r.setProfiling(false);
  const octa = J.session.sc.octas?.[0]?.mesure;
  return {mode: diagnostic ? mode : 'temoin', gpu: p.samples, perdues: p.dropped, triangles, appels, mur,
    octa: octa ? {...octa} : null, erreurs: r.stats.errorEvents || []};
}

const tri = a => a.slice().sort((x, y) => x - y);
const quantile = (a, q) => { const s = tri(a); if (!s.length) return null; const k = (s.length - 1) * q, b = Math.floor(k); return s[b] + (s[Math.min(b + 1, s.length - 1)] - s[b]) * (k - b); };
const mediane = a => quantile(a, .5);
function hasard(graine) { let h = graine >>> 0; return () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; }; }
function melanger(liste, graine) { const a = liste.slice(), r = hasard(graine); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const blocs = [];
o.observer = async ({evaluer, i}) => {
  if (i !== 0) return null;
  for (let k = 0; k < tours; k++) {
    for (const mode of melanger(modes, 7919 * (k + 1))) {
      const b = await evaluer('(' + bloc.toString() + ')(' + JSON.stringify({mode, n: images, chauffe, flux}) + ')');
      blocs.push({tour: k, ...b});
      process.stderr.write(`tour ${k + 1}/${tours} ${b.mode} GPU médian ${mediane(b.gpu)?.toFixed(2)} ms, ${b.gpu.length} mesures\n`);
    }
  }
  await evaluer('BITUME.foretsOcta&&(BITUME.foretsOcta.mode="octa");true');
  return {blocs: blocs.length};
};

const r = await capturer(o);
assert(!r.fatal, r.fatal); assert.deepEqual(r.erreurs, []); assert.equal(r.environnement.logiciel, false);

// Écart de chaque mode à la référence du même tour, puis intervalle par rééchantillonnage des tours.
const reference = blocs.some(b => b.mode === 'maillage') ? 'maillage' : blocs[0].mode;
const parMode = {};
for (const b of blocs) (parMode[b.mode] ||= []).push(b);
const resume = {};
for (const [mode, liste] of Object.entries(parMode)) {
  const ecarts = liste.map(b => {
    const ref = blocs.find(x => x.tour === b.tour && x.mode === reference);
    return mediane(b.gpu) - mediane(ref.gpu);
  });
  const aleat = hasard(104729), moyennes = [];
  for (let t = 0; t < 2000; t++) { const tirage = ecarts.map(() => ecarts[Math.floor(aleat() * ecarts.length)]); moyennes.push(mediane(tirage)); }
  const tous = liste.flatMap(b => b.gpu);
  resume[mode] = {
    blocs: liste.length, mesures: tous.length, perdues: liste.reduce((s, b) => s + b.perdues, 0),
    gpuMediane: mediane(tous), gpuP95: quantile(tous, .95), murMedian: mediane(liste.flatMap(b => b.mur)),
    mediansParTour: liste.map(b => +mediane(b.gpu).toFixed(3)),
    ecartMedian: mediane(ecarts), ecartIC95: [quantile(moyennes, .025), quantile(moyennes, .975)],
    toursPlusRapides: ecarts.filter(e => e < 0).length,
    triangles: mediane(liste.flatMap(b => b.triangles)), appels: mediane(liste.flatMap(b => b.appels)),
    octa: liste.at(-1).octa
  };
}
const rapport = {outil: 't3-ab-page', html: resolve(html), environnement: r.environnement, version: r.environnement.version,
  parametres: {tours, images, chauffe, modes, circuit: env.T3_CIRCUIT || 'grand-huit', saison: env.T3_SAISON || 'ete', camera, pose, flux,
    retro: env.T3_RETRO || 'oui', qualite: env.T3_QUALITE || 'high', taille: env.T3_TAILLE || '1280,800'},
  reference, resume, blocs};
writeFileSync(join(sortie, 'ab.json'), JSON.stringify(rapport, null, 1));
const f = (x, d = 2) => x == null ? '—' : x.toFixed(d).replace('.', ',');
const lignes = ['| Mode | GPU médian | GPU p95 | Écart au ' + reference + ' (IC 95 %) | Tours plus rapides | Triangles | Appels |', '|---|---:|---:|---:|---:|---:|---:|'];
for (const [mode, s] of Object.entries(resume))
  lignes.push(`| ${mode} | ${f(s.gpuMediane)} | ${f(s.gpuP95)} | ${f(s.ecartMedian)} (${f(s.ecartIC95[0])} ; ${f(s.ecartIC95[1])}) | ${s.toursPlusRapides}/${s.blocs} | ${s.triangles} | ${s.appels} |`);
writeFileSync(join(sortie, 'ab.md'), lignes.join('\n') + '\n');
console.log(lignes.join('\n'));
