#!/usr/bin/env node
/* BITUME — smoke d'intégration de la page construite 0.2.454 (agent smoke-02454, 9 décembre 2026).
   Fume dist/bitume.html dans Chrome headless par le protocole DevTools, en repli WebGL2
   (?moteur=webgl2 : WebGPU SwiftShader meurt « Device was destroyed » sur cet hôte).
   Chemins publics : BITUME_JEU.reference / avancer / preparer, touches réelles (Input.dispatchKeyEvent),
   clics DOM des menus. Aucune mesure de performance revendiquée : rendu logiciel.
   Captures : export de toile (#scene.toDataURL dans la frame du jeu, variance vérifiée),
   repli Page.captureScreenshot si l'export est illisible (valable en WebGL2, interdit en WebGPU).
   Groupe de processus Chrome détaché, tué par PID de groupe, jamais par motif de commande.

     node tools/smoke-integration-02454.mjs [--chrome binaire] [--budget secondes] */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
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
const BUDGET = Number(args.budget || 780) * 1000;      // budget total du smoke
const LIMITE = Date.now() + BUDGET;
const TAILLE = [960, 540];

const empreinte = createHash('sha256').update(readFileSync(PAGE)).digest('hex');
console.log('page :', PAGE, '\nsha256 :', empreinte, '\nbudget :', BUDGET / 1000, 's');

// ------------------------------------------------------------------ état du smoke
let phase = 'demarrage';
const journal = [];        // jalons horodatés
const erreurs = [];        // console.error + pageerror + Log error
const avertissements = []; // console.warn
const comptesConsole = {}; // autres types de console
const captures = [];
const anneePhase = (type, texte, extra) => erreurs.push({ phase, t: new Date().toISOString(), type, texte: String(texte).slice(0, 1500), ...extra });
function noter(nom, valeur, note) {
  const entree = { t: new Date().toISOString(), phase, nom, valeur, note: note || null };
  journal.push(entree);
  console.log(`[${phase}] ${nom} :`, typeof valeur === 'string' ? valeur : JSON.stringify(valeur));
  return valeur;
}
const dormir = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ Chrome (groupe détaché)
const profil = mkdtempSync(path.join(tmpdir(), 'bitume-smoke-'));
writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
const processus = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox',
  '--remote-debugging-port=0', '--user-data-dir=' + profil,
  '--window-size=' + TAILLE.join(','), '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
let stderrChrome = '', erreurLancement = null, finProcessus = null;
processus.stderr.on('data', d => { stderrChrome += d.toString(); });
processus.on('error', e => { erreurLancement = e; });
processus.on('exit', (code, signal) => { finProcessus = { code, signal }; });

// ------------------------------------------------------------------ CDP sans dépendance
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
async function attendreJusqua(teste, delai, etiquette) {
  const echeance = Date.now() + delai;
  let dernier = null;
  for (;;) {
    try { dernier = await teste(); } catch (e) { dernier = 'sonde:' + (e.message || e); }
    if (dernier === 'titre' || dernier === true) return dernier;
    if (Date.now() > echeance) throw new Error('expiré : ' + etiquette + ' (dernier : ' + dernier + ')');
    await dormir(150);
  }
}
async function images(n) {
  await evaluer(`new Promise(resolve => { let restant = ${n}; function prochain() {
    if (--restant <= 0) resolve(true); else requestAnimationFrame(prochain);
  } requestAnimationFrame(prochain); })`, 60000);
}

// ------------------------------------------------------------------ collectes d'évènements
const derniersEtats = [];   // anneau des derniers états de page (sonde légère)
function attacherEtats(liste) { return liste.slice(-3); }
function brancherCollecte() {
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && requetes.has(m.id)) {
      const q = requetes.get(m.id); requetes.delete(m.id); clearTimeout(q.minuteur);
      m.error ? q.rejeter(new Error(m.error.message)) : q.resoudre(m.result); return;
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const t = (m.params.args || []).map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ');
      const type = m.params.type;
      comptesConsole[type] = (comptesConsole[type] || 0) + 1;
      if (type === 'error') anneePhase('console-error', t);
      else if (type === 'warning') avertissements.push({ phase, t: new Date().toISOString(), texte: String(t).slice(0, 600) });
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails || {};
      anneePhase('pageerror', d.exception?.description || d.text, {
        pile: (d.exception?.stackTrace?.callFrames || []).slice(0, 8).map(f => `${f.functionName || '<anon>'} @ ${f.url || '?'}:${f.lineNumber ?? '?'}`).join('\n    ') || null,
        ou: d.url ? `${d.url}:${d.lineNumber ?? '?'}` : null });
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      anneePhase('log-navigateur', m.params.entry.text, { source: m.params.entry.source });
    }
  };
}

// sonde d'état légère, toutes les 700 ms
let sondageActif = true;
async function sonder() {
  while (sondageActif) {
    try {
      const etat = await evaluer(`(() => { try {
        const J = window.BITUME_JEU; if (!J) return null; const S = J.session, co = S && S.course;
        const v = co && co.voitures[(S.suivie || 0)];
        return { ecran: J.ecran, circuit: co ? co.c.id : null, phase: co ? co.phase : null,
          horloge: co ? +co.horloge.toFixed(1) : null, s: v ? +v.etat.s.toFixed(1) : null, vv: v ? +v.etat.v.toFixed(1) : null,
          grele: S && S.grele ? Object.assign({}, S.grele.stats) : null,
          brume: S && S.nature && S.nature.brumeChaleur ? Object.assign({}, S.nature.brumeChaleur.stats) : null,
          lumiere: S ? +(S.lumiere ?? 1).toFixed(3) : null, replay: !!(S && S.replay), palier: J.profil ? J.profil.palier : null };
      } catch (e) { return { erreurSonde: String((e && e.message) || e) }; } })()`, 4000);
      if (etat !== null && etat !== undefined) { derniersEtats.push({ t: new Date().toISOString(), phase, etat }); if (derniersEtats.length > 30) derniersEtats.shift(); }
    } catch { /* la page peut être occupée : on rete */ }
    await dormir(700);
  }
}

// ------------------------------------------------------------------ captures
async function capturer(nom) {
  const base = { nom, phase };
  try {
    const r = await evaluer(`(async () => {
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
    })()`, 60000);
    if (r.dataUrl) {
      const fichier = path.join(CAPTURES, nom + '.png');
      writeFileSync(fichier, Buffer.from(r.dataUrl.split(',')[1], 'base64'));
      const fin = { ...base, fichier, mode: r.mode, variance: r.variance };
      captures.push(fin); noter('capture ' + nom, `${r.mode} (variance ${r.variance})`);
      return fin;
    }
    const s = await envoyer('Page.captureScreenshot', { format: 'png' }, 30000);
    const fichier = path.join(CAPTURES, nom + '.png');
    writeFileSync(fichier, Buffer.from(s.data, 'base64'));
    const fin = { ...base, fichier, mode: 'captureScreenshot (repli : export de toile illisible)' };
    captures.push(fin); noter('capture ' + nom, 'repli Page.captureScreenshot');
    return fin;
  } catch (e) {
    const fin = { ...base, erreur: String(e.message || e) };
    captures.push(fin); noter('capture ' + nom, 'ÉCHEC : ' + fin.erreur);
    return fin;
  }
}

// ------------------------------------------------------------------ gestes réels
async function appuyer(key, code, vk, texte) {
  if (texte !== undefined) {
    await envoyer('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: texte });
    await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  } else {
    await envoyer('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await envoyer('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  }
}
const clic = selector => evaluer(`(() => { const b = document.querySelector(${JSON.stringify(selector)}); if (!b) return 'absent'; b.click(); return 'cliqué'; })()`);

// ------------------------------------------------------------------ aides de séance
const REF = o => `BITUME_JEU.reference(${JSON.stringify(o)}); true`;
async function seance(o, attenteMs) {
  await evaluer(REF(o), 180000);
  await dormir(attenteMs ?? 2500);
  await images(4);
}

// lecture d'état de séance complet
const LECTURE_SEANCE = `(() => { const J = BITUME_JEU, S = J.session; if (!S) return null; const co = S.course, c = co.c;
  const v = co.voitures[S.suivie || 0] || co.joueur;
  const br = S.nature && S.nature.brumeChaleur, gr = S.grele;
  const piste = BITUME.chaussee.etatPiste ? BITUME.chaussee.etatPiste() : null;
  return { ecran: J.ecran, circuit: c.id, saison: S.reference ? S.reference.saison : null, meteo: S.reference ? S.reference.meteo : null,
    forcePluie: S.reference ? S.reference.forcePluie : null, palier: J.profil ? J.profil.palier : null, vue: S.vue,
    phase: co.phase, horloge: +co.horloge.toFixed(1), s: +v.etat.s.toFixed(1), v: +v.etat.v.toFixed(1),
    nuit: S.nature && S.nature.ambiance ? +(S.nature.ambiance.nuit ?? 0).toFixed(3) : null,
    soleilY: S.nature && S.nature.ambiance ? +(((S.nature.ambiance.heure && S.nature.ambiance.heure.sunDirection) || S.nature.ambiance.midi || [0,0,0])[1]).toFixed(3) : null,
    meteoEtat: S.meteo ? { pluie: +(S.meteo.pluie || 0).toFixed(3), grele: +(S.meteo.grele || 0).toFixed(3), mouille: +(S.meteo.mouille || 0).toFixed(3), nuage: +(S.meteo.nuage || 0).toFixed(3) } : null,
    brume: br ? Object.assign({}, br.stats) : null,
    grele: gr ? Object.assign({}, gr.stats) : null,
    greleIntensite: gr && S.meteo ? BITUME.grele.intensite(S.meteo) : null,
    couvertureGreleRoute: gr ? +BITUME.chaussee.lireGrele(c, v.etat.s, v.etat.d).toFixed(3) : null,
    gommeCellules: piste && piste.cellules ? piste.cellules.size : null,
    lumiere: +(S.lumiere ?? 1).toFixed(3),
    tunnel: c.tunnel ? { debut: +c.tunnel.debut.toFixed(1), fin: +c.tunnel.fin.toFixed(1) } : null,
    dansTunnel: v.etat ? !!BITUME.circuit.dansTunnel(c, v.etat.s, 0) : null,
    lampesTunnel: S.lampesTunnel && S.lampesTunnel.p ? Array.from(S.lampesTunnel.p).filter(x => x > 0).length : 0,
    essai: !!S.essai, resultats: !!S.resultats }; })()`;

// ------------------------------------------------------------------ déroulé
let code = 0;
let environnement = null;
try {
  // ---- démarrage Chrome et page
  let port = null;
  for (let i = 0; i < 300 && !port; i++) {
    if (erreurLancement) throw new Error('Chrome non lancé : ' + (erreurLancement.code || erreurLancement.message));
    if (finProcessus) throw new Error('Chrome arrêté avant le port DevTools\n' + stderrChrome.slice(-600));
    try { port = readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); }
  }
  if (!port) throw new Error('port DevTools introuvable\n' + stderrChrome.slice(-600));
  const liste = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(8000) })).json();
  const cible = (Array.isArray(liste) ? liste : []).find(t => t.type === 'page' && typeof t.webSocketDebuggerUrl === 'string');
  if (!cible) throw new Error('aucune cible de page DevTools');
  ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = () => ko(new Error('connexion DevTools refusée')); });
  brancherCollecte();
  await envoyer('Runtime.enable'); await envoyer('Page.enable'); await envoyer('Log.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', { width: TAILLE[0], height: TAILLE[1], deviceScaleFactor: 1, mobile: false });
  const sondage = sonder();

  phase = 'demarrage';
  await envoyer('Page.navigate', { url: 'file://' + PAGE + '?moteur=webgl2' });
  await attendreJusqua(async () => {
    const e = await evaluer(`(() => { if (!(window.BITUME_JEU && window.BITUME_JEU.rendu)) return 'attente';
      const a = document.getElementById('autodetection');
      if (a && !a.hidden) { document.getElementById('detection-annuler')?.click(); return 'detection'; }
      return window.BITUME_JEU.ecran === 'titre' ? 'titre' : 'ecran:' + window.BITUME_JEU.ecran; })()`, 8000).catch(e2 => 'sonde:' + (e2.message || e2));
    return e;
  }, 120000, 'le jeu ne démarre pas ou le titre n\'arrive pas');
  await dormir(500);

  environnement = await evaluer(`(() => { const J = BITUME_JEU, r = J.rendu;
    return { backend: r.stats ? r.stats.backend : null, version: document.querySelector('.version-jeu')?.textContent || null,
      gpu: (r.gl && (r.gl.getParameter(r.gl.VERSION) + ' | ' + (() => { try { const d = r.gl.getExtension('WEBGL_debug_renderer_info'); return d ? r.gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; } catch { return ''; } })())) || null,
      gpuModeste: J.gpuModeste, palier: J.profil ? J.profil.palier : null, fenetre: [innerWidth, innerHeight],
      physiquePret: !!(window.FPhysX && window.FPhysX.isReady && window.FPhysX.isReady()),
      modulesPresent: { brumeChaleur: !!BITUME.brumeChaleur, grele: !!BITUME.grele, replay: !!BITUME.replay, defis: !!BITUME.defis, chaussee: !!BITUME.chaussee },
      catalogue: J.CATALOGUE.map(c => c.id) }; })()`);
  noter('environnement', environnement);
  if (environnement.backend !== 'webgl2') noter('AVERTISSEMENT', 'backend attendu webgl2, reçu ' + environnement.backend);
  await capturer('01-titre');

  const idx = id => evaluer(`BITUME_JEU.CATALOGUE.findIndex(c => c.id === ${JSON.stringify(id)})`);
  const I_CIMES = await idx('route-des-cimes');
  const I_HUIT = await idx('grand-huit');
  noter('index circuits', { routeDesCimes: I_CIMES, grandHuit: I_HUIT });

  // ---- 1. BRUME DE CHALEUR : été, jour, sec (porte ouverte attendue)
  phase = 'brume-ete';
  await seance({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 });
  await evaluer('BITUME_JEU.avancer(25, true); true');
  await dormir(4000); await images(4);
  noter('brume été/jour/sec — séance', await evaluer(LECTURE_SEANCE));
  await capturer('02-brume-ete-cimes');

  // témoin hiver : même circuit, saison hiver → intensité 0, aucune carte dessinée
  phase = 'brume-hiver-temoin';
  await seance({ circuit: I_CIMES, saison: 'hiver', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 });
  await evaluer('BITUME_JEU.avancer(25, true); true');
  await dormir(3000); await images(4);
  noter('brume hiver (témoin) — séance', await evaluer(LECTURE_SEANCE));
  await capturer('03-brume-hiver-temoin');

  // ---- 2. GRÊLE : été, pluie forte (climat → grele .6), grêlons en l'air et tapis au sol
  phase = 'grele';
  await seance({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'pluie', forcePluie: 'forte', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 });
  await evaluer('BITUME_JEU.avancer(20, true); true');
  await dormir(8000); await images(4);
  noter('grêle pluie forte — avant fonte', await evaluer(LECTURE_SEANCE));
  await capturer('04-grele-air-tapis');

  // fonte : on coupe la pluie et la grêle (fin d'orage ; pluieFixe mis à 0 pour que la météo
  // fixe ne ramène pas la pluie), le tapis doit fondre en eau « mouille »
  phase = 'grele-fonte';
  await evaluer(`(() => { const S = BITUME_JEU.session; S.meteo.pluie = 0; S.meteo.pluieFixe = 0; S.meteo.grele = 0; return { pluie: S.meteo.pluie, fixe: S.meteo.fixe, grele: S.meteo.grele }; })()`);
  let fonte = null;
  for (let k = 0; k < 24 && Date.now() < LIMITE; k++) {
    await dormir(2500);
    fonte = await evaluer(`(() => { const S = BITUME_JEU.session; const g = S && S.grele;
      return g ? { stats: Object.assign({}, g.stats), mouille: +(S.meteo.mouille || 0).toFixed(4), pluie: +(S.meteo.pluie || 0).toFixed(3) } : null; })()`);
    if (fonte && fonte.stats.fonteEau > 0) break;
  }
  noter('grêle — fonte (pluie et grêle coupées)', fonte);
  // on laisse le tapis s'évacurer un peu pour voir cellules et eau baisser
  await dormir(6000);
  noter('grêle — après écoulement', await evaluer(`(() => { const S = BITUME_JEU.session; const g = S.grele;
    return g ? { stats: Object.assign({}, g.stats), mouille: +(S.meteo.mouille || 0).toFixed(4) } : null; })()`));
  await capturer('05-grele-fonte');

  // ---- 3. TUNNEL (route-des-cimes, thème montagne → c.tunnel) : oeilGlace des glaces sans erreur
  phase = 'tunnel';
  await seance({ circuit: I_CIMES, depart: 'tunnel', saison: 'ete', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 60, graine: 17017 });
  const avantTunnel = await evaluer(LECTURE_SEANCE);
  noter('tunnel — départ 40 m avant la voûte', avantTunnel);
  if (!avantTunnel || !avantTunnel.tunnel) noter('DÉFAUT ?', 'c.tunnel absent sur route-des-cimes : porte tunnel non fumée sur ce circuit');
  // traversée : pas à pas, on relève l'œil (lumiere) et les lampes pendant le passage
  const trajectoire = [];
  for (let k = 0; k < 14 && Date.now() < LIMITE; k++) {
    await evaluer('BITUME_JEU.avancer(4, true); true');
    await images(3);
    const etat = await evaluer(`(() => { const S = BITUME_JEU.session; const co = S.course; const v = co.voitures[S.suivie || 0] || co.joueur;
      return { s: +v.etat.s.toFixed(1), v: +v.etat.v.toFixed(1), dansTunnel: !!BITUME.circuit.dansTunnel(co.c, v.etat.s, 0),
        lumiere: +(S.lumiere ?? 1).toFixed(3), lampes: S.lampesTunnel && S.lampesTunnel.p ? Array.from(S.lampesTunnel.p).filter(x => x > 0).length : 0 }; })()`);
    trajectoire.push(etat);
    if (etat.dansTunnel && !trajectoire.some((t, i) => i < trajectoire.length - 2 && t.dansTunnel)) await capturer('06-tunnel-dedans');
  }
  noter('tunnel — trajectoire (s, dansTunnel, lumiere, lampes)', trajectoire);
  await dormir(2000); await images(3);
  await capturer('07-tunnel-sortie');

  // ---- 4. REVOIR (lot L7) : touche V réelle pendant la course
  phase = 'replay';
  const horlogeAvantReplay = await evaluer('BITUME_JEU.session.course.horloge');
  await appuyer('v', 'KeyV', 86, 'v');
  await dormir(600);
  const replayOuvert = await evaluer('BITUME_JEU.replay');
  noter('replay — après touche V', replayOuvert);
  if (!replayOuvert || replayOuvert.actif !== true) noter('DÉFAUT ?', 'la touche V n\'a pas ouvert la relecture');
  // ralenti, saut, caméra TV, pause
  await appuyer('ArrowDown', 'ArrowDown', 40);
  await appuyer('ArrowDown', 'ArrowDown', 40);
  await appuyer('ArrowRight', 'ArrowRight', 39);
  await appuyer('c', 'KeyC', 67, 'c');
  await dormir(400);
  const etatReplay = await evaluer('BITUME_JEU.replay');
  noter('replay — allure/saut/vue', etatReplay);
  const sousMessage = await evaluer(`document.getElementById('sous-message')?.textContent || null`);
  noter('replay — sous-message', sousMessage);
  await dormir(2500); await images(4);
  await capturer('08-replay-tv');
  await appuyer(' ', 'Space', 32);
  await dormir(300);
  const enPause = await evaluer('BITUME_JEU.replay');
  noter('replay — après Espace (pause)', enPause);
  await appuyer(' ', 'Space', 32);
  await appuyer('v', 'KeyV', 86, 'v');
  await dormir(600);
  const replayFerme = await evaluer(`(() => ({ replay: BITUME_JEU.replay, horloge: BITUME_JEU.session.course.horloge }))()`);
  noter('replay — refermé, horloge avant/après', { horlogeAvantReplay, ...replayFerme });

  // ---- 5. DÉFIS (lot L8) : panel dans les réglages (chemin public pause → options → réglages)
  phase = 'defis-panel';
  await appuyer('Escape', 'Escape', 27);
  await dormir(500);
  noter('défis — écran après Échap', await evaluer('BITUME_JEU.ecran'));
  await clic('#pause-vers-options'); await dormir(300);
  await clic('#b-reglages-pause'); await dormir(800);
  const panelDefis = await evaluer(`(() => { const p = document.getElementById('reglages-defis');
    return { present: !!p, visible: p ? !p.hidden && p.offsetParent !== null : null, ecran: BITUME_JEU.ecran,
      semaine: document.getElementById('defis-semaine')?.textContent || null,
      seances: document.getElementById('defis-seances')?.textContent || null,
      carriere: document.getElementById('defis-carriere')?.textContent || null,
      boutonRider: !!document.getElementById('b-defis-semaine'),
      defisAPI: BITUME_JEU.defis ? { tirage: BITUME_JEU.defis.tirage ? { cle: BITUME_JEU.defis.tirage.cle, circuitId: BITUME_JEU.defis.tirage.circuitId, tours: BITUME_JEU.defis.tirage.tours } : null,
        carriere: BITUME_JEU.defis.carriere, seances: (BITUME_JEU.defis.seances || []).length } : null }; })()`);
  noter('défis — panel et API', panelDefis);
  await capturer('09-defis-panel');
  // sortie vers le titre : réglages → pause → quitter la séance
  await clic('#r-retour');
  await dormir(400);
  await clic('#pause-vers-options'); await dormir(300);
  await clic('#b-abandon'); await dormir(1200);
  noter('défis — écran après abandon', await evaluer('BITUME_JEU.ecran'));

  // ---- 6. NOTERDEFIS (lot L8) : séance réelle (chemin préparateur, un tour), résultats
  phase = 'noter-defis';
  const carriereAvant = await evaluer(`(() => { const d = BITUME_JEU.defis; return d && d.carriere ? Object.assign({}, d.carriere) : null; })()`);
  noter('défis — carrière avant course', carriereAvant);
  await evaluer('BITUME_JEU.reglages.tours = 1; true');
  const prep = await evaluer(`BITUME_JEU.preparer({ type: 'course', circuit: ${I_HUIT}, conditions: { saison: 'ete', meteo: 'soleil', moment: 'jour' } }).then(r => r ? { type: r.type, circuit: r.circuit, etapes: (r.etapes || []).length, erreur: r.erreur || null } : null)`, 240000);
  noter('défis — préparation de la séance (1 tour, grand-huit)', prep);
  let tours = 0, termine = false, fini = false, drapeau = false;
  while (tours++ < 14 && Date.now() < LIMITE) {
    const etat = await evaluer(`(() => { const r = BITUME_JEU.avancer(30, true); const S = BITUME_JEU.session;
      if (!S) return null; const co = S.course;
      if (co.drapeau !== null || (co.joueur && co.joueur.fini) || co.termine) S.essai = false;  // séance rendue non-essai pour fumer noterDefis dans la boucle réelle
      return { avancement: r, termine: co.termine, drapeau: co.drapeau !== null, fini: !!(co.joueur && co.joueur.fini), position: co.joueur ? co.joueur.position : null, essai: !!S.essai }; })()`);
    if (!etat) break;
    termine = etat.termine; fini = etat.fini; drapeau = etat.drapeau;
    if (termine || fini) { noter('défis — course terminée (chunk ' + tours + ')', etat); break; }
  }
  await evaluer('(() => { const S = BITUME_JEU.session; if (S) S.essai = false; return true; })()');
  await dormir(4000); await images(6);
  const apresResultats = await evaluer(`(() => { const J = BITUME_JEU, S = J.session;
    return { ecran: J.ecran, resultats: !!(S && S.resultats), titre: document.getElementById('res-titre')?.textContent || null,
      sous: document.getElementById('res-sous')?.textContent || null,
      lignes: document.querySelectorAll('#res-lignes tr').length,
      carriere: J.defis && J.defis.carriere ? Object.assign({}, J.defis.carriere) : null,
      tableau: (() => { try { const t = BITUME.defis.lireTableau(localStorage); return { semaines: Object.keys(t.semaines || {}).length, carriere: t.carriere || null }; } catch (e) { return { erreur: String(e.message || e) }; } })() }; })()`);
  noter('défis — résultats et carrière après', apresResultats);
  await capturer('10-resultats-defis');

  // ---- 7. BASCULES en pleine séance : grêle + piste vivante (caoutchouc p64)
  phase = 'bascule-grêle';
  await seance({ circuit: I_CIMES, saison: 'ete', moment: 'jour', meteo: 'pluie', forcePluie: 'forte', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 });
  await evaluer('BITUME_JEU.avancer(15, true); true');
  await dormir(6000); await images(4);
  noter('bascule — séance grêle avant bascule', await evaluer(LECTURE_SEANCE));
  await capturer('11-bascule-avant-grele');
  phase = 'bascule-sec';
  await seance({ circuit: I_HUIT, saison: 'ete', moment: 'jour', meteo: 'sec', qualite: 'high', vue: 'cockpit', retro: 'oui', tours: 3, vitesse: 75, graine: 17017 });
  noter('bascule — séance sèche grand-huit immédiatement après', await evaluer(LECTURE_SEANCE));
  await evaluer('BITUME_JEU.avancer(15, true); true');
  await dormir(4000); await images(4);
  noter('bascule — après 15 s de simulation sur le nouveau circuit', await evaluer(LECTURE_SEANCE));
  await capturer('12-bascule-grand-huit-sec');
  noter('bascule — liens chaussée', await evaluer(`(() => ({ greleLiee: (BITUME.chaussee.lireGrele(BITUME_JEU.session.course.c, 0, 0) === 0), lireGreleCentre: +BITUME.chaussee.lireGrele(BITUME_JEU.session.course.c, 0, 0).toFixed(3) }))()`));

  phase = 'fin';
  await dormir(1000);
} catch (e) {
  code = 1;
  anneePhase('fatal-du-smoke', String(e && e.stack || e));
  console.error('FATAL :', e);
  try { await capturer('99-etat-final'); } catch { /* la page peut ne plus répondre */ }
} finally {
  sondageActif = false;
  try { await sondage; } catch { /* déjà fini */ }
  const rapport = {
    page: PAGE, sha256: empreinte, moteur: 'webgl2 (?moteur=webgl2)', chrome, taille: TAILLE,
    demarre: !erreurLancement, finProcessus, environnement,
    erreurs, avertissements, comptesConsole, journal, captures, derniersEtats: derniersEtats.slice(-12),
    budgetDepasse: Date.now() > LIMITE
  };
  writeFileSync(path.join(SORTIE, 'etats.json'), JSON.stringify(rapport, null, 1) + '\n');
  console.log('\n=== RÉSUMÉ ===\nergneurs :', erreurs.length, '| avertissements :', avertissements.length, '| journal :', journal.length, 'jalons');
  for (const e of erreurs) console.log(' ERREUR [' + e.phase + ']', e.type, '::', e.texte.slice(0, 300));
  try { ws && ws.close(); } catch { /* fermé */ }
  try { processus.kill('SIGKILL'); } catch { /* mort */ }
  try { process.kill(-processus.pid, 'SIGKILL'); } catch { /* groupe mort */ }
  rmSync(profil, { recursive: true, force: true });
}
process.exit(code);