#!/usr/bin/env node
/* BITUME — lot « bande grise de Marseille » (9 décembre 2026) : captures de diagnostic.
   Reproduit la pose de debug du lot marseille-reel (côté terre, s ≈ 860, vers le fort
   Saint-Nicolas) et bissecte la scène par coupes dans la page, avant BITUME_JEU.reference :
     intact            — scène telle quelle ;
     sans-objets-lot   — B.marseilleDecor.poser neutralisé (aucun objet du lot) ;
     sans-mer          — nappes de mer (surfaceType « eau ») filtrées du terrain ;
     sans-terrain      — tuiles de terrain (surfaceType « terrain ») filtrées ;
     sans-foret        — arbres et végétation posés par le lot neutralisés.
   Même pattern que captures-marseille-lieux.mjs : une session Chrome headless par coupe,
   profil jetable, CDP, arrêt par PID du groupe — jamais par motif ; aucune mesure de
   performance ; capture par Page.captureScreenshot (repli export de toile si le
   périphérique est détruit, connu sur cet hôte).

     CHROME=/usr/bin/google-chrome node bande-grise-captures.mjs <page.html> --sortie dossier [--coupe nom] [--pose nom] */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2), page = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (!page) { console.error('usage : node bande-grise-captures.mjs <page.html> [--sortie dossier] [--coupe nom] [--pose nom]'); process.exit(2); }
const sortie = path.resolve(opt('sortie', 'captures-bande-grise'));
const qualite = opt('qualite', 'high');
const moment = opt('moment', 'jour');
const vue = opt('vue', 'cockpit');
const coupesFiltre = opt('coupe') ? [opt('coupe')] : ['intact', 'sans-objets-lot', 'sans-mer', 'sans-terrain', 'sans-foret'];
const posesFiltre = opt('pose') ? opt('pose').split(',') : ['debug-fort-proche', 'fort-saint-nicolas', 'fort-gros-plan'];
const taille = [960, 540], jpeg = 84;
mkdirSync(sortie, { recursive: true });

const POSES = {
  'debug-fort-proche': { s: 860, d: -35, h: 7, cible: [-898, 24, 567], fov: 60 },
  'fort-saint-nicolas': { s: 860, d: -35, h: 7, cible: [-898, 24, 567], fov: 50 },
  'fort-loin-terre': { s: 800, d: -60, h: 8, cible: [-898, 24, 567], fov: 55 },
  'bande-gauche': { s: 900, d: -40, h: 7, cible: [-860, 20, 700], fov: 60 },
  'bande-droite': { s: 820, d: -30, h: 7, cible: [-960, 20, 640], fov: 60 },
  'fort-gros-plan': { s: 860, d: -35, h: 7, cible: [-898, 24, 567], fov: 12 },
  'fort-trois-cents': { s: 860, d: -35, h: 7, cible: [-898, 24, 567], fov: 24 },
  'fort-saint-jean': { s: 700, d: -30, h: 6, cible: [-856, 12, 167], fov: 30 },
  'interieure-860': { s: 860, jeu: true },
  'exterieure-860': { s: 860, jeu: true },
  'cockpit-760': { s: 760, jeu: true },
  'cockpit-800': { s: 800, jeu: true },
  'poursuite-780': { s: 780, jeu: true }
};

const COUPER = nom => {
  if (nom === 'intact') return 'true';
  return `(() => {
    const B = BITUME;
    ${nom === 'sans-objets-lot' ? "const o = B.marseilleDecor.poser; B.marseilleDecor.poser = () => ({ objets: [], marqueurs: [] });" : ''}
    ${nom === 'sans-mer' ? "const o = B.marseilleDecor.terrain; B.marseilleDecor.terrain = (...a) => { const r = o(...a); if (r) r.liste = r.liste.filter(n => n.surfaceType !== 'eau'); return r; };" : ''}
    ${nom === 'sans-terrain' ? "const o = B.marseilleDecor.terrain; B.marseilleDecor.terrain = (...a) => { const r = o(...a); if (r) r.liste = r.liste.filter(n => n.surfaceType !== 'terrain'); return r; };" : ''}
    ${nom === 'sans-foret' ? "const o = B.marseilleDecor.poser; B.marseilleDecor.poser = (c, outils) => { const ou = { ...outils, ajouterArbre: () => {} }; const r = o(c, ou); return r; };" : ''}
    ${nom === 'fort-rouge' ? "const o = B.marseilleDecor.poser; B.marseilleDecor.poser = (c, out) => { const r = o(c, out); for (const q of r.objets) if (q.p && q.mat === 23 && Math.hypot(q.p[0] + 898, q.p[2] - 567) < 90) q.color = [1, 0, 0]; return r; };" : ''}
    ${nom === 'fort-mat22' ? "const o = B.marseilleDecor.poser; B.marseilleDecor.poser = (c, out) => { const r = o(c, out); for (const q of r.objets) if (q.p && q.mat === 23 && Math.hypot(q.p[0] + 898, q.p[2] - 567) < 90) { q.mat = 22; q.color = [0.80, 0.68, 0.57]; } return r; };" : ''}
    ${nom === 'fort-rose-saturee' ? "const o = B.marseilleDecor.poser; B.marseilleDecor.poser = (c, out) => { const r = o(c, out); for (const q of r.objets) if (q.p && q.mat === 23 && (Math.hypot(q.p[0] + 898, q.p[2] - 567) < 90 || Math.hypot(q.p[0] + 856, q.p[2] - 167) < 70)) q.color = [0.82, 0.55, 0.40]; return r; };" : ''}
    ${nom === 'sans-loin' ? "const o = B.marseilleDecor.poser; B.marseilleDecor.poser = (c, out) => o(c, { ...out, ajouter: (objets, loin, x, z) => out.ajouter(objets, [], x, z) });" : ''}
    return true;
  })()`;
};

const POSER = `async (v) => {
  const B = BITUME, J = BITUME_JEU, S = J.session, co = S.course, c = co.c, L = c.longueur;
  for (const id of ['hud', 'h-fps', 'b-pause', 'tactile', 'zone-carte', 'classement']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
  co.voitures.forEach((x, k) => { const e = x.etat; e.s = ((v.jeu ? (k === 0 ? v.s : v.s - 40 - 14 * k) : v.s + L / 2 + 14 * k) + L) % L; e.v = 0; e.d = (k % 2 ? -3 : 3); });
  if (v.jeu) { J.camera = null; return { pos: null, cible: null, vue: 'jeu' }; }
  const pos = B.circuit.point(c, v.s, v.d, v.h);
  const cible = v.cible;
  const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2], dist = Math.hypot(dx, dy, dz);
  J.camera = () => ({ pos, yaw: Math.atan2(dx, -dz), pitch: Math.asin(dy / dist), fov: v.fov });
  await new Promise(r => { let k = 0; const f = () => (++k > 12 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  await new Promise(r => setTimeout(r, 300));
  return { pos: pos.map(n => +n.toFixed(1)), cible: cible.map(n => +n.toFixed(1)) };
}`;

async function capturer(pageUrl, coupe) {
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-bande-grise-'));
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
    await evaluer(COUPER(coupe));
    const idx = await evaluer('BITUME_JEU.CATALOGUE.findIndex(k => k.id === "marseille")');
    if (idx < 0) throw new Error('circuit marseille absent du catalogue');
    await evaluer(`BITUME_JEU.reference({ circuit: ${idx}, qualite: ${JSON.stringify(qualite)}, vue: ${JSON.stringify(vue)}, vitesse: 0, pilote: false, saison: 'ete', moment: ${JSON.stringify(moment)}, meteo: 'sec' }); true`);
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
  } catch (e) { console.error(`[${coupe}] `, String(e && e.stack || e)); }
  finally {
    try { ws && ws.close(); } catch {} try { process.kill(-proc.pid, 'SIGKILL'); } catch {} rmSync(profil, { recursive: true, force: true });
    writeFileSync(path.join(sortie, `rapport-${coupe}.json`), JSON.stringify({ coupe, images, erreurs }, null, 1) + '\n');
  }
}

for (const coupe of coupesFiltre) await capturer('file://' + path.resolve(page), coupe);