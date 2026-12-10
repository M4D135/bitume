#!/usr/bin/env node
// Captures de la scène du pilote en piste (mission X3, partie C, 10 décembre 2026) — harnais CDP autonome,
// calqué sur tools/qualification/visuel-sols-captures.mjs (même Chrome logiciel, mêmes drapeaux, même budget
// d'attente, même lecture GPU de la toile dans la tâche de draw : sur cet hôte le composite headless/Xvfb ne
// présente pas la toile WebGPU et #scene.toDataURL lit blanc — voir le rapport sols-cockpit).
// Scripte l'état du contrat du cœur (v.abandon, v.causeAbandon='explosion', v.etat.epave={t0}) sur une rivale,
// déroule la scène src/pilote-piste.js (branchée pour la capture par une enveloppe de B.equipeStands.animer, en
// attendant que src/jeu.js la branche proprement — API au RAPPORT-PILOTE.md), capture : pilote projeté, pilote au
// bas-côté, jour et nuit. Rendu logiciel : les images sont valables, la cadence non (aucune mesure de FPS matériel).
// Chaque capture renvoie ses mesures (temps de la scène, plan, pièces) dans le rapport JSON.
//
//   node docs/reprise/rapports/x3-ejection-piste-20261210/preuves-pilote/outils/capturer-pilote.mjs
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '../../../../../..');
const CAPTURES = path.join(ICI, '..', 'captures');
mkdirSync(CAPTURES, { recursive: true });

const CONFIGURATIONS = [
  { nom: 'pilote-projete-jour', mode: 'projete', moment: 'jour' },
  { nom: 'pilote-bas-cote-jour', mode: 'bas-cote', moment: 'jour' },
  { nom: 'pilote-projete-nuit', mode: 'projete', moment: 'nuit' },
  { nom: 'pilote-bas-cote-nuit', mode: 'bas-cote', moment: 'nuit' }
].filter(c => !process.argv[2] || c.nom === process.argv[2]);

const dormir = ms => new Promise(r => setTimeout(r, ms));
function lancerChrome(profil) {
  const drapeaux = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-gpu', '--enable-unsafe-webgpu',
    '--ozone-platform=x11', '--use-gl=angle', '--use-angle=vulkan',
    '--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE', '--disable-gpu-watchdog',
    '--remote-debugging-port=0', '--user-data-dir=' + profil, '--window-size=1280,720', '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const env = Object.assign({}, process.env, { VK_DRIVER_FILES: '/usr/share/vulkan/icd.d/lvp_icd.json' });
  return spawn('xvfb-run', ['-a', process.env.CHROME || '/opt/google/chrome/chrome', ...drapeaux, 'about:blank'],
    { stdio: 'ignore', detached: true, env });
}
async function ouvrirPage(profil, pageUrl) {
  let port = null;
  for (let i = 0; i < 600 && !port; i++) { try { port = readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); } }
  if (!port) throw new Error('DevToolsActivePort absent');
  const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let suivant = 1; const req = new Map(), erreurs = [];
  const envoyer = (method, params = {}) => new Promise((ok, ko) => { const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluer = async e => { const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id && req.has(m.id)) { const q = req.get(m.id); req.delete(m.id); m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push((m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 300)); };
  await envoyer('Runtime.enable'); await envoyer('Page.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await envoyer('Page.navigate', { url: pageUrl });
  const fin = Date.now() + 240000;
  for (;;) {
    const e = await evaluer(`(() => { if (!(window.BITUME_JEU && BITUME_JEU.rendu)) return null; const a = document.getElementById('autodetection'); if (a && !a.hidden) { document.getElementById('detection-annuler').click(); return 'detection'; } return BITUME_JEU.ecran; })()`).catch(() => null);
    if (e === 'titre') break;
    if (Date.now() > fin) throw new Error('écran titre jamais atteint');
    await dormir(200);
  }
  await evaluer('BITUME_JEU.pauseAuto = false; true');
  return { ws, envoyer, evaluer, erreurs };
}
// Lecture GPU de la toile courante, dans la même tâche que rendu.draw (contexte configuré COPY_SRC).
const LIRE = `(async () => {
  const J = window.BITUME_JEU, rendu = J.rendu, gpu = rendu.gpu || {};
  const device = gpu.device, context = gpu.context;
  if (!device || !context) return { erreur: 'gpu.device/gpu.context absents' };
  const format = context.getConfiguration().format;
  return await new Promise(resoudre => {
    let fini = false; const orig = rendu.draw;
    const fin = o => { if (!fini) { fini = true; rendu.draw = orig; resoudre(o); } };
    rendu.draw = function (...args) {
      const r = orig.apply(this, args);
      try {
        const source = context.getCurrentTexture();
        const w = source.width, h = source.height, pas = w * 4;
        const buf = device.createBuffer({ size: pas * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = device.createCommandEncoder({ label: 'lecture pilote-piste' });
        enc.copyTextureToBuffer({ texture: source }, { buffer: buf, bytesPerRow: pas, rowsPerImage: h }, { width: w, height: h, originX: 0, originY: 0 });
        device.queue.submit([enc.finish()]);
        buf.mapAsync(GPUBufferUsage.MAP_READ).then(() => {
          try {
            const brut = new Uint8Array(buf.getMappedRange().slice(0));
            buf.unmap(); buf.destroy();
            const rgba = new Uint8ClampedArray(w * h * 4);
            for (let i = 0; i < w * h; i++) {
              if (format === 'rgba8unorm') { rgba[i * 4] = brut[i * 4]; rgba[i * 4 + 1] = brut[i * 4 + 1]; rgba[i * 4 + 2] = brut[i * 4 + 2]; }
              else { rgba[i * 4] = brut[i * 4 + 2]; rgba[i * 4 + 1] = brut[i * 4 + 1]; rgba[i * 4 + 2] = brut[i * 4]; }
              rgba[i * 4 + 3] = 255;
            }
            const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
            c2.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
            fin({ png: c2.toDataURL('image/png'), largeur: w, hauteur: h, format });
          } catch (e) { fin({ erreur: String((e && e.message) || e) }); }
        }).catch(e => fin({ erreur: 'mapAsync : ' + String((e && e.message) || e) }));
      } catch (e) { fin({ erreur: String((e && e.message) || e) }); }
      return r;
    };
    setTimeout(() => fin({ erreur: 'aucune image rendue en 120 s' }), 120000);
  });
})()`;

const SCENE = ({ mode, moment }) => `(async () => {
  const J = window.BITUME_JEU, B = window.BITUME;
  const MODE = ${JSON.stringify(mode)}, MOMENT = ${JSON.stringify(moment)};
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const frames = n => new Promise(r => { let k = 0; const f = () => (++k > n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const cond = await B.conditionsCourse.resoudre({ saisonMode: 'manuel', momentMode: 'manuel', meteoMode: 'manuel',
    saison: 'ete', moment: MOMENT, meteo: 'soleil', forcePluie: 0 });
  await J.preparer({ type: 'course', circuit: 0, conditions: cond });
  for (let i = 0; i < 900 && J.ecran !== 'course'; i++) await dormir(100);
  if (J.ecran !== 'course') throw new Error('écran course jamais atteint : ' + J.ecran);
  const S = J.session, co = S.course;
  for (let i = 0; i < 1800 && co.phase !== 'course'; i++) await dormir(100);
  J.avancer(4, true);
  await frames(10);
  let v = null;
  for (const x of co.voitures) if (x && !x.joueur && !x.fini && !x.abandon && Number.isFinite(x.etat && x.etat.s)) { v = x; break; }
  if (!v) throw new Error('aucune rivale disponible');
  // l'état scripté du contrat du cœur : abandon pour explosion, épave solide, feu moteur
  const t0 = MODE === 'projete' ? co.horloge + 0.4 : co.horloge - 10;
  v.abandon = true; v.causeAbandon = 'explosion'; v.tAbandon = co.horloge;
  v.etat.epave = { t0 };
  v.etat.feu = 1; v.etat.chauffe = 1; v.etat.v = 0;
  const e0 = B.circuit.echantillon(co.c, v.etat.s);
  const wx = v._physx ? v._physx.x : e0.x - Math.sin(e0.cap) * v.etat.d;
  const wy = v._physx ? v._physx.y : e0.y;
  const wz = v._physx ? v._physx.z : e0.z + Math.cos(e0.cap) * v.etat.d;
  if (S.feu) B.feuMoteur.exploser(S.feu, wx, wy + 0.6, wz, t0, 12345, 4.2);
  // la scène, branchée pour la capture : enveloppe de B.equipeStands.animer (jeu.js la branchera proprement)
  let mgr = null, dernieres = 0;
  const ctxPiste = { course: co, sol: null };
  const orig = B.equipeStands.animer;
  B.equipeStands.animer = function (eq, t, ctx, sortie) {
    orig.call(this, eq, t, ctx, sortie);
    eq.piloteDehors = v.id;                       // la caisse est dessinée sans son pilote (comme au box)
    const ph = v._physx;
    v.etat.v = 0;
    if (ph) {
      ph.velocity[0] = ph.velocity[1] = ph.velocity[2] = 0;
      ph.angular[0] = ph.angular[1] = ph.angular[2] = 0;
      try { ph.world.setVelocity(ph.id, [0, 0, 0]); ph.world.setAngularVelocity(ph.id, [0, 0, 0]); } catch (err) {}
    }
    if (!mgr) mgr = B.pilotePiste.creer(co.c, null);
    ctxPiste.cameraPos = ctx.cameraPos; ctxPiste.visible = ctx.visible;
    B.pilotePiste.suivre(mgr, t, ctxPiste);
    B.pilotePiste.animer(mgr, t, ctxPiste, sortie);
    B.pilotePiste.lumieres(mgr, t, sortie);
    dernieres = sortie.length;
  };
  await frames(6);
  const sc = mgr && mgr.scenes.find(s => s.actif);
  if (!sc) throw new Error('scène jamais ouverte');
  const pl = sc.plan;
  // la caméra libre : le point milieu épave-pilote, à 12 m perpendiculairement, 4,5 m plus haut
  const sCible = MODE === 'projete' ? (pl.sEpave + pl.sVol) / 2 : (pl.sEpave + pl.sArret) / 2;
  const dCible = (pl.dEpave + (MODE === 'projete' ? pl.dVol : pl.dArret)) / 2;
  const cible = B.circuit.point(co.c, sCible, dCible, 0);
  const per = (() => { const dx = cible[0] - wx, dz = cible[2] - wz, ll = Math.hypot(dx, dz) || 1; return [-dz / ll, dx / ll]; })();
  const pos = [cible[0] + per[0] * 12, cible[1] + 4.5, cible[2] + per[1] * 12];
  const yaw = Math.atan2(cible[0] - pos[0], -(cible[2] - pos[2]));
  const pitch = -Math.atan2(3.7, 12);
  J.camera = () => ({ pos, yaw, pitch, fov: 60 });
  if (MODE === 'projete') {
    const fin = Date.now() + 30000;
    while (co.horloge < t0 + 0.33) { if (Date.now() > fin) throw new Error('l\\'horloge de la course n\\'avance pas'); await dormir(16); }
  }
  await frames(4);
  await dormir(400);
  return { mode: MODE, moment: MOMENT, ecran: J.ecran, phase: co.phase, id: v.id,
    tau: +(S.tRendu - t0).toFixed(3), horloge: +co.horloge.toFixed(2),
    plan: { cote: pl.cote, fleche: +pl.fleche.toFixed(3), portee: +pl.portee.toFixed(3), depage: +pl.depage.toFixed(3),
      avant: +pl.avant.toFixed(3), longueur: +pl.longueur.toFixed(2), tArrive: +pl.tArrive.toFixed(2) },
    dehors: mgr.piloteDehors, scenesActives: mgr.scenes.filter(s => s.actif).length, piecesDerniereImage: dernieres };
})()`;

const rapport = [];
let echecs = 0;
for (const configuration of CONFIGURATIONS) {
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-pilote-'));
  let proc = null;
  console.error('== capture ' + configuration.nom);
  try {
    proc = lancerChrome(profil);
    const ctx = await ouvrirPage(profil, 'file://' + path.join(RACINE, 'dist', 'bitume.html'));
    try {
      const scene = await ctx.evaluer(SCENE(configuration));
      const cap = await ctx.evaluer(LIRE);
      let octets = 0;
      if (cap && cap.png) {
        const brut = Buffer.from(cap.png.slice(cap.png.indexOf(',') + 1), 'base64');
        writeFileSync(path.join(CAPTURES, configuration.nom + '.png'), brut);
        octets = brut.length;
      }
      if (!cap || !cap.png) echecs++;
      rapport.push({ capture: configuration.nom, ...scene, lecture: { largeur: cap && cap.largeur, hauteur: cap && cap.hauteur,
        format: cap && cap.format, erreur: cap && cap.erreur || null }, pngOctets: octets,
        erreursConsole: ctx.erreurs.slice(0, 10) });
      console.error('   ' + (cap && cap.png ? 'capture écrite (' + octets + ' o, ' + cap.largeur + '×' + cap.hauteur + ')' : 'ÉCHEC : ' + (cap && cap.erreur)));
    } finally { try { ctx.ws.close(); } catch {} }
  } catch (e) {
    echecs++;
    rapport.push({ capture: configuration.nom, erreur: String((e && e.message) || e) });
    console.error('   ÉCHEC : ' + ((e && e.message) || e));
  } finally {
    try { proc && process.kill(-proc.pid, 'SIGKILL'); } catch {}
    await dormir(400);
    rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
writeFileSync(path.join(CAPTURES, 'rapport.json'), JSON.stringify(rapport, null, 1) + '\n');
console.log(JSON.stringify({ captures: rapport.length, echecs }, null, 1));
process.exit(echecs ? 1 : 0);