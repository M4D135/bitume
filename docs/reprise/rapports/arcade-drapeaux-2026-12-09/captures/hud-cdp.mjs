#!/usr/bin/env node
// Captures du HUD (lots L5/L6, 9 décembre 2026) par un pilote CDP léger : le banc WebGPU de cette
// machine perd son périphérique (« Device was destroyed ») dès la première image, même sur la page de
// base et avec l'outil nu — c'est environnemental, pas du lot. Le HUD étant du DOM, la scene 3D est
// rendue en WebGL2 (gabarit « ?moteur=webgl2 », fourchette prévue par src/jeu.js), bien plus stable
// sous SwiftShader GL. Aucune performance matérielle n'est revendiquée : poses identiques seulement.
//
//   node hud-cdp.mjs <page.html> <dossier-sortie> <nom-de-la-seance>
//
// Séances (mêmes paramètres : graine 17017, circuit 0, départ 800 m, allure 75, qualité low) :
//   base      page de base (0.2.451) : HUD tel qu'il était, profil synthétique pour l'écart ;
//   course    page du lot : 25 s de course, écart en direct, secteurs, radar ; voiture 4 en feu
//             interrompue : bandeau « voiture de sécurité » ;
//   bleu      page du lot : un rival revient d'un tour (bandeau « drapeau bleu »), palette
//             daltonienne armée (pastilles du plan, du classement et du radar).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { horlogeCapture, attendreDemarrage } from '../../../../../tools/controle-visuel.mjs';

const [page, sortie, seance] = process.argv.slice(2);
if (!page || !sortie || !seance) { console.error('usage : hud-cdp.mjs <page.html> <dossier> <seance>'); process.exit(2); }
const DOSSIER = path.resolve(sortie, seance);
rmSync(DOSSIER, { recursive: true, force: true });
mkdirSync(DOSSIER, { recursive: true });

const REFERENCE = { graine: 17017, circuit: 0, qualite: 'low', mode: 'solo', vue: 'poursuite', vue2: 'poursuite',
  meteo: 'sec', moment: 'jour', saison: 'ete', partage: 'haut-bas', retro: 'non', decor: 'reference',
  depart: 800, vitesse: 75 };
const dormir = ms => new Promise(r => setTimeout(r, ms));

const navigateur = spawn('/usr/bin/google-chrome', [
  '--headless=new', '--enable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox',
  '--remote-debugging-port=0', '--user-data-dir=' + mkdtemp(), '--window-size=960,540', '--hide-scrollbars',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-features=Vulkan,DefaultANGLEVulkan',
  'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
function mkdtemp() { return '/tmp/bitume-hud-' + process.pid; }
let stderr = '';
navigateur.stderr.on('data', d => { stderr = (stderr + d.toString()).slice(-2000); });

let ws = null, identifiant = 0;
const demandes = new Map();
function envoyer(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++identifiant, delai = setTimeout(() => { demandes.delete(id); reject(new Error('DevTools expiré : ' + method)); }, 240000);
    demandes.set(id, { resolve, reject, delai });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluer(expression) {
  const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
}

let port = null;
const finAttente = Date.now() + 30000;
while (Date.now() < finAttente) {
  try { port = Number(readFileSync('/tmp/bitume-hud-' + process.pid + '/DevToolsActivePort', 'utf8').split('\n')[0]); } catch { /* démarrage */ }
  if (port) break;
  await dormir(80);
}
if (!port) throw new Error('Port DevTools introuvable : ' + stderr);
const liste = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const cible = liste.find(t => t.type === 'page');
ws = new WebSocket(cible.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
ws.onmessage = e => {
  const m = JSON.parse(e.data), attente = demandes.get(m.id);
  if (attente) { demandes.delete(m.id); clearTimeout(attente.delai); m.error ? attente.reject(new Error(m.error.message)) : attente.resolve(m.result); }
};
await envoyer('Runtime.enable');
await envoyer('Page.enable');
await envoyer('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: horlogeCapture(REFERENCE.graine) });
await envoyer('Page.navigate', { url: 'file://' + path.resolve(page) + '?moteur=webgl2' });
const demarrage = await attendreDemarrage(evaluer, 120000);
console.log('démarrage :', JSON.stringify(demarrage));

await evaluer('__BITUME_CAPTURE.reinitialiser(); true');
const reference = await evaluer(`BITUME_JEU.reference(${JSON.stringify(REFERENCE)})`);
await evaluer('BITUME_JEU.pauseAuto = false; BITUME_JEU.mesures = false; true');
const backend = await evaluer('BITUME_JEU.rendu.stats.backend');
console.log('backend :', backend, '· référence :', JSON.stringify(reference).slice(0, 160));

// 25 s de course par tranches de cinq secondes (un bloc trop long perd le périphérique graphique).
for (let k = 0; k < 5; k++) await evaluer('BITUME_JEU.avancer(5, true)');
const preparation = await evaluer(`(() => {
  const S = BITUME_JEU.session, co = S.course, c = co.c;
  const n = Math.ceil(c.longueur / 10) + 2, prof = new Float32Array(n);
  for (let k = 0; k < n; k++) prof[k] = 12 + k * .30;
  S.profilMeilleur = prof;
  return { horloge: +co.horloge.toFixed(2), phase: co.phase, backend: BITUME_JEU.rendu.stats.backend };
})()`);
console.log('préparation :', JSON.stringify(preparation));

const preuves = { seance, page, reference, preparation, images: [] };
if (seance === 'course') {
  // Sous PhysX, le monde garde la vitesse des caisses : geler une voiture n'y est pas représentatif.
  // La machine à états des drapeaux est prouvée par verifications/drapeaux.test.mjs ; ici l'état
  // « voiture de sécurité » est disposé pour montrer le bandeau et le HUD (crochet de capture).
  preuves.drapeaux = await evaluer(`(() => {
    const co = BITUME_JEU.session.course;
    co.drapeaux.etat = 'securite';
    co.drapeaux.securiteFin = co.horloge + 120;
    co.drapeaux.jusquA = co.horloge + 120;
    return { etat: co.drapeaux.etat };
  })()`);
  console.log('drapeaux disposés :', JSON.stringify(preuves.drapeaux));
}
if (seance === 'bleu') {
  preuves.bleu = await evaluer(`(() => {
    const co = BITUME_JEU.session.course;
    const v = co.voitures[1];
    v.passages = 1; v.maxPassages = 1;
    BITUME_JEU.reglages.daltonisme = 'deuteranopie';
    return { passages: v.passages, daltonisme: BITUME_JEU.reglages.daltonisme };
  })()`);
  console.log('bleu armé :', JSON.stringify(preuves.bleu));
}

for (let i = 0; i < 6; i++) {
  await evaluer('__BITUME_CAPTURE.avancer(1000 / 30)');
  await evaluer('__BITUME_CAPTURE.avancer(1000 / 30)');
  const etat = await evaluer(`(() => {
    const S = BITUME_JEU.session, co = S.course, H = document.getElementById('hud');
    const bandeau = document.getElementById('h-drapeau');
    const radar = H.querySelector('canvas[aria-label="Radar de proximité"]');
    return { ecran: BITUME_JEU.ecran, phase: co.phase, drapeaux: co.drapeaux ? co.drapeaux.etat : null,
      bleu: co.drapeaux ? [...co.drapeaux.bleu] : null,
      bandeau: bandeau ? { texte: bandeau.textContent, visible: !bandeau.hidden, fond: bandeau.style.background } : null,
      radar: radar ? { presente: true, cache: radar.hidden } : null,
      ecart: document.getElementById('h-delta')?.textContent,
      secteurs: [...document.querySelectorAll('#h-secteurs i')].map(i => i.getAttribute('data-c')),
      classement: [...H.querySelectorAll('#classement li')].slice(0, 3).map(li => li.textContent.trim().slice(0, 40)) };
  })()`);
  const capture = await envoyer('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const fichier = String(i).padStart(2, '0') + '.png';
  writeFileSync(path.join(DOSSIER, fichier), Buffer.from(capture.data, 'base64'));
  preuves.images.push({ fichier, etat });
  console.log('image', i, '·', JSON.stringify(etat).slice(0, 220));
}
writeFileSync(path.join(DOSSIER, 'preuve.json'), JSON.stringify(preuves, null, 1) + '\n');
try { process.kill(-navigateur.pid, 'SIGKILL'); } catch { navigateur.kill('SIGKILL'); }
console.log('captures :', DOSSIER);