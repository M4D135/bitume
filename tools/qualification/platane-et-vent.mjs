#!/usr/bin/env node
// Qualification visuelle et optique du platane de Marseille (été/hiver) et du vent hiérarchique des branches (T2).
// Sans dépendance npm : Node >= 22 + Google Chrome via CDP WebSocket natif.
// Usage : node tools/qualification/platane-et-vent.mjs <html-candidat> <html-temoin> <dossier-sortie>
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { horlogeCapture, attendreDemarrage } from '../controle-visuel.mjs';
import { installerPassageDetectionBanc } from './banc-detection.mjs';

const [candidatArg, temoinArg, sortieArg] = process.argv.slice(2);
assert(candidatArg && temoinArg && sortieArg, 'Usage : node tools/qualification/platane-et-vent.mjs <candidat.html> <temoin.html> <sortie>');
const htmlCandidat = path.resolve(candidatArg);
const htmlTemoin = path.resolve(temoinArg);
const sortie = path.resolve(sortieArg);
mkdirSync(sortie, { recursive: true });

const chrome = process.env.BITUME_CHROMIUM || process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].find(existsSync) || 'google-chrome';

const dormir = ms => new Promise(r => setTimeout(r, ms));
const shaFichier = f => createHash('sha256').update(readFileSync(f)).digest('hex');

async function sessionChrome(largeur = 1120, hauteur = 700) {
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-platane-vent-'));
  writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
  const args = [
    '--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${profil}`,
    `--window-size=${largeur},${hauteur}`, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--enable-gpu', '--disable-gpu-watchdog', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'
  ];
  const proc = spawn(chrome, args, { stdio: ['ignore', 'ignore', 'ignore'], detached: true });
  let port = null;
  for (let i = 0; i < 300 && !port; i++) {
    try { port = readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); }
  }
  assert(port, 'Port DevTools Chrome introuvable');
  const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let suivant = 1;
  const req = new Map(), erreurs = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && req.has(m.id)) {
      const q = req.get(m.id); req.delete(m.id);
      m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 500));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      erreurs.push((m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 500));
    }
  };
  const envoyer = (method, params = {}) => new Promise((ok, ko) => {
    const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async expression => {
    const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  await envoyer('Runtime.enable');
  await envoyer('Page.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', { width: largeur, height: hauteur, deviceScaleFactor: 1, mobile: false });
  return {
    envoyer, evaluer, erreurs,
    async fermer() {
      try { ws.close(); } catch {}
      try { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F']); else process.kill(-proc.pid, 'SIGKILL'); } catch {}
      rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  };
}

async function ouvrirMarseille(html, saison, sujetReference = null) {
  const s = await sessionChrome(1120, 700);
  await s.envoyer('Page.addScriptToEvaluateOnNewDocument', { source: horlogeCapture(31) });
  await s.envoyer('Page.addScriptToEvaluateOnNewDocument', { source: `(${installerPassageDetectionBanc.toString()})()` });
  await s.envoyer('Page.navigate', { url: pathToFileURL(html).href + '?moteur=webgl2' });
  await attendreDemarrage(s.evaluer, 180000, dormir);
  const info = await s.evaluer(`(async () => {
    await FPhysX.init();
    const J = BITUME_JEU, B = BITUME;
    J.pauseAuto = false; J.reglages.vehicule = 'monoplace'; J.reglages.demo = 'non';
    const idx = J.CATALOGUE.findIndex(c => c.id === 'marseille');
    J.reference({ circuit: idx, graine: 31, meteo: 'sec', moment: 'jour', saison: ${JSON.stringify(saison)}, qualite: 'high', vue: 'cockpit', retro: 'non', pilote: false, vitesse: 0, depart: 5000 });
    const S = J.session, c = S.c, d = S.sc.decor;
    const ref = ${JSON.stringify(sujetReference)};
    const candidats = [];
    for (const l of (d.lotsHerbier || d.lots)) {
      for (const o of (l.objets || [])) {
        const nom = String(o.shape || '');
        if (!o.boisArbre || !(o.especeMarseille === 'platane' || nom.startsWith('arbre-feuillu-'))) continue;
        const [x, y, z] = o.p, h = o.hauteurArbre ?? o.s[1], sol = y - h * 0.5;
        candidats.push({ forme: nom, espece: o.especeMarseille || 'feuillu', position: [x, y, z], echelle: [...o.s], hauteur: h, sol, ecorce: [...o.color] });
      }
    }
    let retenu = null;
    if (ref) {
      retenu = candidats.reduce((a, b) => Math.hypot(b.position[0] - ref.position[0], b.position[2] - ref.position[2]) < Math.hypot(a.position[0] - ref.position[0], a.position[2] - ref.position[2]) ? b : a);
      retenu = { ...ref, forme: retenu.forme, ecorce: retenu.ecorce, ecartPiedM: Math.hypot(retenu.position[0] - ref.position[0], retenu.position[2] - ref.position[2]) };
    } else {
      for (let sRoute = 4965; sRoute < c.longueur - 95; sRoute += 8) {
        const q = B.circuit.echantillon(c, sRoute), tx = Math.cos(q.cap), tz = Math.sin(q.cap);
        for (const t of candidats) {
          const dx = t.position[0] - q.x, dz = t.position[2] - q.z;
          const avant = dx * tx + dz * tz, travers = -dx * tz + dz * tx;
          if (avant < 22 || avant > 58 || Math.abs(travers) < 7 || Math.abs(travers) / avant > 0.68) continue;
          const dist = Math.hypot(dx, t.sol + t.hauteur * 0.62 - (q.y + 1.35), dz);
          const hit = S.course.physique.world.raycast([q.x, q.y + 1.35, q.z], [dx / dist, (t.sol + t.hauteur * 0.62 - (q.y + 1.35)) / dist, dz / dist], dist - 2, { mask: 3, staticOnly: true });
          if (hit?.hit && hit.distance < dist - 2) continue;
          const note = Math.abs(avant - 34) + Math.abs(Math.abs(travers) - 16) * 0.6;
          if (!retenu || note < retenu.note) {
            const ux = (q.x - t.position[0]) / Math.hypot(q.x - t.position[0], q.z - t.position[2]);
            const uz = (q.z - t.position[2]) / Math.hypot(q.x - t.position[0], q.z - t.position[2]);
            const camVers = (recul, hc) => {
              const pos = [t.position[0] + ux * recul, t.sol + t.hauteur * 0.34, t.position[2] + uz * recul];
              const cible = [t.position[0], t.sol + t.hauteur * hc, t.position[2]];
              const vx = cible[0] - pos[0], vy = cible[1] - pos[1], vz = cible[2] - pos[2];
              return { pos, yaw: Math.atan2(vx, -vz), pitch: Math.atan2(vy, Math.hypot(vx, vz)), fov: hc > 0.6 ? 40 : 48 };
            };
            retenu = { ...t, note, sVoiture: sRoute, camEnsemble: camVers(t.hauteur * 1.55, 0.54), camDetail: camVers(t.hauteur * 0.72, 0.68), ecartPiedM: 0 };
          }
        }
      }
    }
    if (!retenu) throw new Error('Aucun platane cadrable trouvé sur Marseille');
    const co = S.course, j = co.joueur;
    co.phase = 'course'; co.feux.vert = true; co.temps = co.horloge = 6;
    for (const v of co.voitures) {
      const e = v.etat, route = v === j ? retenu.sVoiture : Math.max(0, retenu.sVoiture - 110 - v.id * 10);
      e.s = route; e.d = v === j ? 0 : e.d; e.v = 0; e.psi = e.beta = e.omega = 0; e.rapport = 1; co.sAvant[v.id] = route;
    }
    B.physique.repositionner(co); J.public.visible = false; J.avancer(1 / 40, false);
    const gl = J.rendu.gl, ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      version: document.title,
      gpu: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      saisonEffective: J.reglages.saison,
      sujet: retenu
    };
  })()`);
  return { s, info };
}

async function capturerVue(s, nomFichier, camPose, deltaTempsMs = 500) {
  const stats = await s.evaluer(`(() => {
    const J = BITUME_JEU;
    J.camera = ${camPose ? `() => (${JSON.stringify(camPose)})` : 'null'};
    for (let i = 0; i < 4; i++) window.__BITUME_CAPTURE.avancer(${deltaTempsMs});
    const st = J.rendu.stats;
    return { triangles: st.triangles, drawCalls: st.drawCalls, windStrength: st.windStrength };
  })()`);
  const shot = await s.envoyer('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(path.join(sortie, nomFichier), Buffer.from(shot.data, 'base64'));
  return { fichier: nomFichier, ...stats };
}

async function mesurerVentArbre(s, camDetail, prefixe, boisUniquement = false) {
  // Imposer un vent franc (wind = 1.6), figer les nuages et la faune pour isoler le mouvement de l'arbre
  const mesure = await s.evaluer(`(async () => {
    const J = BITUME_JEU, S = J.session, gl = J.rendu.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    J.camera = () => (${JSON.stringify(camDetail)});
    if (S.nature?.faune) { S.nature.faune.actifs = []; if (S.nature.faune.colonies) S.nature.faune.colonies.oiseaux = []; }
    let lotsSauves = null;
    if (${JSON.stringify(boisUniquement)} && J.rendu.setLots && S.sc?.decor?.lots) {
      lotsSauves = S.sc.decor.lots;
      const sansPersistants = lotsSauves.map(l => ({
        ...l,
        objets: (l.objets || []).filter(o => o.mat !== 27 && o.mat !== 11),
        loin: (l.loin || []).filter(o => o.mat !== 27 && o.mat !== 11)
      }));
      J.rendu.setLots(sansPersistants, S.nature?.ambiance?.atmosphere);
    }
    const origDraw = J.rendu.draw.bind(J.rendu);
    let tempsForce = 1.0;
    J.rendu.draw = function(cam, objets, fx) {
      const liste = ${JSON.stringify(boisUniquement)} ? objets.filter(o => o.mat !== 27 && o.mat !== 11) : objets;
      const fxVent = { ...fx, time: tempsForce, cloudOffset: [0, 0], groundCover: null, windStrength: 1, weather: { ...(fx.weather || {}), wind: 1.6, cloudOffset: [0, 0] } };
      return origDraw(cam, liste, fxVent);
    };
    const lire = t => {
      tempsForce = t;
      window.__BITUME_CAPTURE.avancer(400);
      const buf = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return buf;
    };
    const a = lire(1.00);
    const dataUrl1 = J.rendu.gl.canvas.toDataURL('image/jpeg', 0.88);
    const b = lire(2.62);
    const dataUrl2 = J.rendu.gl.canvas.toDataURL('image/jpeg', 0.88);
    J.rendu.draw = origDraw;
    if (lotsSauves) J.rendu.setLots(lotsSauves, S.nature?.ambiance?.atmosphere);

    // Différence dans la zone du houppier / branches (y écran du haut 8 % à 72 %, WebGL y inversé : 28 % à 92 %)
    let pixelsHouppierModifies = 0, pixelsPiedModifies = 0, sommeEcartHouppier = 0;
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = w; diffCanvas.height = h;
    const ctx = diffCanvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const yEcran = h - 1 - y;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, o = (yEcran * w + x) * 4;
        const dr = Math.abs(a[i] - b[i]), dg = Math.abs(a[i + 1] - b[i + 1]), db = Math.abs(a[i + 2] - b[i + 2]);
        const d = dr + dg + db;
        const dansHouppier = yEcran >= h * 0.06 && yEcran <= h * 0.72 && x >= w * 0.15 && x <= w * 0.85;
        const auPied = yEcran >= h * 0.86 && yEcran <= h * 0.96 && x >= w * 0.45 && x <= w * 0.55;
        if (dansHouppier) {
          sommeEcartHouppier += d;
          if (d >= 18) pixelsHouppierModifies++;
        }
        if (auPied && d >= 24) pixelsPiedModifies++;
        // Carte visuelle : image t1 assombrie + surbrillance ambre/vert des pixels déplacés par le vent
        const amp = Math.min(255, d * 4);
        img.data[o] = Math.min(255, Math.round(a[i] * 0.38 + amp));
        img.data[o + 1] = Math.min(255, Math.round(a[i + 1] * 0.38 + amp * 0.82));
        img.data[o + 2] = Math.min(255, Math.round(a[i + 2] * 0.38 + amp * 0.18));
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return {
      dimensions: [w, h],
      pixelsHouppierModifies,
      pixelsPiedModifies,
      ecartMoyenHouppier: Number((sommeEcartHouppier / (w * 0.70 * h * 0.66)).toFixed(3)),
      t1Jpg: dataUrl1,
      t2Jpg: dataUrl2,
      diffJpg: diffCanvas.toDataURL('image/jpeg', 0.90)
    };
  })()`);
  const sauverDataUrl = (nom, url) => writeFileSync(path.join(sortie, nom), Buffer.from(url.split(',')[1], 'base64'));
  if (prefixe) {
    sauverDataUrl(`${prefixe}-t1.jpg`, mesure.t1Jpg);
    sauverDataUrl(`${prefixe}-t2.jpg`, mesure.t2Jpg);
    sauverDataUrl(`${prefixe}-mouvement.jpg`, mesure.diffJpg);
  }
  return {
    dimensions: mesure.dimensions,
    pixelsHouppierModifies: mesure.pixelsHouppierModifies,
    pixelsPiedModifies: mesure.pixelsPiedModifies,
    ecartMoyenHouppier: mesure.ecartMoyenHouppier,
    fichiers: prefixe ? [`${prefixe}-t1.jpg`, `${prefixe}-t2.jpg`, `${prefixe}-mouvement.jpg`] : []
  };
}

async function composerPlanche(s, titre, lignes, fichierSortie) {
  const dataUrl = await s.evaluer(`(async () => {
    const charger = src => new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src; });
    const tuiles = ${JSON.stringify(lignes)};
    const W = 560, H = 350, pad = 16, entete = 46, bande = 28;
    const cols = tuiles[0].images.length, rows = tuiles.length;
    const c = document.createElement('canvas');
    c.width = pad + cols * (W + pad);
    c.height = entete + rows * (H + bande + pad) + pad;
    const g = c.getContext('2d');
    g.fillStyle = '#0e1116'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#f2ecdf'; g.font = 'bold 20px system-ui, -apple-system, sans-serif';
    g.fillText(${JSON.stringify(titre)}, pad, 30);
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const item = tuiles[r].images[k];
        const x = pad + k * (W + pad), y = entete + r * (H + bande + pad);
        const im = await charger(item.dataUrl);
        g.drawImage(im, x, y, W, H);
        g.fillStyle = '#cbd5e1'; g.font = '14px system-ui, -apple-system, sans-serif';
        g.fillText(item.legende, x + 4, y + H + 20);
      }
    }
    return c.toDataURL('image/jpeg', 0.90);
  })()`);
  writeFileSync(path.join(sortie, fichierSortie), Buffer.from(dataUrl.split(',')[1], 'base64'));
}

const versDataUrl = nom => 'data:image/jpeg;base64,' + readFileSync(path.join(sortie, nom)).toString('base64');

// 1. Témoin 0.2.408 d'abord (pour afficher son chiffre exact dans la légende comparative)
const temoinHiver = await ouvrirMarseille(htmlTemoin, 'hiver');
let ventHiver408;
try {
  ventHiver408 = await mesurerVentArbre(temoinHiver.s, temoinHiver.info.sujet.camDetail, null, true);
  assert.equal(temoinHiver.s.erreurs.length, 0);
} finally { await temoinHiver.s.fermer(); }

// 2. Été et Hiver sur la candidate 0.2.409
const ete = await ouvrirMarseille(htmlCandidat, 'ete');
const vuesEte = {};
let ventEte;
try {
  vuesEte.cockpit = await capturerVue(ete.s, 'platane-ete-cockpit.jpg', null);
  vuesEte.ensemble = await capturerVue(ete.s, 'platane-ete-ensemble.jpg', ete.info.sujet.camEnsemble);
  vuesEte.detail = await capturerVue(ete.s, 'platane-ete-detail.jpg', ete.info.sujet.camDetail);
  ventEte = await mesurerVentArbre(ete.s, ete.info.sujet.camDetail, 'vent-ete');
  assert.equal(ete.s.erreurs.length, 0, 'Erreurs console été : ' + ete.s.erreurs.join('; '));
} finally { await ete.fermer?.() || await ete.s.fermer(); }

const hiver = await ouvrirMarseille(htmlCandidat, 'hiver', ete.info.sujet);
const vuesHiver = {};
let ventHiver409;
try {
  assert(hiver.info.sujet.ecartPiedM < 0.01, `Pied décalé en hiver : ${hiver.info.sujet.ecartPiedM}`);
  vuesHiver.cockpit = await capturerVue(hiver.s, 'platane-hiver-cockpit.jpg', null);
  vuesHiver.ensemble = await capturerVue(hiver.s, 'platane-hiver-ensemble.jpg', ete.info.sujet.camEnsemble);
  vuesHiver.detail = await capturerVue(hiver.s, 'platane-hiver-detail.jpg', ete.info.sujet.camDetail);
  ventHiver409 = await mesurerVentArbre(hiver.s, ete.info.sujet.camDetail, 'vent-hiver', true);
  assert.equal(hiver.s.erreurs.length, 0, 'Erreurs console hiver : ' + hiver.s.erreurs.join('; '));

  // Composer les deux planches comparatives dans ce contexte navigateur propre
  await composerPlanche(hiver.s, 'BITUME 0.2.409 · Platane de Marseille (Promenade du Prado) — Été vs Hiver aux mêmes poses', [
    { images: [
      { legende: 'Été · Vue cockpit F1 (Prado)', dataUrl: versDataUrl('platane-ete-cockpit.jpg') },
      { legende: 'Été · Platane entier (houppier feuillé, écorce claire)', dataUrl: versDataUrl('platane-ete-ensemble.jpg') },
      { legende: 'Été · Détail charpentières et limbes', dataUrl: versDataUrl('platane-ete-detail.jpg') }
    ]},
    { images: [
      { legende: 'Hiver · Même cockpit F1 (Prado sans neige)', dataUrl: versDataUrl('platane-hiver-cockpit.jpg') },
      { legende: 'Hiver · Même pied exact (ramure nue claire)', dataUrl: versDataUrl('platane-hiver-ensemble.jpg') },
      { legende: 'Hiver · Détail des branches nues', dataUrl: versDataUrl('platane-hiver-detail.jpg') }
    ]}
  ], 'platane-ete-hiver.jpg');

  await composerPlanche(hiver.s, 'BITUME 0.2.409 (FERRO 0.3.52) · Vent hiérarchique T2 des branches et du feuillage (t = 1,00 s vs 2,62 s)', [
    { images: [
      { legende: 'Hiver (bois mat 26 seul) · t = 1,00 s', dataUrl: versDataUrl('vent-hiver-t1.jpg') },
      { legende: 'Hiver (bois mat 26 seul) · t = 2,62 s', dataUrl: versDataUrl('vent-hiver-t2.jpg') },
      { legende: `Hiver · Mouvement des branches (${ventHiver409.pixelsHouppierModifies} px déplacés contre ${ventHiver408.pixelsHouppierModifies} en 0.2.408)`, dataUrl: versDataUrl('vent-hiver-mouvement.jpg') }
    ]},
    { images: [
      { legende: 'Été (bois 26 + feuilles 27) · t = 1,00 s', dataUrl: versDataUrl('vent-ete-t1.jpg') },
      { legende: 'Été (bois 26 + feuilles 27) · t = 2,62 s', dataUrl: versDataUrl('vent-ete-t2.jpg') },
      { legende: `Été · Mouvement cohérent branches + limbes (${ventEte.pixelsHouppierModifies} px déplacés)`, dataUrl: versDataUrl('vent-ete-mouvement.jpg') }
    ]}
  ], 'vent-branches.jpg');
} finally { await hiver.s.fermer(); }

assert(ventHiver408.pixelsHouppierModifies < 500, `Témoin 0.2.408 : seules la mer et l'horizon lointain bougeaient (${ventHiver408.pixelsHouppierModifies} px)`);
assert(ventHiver409.pixelsHouppierModifies > ventHiver408.pixelsHouppierModifies * 80 && ventHiver409.pixelsHouppierModifies > 40000,
  `En 0.2.409, les branches nues doivent bouger nettement (${ventHiver409.pixelsHouppierModifies} px)`);
assert(ventEte.pixelsHouppierModifies > 80000, `En 0.2.409, le houppier d'été doit bouger nettement (${ventEte.pixelsHouppierModifies} px)`);

const bilan = {
  candidat: { fichier: path.basename(htmlCandidat), sha256: shaFichier(htmlCandidat), version: ete.info.version },
  temoin: { fichier: path.basename(htmlTemoin), sha256: shaFichier(htmlTemoin), version: temoinHiver.info.version },
  gpu: ete.info.gpu,
  resolution: [1120, 700, 1],
  horlogePilotee: true,
  notePerformance: 'Captures à horloge commandée : les compteurs ne constituent pas une mesure de débit FPS.',
  plataneMarseille: {
    sVoiture: ete.info.sujet.sVoiture,
    positionPied: ete.info.sujet.position,
    hauteurM: ete.info.sujet.hauteur,
    ecartPiedEteHiverM: hiver.info.sujet.ecartPiedM,
    ecorceClaire: ete.info.sujet.ecorce,
    formeEte: ete.info.sujet.forme,
    formeHiver: hiver.info.sujet.forme,
    vuesEte,
    vuesHiver
  },
  ventBranches: {
    ventImpose: 1.6,
    instantsSecondes: [1.00, 2.62],
    temoin408HiverBoisSeul: ventHiver408,
    candidat409HiverBoisSeul: ventHiver409,
    candidat409EteBoisEtFeuilles: ventEte
  },
  planches: ['platane-ete-hiver.jpg', 'vent-branches.jpg']
};
writeFileSync(path.join(sortie, 'rapport.json'), JSON.stringify(bilan, null, 2) + '\n');
console.log(JSON.stringify({
  platanePied: bilan.plataneMarseille.positionPied,
  ecartPiedM: bilan.plataneMarseille.ecartPiedEteHiverM,
  vent408HiverPx: ventHiver408.pixelsHouppierModifies,
  vent409HiverPx: ventHiver409.pixelsHouppierModifies,
  vent409EtePx: ventEte.pixelsHouppierModifies
}, null, 2));
