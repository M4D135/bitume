#!/usr/bin/env node
// Lot A4 « exposition automatique » — mesure de luminance sur une séquence de tunnel (jour et nuit).
// Build capturé : dist/bitume.html du worktree (empreinte consignée dans exposition.json).
// Backend WebGL2 (?moteur=webgl2) : Page.captureScreenshot détruit le périphérique WebGPU en headless
// ici et la chaîne de présentation WebGPU échoue dans cet environnement (rapport ciel-c1 du 29/11) ;
// les PNG viennent de la toile exportée dans la tâche qui soumet l'image (#scene, toDataURL), comme
// le lot jeu-replay du 9 décembre. tools/controle-visuel.mjs exige WebGPU (environnementWebGPU) :
// ce banc reprend son dispositif (horloge rAF commandée, référence du jeu, PhysX attendu) sans ce garde.
// Usage : node mesurer-exposition.mjs <RACINE_WORKTREE> <DOSSIER_SORTIE> [cas...]
// Cas : sonde jour-sequence nuit-sequence jour-paire-a jour-paire-b nuit-paire-a nuit-paire-b.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { horlogeCapture, attendreDemarrage } from '../../../../tools/controle-visuel.mjs';
import { argumentsWebGPU } from '../../../../tools/diagnostic-webgpu.mjs';
import { decoderPng, mesurerImage } from '../../../../tools/visuel-images.mjs';

const [racine, sortie, ...casDemandes] = process.argv.slice(2);
if (!racine || !sortie) { console.error('Usage : mesurer-exposition.mjs <RACINE> <SORTIE> [cas...]'); process.exit(2); }
const html = path.resolve(racine, 'dist/bitume.html');
const url = pathToFileURL(html).href + '?moteur=webgl2';
const dossier = path.resolve(sortie);
mkdirSync(dossier, { recursive: true });
const empreinte = createHash('sha256').update(readFileSync(html)).digest('hex');

// Tunnel du Rocher, circuit 5 du catalogue (route-des-cimes, identité historique Haut-Col) :
// debut 4276.56945810762, fin 4581.28921322728 (304,7 m), relevés dans ce worktree avec src/circuit.js.
const TUNNEL = { debut: 4276.56945810762, fin: 4581.28921322728 };
const CIRCUIT = 5;
const TAILLE = [960, 540];

// Journal des luminances de rendu : chaque moteur FERRO créé (principal puis glaces) voit son draw
// journalisé. Installé avant tout script de la page, il couvre les deux moteurs, WebGL2 comme WebGPU.
const TRAP = `(() => {
  const journal = [];
  window.__EXPO_DRAWS = journal;
  let moteurs = 0;
  const piéger = (nom) => {
    let valeur;
    Object.defineProperty(window, nom, {
      configurable: true,
      get() { return valeur; },
      set(v) {
        valeur = v;
        if (v && typeof v.create === 'function' && !v.__expoPiégé) {
          const orig = v.create;
          v.__expoPiégé = true;
          v.create = function (...args) {
            const r = orig.apply(this, args), moteur = moteurs++, od = r.draw;
            r.draw = function (cam, objets, fx) {
              journal.push({ m: moteur, b: fx && Number.isFinite(fx.brightness) ? fx.brightness : null });
              return od.call(r, cam, objets, fx);
            };
            return r;
          };
        }
      }
    });
  };
  piéger('FRender'); piéger('FRenderWebGPU');
})()`;

const CAS = {
  // Sonde : six images pour éprouver la chaîne et mesurer le temps par image.
  sonde: { moment: 'jour', depart: Math.round(TUNNEL.debut - 12), vitesse: 50, images: 6, chauffe: 2 },
  // Séquences naturelles : la voiture (IA) traverse le tunnel ; S.lumiere suit la caméra.
  'jour-sequence': { moment: 'jour', depart: Math.round(TUNNEL.debut - 12), vitesse: 50, images: 72, chauffe: 2 },
  'nuit-sequence': { moment: 'nuit', depart: Math.round(TUNNEL.debut - 12), vitesse: 50, images: 72, chauffe: 2 },
  // Paires déterministes : même simulation (même graine, même horloge commandée), S.lumiere imposée à
  // chaque image avant la capture. La scène étant identique d'une run à l'autre, toute différence de
  // luminance de la toile vient uniquement du facteur de luminance que le jeu passe au moteur.
  'jour-paire-a': { moment: 'jour', force: 1.0, depart: Math.round(TUNNEL.debut + 60), vitesse: 35, images: 36, chauffe: 2 },
  'jour-paire-b': { moment: 'jour', force: 1.32, depart: Math.round(TUNNEL.debut + 60), vitesse: 35, images: 36, chauffe: 2 },
  'nuit-paire-a': { moment: 'nuit', force: 1.0, depart: Math.round(TUNNEL.debut + 60), vitesse: 35, images: 36, chauffe: 2 },
  'nuit-paire-b': { moment: 'nuit', force: 1.32, depart: Math.round(TUNNEL.debut + 60), vitesse: 35, images: 36, chauffe: 2 }
};
const PAS = 0.1;

async function capturerCas(id, cas) {
  const sous = path.join(dossier, id);
  mkdirSync(sous, { recursive: true });
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-expo-'));
  const argumentsChrome = ['--headless=new', ...argumentsWebGPU('swiftshader'), '--no-sandbox', '--disable-dev-shm-usage',
    '--disable-gpu-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil,
    '--window-size=' + TAILLE.join(','), '--hide-scrollbars', 'about:blank'];
  const navigateur = spawn('/usr/bin/google-chrome', argumentsChrome, { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  let stderr = '', ws = null, identifiant = 0, ferme = false;
  const demandes = new Map(), dormir = ms => new Promise(r => setTimeout(r, ms));
  navigateur.on('exit', () => { ferme = true; });
  navigateur.stderr.on('data', d => { stderr = (stderr + d.toString()).slice(-2000); });
  function envoyer(method, params = {}) {
    return new Promise((resolve, reject) => {
      const idDemande = ++identifiant, delai = setTimeout(() => { demandes.delete(idDemande); reject(new Error('DevTools expiré : ' + method)); }, 240000);
      demandes.set(idDemande, { resolve, reject, delai });
      ws.send(JSON.stringify({ id: idDemande, method, params }));
    });
  }
  async function evaluer(expression) {
    const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  const rapport = { cas: id, moment: cas.moment, force: cas.force ?? null, url, build: { sha256: empreinte }, images: [], erreurs: [] };
  try {
    let port = null;
    const delaiPort = Date.now() + 20000;
    while (Date.now() < delaiPort) {
      if (ferme) throw new Error('Chrome arrêté : ' + stderr);
      try { port = Number(readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { /* démarrage */ }
      if (port) break;
      await dormir(60);
    }
    if (!port) throw new Error('Port DevTools introuvable : ' + stderr);
    const liste = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(30000) })).json();
    const cible = liste.find(t => t.type === 'page');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const delai = setTimeout(() => reject(new Error('Connexion DevTools expirée')), 30000);
      ws.onopen = () => { clearTimeout(delai); resolve(); }; ws.onerror = () => { clearTimeout(delai); reject(new Error('Connexion DevTools refusée')); };
    });
    ws.onmessage = e => {
      const m = JSON.parse(e.data), attente = demandes.get(m.id);
      if (attente) { demandes.delete(m.id); clearTimeout(attente.delai); if (m.error) attente.reject(new Error(m.error.message)); else attente.resolve(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') rapport.erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: TAILLE[0], height: TAILLE[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: horlogeCapture(17017) });
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: TRAP });
    await envoyer('Page.navigate', { url });
    rapport.demarrage = await attendreDemarrage(evaluer, 240000, dormir);
    const physx = await evaluer(`(async () => {
      if (!window.FPhysX || !FPhysX.init) return { disponible: false };
      try { await FPhysX.init(); } catch (e) { return { disponible: true, erreur: String(e.message || e) }; }
      const s = FPhysX.status(); return { disponible: true, ready: !!s.ready, version: s.version };
    })()`);
    rapport.physx = physx;
    await evaluer('__BITUME_CAPTURE.reinitialiser(); true');
    const referenceJeu = { graine: 17017, circuit: CIRCUIT, qualite: 'high', mode: 'solo', vue: 'cockpit', vue2: 'cockpit',
      meteo: 'sec', moment: cas.moment, saison: 'ete', partage: 'haut-bas', retro: 'oui', decor: 'enrichi',
      depart: cas.depart, vitesse: cas.vitesse, pilote: true, tours: 3, difficulte: 1 };
    rapport.referenceJeu = await evaluer(`BITUME_JEU.reference(${JSON.stringify(referenceJeu)})`);
    await evaluer(`(() => { const J = BITUME_JEU;
      if (J.ecran !== 'course' || J.session?.type !== 'course' || J.session.course.phase !== 'course' || J.chargement.enCours)
        throw new Error('La référence n’a pas installé une course prête');
      globalThis.__BITUME_REFERENCE = J.session;
    })()`);
    await evaluer('BITUME_JEU.pauseAuto = false; BITUME_JEU.mesures = false; true');
    rapport.environnement = await evaluer(`(() => { const r = BITUME_JEU.rendu; return {
      backend: r.stats.backend, composition: !!r.stats.composition, gpuModeste: BITUME_JEU.gpuModeste,
      resolution: [document.getElementById('scene').width, document.getElementById('scene').height] }; })()`);
    for (let i = 0; i < cas.chauffe; i++) await evaluer(`__BITUME_CAPTURE.avancer(${PAS * 1000})`);
    for (let i = 0; i < cas.images; i++) {
      if (cas.force !== undefined) await evaluer(`(() => { BITUME_JEU.session.lumiere = ${cas.force}; return true; })()`);
      const { horloge, toile } = await evaluer(`(() => {
        const horloge = __BITUME_CAPTURE.avancer(${PAS * 1000});
        return { horloge, toile: document.getElementById('scene').toDataURL('image/png') };
      })()`);
      const etat = await evaluer(`(() => { const S = BITUME_JEU.session;
        return { phase: S.course.phase, horloge: S.course.horloge, lumiere: S.lumiere,
          s: S.course.voitures[S.locaux[0]].etat.s, v: S.course.voitures[S.locaux[0]].etat.v }; })()`);
      const draws = await evaluer(`(() => window.__EXPO_DRAWS.splice(0))()`);
      if (!toile?.startsWith('data:image/png;base64,')) throw new Error('Export de la toile absent à l’image ' + i);
      const png = Buffer.from(toile.split(',')[1], 'base64');
      const fichier = String(i).padStart(4, '0') + '-toile.png';
      writeFileSync(path.join(sous, fichier), png);
      const image = decoderPng(png);
      const pleine = mesurerImage(image, [0, 0, image.width, image.height]);
      const centre = mesurerImage(image, [Math.round(.25 * image.width), Math.round(.2 * image.height),
        Math.round(.5 * image.width), Math.round(.6 * image.height)]);
      rapport.images.push({ fichier, temps: (horloge.temps - 1000) / 1000, ...etat,
        luminanceToile: pleine.luminance, luminanceCentre: centre.luminance, noir: pleine.noir,
        drawsPrincipal: draws.filter(d => d.m === 0).map(d => d.b),
        drawsGlaces: draws.filter(d => d.m !== 0).map(d => d.b) });
      if (i % 12 === 0 || i === cas.images - 1) process.stderr.write(`[exposition] ${id} : image ${i + 1}/${cas.images}\n`);
    }
  } catch (e) {
    rapport.fatal = e.stack || String(e);
  } finally {
    for (const demande of demandes.values()) { clearTimeout(demande.delai); demande.reject(new Error('Banc terminé')); }
    demandes.clear();
    try { ws?.close(); } catch { /* déjà fermé */ }
    try { process.kill(-navigateur.pid, 'SIGKILL'); } catch { try { navigateur.kill('SIGKILL'); } catch { /* déjà arrêté */ } }
    await dormir(100);
    try { rmSync(profil, { recursive: true, force: true }); } catch { /* le rapport reste disponible */ }
  }
  writeFileSync(path.join(sous, 'rapport.json'), JSON.stringify(rapport, null, 1) + '\n');
  return rapport;
}

const serie = {};
for (const id of casDemandes.length ? casDemandes : Object.keys(CAS).filter(k => k !== 'sonde')) {
  const cas = CAS[id];
  if (!cas) throw new Error('Cas inconnu : ' + id);
  const t0 = Date.now();
  process.stderr.write(`[exposition] ${id} : capture...\n`);
  serie[id] = await capturerCas(id, cas);
  process.stderr.write(`[exposition] ${id} : ${serie[id].images.length} images en ${((Date.now() - t0) / 1000).toFixed(0)} s`
    + (serie[id].fatal ? ' FATAL : ' + String(serie[id].fatal).split('\n')[0] : '') + '\n');
}

// Agrégat : luminance moyenne par zone de la séquence, et ratio des paires imposées.
const moyenne = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
const dans = (im, a, b) => im.s != null && im.s >= a && im.s <= b;
const aggregate = {};
for (const [id, run] of Object.entries(serie)) {
  if (!id.endsWith('-sequence') || run.fatal) continue;
  const avant = run.images.filter(im => dans(im, TUNNEL.debut - 30, TUNNEL.debut - 3));
  const dedans = run.images.filter(im => dans(im, TUNNEL.debut + 40, TUNNEL.fin - 40));
  const apres = run.images.filter(im => dans(im, TUNNEL.fin + 8, TUNNEL.fin + 40));
  aggregate[id] = {
    entree: { n: avant.length, luminance: moyenne(avant.map(im => im.luminanceToile)), lumiereJeu: moyenne(avant.map(im => im.lumiere)) },
    tunnel: { n: dedans.length, luminance: moyenne(dedans.map(im => im.luminanceToile)), lumiereJeu: moyenne(dedans.map(im => im.lumiere)) },
    sortie: { n: apres.length, luminance: moyenne(apres.map(im => im.luminanceToile)), lumiereJeu: moyenne(apres.map(im => im.lumiere)) },
    lumiereJeuMin: Math.min(...run.images.map(im => im.lumiere ?? 1)),
    lumiereJeuMax: Math.max(...run.images.map(im => im.lumiere ?? 1))
  };
}
for (const moment of ['jour', 'nuit']) {
  const a = serie[moment + '-paire-a'], b = serie[moment + '-paire-b'];
  if (a?.images.length && b?.images.length && a.images.length === b.images.length && !a.fatal && !b.fatal) {
    const n = a.images.length;
    let sa = 0, sb = 0, diffs = 0;
    for (let i = 0; i < n; i++) { sa += a.images[i].luminanceToile; sb += b.images[i].luminanceToile; if (Math.abs(a.images[i].luminanceToile - b.images[i].luminanceToile) > 1e-4) diffs++; }
    aggregate[moment + '-paire'] = { n, luminanceA: sa / n, luminanceB: sb / n, ratioBsurA: (sb / n) / (sa / n), imagesDifferentes: diffs,
      lumiereJeuA: moyenne(a.images.map(im => im.lumiere)), lumiereJeuB: moyenne(b.images.map(im => im.lumiere)) };
  }
}
const resume = { build: { html, sha256: empreinte }, tunnel: TUNNEL, circuit: CIRCUIT,
  runs: Object.fromEntries(Object.entries(serie).map(([k, v]) => [k, { fatal: v.fatal || null, images: v.images.length, environnement: v.environnement || null }])),
  aggregate };
writeFileSync(path.join(dossier, 'exposition.json'), JSON.stringify(resume, null, 1) + '\n');
writeFileSync(path.join(dossier, 'resume.txt'), Object.entries(resume.aggregate).map(([k, v]) => k + ' : ' + JSON.stringify(v)).join('\n') + '\n');
console.log(JSON.stringify(resume.aggregate, null, 1));