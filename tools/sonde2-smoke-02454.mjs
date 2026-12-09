#!/usr/bin/env node
/* BITUME — sonde 2 du smoke 0.2.454 (agent smoke-02454, 9 décembre 2026).
   1. fonte de la grêle : horloge de jeu très lente sur cet hôte (rendu logiciel), on instrumente
      B.grele.avancer/dessiner (compte d'appels, somme de dt, pousses) et on laisse la boucle réelle
      tourner jusqu'à observer tapis dessiné puis fonteEau > 0 ;
   2. pagination du panel « Défis » : diagnostic bouton par bouton.
     node tools/sonde2-smoke-02454.mjs [--budget secondes] */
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
const profil = mkdtempSync(path.join(tmpdir(), 'bitume-sonde2-'));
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

  // ---- P1 : instrumentation de la grêle, fonte en temps de jeu long
  phase = 'grele-fonte-longue';
  await evaluer(`BITUME_JEU.reference(${JSON.stringify({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'pluie', forcePluie: 'forte', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 })}); true`, 180000);
  await evaluer(`(() => {
    const B = BITUME;
    globalThis.__GRELE_SONDE = { appelsAvancer: 0, sommeDt: 0, appelsDessiner: 0, poussesTapis: 0, poussesAir: 0, premierTapis: null, premierFonte: null };
    const a = B.grele.avancer, d = B.grele.dessiner;
    B.grele.avancer = function (e, ctx) { const r = a.call(this, e, ctx); const s = globalThis.__GRELE_SONDE;
      s.appelsAvancer++; s.sommeDt += (ctx && ctx.dt) || 0;
      if (s.premierFonte === null && r.fonteEau > 0) s.premierFonte = { appels: s.appelsAvancer, sommeDt: +s.sommeDt.toFixed(2), fonteEau: r.fonteEau };
      return r; };
    B.grele.dessiner = function (e, t, ctx, sortie) { const avant = sortie.length; const r = d.call(this, e, t, ctx, sortie); const s = globalThis.__GRELE_SONDE;
      s.appelsDessiner++; s.poussesTapis += r.tapis; s.poussesAir += r.air;
      if (s.premierTapis === null && r.tapis > 0) s.premierTapis = { appels: s.appelsDessiner, tapis: r.tapis, air: r.air };
      return r; };
    return true; })()`);
  await evaluer('BITUME_JEU.avancer(20, true); true');
  await dormir(15000);
  const cadence = await evaluer(`(() => ({ cadence: BITUME_JEU.cadence, horloge: +BITUME_JEU.session.course.horloge.toFixed(1) }))()`);
  noter('grêle — cadence et horloge après 15 s réelles', cadence);
  const taux = await evaluer(`(async () => { const h0 = BITUME_JEU.session.course.horloge; const t0 = performance.now();
    await new Promise(r => setTimeout(r, 3000)); return +( (BITUME_JEU.session.course.horloge - h0) / ((performance.now() - t0) / 1000) ).toFixed(3); })()`);
  noter('grêle — taux horloge de jeu / seconde réelle', taux);
  noter('grêle — sonde instrumentée (pluie)', await evaluer(`(() => { const s = globalThis.__GRELE_SONDE, S = BITUME_JEU.session;
    return { sonde: s, stats: Object.assign({}, S.grele.stats), cellules: S.grele.cellules.size, mouille: +(S.meteo.mouille || 0).toFixed(4) }; })()`));
  await capturer('17-grele-instrumentee');
  phase = 'grele-fonte-attente';
  await evaluer(`(() => { const S = BITUME_JEU.session; S.meteo.pluie = 0; S.meteo.pluieFixe = 0; S.meteo.grele = 0; return true; })()`);
  let observe = null;
  for (let k = 0; k < 60 && Date.now() < LIMITE; k++) {
    await dormir(5000);
    const etat = await evaluer(`(() => { const s = globalThis.__GRELE_SONDE, S = BITUME_JEU.session;
      let ages = []; for (const c of S.grele.cellules.values()) ages.push(+c.age.toFixed(1));
      ages.sort((a, b) => a - b);
      return { sonde: s, stats: Object.assign({}, S.grele.stats), cellules: S.grele.cellules.size,
        ageMax: ages[ages.length - 1] ?? null, ageMin: ages[0] ?? null, mouille: +(S.meteo.mouille || 0).toFixed(4), pluie: +(S.meteo.pluie || 0).toFixed(3) }; })()`);
    if (etat.sonde.premierTapis && etat.sonde.premierFonte) { observe = etat; break; }
    if (k % 4 === 0) noter('fonte — pas ' + k, etat);
  }
  noter('fonte — observation finale (tapis dessiné puis fonte)', observe);
  await capturer('18-grele-fonte-longue');

  // ---- P2 : pagination Défis, diagnostic
  phase = 'defis-pagination';
  await appuyer('Escape', 'Escape', 27); await dormir(500);
  await clic('#pause-vers-options'); await dormir(300);
  await clic('#b-reglages-pause'); await dormir(800);
  noter('pagination — nav et boutons', await evaluer(`(() => {
    const navs = [...document.querySelectorAll('#reglages nav.pages-reglages')];
    return navs.map(n => ({ panneau: n.parentElement && n.parentElement.id, texte: n.textContent,
      boutons: [...n.querySelectorAll('button')].map(b => b.getAttribute('aria-label')) })); })()`));
  for (let k = 0; k < 4; k++) {
    const avant = await evaluer(`document.querySelector('#reglages nav.pages-reglages span[aria-live]')?.textContent || null`);
    const clics = await evaluer(`(() => { const b = [...document.querySelectorAll('#reglages nav.pages-reglages button')].filter(x => (x.getAttribute('aria-label') || '').includes('suivante'));
      const r = b.map(x => { x.click(); return x.parentElement.parentElement.id; }); return r; })()`);
    await dormir(500);
    const apres = await evaluer(`(() => ({ page: document.querySelector('#reglages nav.pages-reglages span[aria-live]')?.textContent || null,
      defisVisible: (() => { const p = document.getElementById('reglages-defis'); return p ? p.offsetParent !== null : null; })(),
      panneauDefis: (() => { const p = document.getElementById('reglages-defis'); let n = p; while (n && n.id !== 'reglages') { if (n.hidden) return 'panneau caché : ' + (n.id || n.className); n = n.parentElement; } return 'chaîne visible'; })() }))()`);
    noter('pagination — pas ' + k, { boutonsCliques: clics, avant, apres });
    if (apres.defisVisible) break;
  }
  await capturer('19-defis-pagine');
  phase = 'fin';
} catch (e) {
  code = 1;
  erreurs.push({ phase, t: new Date().toISOString(), texte: 'FATAL SONDE2 : ' + String(e && e.stack || e).slice(0, 800) });
  console.error('FATAL :', e);
} finally {
  writeFileSync(path.join(SORTIE, 'sonde2.json'), JSON.stringify({ journal, erreurs }, null, 1) + '\n');
  console.log('\n=== RÉSUMÉ SONDE2 === erreurs :', erreurs.length);
  for (const e of erreurs.slice(0, 10)) console.log(' ERREUR [' + e.phase + ']', e.texte.split('\n')[0].slice(0, 200));
  try { ws && ws.close(); } catch {}
  try { processus.kill('SIGKILL'); } catch {}
  try { process.kill(-processus.pid, 'SIGKILL'); } catch {}
  rmSync(profil, { recursive: true, force: true });
}
process.exit(code);