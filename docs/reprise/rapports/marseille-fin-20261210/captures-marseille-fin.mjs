#!/usr/bin/env node
/* BITUME — lot marseille-fin (10 décembre 2026) : captures avant/après à poses
   identiques des zones corrigées (rive nord : hôtel de ville, clocher des Accoules,
   NDAAccoules, Joliette ; Pharo ; Cinq-Avenues ; pilotis de l'ombrière ; fort
   Saint-Nicolas — zone de la bande grise, doit rester identique).

   Même pattern que captures-marseille-lieux.mjs du lot V1 (une session Chrome
   headless, profil jetable, CDP, arrêt par PID du groupe — jamais par motif), mais
   l'image vient de l'EXPORT DE TOILE dans la frame du jeu (#scene.toDataURL dans
   requestAnimationFrame, variance vérifiée — jamais Page.captureScreenshot en WebGPU).

     CHROME=/opt/google/chrome/chrome node captures-marseille-fin.mjs <page.html> --sortie dossier [--qualite high]

   Ne mesure aucune performance (horloge réelle, images prises quand la scène est posée). */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2), page = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (!page) { console.error('usage : node captures-marseille-fin.mjs <page.html> [--sortie dossier] [--qualite high]'); process.exit(2); }
const sortie = path.resolve(opt('sortie', 'captures'));
const qualite = opt('qualite', 'high');
const taille = [960, 540];
mkdirSync(sortie, { recursive: true });

// Vues : les six de référence du lot V1 qui couvrent les zones corrigées ou le fort
// (poses strictement identiques aux deux passages), plus deux poses dédiées du lot
// marseille-fin (hôtel de ville de près, ombrière en pose fixe monde).
const VUES = [
  { nom: 'port-panorama', s: 250, d: 30, h: 9, cible: [-400, 8, -150], fov: 60 },
  { nom: 'panier', s: 250, d: 25, h: 8, cible: [-350, 30, -300], fov: 55 },
  { nom: 'hotel-ville', s: 300, d: 25, h: 8, cible: [-276, 12, -90], fov: 40 },
  { nom: 'pharo', s: 1150, d: 15, h: 7, cible: [-1222, 24, 226], fov: 50 },
  { nom: 'cours-julien', s: 60, d: 0, h: 5, cible: [804, 30, 297], fov: 45 },
  { nom: 'fort-saint-nicolas', s: 860, d: -35, h: 7, cible: [-898, 24, 567], fov: 50 },
  { nom: 'ombriere', fixe: [60, 10, 330], cible: [60, 4, 173], fov: 40 }
];

const POSER = `async (v) => {
  const B = BITUME, J = BITUME_JEU, S = J.session, co = S.course, c = co.c, L = c.longueur;
  for (const id of ['hud', 'h-fps', 'b-pause', 'tactile', 'zone-carte', 'classement']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
  co.voitures.forEach((x, k) => { const e = x.etat; e.s = ((v.s !== undefined ? v.s : 250) + L / 2 + 14 * k) % L; e.v = 0; e.d = (k % 2 ? -3 : 3); });
  const pos = v.fixe ? v.fixe : B.circuit.point(c, v.s, v.d, v.h);
  const dx = v.cible[0] - pos[0], dy = v.cible[1] - pos[1], dz = v.cible[2] - pos[2], dist = Math.hypot(dx, dy, dz);
  J.camera = () => ({ pos, yaw: Math.atan2(dx, -dz), pitch: Math.asin(dy / dist), fov: v.fov });
  await new Promise(r => { let k = 0; const f = () => (++k > 12 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  await new Promise(r => setTimeout(r, 300));
  return { pos: pos.map(n => +n.toFixed(1)), cible: v.cible.map(n => +n.toFixed(1)), fov: v.fov };
}`;

// Export de toile dans la frame du jeu (variance > 2 exigée, 6 essais) — jamais
// Page.captureScreenshot : le périphérique est WebGPU/WebGL2 et l'image doit venir
// de la toile rendue.
const LIRE_TOILE = `(async () => {
  const toile = document.getElementById('scene');
  if (!toile) return { mode: 'aucune-toile' };
  const lire = () => new Promise(resoudre => { requestAnimationFrame(() => {
    let variance = -1, dataUrl = null;
    try {
      const verif = document.createElement('canvas'); verif.width = 48; verif.height = 27;
      const g = verif.getContext('2d'); g.drawImage(toile, 0, 0, 48, 27);
      const d = g.getImageData(0, 0, 48, 27).data;
      const moy = [0, 1, 2].map(k => { let s = 0; for (let i = k; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); });
      let v = 0; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const e = d[i + k] - moy[k]; v += e * e; }
      variance = v / (d.length / 4 * 3);
      dataUrl = toile.toDataURL('image/png');
    } catch (e) { variance = -1; }
    resoudre({ variance, dataUrl });
  }); });
  for (let essai = 0; essai < 6; essai++) { const r = await lire(); if (r.variance > 2 && r.dataUrl) return { mode: 'toile', variance: +r.variance.toFixed(1), dataUrl: r.dataUrl }; }
  return { mode: 'toile-illisible', variance: -1 };
})()`;

const profil = mkdtempSync(path.join(tmpdir(), 'bitume-marseille-fin-'));
writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
const args = ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil, '--window-size=' + taille.join(','), '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
const proc = spawn(process.env.CHROME || '/opt/google/chrome/chrome', args, { stdio: 'ignore', detached: true });
const dormir = ms => new Promise(r => setTimeout(r, ms));
let ws, suivant = 1; const req = new Map(), erreurs = [];
const envoyer = (method, params = {}) => new Promise((ok, ko) => { const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
const evaluer = async e => { const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
const rapport = { date: new Date().toISOString(), page: path.relative(process.cwd(), path.resolve(page)),
  sha256: createHash('sha256').update(readFileSync(page)).digest('hex'), qualite, vues: VUES.map(v => v.nom), images: [], erreurs };
let code = 0;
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
  await envoyer('Page.navigate', { url: 'file://' + path.resolve(page) });
  const fin = Date.now() + 180000;
  for (;;) {
    const e = await evaluer(`(() => { if (!(window.BITUME_JEU && BITUME_JEU.rendu)) return null; const a = document.getElementById('autodetection'); if (a && !a.hidden) { document.getElementById('detection-annuler').click(); return 'detection'; } return BITUME_JEU.ecran; })()`).catch(() => null);
    if (e === 'titre') break; if (Date.now() > fin) throw new Error('écran titre jamais atteint'); await dormir(100);
  }
  await evaluer('BITUME_JEU.pauseAuto = false; true');
  const idx = await evaluer('BITUME_JEU.CATALOGUE.findIndex(k => k.id === "marseille")');
  if (idx < 0) throw new Error('circuit marseille absent du catalogue');
  await evaluer(`BITUME_JEU.reference({ circuit: ${idx}, qualite: ${JSON.stringify(qualite)}, vue: 'poursuite', vitesse: 0, pilote: false, saison: 'ete', moment: 'jour', meteo: 'sec' }); true`);
  await evaluer('BITUME_JEU.avancer(1.5, true); true');
  for (const v of VUES) {
    const info = await evaluer(`(${POSER})(${JSON.stringify(v)})`);
    const t = await evaluer(LIRE_TOILE);
    if (!t || !t.dataUrl) throw new Error('export de toile illisible pour ' + v.nom + ' (' + (t && t.mode) + ')');
    const nom = 'marseille-' + v.nom + '.png';
    writeFileSync(path.join(sortie, nom), Buffer.from(t.dataUrl.split(',')[1], 'base64'));
    rapport.images.push({ fichier: nom, ...info, variance: t.variance });
    console.log(nom, JSON.stringify(info), 'variance', t.variance);
  }
  await evaluer('BITUME_JEU.camera = null; true');
} catch (e) { rapport.fatal = String(e && e.stack || e); console.error(rapport.fatal); code = 1; }
finally {
  try { ws && ws.close(); } catch {}
  // Arrêt par PID du GROUPE de processus — jamais par motif ; les Chrome d'autres
  // agents ne sont pas touchés.
  try { process.kill(-proc.pid, 'SIGKILL'); } catch {}
  rmSync(profil, { recursive: true, force: true });
  writeFileSync(path.join(sortie, 'captures.json'), JSON.stringify(rapport, null, 1) + '\n');
  if (erreurs.length) console.error('erreurs de la page :\n' + erreurs.join('\n'));
}
process.exit(code);