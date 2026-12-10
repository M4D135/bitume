#!/usr/bin/env node
/* BITUME — mission Spark SOLS-COCKPIT 10/12/2026, partie B (cockpit) : captures avant/après
   à MÊMES poses, pour le choix de David.

   Deux poses prescrites, même état, même graine, même caméra (la vraie caméra du siège) :
     - ligne-droite : volant 0, voiture à l'abscisse 280 du circuit 0, 35 m/s ;
     - epingle-braquage-maximal : volant +1 (braquage maximal, course ±91,7°).

   Hôte : Chrome headless sans drapeaux WebGPU — le rendu de cette machine est WebGL2 (le
   périphérique WebGPU SwiftShader meurt en headless ici ; tools/controle-visuel.mjs l'exige
   et n'est donc pas utilisable sur cet hôte). Aucune performance matérielle n'est revendiquée
   par ces captures : l'horloge rAF est commandée (tools/controle-visuel.mjs, horlogeCapture),
   la simulation est gelée (S.acc = -1) et l'état est prescrit par tools/captures-habitacle.mjs
   (preparerHabitacle : aucune conduite simulée, aucune source du jeu modifiée).

   Les PNG viennent de Page.captureScreenshot (page entière). L'export de la toile #scene est
   écarté : en WebGL2 sans preserveDrawingBuffer, toDataURL rend une image noire après composition.
   Session Chrome par pose, profil jetable, arrêt par PID du groupe — jamais par motif de commande.

   Usage : node capturer-cockpit.mjs <bitume.html> --sortie dossier [--chrome binaire] [--taille 1280,720] */
import { horlogeCapture } from '../../../../../tools/controle-visuel.mjs';
import { preparerHabitacle } from '../../../../../tools/captures-habitacle.mjs';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), page = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (!page) { console.error('usage : node capturer-cockpit.mjs <bitume.html> --sortie dossier [--chrome bin] [--taille l,h]'); process.exit(2); }
const sortie = path.resolve(opt('sortie', path.join(ici, 'captures-cockpit')));
const chrome = opt('chrome') || process.env.CHROME || '/usr/bin/google-chrome';
const taille = (opt('taille', '1280,720')).split(',').map(Number);
const graineCible = 17017;
mkdirSync(sortie, { recursive: true });

const POSES = [
  { id: 'ligne-droite', cockpit: true, volant: 0, images: 1, chauffe: 24, pas: 1 / 60, fov: 40 },
  { id: 'epingle-braquage-maximal', cockpit: true, volant: 1, images: 1, chauffe: 24, pas: 1 / 60, fov: 40 }
];

const REFERENCE = { circuit: 0, graine: graineCible, qualite: 'high', mode: 'solo', vue: 'cockpit',
  meteo: 'sec', moment: 'jour', saison: 'ete', retro: 'oui', decor: 'enrichi', depart: 280, vitesse: 35 };

async function capturerPose(s) {
  const dossier = path.join(sortie, s.id);
  mkdirSync(dossier, { recursive: true });
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-cockpit-'));
  const args = ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil,
    '--window-size=' + taille.join(','), '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
  const proc = spawn(chrome, args, { stdio: 'ignore', detached: true });
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  let ws, suivant = 1; const req = new Map(), erreurs = [];
  const envoyer = (method, params = {}) => new Promise((ok, ko) => {
    const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async e => {
    const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  const rapport = { format: 'bitume-cockpit-capture', pose: s.id, date: new Date().toISOString(), page: pathToFileURL(path.resolve(page)).href,
    taille, graine: graineCible, horloge: 'rAF commandée (aucune performance matérielle qualifiée)', images: [], limites: [
      'Rendu logiciel WebGL2 de cet hôte : aucune performance GPU n’est qualifiée par ces images.',
      'État prescrit et simulation gelée : aucune conduite ni physique n’est mise en cause.',
      'Deux builds, mêmes pose, graine et état : seules les sources du cockpit diffèrent.'] };
  try {
    let port = null;
    for (let i = 0; i < 300 && !port; i++) {
      try { port = Number(readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { await dormir(50); }
    }
    if (!port) throw new Error('Port DevTools introuvable');
    const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && req.has(m.id)) { const q = req.get(m.id); req.delete(m.id); m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push((m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 300));
    };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: taille[0], height: taille[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: horlogeCapture(graineCible) });
    await envoyer('Page.navigate', { url: pathToFileURL(path.resolve(page)).href });
    // Démarrage : l'écran titre attend les rAF du voile ; la détection graphique est annulée.
    const fin = Date.now() + 120000;
    for (;;) {
      const etat = await evaluer(`(() => { const J = window.BITUME_JEU; if (!J) return null;
        J.reglages.demo = 'non'; J.pauseAuto = false;
        const d = document.getElementById('autodetection');
        if (J.ecran === 'detection' && d && !d.hidden) document.getElementById('detection-annuler').click();
        return { ecran: J.ecran, rendu: !!J.rendu, chargement: J.chargement ? !J.chargement.enCours : true }; })()`);
      if (etat && etat.ecran === 'titre' && etat.rendu && etat.chargement) break;
      if (Date.now() > fin) throw new Error('Démarrage inachevé : ' + JSON.stringify(etat));
      await evaluer('window.__BITUME_CAPTURE?.avancer(1000 / 60)');
      await dormir(20);
    }
    rapport.environnement = await evaluer(`(() => { const r = BITUME_JEU.rendu, st = r.stats || {};
      return { navigateur: navigator.userAgent, backend: st.backend ?? null,
        deviceLost: st.deviceLost ?? null, erreurs: (st.errorEvents || []).slice(0, 3) }; })()`);
    await evaluer('__BITUME_CAPTURE.reinitialiser(); true');
    rapport.referenceJeu = await evaluer(`BITUME_JEU.reference(${JSON.stringify(REFERENCE)}); true`) &&
      await evaluer(`(() => { const J = BITUME_JEU; return { ecran: J.ecran, type: J.session && J.session.type }; })()`);
    // PhysX s'initialise en arrière-plan : même promesse attendue avant le premier pas.
    rapport.physx = await evaluer(`(async () => { if (!window.FPhysX || !FPhysX.init) return { disponible: false };
      let erreur = null; try { await FPhysX.init(); } catch (e) { erreur = String(e.message || e); }
      const s = FPhysX.status(); return { disponible: true, ready: !!s.ready, version: s.version, erreur }; })()`);
    rapport.initialisation = await evaluer(`(() => (${preparerHabitacle.toString()})(${JSON.stringify(s)}))()`);
    for (let n = 0; n < s.chauffe; n++) await evaluer('__BITUME_CAPTURE.avancer(1000 / 60)');
    await evaluer(`__BITUME_CAPTURE.avancer(${s.pas * 1000}); true`);
    const capture = await envoyer('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const nomPage = path.join(dossier, 'page.png');
    writeFileSync(nomPage, Buffer.from(capture.data, 'base64'));
    // Pas d'export de toile : en WebGL2 sans preserveDrawingBuffer, toDataURL vide le tampon
    // après composition (image noire). Page.captureScreenshot est l'export valide sur cet hôte.
    rapport.observation = await evaluer(`(() => { const J = BITUME_JEU, S = J.session;
      return { champ: J.reglages.champ, champRevu: J.reglages.champRevu ?? null, secousses: J.reglages.secousses,
        vue: J.vue, ecran: J.ecran, horloge: S && S.course ? +S.course.horloge.toFixed(3) : null,
        joueur: S && S.course ? { s: +S.course.voitures[S.suivie].etat.s.toFixed(1), v: +S.course.voitures[S.suivie].etat.v.toFixed(2),
          volant: S.course.voitures[S.suivie].etat.volant } : null }; })()`);
    rapport.images = [{ page: nomPage }];
    rapport.erreursPage = erreurs.slice(0, 20);
  } catch (e) {
    rapport.fatal = String(e && e.stack || e);
    rapport.erreursPage = erreurs.slice(0, 20);
    process.exitCode = 1;
  } finally {
    try { ws && ws.close(); } catch { /* déjà fermé */ }
    try { process.kill(-proc.pid, 'SIGKILL'); } catch { /* déjà arrêté */ }
    await dormir(100);
    try { rmSync(profil, { recursive: true, force: true }); } catch { /* le dossier reste */ }
    writeFileSync(path.join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n');
  }
  return rapport;
}

const global = { sortie, poses: [], echec: false };
for (const s of POSES) {
  const r = await capturerPose(s);
  global.poses.push({ id: s.id, fatal: r.fatal || null, images: r.images.length, backend: r.environnement?.backend ?? null, observation: r.observation ?? null });
  process.stderr.write(`${s.id} : ${r.images.length} image(s), backend ${r.environnement?.backend ?? '?'}${r.fatal ? ' — FATAL ' + r.fatal.split('\n')[0] : ''}\n`);
  if (r.fatal || !r.images.length) global.echec = true;
}
global.echec = global.echec || !global.poses.length || global.poses.some(p => p.fatal || !p.images);
writeFileSync(path.join(sortie, 'rapport-cockpit.json'), JSON.stringify(global, null, 2) + '\n');
console.log(JSON.stringify(global, null, 2));
process.exitCode = global.echec ? 1 : 0;
