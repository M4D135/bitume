// Lot larche-fins — captures avant/après aux mêmes poses : clochers de Bersezio et Sambuco,
// borne du col de Larche.-suite des outils de captures du dépôt (CDP nu, Chrome headless,
// profil jetable, aucune dépendance) ; Chrome est tué par groupe de processus, jamais par motif.
// Les poses sont calculées côté Node depuis le circuit joué (graine 210) et le terrain réel ;
// la même pose sert aux deux pages (avant = dist/bitume.html de la base 433c818f,
// après = reconstruction du worktree). Aucune mesure de performance ici.
// Usage : node capture-clochers.mjs <page.html> <dossier-sortie> <suffixe>
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const R = resolve(ICI, '../../../../../src') + '/';
const require = createRequire(import.meta.url);
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor']) require(R + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);
const terr = B.larcheDecor.terrain(c);

function getPos(s) {
  const idx = Math.min(Math.round(s / c.pas), c.n - 1);
  return { x: c.x[idx], y: c.y[idx], z: c.z[idx], cap: c.cap[idx] };
}
const poses = [];
function ajouterVue(nom, cx, cz, solCible, hauteurCam, distanceTange, lateral) {
  // repère : tangente de la route (cos cap, sin cap), droite (−sin cap, cos cap)
  const p = getPos(cx);
  const tx = -Math.sin(p.cap), tz = Math.cos(p.cap);
  const dx = -tx * distanceTange + Math.cos(p.cap) * lateral;
  const dz = -tz * distanceTange + Math.sin(p.cap) * lateral;
  const camX = cx + dx, camZ = cz + dz;
  const pos = [camX, terr.sol(camX, camZ) + hauteurCam, camZ];
  const cible = [cx, solCible, cz];
  const d = [cible[0] - pos[0], cible[1] - pos[1], cible[2] - pos[2]];
  const dist = Math.hypot(...d);
  poses.push({ nom, pos, yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(d[1] / dist), fov: 45 });
}
{
  const pB = getPos(9844.8); // Bersezio
  const cxB = pB.x + (-Math.sin(pB.cap)) * 26, czB = pB.z + Math.cos(pB.cap) * 26;
  ajouterVue('clocher-bersezio', cxB, czB, terr.sol(cxB, czB) + 2.5, 4.5, 13, 6);
  const pS = getPos(22089.0); // Sambuco
  const cxS = pS.x + (-Math.sin(pS.cap)) * 26, czS = pS.z + Math.cos(pS.cap) * 26;
  ajouterVue('clocher-sambuco', cxS, czS, terr.sol(cxS, czS) + 2.5, 4.5, 13, 6);
  const p30 = getPos(30); // borne du col : caméra côté extérieur (le pilier du portique
  // d'altitude, à 11,2 m de l'axe, masquait la borne prise depuis la route)
  const bx = p30.x + (-Math.sin(p30.cap)) * 14, bz = p30.z + Math.cos(p30.cap) * 14;
  ajouterVue('borne-col', bx, bz, p30.y + 0.4, 2.2, -5, 2);
}

const [,, page, sortie, suffixe] = process.argv;
if (!page || !sortie || !suffixe) { console.error('usage : node capture-clochers.mjs <page.html> <dossier-sortie> <suffixe>'); process.exit(2); }
mkdirSync(resolve(sortie), { recursive: true });

const profil = mkdtempSync(join(tmpdir(), 'bitume-clochers-'));
const args = ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil,
  '--window-size=1280,720', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
const proc = spawn(process.env.CHROME || 'google-chrome', args, { stdio: 'ignore', detached: true });
const dormir = ms => new Promise(r => setTimeout(r, ms));
let ws, suivant = 1;
const req = new Map(), erreurs = [];
const envoyer = (method, params = {}) => new Promise((ok, ko) => { const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
const evaluer = async e => {
  const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
};

try {
  let port = null;
  for (let i = 0; i < 300 && !port; i++) { try { port = readFileSync(join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); } }
  if (!port) throw new Error('port DevTools jamais annoncé');
  const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
  ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && req.has(m.id)) { const q = req.get(m.id); req.delete(m.id); m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
  };
  await envoyer('Runtime.enable'); await envoyer('Page.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await envoyer('Page.navigate', { url: 'file://' + resolve(page) });
  const fin = Date.now() + 240000;
  for (;;) {
    const e = await evaluer(`(() => { if (!(window.BITUME_JEU && BITUME_JEU.rendu)) return null; const a = document.getElementById('autodetection'); if (a && !a.hidden) { document.getElementById('detection-annuler').click(); return 'detection'; } return BITUME_JEU.ecran; })()`).catch(() => null);
    if (e === 'titre') break;
    if (Date.now() > fin) throw new Error('écran titre jamais atteint');
    await dormir(200);
  }
  await evaluer('BITUME_JEU.pauseAuto = false; true');
  const idx = await evaluer(`BITUME_JEU.CATALOGUE.findIndex(k => k.id === 'larche')`);
  if (idx < 0) throw new Error('circuit larche absent du catalogue');
  await evaluer(`BITUME_JEU.reference({ circuit: ${idx}, qualite: 'high', vue: 'poursuite', vitesse: 0, pilote: false, saison: 'ete', moment: 'jour', meteo: 'sec' }); true`);
  await evaluer(`(() => { for (const id of ['hud','h-fps','b-pause','tactile','zone-carte','classement']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; } return true; })()`);
  for (const v of poses) {
    if (process.argv[5] && !process.argv[5].split(',').includes(v.nom)) continue;
    await evaluer(`(() => { const S = BITUME_JEU.session, co = S.course, L = co.c.longueur;
      co.voitures.forEach((x, k) => { const e = x.etat; e.s = (L / 2 + 14 * k) % L; e.v = 0; e.d = (k % 2 ? -3 : 3); });
      const pos = ${JSON.stringify(v.pos)};
      BITUME_JEU.camera = () => ({ pos, yaw: ${v.yaw}, pitch: ${v.pitch}, fov: ${v.fov} });
      return true; })()`);
    await evaluer(`new Promise(r => { let k = 0; const f = () => (++k > 15 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
    await dormir(400);
    const s = await envoyer('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const nom = `${suffixe}-${v.nom}.jpg`;
    writeFileSync(join(resolve(sortie), nom), Buffer.from(s.data, 'base64'));
    console.log(nom, `pose ${v.pos.map(q => q.toFixed(1)).join(' ; ')}`);
  }
  await evaluer('BITUME_JEU.camera = null; true');
} catch (e) {
  console.error('ÉCHEC :', String(e && e.message || e));
  process.exitCode = 1;
} finally {
  try { ws && ws.close(); } catch {}
  try { process.kill(-proc.pid, 'SIGKILL'); } catch {}
  rmSync(profil, { recursive: true, force: true });
  if (erreurs.length) console.error('erreurs de la page :\n' + erreurs.join('\n'));
}