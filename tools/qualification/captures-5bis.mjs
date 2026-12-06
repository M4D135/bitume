#!/usr/bin/env node
// Paires de captures WebGPU réelles avant/après (mission du 6 décembre 2026, §4) : six poses, le même
// avant (dist/bitume.html de HEAD, 0.2.450) et l'après (dist/artefact.html), à réglages et à graine
// identiques. Chaque pose attend scene.enrichi, laisse naître herbeGPU et forets Octa, chauffe 45 images
// du clipmap, confie la voiture du joueur à l'ordinateur (pilotageAuto : elle reste sur l'axe de la
// chaussée, sans collision) puis capture en 1920×1080. Les PNG sont convertis en JPEG qualité 78 (sips).
//   node tools/qualification/captures-5bis.mjs --poses 1,2 --builds avant,apres --sortie .../preuves
import { capturer } from '../controle-visuel.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const AVANT = '/tmp/bitume-x10-20261206/avant-0.2.450.html';
const APRES = path.join(RACINE, 'dist/artefact.html');
const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium'].find(existsSync) || 'google-chrome';

const POSES = [
  { n: 1, nom: 'grille-stands-public', circuit: 0, depart: 30, vue: 'poursuite', moment: 'jour' },
  { n: 2, nom: 'val-brule-sous-bois-tapis', circuit: 0, depart: 2500, vue: 'poursuite', moment: 'jour' },
  { n: 3, nom: 'cap-sequoia-falaises-faune', circuit: 0, depart: 6500, vue: 'poursuite', moment: 'jour' },
  { n: 4, nom: 'cockpit-fine', circuit: 0, depart: 3000, vue: 'cockpit', moment: 'jour' },
  // Grand Huit : s 1500 refermait la boucle (longueur 1533 m) sur le virage de la ligne droite de
  // départ — la voiture y explosait (passe 5) ou restait bloquée ; s 800 naît sur la longue ligne
  // droite 812–1167 et la capture tombe avant le virage. Route des Cimes : s 2000 plaçait la voiture
  // à ramper dans le lacet 2038–2164 ; s 7650 amène la capture sur l'entrée du Pont de la Gorge
  // (arche 7887–8017), dans la zone sans virage 4090–8616.
  // vitesse 30 m/s (108 km/h) pour ces deux poses : à 75 m/s (270 km/h, le défaut de la référence)
  // l'ordinateur freinait à ~2 g pendant toute la chauffe sur ces circuits sinueux et la capture
  // tombait à 18–42 km/h ; à 108 km/h la voiture accélère proprement et la pose reste dynamique.
  { n: 5, nom: 'grand-huit-crepuscule-cockpit', circuit: 9, depart: 800, vue: 'cockpit', moment: 'crepuscule', vitesse: 30 },
  { n: 6, nom: 'route-des-cimes-pont-gorge', circuit: 5, depart: 7650, vue: 'poursuite', moment: 'jour', vitesse: 30 },
];

function options(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--') || argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error('Option invalide : ' + argv[i]);
    a[argv[i].replace(/^--/, '')] = argv[i + 1];
  }
  return {
    poses: a.poses ? a.poses.split(',').map(Number) : POSES.map(p => p.n),
    builds: (a.builds || 'avant,apres').split(','),
    sortie: a.sortie ? path.resolve(a.sortie) : path.join(RACINE, 'docs/reprise/rapports/spark-longues-ombres-2026-12-06/preuves'),
    garder: a.garder !== 'non',
  };
}

// L'enrichissement du décor (herbeGPU, forets Octa, public) naît image après image : on attend
// scene.enrichi, puis on laisse la voiture à l'ordinateur et on chauffe 45 images avant la capture.
async function attendreEnrichi(evaluer, dormir) {
  for (let i = 0; i < 900; i++) {
    const etat = await evaluer(`(() => { const J = window.BITUME_JEU; return J ? { enrichi: !!(J.scene && J.scene.enrichi), ecran: J.ecran } : null; })()`);
    if (etat && etat.enrichi) return true;
    await evaluer('window.__BITUME_CAPTURE && __BITUME_CAPTURE.avancer(1000 / 30)');
    await dormir(30);
  }
  throw new Error('scene.enrichi jamais atteint');
}

function observerCapture() {
  return async ({ evaluer }) => evaluer(`(() => { const J = window.BITUME_JEU, S = J.session, id = (S.locaux || [0])[0];
    const voiture = S.course.voitures[id], etat = voiture && voiture.etat;
    return { vitesseKmh: etat ? Math.round(etat.v * 3.6) : null, phase: S.course.phase,
      herbeGPU: !!(J.scene && J.scene.prairies && J.scene.prairies[0]),
      foretsOcta: !!(J.scene && J.scene.octas && J.scene.octas[0]),
      public: J.scene && J.scene.public ? J.scene.public.n : 0, enrichi: !!(J.scene && J.scene.enrichi) }; })()`);
}

async function capturerUnePose(pose, build, sortie) {
  const url = build === 'avant' ? AVANT : APRES;
  if (!existsSync(url)) throw new Error('Build absent : ' + url);
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const rapport = await capturer({
    url: 'file://' + url, sortie, reference: null, chrome: CHROME, angle: 'native', attendre: 240000,
    scenario: 'piste', taille: [1920, 1080], images: 1, pas: 0.1, chauffe: 45,
    referenceJeu: { graine: 17017, circuit: pose.circuit, qualite: 'high', mode: 'solo', vue: pose.vue, vue2: pose.vue,
      meteo: 'sec', moment: pose.moment, saison: 'ete', partage: 'haut-bas', retro: 'oui', decor: 'enrichi',
      depart: pose.depart, vitesse: pose.vitesse ?? 75 },
    initialiser: async ({ evaluer }) => {
      await attendreEnrichi(evaluer, dormir);
      await evaluer('BITUME_JEU.pilotageAuto = true; BITUME_JEU.pauseAuto = false; BITUME_JEU.mesures = false; true');
      return { enrichi: true, pilotageAuto: true };
    },
    observer: observerCapture(),
  });
  return rapport;
}

const o = options(process.argv.slice(2));
mkdirSync(o.sortie, { recursive: true });
// Les lots se succèdent : le récapitulatif existant est fusionné, pose et build remplacés.
const fichierResume = path.join(o.sortie, 'captures-5bis-rapport.json');
let resume = { format: 'bitume-captures-5bis', date: new Date().toISOString(), avant: AVANT, apres: APRES, paires: [] };
if (existsSync(fichierResume)) { try { resume = JSON.parse(readFileSync(fichierResume, 'utf8')); } catch { /* récapitulatif neuve */ } }
resume.date = new Date().toISOString(); resume.avant = AVANT; resume.apres = APRES; resume.paires = resume.paires || [];
for (const n of o.poses) {
  const pose = POSES.find(p => p.n === n);
  if (!pose) throw new Error('Pose inconnue : ' + n);
  for (const build of o.builds) {
    const dossier = path.join('/tmp/bitume-x10-20261206', `capture-5bis-${n}-${build}`);
    if (existsSync(dossier)) execFileSync('rm', ['-rf', dossier]);
    process.stderr.write(`pose ${n} « ${pose.nom} » · ${build}\n`);
    const rapport = await capturerUnePose(pose, build, dossier);
    if (rapport.fatal) throw new Error(`pose ${n} ${build} : ${rapport.fatal}`);
    const image = rapport.images[rapport.images.length - 1];
    const observation = image.observation || {};
    const png = readFileSync(path.join(dossier, image.fichier));
    const jpg = path.join(o.sortie, `5bis-${n}-${pose.nom}-${build}.jpg`);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '78', path.join(dossier, image.fichier), '--out', jpg]);
    const octets = readFileSync(jpg).length;
    resume.paires = resume.paires.filter(p => !(p.pose === n && p.build === build));
    resume.paires.push({ pose: n, nom: pose.nom, build, circuit: pose.circuit, depart: pose.depart, vue: pose.vue, vitesse: pose.vitesse ?? 75,
      moment: pose.moment, fichier: path.basename(jpg), octets, sha256: createHash('sha256').update(readFileSync(jpg)).digest('hex').slice(0, 16),
      observation, alertes: rapport.alertes.length, erreurs: rapport.erreurs.length,
      buildSha256: rapport.build ? rapport.build.sha256.slice(0, 16) : null });
    if (o.garder) writeFileSync(path.join(o.sortie, `5bis-${n}-${pose.nom}-${build}-rapport.json`), JSON.stringify({ ...rapport, url: undefined }, null, 1));
    process.stderr.write(`  → ${path.basename(jpg)} (${Math.round(octets / 1024)} Ko) · v=${observation.vitesseKmh} km/h · herbeGPU=${observation.herbeGPU} octa=${observation.foretsOcta} public=${observation.public}\n`);
  }
}
writeFileSync(path.join(o.sortie, 'captures-5bis-rapport.json'), JSON.stringify(resume, null, 2) + '\n');
const total = resume.paires.reduce((s, p) => s + p.octets, 0);
console.log(JSON.stringify({ paires: resume.paires.length, moTotal: +(total / 1048576).toFixed(2), resume: path.join(o.sortie, 'captures-5bis-rapport.json') }, null, 2));