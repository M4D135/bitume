#!/usr/bin/env node
/* BITUME — sonde focale du smoke 0.2.454 (agent smoke-02454, 9 décembre 2026).
   Complète tools/smoke-integration-02454.mjs :
   1. compte les lots de deux circuits et confirme la direction du plantage « foret » (grand → petit) ;
   2. sonde la grêle en détail (grêlons en l'air, cellules du tapis, âges, distances à la caméra,
      puis fonte après coupure de la pluie) ;
   3. fume le panel « Défis » par la pagination publique des réglages ;
   4. fume noterDefis sur un circuit unique (route-des-cimes), la bascule vers un circuit à moins
      de lots étant hors périmètre (plantage-known, smoke principal).
     node tools/sonde-smoke-02454.mjs [--budget secondes] */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const PAGE = path.join(RACINE, 'dist', 'bitume.html');
const SORTIE = path.join(RACINE, 'docs', 'reprise', 'rapports', 'smoke-02454-20261209');
const CAPTURES = path.join(SORTIE, 'captures');
mkdirSync(CAPTURES, { recursive: true });
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const chrome = args.chrome || process.env.CHROME || '/usr/bin/google-chrome';
const LIMITE = Date.now() + Number(args.budget || 600) * 1000;
const TAILLE = [960, 540];

let phase = 'demarrage';
const journal = [];
const erreurs = [];
function noter(nom, valeur) {
  journal.push({ t: new Date().toISOString(), phase, nom, valeur });
  console.log(`[${phase}] ${nom} :`, typeof valeur === 'string' ? valeur : JSON.stringify(valeur));
}
const dormir = ms => new Promise(r => setTimeout(r, ms));
const profil = mkdtempSync(path.join(tmpdir(), 'bitume-sonde-'));
const processus = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox',
  '--remote-debugging-port=0', '--user-data-dir=' + profil, '--window-size=' + TAILLE.join(','), '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
let stderrChrome = '';
processus.stderr.on('data', d => { stderrChrome += d.toString(); });
const requetes = new Map(); let suivant = 1; let ws = null;
function envoyer(methode, params = {}, delai = 120000) {
  return new Promise((resoudre, rejeter) => {
    const id = suivant++;
    const minuteur = setTimeout(() => { requetes.delete(id); rejeter(new Error('DevTools expiré : ' + methode)); }, delai);
    requetes.set(id, { resoudre, rejeter, minuteur });
    ws.send(JSON.stringify({ id, method: methode, params }));
  });
}
async function evaluer(expression, delai) {
  const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, allowUnsafeEvalBlocklist: true }, delai);
  if (r.exceptionDetails) throw new Error('page : ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result?.value;
}
async function images(n) { await evaluer(`new Promise(resolve => { let restant = ${n}; function prochain() { if (--restant <= 0) resolve(true); else requestAnimationFrame(prochain); } requestAnimationFrame(prochain); })`, 60000); }
async function capturer(nom) {
  try {
    const r = await evaluer(`(async () => {
      const toile = document.getElementById('scene'); if (!toile) return { mode: 'aucune-toile' };
      const lire = () => new Promise(resoudre => { requestAnimationFrame(() => {
        let variance = -1, dataUrl = null;
        try {
          const verif = document.createElement('canvas'); verif.width = 48; verif.height = 27;
          const g = verif.getContext('2d'); g.drawImage(toile, 0, 0, 48, 27);
          const d = g.getImageData(0, 0, 48, 27).data;
          const moy = [0,1,2].map(k => { let s = 0; for (let i = k; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); });
          let v = 0; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const e = d[i+k] - moy[k]; v += e*e; }
          variance = v / (d.length / 4 * 3); dataUrl = toile.toDataURL('image/png');
        } catch (e) { variance = -1; }
        resoudre({ variance, dataUrl }); }); });
      for (let essai = 0; essai < 6; essai++) { const r = await lire(); if (r.variance > 2 && r.dataUrl) return { mode: 'toile', variance: +r.variance.toFixed(1), dataUrl: r.dataUrl }; }
      return { mode: 'toile-illisible' };
    })()`, 60000);
    const fichier = path.join(CAPTURES, nom + '.png');
    if (r.dataUrl) { writeFileSync(fichier, Buffer.from(r.dataUrl.split(',')[1], 'base64')); }
    else { const s = await envoyer('Page.captureScreenshot', { format: 'png' }, 30000); writeFileSync(fichier, Buffer.from(s.data, 'base64')); r.mode = 'captureScreenshot (repli)'; }
    noter('capture ' + nom, r.mode); return fichier;
  } catch (e) { noter('capture ' + nom, 'ÉCHEC ' + (e.message || e)); return null; }
}
async function appuyer(key, code, vk, texte) {
  if (texte !== undefined) { await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: texte }); await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); }
  else { await envoyer('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); }
}
const clic = sel => evaluer(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return 'absent'; b.click(); return 'cliqué'; })()`);

let code = 0;
try {
  let port = null;
  for (let i = 0; i < 300 && !port; i++) { try { port = readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); } }
  if (!port) throw new Error('port DevTools introuvable\n' + stderrChrome.slice(-600));
  const liste = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(8000) })).json();
  const cible = liste.find(t => t.type === 'page' && typeof t.webSocketDebuggerUrl === 'string');
  ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = () => ko(new Error('DevTools refusé')); });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && requetes.has(m.id)) { const q = requetes.get(m.id); requetes.delete(m.id); clearTimeout(q.minuteur); m.error ? q.rejeter(new Error(m.error.message)) : q.resoudre(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails || {};
      erreurs.push({ phase, t: new Date().toISOString(), texte: String(d.exception?.description || d.text).slice(0, 400) });
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      erreurs.push({ phase, t: new Date().toISOString(), texte: (m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 400) });
    }
  };
  await envoyer('Runtime.enable'); await envoyer('Page.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', { width: TAILLE[0], height: TAILLE[1], deviceScaleFactor: 1, mobile: false });
  await envoyer('Page.navigate', { url: 'file://' + PAGE + '?moteur=webgl2' });
  for (;;) {
    const e = await evaluer(`(() => { if (!(window.BITUME_JEU && window.BITUME_JEU.rendu)) return 'attente';
      const a = document.getElementById('autodetection'); if (a && !a.hidden) { document.getElementById('detection-annuler')?.click(); return 'detection'; }
      return window.BITUME_JEU.ecran === 'titre' ? 'titre' : 'attente'; })()`, 8000).catch(() => 'attente');
    if (e === 'titre') break;
    if (Date.now() > LIMITE) throw new Error('titre jamais atteint');
    await dormir(200);
  }
  await evaluer('BITUME_JEU.pauseAuto = false; true');
  const I_CIMES = await evaluer(`BITUME_JEU.CATALOGUE.findIndex(c => c.id === 'route-des-cimes')`);
  const I_HUIT = await evaluer(`BITUME_JEU.CATALOGUE.findIndex(c => c.id === 'grand-huit')`);
  noter('circuits', { I_CIMES, I_HUIT });

  // ---- P1 : lots du circuit long (route-des-cimes)
  phase = 'lots-cimes';
  await evaluer(`BITUME_JEU.reference(${JSON.stringify({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 })}); true`, 180000);
  await evaluer('BITUME_JEU.avancer(20, true); true'); await dormir(3000); await images(4);
  const lotsCimes = await evaluer('BITUME_JEU.scene.decor.lots.length');
  const erreursAvantP2 = erreurs.length;
  noter('lots route-des-cimes', lotsCimes);

  // ---- P2 : bascule vers grand-huit (circuit court) : direction du plantage
  phase = 'lots-grand-huit';
  await evaluer(`BITUME_JEU.reference(${JSON.stringify({ circuit: I_HUIT, saison: 'ete', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 })}); true`, 180000);
  await dormir(5000); await images(4);
  const lotsHuit = await evaluer('BITUME_JEU.scene.decor.lots.length');
  noter('lots grand-huit', lotsHuit);
  noter('erreurs après bascule grand → petit', erreurs.length - erreursAvantP2);
  // retour vers le circuit long : le rendu doit reprendre
  phase = 'retour-cimes';
  const avant = erreurs.length;
  await evaluer(`BITUME_JEU.reference(${JSON.stringify({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 })}); true`, 180000);
  await dormir(4000); await images(4);
  noter('erreurs pendant le retour petit → grand', erreurs.length - avant);
  noter('rendu vivant ? (horloge qui avance)', await evaluer(`(async () => { const h0 = BITUME_JEU.session.course.horloge; await new Promise(r => setTimeout(r, 1200)); return +(BITUME_JEU.session.course.horloge - h0).toFixed(2); })()`));

  // ---- P3 : grêle en détail
  phase = 'grele-sonde';
  await evaluer(`BITUME_JEU.reference(${JSON.stringify({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'pluie', forcePluie: 'forte', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 })}); true`, 180000);
  await evaluer('BITUME_JEU.avancer(20, true); true');
  await dormir(6000); await images(4);
  const SONDE_GRELE = `(() => { const J = BITUME_JEU, S = J.session; if (!S || !S.grele) return null; const g = S.grele, co = S.course;
    const v = co.voitures[S.suivie || 0] || co.joueur;
    const cam = J.camera ? null : null;
    const pose = S.greleVue ? S.greleVue.pose : null;
    const px = pose ? (pose.x !== undefined ? pose.x : pose[0]) : null, pz = pose ? (pose.z !== undefined ? pose.z : pose[2]) : null;
    let plusProche = null, ages = [], ep = 0, yNonFini = 0;
    for (const cell of g.cellules.values()) {
      ages.push(+cell.age.toFixed(1)); ep += cell.epaisseur;
      if (!Number.isFinite(cell.y)) yNonFini++;
      if (px !== null) { const d = Math.hypot(cell.x - px, cell.z - pz); if (plusProche === null || d < plusProche) plusProche = +d.toFixed(1); }
    }
    ages.sort((a, b) => a - b);
    const air = g.air.filter(s => s.actif);
    let airProche = 0; for (const s of air) if (px !== null && Math.hypot(s.x - px, s.z - pz) < 46) airProche++;
    return { stats: Object.assign({}, g.stats), cellules: g.cellules.size, agesMin: ages[0] ?? null, agesMax: ages[ages.length - 1] ?? null,
      epaisseurTotale: +ep.toFixed(2), yNonFini, plusProcheCellule: plusProche, airActifs: air.length, airDans46m: airProche,
      mouille: +(S.meteo.mouille || 0).toFixed(4), pluie: +(S.meteo.pluie || 0).toFixed(3), greleMeteo: +(S.meteo.grele || 0).toFixed(3),
      contexte: S.greleVue ? { qualite: S.greleVue.qualite, abri: S.greleVue.abri, nuit: S.greleVue.nuit } : null,
      palier: J.profil ? J.profil.palier : null, s: +v.etat.s.toFixed(1), v: +v.etat.v.toFixed(1) }; })()`;
  noter('grêle — sonde A (pluie forte, 6 s de frames)', await evaluer(SONDE_GRELE));
  await dormir(6000);
  noter('grêle — sonde B (+6 s)', await evaluer(SONDE_GRELE));
  await capturer('13-grele-sonde');
  phase = 'grele-fonte-sonde';
  await evaluer(`(() => { const S = BITUME_JEU.session; S.meteo.pluie = 0; S.meteo.pluieFixe = 0; S.meteo.grele = 0; return true; })()`);
  const serie = [];
  for (let k = 0; k < 18 && Date.now() < LIMITE; k++) {
    await dormir(3000);
    const s = await evaluer(SONDE_GRELE);
    serie.push(s);
    if (s && s.stats.fonteEau > 0) { noter('grêle — fonte observée au pas ' + k, s); break; }
  }
  noter('grêle — série de fonte (pluie/grele coupées)', serie.map(s => s && ({ ageMax: s.agesMax, cellules: s.cellules, fonteEau: s.stats.fonteEau, perteEau: +s.stats.perteEau.toFixed(4), mouille: s.mouille, tapis: s.stats.tapis })));
  await capturer('14-grele-fonte-sonde');

  // ---- P4 : panel Défis par la pagination publique
  phase = 'defis-panel-sonde';
  await appuyer('Escape', 'Escape', 27); await dormir(500);
  await clic('#pause-vers-options'); await dormir(300);
  await clic('#b-reglages-pause'); await dormir(800);
  const pages = await evaluer(`(() => { const nav = document.querySelector('#reglages [data-menu-panel="r-image"] nav.pages-reglages') || document.querySelector('#reglages nav.pages-reglages');
    return nav ? nav.textContent : null; })()`);
  noter('défis — pagination r-image', pages);
  for (let k = 0; k < 3; k++) {
    const visible = await evaluer(`(() => { const p = document.getElementById('reglages-defis'); return p ? (p.offsetParent !== null) : null; })()`);
    if (visible) break;
    await evaluer(`(() => { const b = [...document.querySelectorAll('#reglages nav.pages-reglages button')].find(x => (x.getAttribute('aria-label') || '').includes('suivante')); if (b) { b.click(); return 'page suivante'; } return 'bouton absent'; })()`);
    await dormir(400);
  }
  const etatPanel = await evaluer(`(() => { const p = document.getElementById('reglages-defis');
    return { present: !!p, visible: p ? p.offsetParent !== null : null, page: document.querySelector('#reglages nav.pages-reglages span[aria-live]')?.textContent || null,
      semaine: document.getElementById('defis-semaine')?.textContent || null, carriere: document.getElementById('defis-carriere')?.textContent || null }; })()`);
  noter('défis — panel visible après pagination', etatPanel);
  await capturer('15-defis-panel-visible');
  await clic('#r-retour'); await dormir(400);
  await clic('#pause-vers-options'); await dormir(300);
  await clic('#b-abandon'); await dormir(1200);
  noter('défis — écran après abandon', await evaluer('BITUME_JEU.ecran'));

  // ---- P5 : noterDefis sur circuit unique (route-des-cimes, un tour)
  phase = 'noter-defis-sonde';
  noter('défis — carrière avant', await evaluer(`(() => { const d = BITUME_JEU.defis; return d && d.carriere ? Object.assign({}, d.carriere) : null; })()`));
  await evaluer('BITUME_JEU.reglages.tours = 1; true');
  const prep = await evaluer(`BITUME_JEU.preparer({ type: 'course', circuit: ${I_CIMES}, conditions: { saison: 'ete', meteo: 'soleil', moment: 'jour' } }).then(r => r ? { type: r.type, circuit: r.circuit, etapes: (r.etapes || []).length, erreur: r.erreur || null } : null)`, 240000);
  noter('défis — préparation (cimes, 1 tour)', prep);
  let n = 0, termine = false;
  while (n++ < 12 && Date.now() < LIMITE && !termine) {
    const etat = await evaluer(`(() => { const r = BITUME_JEU.avancer(30, true); const S = BITUME_JEU.session; if (!S) return null; const co = S.course;
      if (co.drapeau !== null || (co.joueur && co.joueur.fini) || co.termine) S.essai = false;
      return { termine: co.termine, drapeau: co.drapeau !== null, fini: !!(co.joueur && co.joueur.fini), position: co.joueur ? co.joueur.position : null }; })()`);
    if (!etat) break;
    termine = etat.termine;
    if (termine || etat.fini) noter('défis — course finie (pas ' + n + ')', etat);
  }
  await evaluer('(() => { const S = BITUME_JEU.session; if (S) S.essai = false; return true; })()');
  await dormir(4000); await images(6);
  const apres = await evaluer(`(() => { const J = BITUME_JEU, S = J.session;
    return { ecran: J.ecran, resultats: !!(S && S.resultats), titre: document.getElementById('res-titre')?.textContent || null,
      sous: document.getElementById('res-sous')?.textContent || null, lignes: document.querySelectorAll('#res-lignes tr').length,
      carriere: J.defis && J.defis.carriere ? Object.assign({}, J.defis.carriere) : null,
      tableau: (() => { try { const t = BITUME.defis.lireTableau(localStorage); return { semaines: Object.keys(t.semaines || {}).length, carriere: t.carriere || null }; } catch (e) { return { erreur: String(e.message || e) }; } })() }; })()`);
  noter('défis — résultats et carrière après noterDefis', apres);
  await capturer('16-resultats-noterdefis');
  phase = 'fin';
} catch (e) {
  code = 1;
  erreurs.push({ phase, t: new Date().toISOString(), texte: 'FATAL SONDE : ' + String(e && e.stack || e).slice(0, 800) });
  console.error('FATAL :', e);
} finally {
  writeFileSync(path.join(SORTIE, 'sonde.json'), JSON.stringify({ journal, erreurs }, null, 1) + '\n');
  console.log('\n=== RÉSUMÉ SONDE === erreurs :', erreurs.length);
  for (const e of erreurs.slice(0, 12)) console.log(' ERREUR [' + e.phase + ']', e.texte.split('\n')[0].slice(0, 200));
  try { ws && ws.close(); } catch {}
  try { processus.kill('SIGKILL'); } catch {}
  try { process.kill(-processus.pid, 'SIGKILL'); } catch {}
  rmSync(profil, { recursive: true, force: true });
}
process.exit(code);