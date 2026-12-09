#!/usr/bin/env node
/* BITUME — lot « brume de chaleur » (S5, 9 décembre 2026) : captures de preuves avant/après.
   Le module src/brume-chaleur.js n'est pas dans MODULES de construire.py (le hook de src/jeu.js
   appartient à un autre chantier) : la page chargée est le build de base, et l'outil injecte le
   module dans la page puis enveloppe B.traces.dessiner — le même point de pose qu'un hook
   d'intégration (même sortie, même caméra, même horloge de la vue).
   Coupes :
     avant           — build de base seul, été jour sec (témoin : aucune brume) ;
     apres           — module injecté, même pose, même circuit, même saison (brume attendue) ;
     controle-hiver  — module injecté mais saison « hiver » : l'intensité tombe à 0, l'image
                       doit rester au témoin (porte de saison prouvée en image).
   Aucune mesure de performance : WebGPU SwiftShader meurt sur cet hôte, les images jugent la
   présence et la place des voiles, jamais des images par seconde. Une session Chrome headless
   par coupe, profil jetable, CDP, arrêt par PID du groupe — jamais par motif.

      CHROME=/usr/bin/google-chrome node brume-captures.mjs <page.html> --sortie dossier [--coupe nom] [--pose nom] */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2), page = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (!page) { console.error('usage : node brume-captures.mjs <page.html> [--sortie dossier] [--coupe nom] [--pose nom]'); process.exit(2); }
const sortie = path.resolve(opt('sortie', 'captures-brume'));
const qualite = opt('qualite', 'high');
const moment = opt('moment', 'jour');
const coupesFiltre = opt('coupe') ? [opt('coupe')] : ['avant', 'apres', 'controle-hiver'];
const posesFiltre = opt('pose') ? opt('pose').split(',') : ['cockpit-jeu', 'route-basse', 'route-haute', 'poursuite-libre'];
const taille = [960, 540], jpeg = 84;
mkdirSync(sortie, { recursive: true });
const MODULE = readFileSync(fileURLToPath(new URL('../../src/brume-chaleur.js', import.meta.url)), 'utf8');

// Poses : le joueur à s = 400, immobile ; les rivaux devant lui (sur la brume attendue).
// « jeu » = caméra du jeu (cockpit) ; les autres sont des caméras libres posées sur la route.
const POSES = {
  'cockpit-jeu': { s: 400, jeu: true },
  'route-basse': { s: 400, d: 0, h: 1.3, devant: 70, fov: 55 },
  'route-haute': { s: 400, d: 0, h: 6, devant: 50, fov: 50 },
  'poursuite-libre': { s: 400, d: 0, h: 3.2, derriere: 9, devant: 30, fov: 60 }
};

const POSER = `async (v) => {
  const B = BITUME, J = BITUME_JEU, S = J.session, co = S.course, c = co.c, L = c.longueur;
  for (const id of ['hud', 'h-fps', 'b-pause', 'tactile', 'zone-carte', 'classement']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
  // La séance rend la voiture du joueur à l'IA : sans épingles, la scène dérive entre deux
  // captures. Chaque voiture est remise à son rang et maintenue à chaque dessin de l'enveloppe.
  const rangs = co.voitures.map((x, k) => ((v.jeu ? (k === 0 ? v.s : v.s + 30 + 25 * k) : v.s + (k ? 30 + 25 * k : 0)) + L) % L);
  co.voitures.forEach((x, k) => { const e = x.etat; e.s = rangs[k]; e.v = 0; e.d = (k % 2 ? -3 : 3); });
  globalThis.__BRUME_PINS = rangs;
  const route = (s, d, h) => B.circuit.point(c, s, d, h);
  if (v.jeu) { J.camera = null; return { pos: null, cible: null, vue: 'jeu' }; }
  const pos = v.derriere ? route(v.s - v.derriere, v.d, v.h) : route(v.s, v.d, v.h);
  const cible = route(v.s + (v.devant || 60), 0, .4);
  const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2], dist = Math.hypot(dx, dy, dz);
  J.camera = () => ({ pos, yaw: Math.atan2(dx, -dz), pitch: Math.asin(dy / dist), fov: v.fov || 55 });
  await new Promise(r => { let k = 0; const f = () => (++k > 12 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  await new Promise(r => setTimeout(r, 300));
  return { pos: pos.map(n => +n.toFixed(1)), cible: cible.map(n => +n.toFixed(1)) };
}`;

// Injection : le module (IIFE autonome) puis un enveloppe de B.traces.dessiner — même contrat
// qu'un hook d'intégration. Phase figée (amorce à 12 s, puis 14 s) pour des captures reproductibles ;
// la voiture est arrêtée, le tapis roulant ne se réamorce donc pas entre les deux appels.
const ENVELOPPER = (qualite, saison) => `(() => {
  const B = BITUME, J = BITUME_JEU;
  const etat = B.brumeChaleur.creer(17017);
  globalThis.__BRUME_DEBUG = { appels: 0, force: 0, dessines: 0, ancrages: 0, soleil: null, saison: null, qualite: ${JSON.stringify(qualite)}, tours: [] };
  globalThis.__BRUME_ETAT = etat;   // sonde : alpha et phases imposés depuis l'extérieur
  const d = B.traces.dessiner;
  B.traces.dessiner = function (fx, sortie, oeil, temps, axe) {
    const r = d.apply(this, arguments);
    try {
      const S = J.session;
      if (!S || !S.course || !sortie || !oeil || !axe) return r;
      const nat = S.nature || {}, met = S.meteo || {}, amb = nat.ambiance || {};
      const sd = amb.heure && amb.heure.sunDirection ? amb.heure.sunDirection : amb.midi;
      const pins = globalThis.__BRUME_PINS;
      if (pins) for (let k = 0; k < S.course.voitures.length; k++) {
        if (pins[k] == null) continue;
        S.course.voitures[k].etat.s = pins[k]; S.course.voitures[k].etat.v = 0;
      }
      const suivi = S.course.voitures[S.suivie || 0] || S.course.joueur || {};
      const contexte = {
        c: S.course.c, s: pins && pins[0] != null ? pins[0] : (suivi.etat || {}).s || 0, pose: oeil, axe,
        qualite: ${JSON.stringify(qualite)}, saison: ${JSON.stringify(saison)},
        soleil: sd ? sd[1] : undefined, nuit: amb.nuit || 0,
        pluie: met.pluie || 0, mouille: met.mouille || 0, nuage: met.nuage || 0
      };
      // Horloge propre à la sonde : dans cet état headless l'horloge des effets de la vue peut
      // rester près de zéro ; le module reste déterministe pour l'horloge qu'on lui donne.
      const maintenant = performance.now() / 1000;
      const t = (globalThis.__BRUME_T || 0) + (globalThis.__BRUME_T0 === undefined ? 0 : maintenant - globalThis.__BRUME_T0);
      globalThis.__BRUME_T0 = maintenant; globalThis.__BRUME_T = t;
      const avant = sortie.length;
      const stats = B.brumeChaleur.dessiner(etat, t, contexte, sortie);
      const dbg = globalThis.__BRUME_DEBUG;
      dbg.appels++; dbg.force = stats.force; dbg.ancrages = stats.ancrages;
      dbg.soleil = contexte.soleil; dbg.saison = contexte.saison; dbg.nuit = contexte.nuit;
      const v0 = etat.voiles[0], o0 = v0.objet;
      const dx0 = o0.p[0] - contexte.pose[0], dy0 = o0.p[1] - contexte.pose[1], dz0 = o0.p[2] - contexte.pose[2];
      dbg.tours.push({ args: arguments.length, pousses: sortie.length - avant, force: +stats.force.toFixed(3),
        dessines: stats.dessines, s: +contexte.s.toFixed(1), pose: contexte.pose.map(v => +v.toFixed(1)),
        axe: contexte.axe.map(v => +v.toFixed(2)),
        v0: { ancre: +v0.ancre.toFixed(1), vu: v0.vu, nai: v0.naisse, p: o0.p.map(v => +v.toFixed(1)),
          al: +o0.alpha.toFixed(4), loin: +(dx0 * contexte.axe[0] + dy0 * contexte.axe[1] + dz0 * contexte.axe[2]).toFixed(1),
          dist: +Math.hypot(dx0, dy0, dz0).toFixed(1), couvert: !!B.circuit.dansCouvert(contexte.c, v0.ancre) } });
      if (dbg.tours.length > 6) dbg.tours.shift();
    } catch (e) { globalThis.__BRUME_DEBUG.erreur = String((e && e.message) || e); }
    return r;
  };
  return true;
})()`;

async function capturer(pageUrl, coupe) {
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-brume-'));
  writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
  const args = ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil, '--window-size=' + taille.join(','), '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
  const proc = spawn(process.env.CHROME || '/usr/bin/google-chrome', args, { stdio: 'ignore', detached: true });
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  let ws, suivant = 1; const req = new Map(), erreurs = [];
  const envoyer = (method, params = {}) => new Promise((ok, ko) => { const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluer = async e => { const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  const images = [];
  let debug = null;
  try {
    let port = null;
    for (let i = 0; i < 300 && !port; i++) { try { port = readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); } }
    const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.id && req.has(m.id)) { const q = req.get(m.id); req.delete(m.id); m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push((m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 400)); };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: taille[0], height: taille[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.navigate', { url: pageUrl });
    const fin = Date.now() + 120000;
    for (;;) {
      const e = await evaluer(`(() => { if (!(window.BITUME_JEU && BITUME_JEU.rendu)) return null; const a = document.getElementById('autodetection'); if (a && !a.hidden) { document.getElementById('detection-annuler').click(); return 'detection'; } return BITUME_JEU.ecran; })()`).catch(() => null);
      if (e === 'titre') break; if (Date.now() > fin) throw new Error('écran titre jamais atteint'); await dormir(100);
    }
    await evaluer('BITUME_JEU.pauseAuto = false; true');
    if (coupe !== 'avant') {
      await evaluer(MODULE);
      const saison = coupe === 'controle-hiver' ? 'hiver' : 'ete';
      await evaluer(ENVELOPPER(qualite, saison));
      const pose = await evaluer(`(() => { const r = navigator.gpu ? 'oui' : 'non'; return r; })()`);
      console.log(coupe, 'module injecté, navigator.gpu :', pose);
    }
    const idx = await evaluer('BITUME_JEU.CATALOGUE.findIndex(k => k.id === "forets-du-pacifique")');
    const circuit = idx >= 0 ? idx : 0;
    await evaluer(`BITUME_JEU.reference({ circuit: ${circuit}, qualite: ${JSON.stringify(qualite)}, vue: 'cockpit', vitesse: 0, pilote: false, saison: 'ete', moment: ${JSON.stringify(moment)}, meteo: 'sec' }); true`);
    await evaluer('BITUME_JEU.avancer(1.5, true); true');
    for (const nom of posesFiltre) {
      const v = POSES[nom];
      const info = await evaluer(`(${POSER})(${JSON.stringify(v)})`);
      const s = await envoyer('Page.captureScreenshot', { format: 'jpeg', quality: jpeg });
      const fichier = `${coupe}--${nom}.jpg`;
      writeFileSync(path.join(sortie, fichier), Buffer.from(s.data, 'base64'));
      images.push({ fichier, ...info });
      console.log(coupe, nom, JSON.stringify(info));
    }
    debug = await evaluer('globalThis.__BRUME_DEBUG || null');
  } catch (e) { console.error(`[${coupe}] `, String(e && e.stack || e)); }
  finally {
    try { ws && ws.close(); } catch {} try { process.kill(-proc.pid, 'SIGKILL'); } catch {} rmSync(profil, { recursive: true, force: true });
    writeFileSync(path.join(sortie, `rapport-${coupe}.json`), JSON.stringify({ coupe, qualite, moment, images, debug, erreurs }, null, 1) + '\n');
  }
}

for (const coupe of coupesFiltre) await capturer('file://' + path.resolve(page), coupe);