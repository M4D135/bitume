#!/usr/bin/env node
// BITUME — lot visuel-sols (10 décembre 2026) : outil jetable de contrôle visuel des sols.
// Deux sous-commandes :
//   capturer : ouvre une page BITUME dans Chrome (WebGPU, ANGLE Vulkan, pilote logiciel), lance une
//     référence par famille de poses, place la caméra à des poses identiques et capture chaque pose
//     (Page.captureScreenshot d'abord ; l'export de toile #scene.toDataURL sert de repli si le
//     périphérique meurt ou si la capture composite échoue). Écrit les PNG, un JSON de session et
//     l'empreinte SHA-256 de chaque pose (preuve que AVANT et APRÈS partagent la même pose).
//   analyser : décode les PNG (codec minimal maison, zlib), calcule les statistiques de couleur de la
//     zone de sol (pas le ciel), les cartes de différence APRÈS−AVANT et le JSON de mesures.
//
//   node visuel-sols-captures.mjs capturer --page <html> --etiquette avant|apres --sortie <dir>
//        --famille a-plaine,b-cimes [--poses nom1,nom2] [--xvfb] [--explorer]
//   node visuel-sols-captures.mjs analyser --avant <dir> --apres <dir> --sortie <dir>
//
// Aucune dépendance : Node 22+ (WebSocket global). Ne modifie aucun fichier du jeu.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inflateSync, deflateSync } from 'node:zlib';

const argv = process.argv.slice(2);
const commande = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const dormir = ms => new Promise(r => setTimeout(r, ms));
const sha256 = o => createHash('sha256').update(o).digest('hex');

// ---------------------------------------------------------------- familles et poses
// Thèmes lus dans src/jeu.js (CATALOGUE) et src/decor.js / src/destinations.js (THEMES), en lecture seule :
//   forets-du-pacifique thème foret (prairie), route-des-cimes thème montagne (roche, neige, montagnes),
//   marseille thème cote (sable, terre), sierra thème sierra aride (terre, sable) — soleil de face.
// yaw : 0 regarde −z, 90 +x, 180 +z, 270 −x (vue libre J.camera). pitch > 0 lève la caméra.
// Les yawDeg null seront fixés après un passage d'exploration (voir --explorer).
// Poses finales : mêmes s/yaw/pitch que le passage d'exploration vérifié sur APRÈS (session 10/12/2026).
// Longueurs relevées en séance : forets-du-pacifique 9707.98, route-des-cimes 9697.53, marseille 5992.
const FAMILLES = {
  'a-plaine': { circuit: 'forets-du-pacifique', saison: 'ete', moment: 'jour', meteo: 'sec', poses: [
    { nom: 'prairie-mi-distance', s: 2912, d: -6, h: 3.2, yawDeg: 180, pitchDeg: -6, fov: 60 },
    { nom: 'prairie-lointain', s: 5825, d: -6, h: 3.2, yawDeg: 270, pitchDeg: -6, fov: 60 } ] },
  'b-cimes': { circuit: 'route-des-cimes', saison: 'hiver', moment: 'jour', meteo: 'sec', poses: [
    { nom: 'cimes-strates', s: 2909, d: -6, h: 3.2, yawDeg: 180, pitchDeg: -6, fov: 60 },
    { nom: 'cimes-neige-roche', s: 5819, d: -6, h: 3.2, yawDeg: 90, pitchDeg: -6, fov: 60 } ] },
  'c-marseille': { circuit: 'marseille', saison: 'ete', moment: 'jour', meteo: 'sec', poses: [
    { nom: 'marseille-sable-terre', s: 1798, d: -6, h: 3.2, yawDeg: 0, pitchDeg: -6, fov: 60 },
    { nom: 'marseille-corniche', s: 3595, d: -6, h: 3.2, yawDeg: 180, pitchDeg: -6, fov: 60 } ] },
  'd-soleil': { circuit: 'sierra', saison: 'ete', moment: 'jour', meteo: 'sec', poses: [
    { nom: 'soleil-de-face-terre', s: 1506, soleil: true, d: -6, h: 3.2, pitchDeg: 8, fov: 60 },
    { nom: 'soleil-de-face-sable', s: 3012, soleil: true, d: -6, h: 3.2, pitchDeg: 8, fov: 60 } ] },
  // Contrôle : famille (d) sous pluie — les flaques de la chaussée doivent garder leur miroir.
  'd-pluie': { circuit: 'sierra', saison: 'ete', moment: 'jour', meteo: 'pluie', poses: [
    { nom: 'pluie-flaques-miroir', s: 1506, jeu: true, d: -6, h: 3.2, pitchDeg: 8, fov: 60 } ] }
};
// Pose de contrôle de déterminisme : la même pose deux fois dans la même session (bruit de fond des diffs).
const CONTROLE = { famille: 'a-plaine', nom: 'controle-repetition' };

function explorer(famille) {
  const f = FAMILLES[famille], poses = [];
  for (const frac of [0.3, 0.6]) for (const yawDeg of [0, 90, 180, 270])
    poses.push({ nom: `explore-${Math.round(frac * 100)}-${yawDeg}`, sFrac: frac, d: -6, h: 3.2, yawDeg, pitchDeg: -6, fov: 60 });
  return { circuit: f.circuit, saison: f.saison, moment: f.moment, meteo: f.meteo, poses };
}

// ---------------------------------------------------------------- Chrome + CDP
function lancerChrome({ xvfb, profil }) {
  const drapeaux = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-gpu', '--enable-unsafe-webgpu',
    '--ozone-platform=x11', '--use-gl=angle', '--use-angle=vulkan',
    '--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE', '--disable-gpu-watchdog',
    '--remote-debugging-port=0', '--user-data-dir=' + profil, '--window-size=1280,720', '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  if (!xvfb) drapeaux.unshift('--headless=new');
  const env = Object.assign({}, process.env, { VK_DRIVER_FILES: '/usr/share/vulkan/icd.d/lvp_icd.json' });
  const cmd = xvfb ? ['xvfb-run', '-a', '/opt/google/chrome/chrome', ...drapeaux, 'about:blank']
    : ['/opt/google/chrome/chrome', ...drapeaux, 'about:blank'];
  return spawn(cmd[0], cmd.slice(1), { stdio: 'ignore', detached: true, env });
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

const SANTE = `(() => { const s = (window.BITUME_JEU.rendu.stats || {}); return { backend: s.backend, deviceLost: !!s.deviceLost, erreurs: (s.errorEvents || []).length,
  adaptateur: (() => { const i = window.BITUME_JEU.rendu.gpu?.adapter?.info; return i ? [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' ') : null; })(),
  sol: s.bootBake ? (s.bootBake.ground || null) : null }; })()`;

// Pose : repositionne les voitures loin de la caméra, installe la vue libre, attend des images.
const POSER = `async (v) => {
  const B = BITUME, J = BITUME_JEU, S = J.session, co = S.course, c = co.c, L = c.longueur;
  for (const id of ['hud', 'hud2', 'meteo', 'meteo2', 'tactile', 'h-fps', 'b-pause', 'zone-carte', 'classement', 'carte']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
  if (!v.jeu) co.voitures.forEach((x, k) => { const e = x.etat; e.s = (v.s + L / 2 + 17 * k) % L; e.v = 0; e.d = (k % 2 ? -3.2 : 3.2); });
  const pos = B.circuit.point(c, v.s, v.d, v.h);
  let yaw = (v.yawDeg || 0) * Math.PI / 180, soleil = null;
  if (v.soleil) {
    const atm = S.nature && S.nature.ambiance ? S.nature.ambiance.atmosphere : null;
    soleil = atm && atm.sunDirection ? atm.sunDirection.slice() : null;
    if (!soleil) throw new Error('atmosphere sunDirection absente');
    yaw = Math.atan2(soleil[0], -soleil[2]);
  }
  const pitch = v.pitchDeg * Math.PI / 180;
  if (v.jeu) { J.camera = null; return { pos: null, yaw: null, pitch: null, fov: null, soleil: null, s: v.s, d: v.d, h: v.h, vue: 'jeu' }; }
  J.camera = () => ({ pos, yaw, pitch, fov: v.fov });
  await new Promise(r => { let k = 0; const f = () => (++k > 8 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  await new Promise(r => setTimeout(r, 400));
  return { pos: pos.map(n => +n.toFixed(2)), yaw: +yaw.toFixed(5), pitch: +pitch.toFixed(5), fov: v.fov, soleil: soleil ? soleil.map(n => +n.toFixed(4)) : null, s: v.s, d: v.d, h: v.h };
}`;

// Export de toile dans la frame : variance + dataURL + stats zone (repli si Page.captureScreenshot meure le périphérique).
const TOILE = `(async () => { const t = document.getElementById('scene');
  function zone(toile) { const v = document.createElement('canvas'); v.width = toile.width; v.height = toile.height;
    const g = v.getContext('2d'); g.drawImage(toile, 0, 0);
    const x0 = Math.round(v.width * 0.05), x1 = Math.round(v.width * 0.95), y0 = Math.round(v.height * 0.55), y1 = Math.round(v.height * 0.95);
    const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data; let n = 0; const som = [0, 0, 0], sq = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { n++; for (let k = 0; k < 3; k++) { const val = [d[i], d[i + 1], d[i + 2]][k]; som[k] += val; sq[k] += val * val; } }
    return { n, moy: som.map(s => +(s / n).toFixed(2)), ecart: sq.map((s, k) => +Math.sqrt(Math.max(0, s / n - (som[k] / n) ** 2)).toFixed(2)) }; }
  const lire = () => new Promise(resoudre => { requestAnimationFrame(() => { let variance = -1, dataUrl = null, stats = null;
    try { const v = document.createElement('canvas'); v.width = 64; v.height = 36; const g = v.getContext('2d'); g.drawImage(t, 0, 0, 64, 36);
      const d = g.getImageData(0, 0, 64, 36).data; const moy = [0, 1, 2].map(k => { let s = 0; for (let i = k; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); });
      let q = 0; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const e = d[i + k] - moy[k]; q += e * e; }
      variance = q / (d.length / 4 * 3); dataUrl = t.toDataURL('image/png'); stats = zone(t); } catch (e) { variance = -2; }
    resoudre({ variance, dataUrl, stats }); }); });
  for (let i = 0; i < 6; i++) { const r = await lire(); if (r.variance > 2 && r.dataUrl) return { mode: 'toile', ...r }; }
  return { mode: 'toile-illisible', variance: -1, dataUrl: null, stats: null }; })()`;

// Lecture GPU dans la même tâche que draw() : le context du canvas est configuré COPY_SRC
// (src/ferro/webgpu-renderer.js:644). On copie la texture courante du swap chain dans un buffer,
// puis on en fait un PNG en page. C'est le moyen fiable sur cet hôte : le composite headless/Xvfb
// ne présente pas la toile WebGPU (transparent) et #scene.toDataURL lit blanc (variance 0).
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
        const enc = device.createCommandEncoder({ label: 'lecture sols visuel-sols' });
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
            const g = c2.getContext('2d'); g.putImageData(new ImageData(rgba, w, h), 0, 0);
            fin({ dataUrl: c2.toDataURL('image/png'), largeur: w, hauteur: h, format });
          } catch (e) { fin({ erreur: String((e && e.message) || e) }); }
        }).catch(e => fin({ erreur: 'mapAsync : ' + String((e && e.message) || e) }));
      } catch (e) { fin({ erreur: String((e && e.message) || e) }); }
      return r;
    };
    setTimeout(() => fin({ erreur: 'aucune image rendue en 90 s' }), 90000);
  });
})()`;

async function capturerPose({ envoyer, evaluer }, preuveComposite) {
  const avant = await evaluer(SANTE);
  let composite = null;
  try {
    const s = await envoyer('Page.captureScreenshot', { format: 'png' });
    composite = Buffer.from(s.data, 'base64');
  } catch (e) { composite = null; }
  const apresComp = await evaluer(SANTE);
  const toile = await evaluer(TOILE).catch(() => null);
  const lecture = await evaluer(LIRE);
  const apres = await evaluer(SANTE);
  if (lecture.erreur) throw new Error('lecture GPU impossible : ' + lecture.erreur + ' (composite ' + (composite ? composite.length + ' o' : 'absent') + ', toile variance ' + (toile ? toile.variance : '?') + ')');
  const octets = Buffer.from(lecture.dataUrl.split(',')[1], 'base64');
  return { octets, mode: 'lecture-gpu-copyTextureToBuffer', composite,
    modeDocumente: 'composite sans la toile WebGPU (transparent sur cet hôte), export de toile blanc (variance ' + (toile ? toile.variance : '?') + ') : lecture GPU dans la tâche de draw',
    santeAvant: avant, santeComposite: apresComp, santeApres: apres,
    varianceToile: toile ? toile.variance : null, statsToileEnPage: toile ? toile.stats : null, formatSortie: lecture.format };
}

// ---------------------------------------------------------------- sous-commande capturer
async function capturer() {
  const page = opt('page'), etiquette = opt('etiquette'), sortie = path.resolve(opt('sortie', 'sols-captures'));
  const familles = String(opt('famille', 'a-plaine')).split(',').map(s => s.trim()).filter(Boolean);
  const posesFiltre = opt('poses') ? String(opt('poses')).split(',').map(s => s.trim()) : null;
  const xvfb = argv.includes('--xvfb'), exploration = argv.includes('--explorer');
  if (!page || !etiquette) { console.error('usage : capturer --page <html> --etiquette avant|apres --sortie <dir> --famille <csv>'); process.exit(2); }
  const pageUrl = page.startsWith('file:') || page.startsWith('http') ? page : 'file://' + path.resolve(page);
  const pageFichier = page.startsWith('file:') ? page.slice(7) : page.startsWith('http') ? null : path.resolve(page);
  mkdirSync(sortie, { recursive: true });
  const rapport = { etiquette, page: pageUrl, pageSha256: pageFichier ? sha256(readFileSync(pageFichier)) : null, familles: [] };
  for (const famille of familles) {
    const spec = exploration ? explorer(famille) : FAMILLES[famille];
    if (!spec) throw new Error('famille inconnue : ' + famille);
    const profil = mkdtempSync(path.join(tmpdir(), 'bitume-visuel-sols-'));
    writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
    const proc = lancerChrome({ xvfb, profil });
    let ctx = null;
    const session = { famille, circuit: spec.circuit, saison: spec.saison, moment: spec.moment, meteo: spec.meteo, poses: [] };
    try {
      ctx = await ouvrirPage(profil, pageUrl);
      const idx = await ctx.evaluer(`BITUME_JEU.CATALOGUE.findIndex(k => k.id === ${JSON.stringify(spec.circuit)})`);
      if (idx < 0) throw new Error('circuit absent du catalogue : ' + spec.circuit);
      let poses = spec.poses.filter(p => !posesFiltre || posesFiltre.includes(p.nom));
      if (!exploration && !posesFiltre && CONTROLE.famille === famille)
        poses = poses.concat([{ ...FAMILLES[CONTROLE.famille].poses[0], nom: CONTROLE.nom }]);
      await ctx.evaluer(`BITUME_JEU.reference({ circuit: ${idx}, qualite: 'high', vue: 'poursuite', vitesse: 0, pilote: false, saison: ${JSON.stringify(spec.saison)}, moment: ${JSON.stringify(spec.moment)}, meteo: ${JSON.stringify(spec.meteo)} }); true`);
      await ctx.evaluer('BITUME_JEU.avancer(2, true); true');
      const sante = await ctx.evaluer(SANTE);
      if (sante.backend !== 'webgpu') throw new Error('backend pas webgpu : ' + sante.backend);
      session.sante = sante;
      // Longueur réelle du circuit en séance : le CATALOGUE n'en porte pas pour les circuits à tronçons.
      const L = await ctx.evaluer('BITUME_JEU.session.course.c.longueur');
      session.longueur = L;
      for (const p of poses) if (p.s == null) p.s = Math.round((p.sFrac != null ? p.sFrac : 0.3) * L);
      let premier = true;
      for (const p of poses) {
        const info = await ctx.evaluer(`(${POSER})(${JSON.stringify({ s: p.s, d: p.d, h: p.h, yawDeg: p.yawDeg, pitchDeg: p.pitchDeg, fov: p.fov, soleil: !!p.soleil, jeu: !!p.jeu })})`);
        const empreintePose = sha256(JSON.stringify({ famille, nom: p.nom, circuit: spec.circuit, saison: spec.saison, moment: spec.moment, meteo: spec.meteo,
          qualite: 'high', vue: info.vue || 'poursuite', s: p.s, d: p.d, h: p.h, yaw: info.yaw, pitch: info.pitch, fov: info.fov, pos: info.pos }));
        const cap = await capturerPose(ctx, premier);
        const fichier = `${etiquette}--${famille}--${p.nom}.png`;
        writeFileSync(path.join(sortie, fichier), cap.octets);
        if (premier && cap.composite) {
          const fichierComp = `composite-preuve-${etiquette}-${famille}.png`;
          writeFileSync(path.join(sortie, fichierComp), cap.composite);
          session.compositePreuve = fichierComp;
        }
        premier = false;
        session.poses.push({ nom: p.nom, fichier, empreintePose, pose: info, capture: cap.mode, modeDocumente: cap.modeDocumente,
          octets: cap.octets.length, formatSortie: cap.formatSortie, varianceToile: cap.varianceToile, statsToileEnPage: cap.statsToileEnPage,
          santeAvant: cap.santeAvant, santeComposite: cap.santeComposite, sante: cap.santeApres });
        console.error(`[${etiquette}] ${famille}/${p.nom} : ${cap.mode} ${cap.octets.length} o, format ${cap.formatSortie}, composite ${cap.composite ? cap.composite.length + ' o' : 'absent'}, variance toile ${cap.varianceToile}`);
      }
      session.erreurs = ctx.erreurs.slice(0, 10);
    } catch (e) {
      session.erreur = String(e && e.stack || e);
      console.error(`[${etiquette}] ${famille} : ÉCHEC ${session.erreur}`);
      session.erreurs = ctx ? ctx.erreurs.slice(0, 10) : [];
    } finally {
      try { ctx && ctx.ws.close(); } catch {}
      try { process.kill(-proc.pid, 'SIGKILL'); } catch {}
      await dormir(400);
      rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      writeFileSync(path.join(sortie, `session-${etiquette}-${famille}.json`), JSON.stringify(session, null, 1) + '\n');
    }
    rapport.familles.push(session);
  }
  writeFileSync(path.join(sortie, `rapport-captures-${etiquette}.json`), JSON.stringify(rapport, null, 1) + '\n');
  console.log(JSON.stringify({ familles: rapport.familles.map(f => ({ famille: f.famille, poses: f.poses.length, erreur: f.erreur || null })) }, null, 1));
}

// ---------------------------------------------------------------- codec PNG minimal (8 bits, non entrelacé, types 2 et 6)
const TABLE_CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function decodePng(octets) {
  if (!(octets[0] === 0x89 && octets[1] === 0x50 && octets[2] === 0x4e && octets[3] === 0x47)) throw new Error('PNG invalide');
  let pos = 8, largeur = 0, hauteur = 0, typeCouleur = 0; const idat = [];
  while (pos + 8 <= octets.length) {
    const long = octets.readUInt32BE(pos), type = octets.toString('ascii', pos + 4, pos + 8), data = octets.subarray(pos + 8, pos + 8 + long);
    if (type === 'IHDR') { largeur = data.readUInt32BE(0); hauteur = data.readUInt32BE(4); if (data[8] !== 8 || (data[9] !== 2 && data[9] !== 6) || data[12] !== 0) throw new Error('PNG non supporté (profondeur/canal/entrelacement)'); typeCouleur = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + long;
  }
  const brut = inflateSync(Buffer.concat(idat));
  const canaux = typeCouleur === 6 ? 4 : 3, pas = largeur * canaux;
  const ra = Buffer.alloc(hauteur * pas);
  let prev = Buffer.alloc(pas);
  for (let y = 0; y < hauteur; y++) {
    const f = brut[y * (pas + 1)], ligne = brut.subarray(y * (pas + 1) + 1, y * (pas + 1) + 1 + pas), out = ra.subarray(y * pas, (y + 1) * pas);
    for (let x = 0; x < pas; x++) {
      const a = x >= canaux ? out[x - canaux] : 0, b = prev[x], c = x >= canaux ? prev[x - canaux] : 0;
      let v = ligne[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[x] = v & 0xff;
    }
    out.copy(prev);
  }
  const rgba = Buffer.alloc(largeur * hauteur * 4);
  for (let i = 0, j = 0; i < ra.length; i += canaux, j += 4) { rgba[j] = ra[i]; rgba[j + 1] = ra[i + 1]; rgba[j + 2] = ra[i + 2]; rgba[j + 3] = canaux === 4 ? ra[i + 3] : 255; }
  return { largeur, hauteur, rgba };
}

function encodePng(largeur, hauteur, rgba) {
  const pas = largeur * 4, brut = Buffer.alloc(hauteur * (pas + 1));
  for (let y = 0; y < hauteur; y++) { brut[y * (pas + 1)] = 0; rgba.copy(brut, y * (pas + 1) + 1, y * pas, (y + 1) * pas); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(largeur, 0); ihdr.writeUInt32BE(hauteur, 4); ihdr[8] = 8; ihdr[9] = 6;
  const chunk = (type, data) => { const t = Buffer.alloc(8); t.writeUInt32BE(data.length, 0); t.write(type, 4, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t.subarray(4, 8), data])), 0);
    return Buffer.concat([t, data, crc]); };
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(brut, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- statistiques et différences
const ZONE = { x0: 0.05, x1: 0.95, y0: 0.55, y1: 0.95 };
function statsZone(img) {
  const { largeur: W, hauteur: H, rgba } = img;
  const x0 = Math.round(W * ZONE.x0), x1 = Math.round(W * ZONE.x1), y0 = Math.round(H * ZONE.y0), y1 = Math.round(H * ZONE.y1);
  let n = 0; const som = [0, 0, 0], sq = [0, 0, 0]; let vert = 0, chaud = 0, eclat = 0, lumMax = 0;
  const lums = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * W + x) * 4, r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    n++; som[0] += r; som[1] += g; som[2] += b; sq[0] += r * r; sq[1] += g * g; sq[2] += b * b;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b; lums.push(lum); if (lum > lumMax) lumMax = lum;
    if (lum > 235) eclat++;
    if (g > r * 1.05 && g > b * 1.05) vert++;
    if (r > g * 1.08 && g > b * 1.02) chaud++;
  }
  lums.sort((a, b) => a - b);
  const p99 = lums[Math.min(lums.length - 1, Math.floor(lums.length * 0.99))];
  const lumMoy = (som[0] * 0.299 + som[1] * 0.587 + som[2] * 0.114) / n;
  return { n, moyenne: som.map(s => +(s / n).toFixed(2)), ecart: sq.map((s, k) => +Math.sqrt(Math.max(0, s / n - (som[k] / n) ** 2)).toFixed(2)),
    luminanceMoyenne: +lumMoy.toFixed(2), fractionVert: +(vert / n).toFixed(4), fractionChaud: +(chaud / n).toFixed(4),
    fractionEclat: +(eclat / n).toFixed(4), luminanceP99: +p99.toFixed(1), luminanceMax: +lumMax.toFixed(0) };
}

function diffImages(avant, apres) {
  if (avant.largeur !== apres.largeur || avant.hauteur !== apres.hauteur) throw new Error('tailles différentes');
  const { largeur: W, hauteur: H } = avant;
  const carte = Buffer.alloc(W * H * 4);
  let n = 0; const somme = [0, 0, 0]; let max = 0, comptes = 0;
  const x0 = Math.round(W * ZONE.x0), x1 = Math.round(W * ZONE.x1), y0 = Math.round(H * ZONE.y0), y1 = Math.round(H * ZONE.y1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const dr = apres.rgba[i] - avant.rgba[i], dg = apres.rgba[i + 1] - avant.rgba[i + 1], db = apres.rgba[i + 2] - avant.rgba[i + 2];
    const d = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
    carte[i] = Math.max(0, Math.min(255, 128 + dr * 3)); carte[i + 1] = Math.max(0, Math.min(255, 128 + dg * 3)); carte[i + 2] = Math.max(0, Math.min(255, 128 - db * 3)); carte[i + 3] = 255;
    if (x >= x0 && x < x1 && y >= y0 && y < y1) { n++; somme[0] += Math.abs(dr); somme[1] += Math.abs(dg); somme[2] += Math.abs(db); if (d > max) max = d; if (d > 8) comptes++; }
  }
  return { carte, stats: { pixels: n, ecartMoyenParCanal: somme.map(s => +(s / n).toFixed(3)), ecartMax: max, fractionDiffSup8: +(comptes / n).toFixed(4) } };
}

async function analyser() {
  const dirAvant = path.resolve(opt('avant')), dirApres = path.resolve(opt('apres')), sortie = path.resolve(opt('sortie', dirApres));
  mkdirSync(sortie, { recursive: true });
  const avant = JSON.parse(readFileSync(path.join(dirAvant, 'rapport-captures-avant.json'), 'utf8'));
  const apres = JSON.parse(readFileSync(path.join(dirApres, 'rapport-captures-apres.json'), 'utf8'));
  const parPose = new Map();
  for (const f of avant.familles) for (const p of f.poses) parPose.set(f.famille + '/' + p.nom, p);
  const mesures = [];
  for (const f of apres.familles) for (const p of f.poses) {
    const a = parPose.get(f.famille + '/' + p.nom);
    if (!a) { console.error('pose sans AVANT : ' + f.famille + '/' + p.nom); continue; }
    const imgA = decodePng(readFileSync(path.join(dirAvant, a.fichier)));
    const imgB = decodePng(readFileSync(path.join(dirApres, p.fichier)));
    const sa = statsZone(imgA), sb = statsZone(imgB);
    const d = diffImages(imgA, imgB);
    const fichierDiff = `diff--${f.famille}--${p.nom}.png`;
    writeFileSync(path.join(sortie, fichierDiff), encodePng(imgA.largeur, imgA.hauteur, d.carte));
    const memePose = a.empreintePose === p.empreintePose;
    mesures.push({ famille: f.famille, pose: p.nom, memePose, empreinteAvant: a.empreintePose, empreinteApres: p.empreintePose,
      avant: { fichier: a.fichier, stats: sa, statsEnPage: a.statsToileEnPage }, apres: { fichier: p.fichier, stats: sb, statsEnPage: p.statsToileEnPage },
      difference: { fichier: fichierDiff, ...d.stats } });
    console.error(`mesure ${f.famille}/${p.nom} : même pose ${memePose}, écart moyen canal ${d.stats.ecartMoyenParCanal.join('/')} >8 : ${d.stats.fractionDiffSup8}`);
  }
  writeFileSync(path.join(sortie, 'mesures-sols.json'), JSON.stringify({ zone: ZONE, mesures }, null, 1) + '\n');
  console.log(JSON.stringify({ mesures: mesures.length, fichier: path.join(sortie, 'mesures-sols.json') }, null, 1));
}

// Validation du codec : décode un PNG donné et rend dimensions et échantillons (comparaison avec la page).
async function verifierCodec() {
  const fichier = path.resolve(argv[1]);
  if (!fichier) { console.error('usage : verifier-codec <fichier.png>'); process.exit(2); }
  const img = decodePng(readFileSync(fichier));
  const px = (x, y) => { const i = (y * img.largeur + x) * 4; return [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2], img.rgba[i + 3]]; };
  const echantillons = {};
  for (const [nom, x, y] of [['coin-haut-gauche', 10, 10], ['coin-bas-droite', img.largeur - 11, img.hauteur - 11], ['centre', img.largeur >> 1, img.hauteur >> 1]])
    echantillons[nom] = px(x, y);
  console.log(JSON.stringify({ fichier, largeur: img.largeur, hauteur: img.hauteur, echantillons }, null, 1));
}

if (commande === 'capturer') await capturer();
else if (commande === 'analyser') await analyser();
else if (commande === 'verifier-codec') await verifierCodec();
else { console.error('commande attendue : capturer | analyser | verifier-codec'); process.exit(2); }