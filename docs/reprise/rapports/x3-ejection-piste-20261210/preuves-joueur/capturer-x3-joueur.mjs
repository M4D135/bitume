#!/usr/bin/env node
/* BITUME — mission Spark X3, 10/12/2026, côté joueur : captures de l'éjection en piste.

   Hôte : Chrome headless SANS drapeaux WebGPU — le rendu de cette machine est WebGL2, comme les captures
   cockpit de la mission sols-cockpit (le périphérique WebGPU SwiftShader meurt en headless ici ; la pile
   Vulkan logicielle (lvp) exige la lecture GPU copyTextureToBuffer, réservée aux comparaisons de sols).
   L'horloge rAF est commandée (tools/controle-visuel.mjs, horlogeCapture), la simulation est gelée
   (S.acc = -1) et l'état est prescrit : le cœur (course.js, événement « abandon ») et src/pilote-piste.js
   ne sont pas encore dans l'arbre — un FAUX module de capture tient le contrat documenté dans
   docs/reprise/rapports/x3-ejection-piste-20261210/RAPPORT-JOUEUR.md (il sera remplacé par le module du
   pilote à l'intégration). Aucune performance matérielle n'est revendiquée par ces images.

   Captures :
     - cockpit-choc            : vue cockpit du joueur au moment du choc (explosion, feu, épave) ;
     - dehors-roule            : vue dehors, le pilote roule au sol à côté de l'épave, flammes vives ;
     - dehors-suit-pilote      : les vues de bord passent dehors suivent le pilote projeté (course normale) ;
     - partage-ejection        : écran partagé — seul l'écran touché passe dehors, l'autre continue la course ;
     - resultats-explosion     : résultats ouverts au plus 6 s après le choc (titre « Explosion · abandon ») ;
     - resultats-entree        : la touche Entrée passe aux résultats pendant la scène.

   Usage : node capturer-x3-joueur.mjs <bitume.html> --sortie dossier [--chrome binaire] [--taille 1280,720]
           [--seules cockpit-choc,dehors-suit-pilote]
   Chaque pose ouvre sa session Chrome (profil jetable, arrêt par PID du groupe — jamais par motif). */
import { horlogeCapture } from '../../../../../tools/controle-visuel.mjs';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), page = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (!page) { console.error('usage : node capturer-x3-joueur.mjs <bitume.html> --sortie dossier [--chrome bin] [--taille l,h]'); process.exit(2); }
const sortie = path.resolve(opt('sortie', path.join(ici, 'captures')));
const chrome = opt('chrome') || process.env.CHROME || '/usr/bin/google-chrome';
const taille = (opt('taille', '1280,720')).split(',').map(Number);
const seules = opt('seules') ? opt('seules').split(',') : null;
const graineCible = 17017;
mkdirSync(sortie, { recursive: true });

// Réglages de la séance de référence (même circuit et graine que les captures cockpit de sols-cockpit).
const REFERENCE = { circuit: 0, graine: graineCible, qualite: 'high', meteo: 'sec', moment: 'jour', saison: 'ete',
  retro: 'oui', decor: 'enrichi', depart: 280, vitesse: 36 };

// Le faux module de capture tient le contrat de src/pilote-piste.js (à venir) : creer(course, decor),
// animer(pp, tRendu, ctx, sortie), pp.piloteDehors, position(pp, id), cap(pp, id), auBasCote(pp, id).
// Déroulé de la mission C.1 en dur (état prescrit, horloge gelée) : projeté (0,75 s), roule (1,6 s), couché
// (0,8 s), relève (1 s), titube/trottine au bas-côté (3 s), mains sur le casque. Tirages : la graine de la
// course les fixera dans le vrai module ; ici la pose est unique et lue dans la scène.
const FAUX_MODULE = `(() => {
  const VOL = .75, ROULE = 1.6, COUCHE = .8, RELEVE = 1, TROT = 3;
  const FIN_ROULE = VOL + ROULE, FIN_COUCHE = FIN_ROULE + COUCHE, FIN_RELEVE = FIN_COUCHE + RELEVE, FIN_TROT = FIN_RELEVE + TROT;
  const lerp = (a, b, u) => a + (b - a) * u;
  function creer(course, decor) { return { piloteDehors: -1, course, decor }; }
  function etat(pp, id) {
    const v = pp.course.voitures[id];
    if (!v || !v.abandon || v.causeAbandon !== 'explosion' || !Number.isFinite(v.tAbandon)) return null;
    const age = pp.course.horloge - v.tAbandon;
    return age >= 0 ? { v, age } : null;
  }
  // l'épave, telle que la simulation la laisse (ici : figée par la prescription) ; repère du circuit
  function ancre(pp, v) {
    const B = window.BITUME, e = v.etat, q = B.circuit.echantillon(pp.course.c, e.s);
    const sa = Math.sin(q.cap), ca = Math.cos(q.cap);
    const sol = pp.decor && pp.decor.sol ? pp.decor.sol(q.x, q.z) : q.y;
    return { x: q.x - sa * e.d, y: Number.isFinite(sol) ? sol : q.y, z: q.z + ca * e.d, sa, ca,
      largeur: pp.course.c.largeur || 12, d: e.d };
  }
  // le point du trajet : {x,y,z,cap,F} — F, le feu du corps (0 à 1). Cap : tangente (cos, sin) dans (x, z) ;
  // la droite (d croissant) vaut (−sin cap, cos cap), comme remplirPoses de src/jeu.js.
  function point(pp, id) {
    const et = etat(pp, id); if (!et) return null;
    const { v, age } = et, a = ancre(pp, v), cote = a.d >= 0 ? 1 : -1;
    // bas-côté : 4 m au-delà du bord de l'asphalte, du côté de l'épave, 6 m devant la voiture
    const cx = a.x + (-a.sa) * (a.largeur / 2 + 4) * cote + a.ca * 6;
    const cz = a.z + a.ca * (a.largeur / 2 + 4) * cote + a.sa * 6;
    // point de chute du vol : 2,5 m sur le côté de l'épave
    const fx = a.x + (-a.sa) * 2.5 * cote, fz = a.z + a.ca * 2.5 * cote;
    let x, y, z, cap, F;
    if (age < VOL) {                       // projeté hors du cockpit, en feu
      const u = age / VOL;
      x = lerp(a.x + a.ca * .7, fx, u); z = lerp(a.z + a.sa * .7, fz, u);
      y = lerp(a.y + .9, a.y, u) + Math.sin(u * Math.PI) * .5;
      cap = Math.atan2(fz - (a.z + a.sa * .7), fx - (a.x + a.ca * .7)); F = 1;
    } else if (age < FIN_ROULE) {          // roule au sol : la combinaison ignifugée étouffe les flammes
      const u = (age - VOL) / ROULE;
      x = fx + Math.cos(u * 9) * .2 * (1 - u); z = fz + Math.sin(u * 9) * .2 * (1 - u);
      y = a.y + .25; cap = u * 12; F = lerp(1, .35, u);
    } else if (age < FIN_COUCHE) {         // reste couché
      x = fx; z = fz; y = a.y + .22; cap = 12; F = .3;
    } else if (age < FIN_RELEVE) {         // se relève
      const u = (age - FIN_COUCHE) / RELEVE;
      x = fx; z = fz; y = lerp(a.y + .22, a.y + .95, u); cap = 12; F = lerp(.3, .12, u);
    } else if (age < FIN_TROT) {           // titube puis trottine vers le bas-côté
      const u = (age - FIN_RELEVE) / TROT;
      x = lerp(fx, cx, u); z = lerp(fz, cz, u);
      y = a.y + .95 + Math.abs(Math.sin(u * 14)) * .06;
      cap = Math.atan2(cz - fz, cx - fx); F = lerp(.12, .05, u);
    } else {                               // au bas-côté : il regarde l'épave, les mains sur le casque
      x = cx; z = cz; y = a.y + .95;
      cap = Math.atan2(a.z - cz, a.x - cx); F = .04;
    }
    return { x, y, z, cap, F };
  }
  function position(pp, id) { const p = point(pp, id); return p ? [p.x, p.y, p.z] : null; }
  function cap(pp, id) { const p = point(pp, id); return p ? p.cap : null; }
  function auBasCote(pp, id) { const et = etat(pp, id); return !!et && et.age >= FIN_TROT; }
  function flamme(sortie, k, x, y, z, F, t) {
    for (let i = 0; i < 4; i++) {
      if (F <= .02) break;
      const ph = i * 1.7 + k * .61;
      const sc = 1 + .18 * Math.sin(t * (11 + 3 * i) + ph) + .12 * Math.sin(t * (23 + 5 * i) + 2.4 * ph);
      const L = (.3 + .8 * F) * sc, D = (.14 + .3 * F) * (1.1 - .1 * sc);
      sortie.push({ shape: 'sphere', p: [x + Math.sin(t * 7 + ph) * .12, y + .3 + L * .5 + i * .08, z + Math.cos(t * 9 + ph) * .12],
        s: [D, L, D], r: [0, 0, 0], fx: true, fxFire: true, alpha: .6 * F, color: [1, .08, .01], emissive: 1.2 });
    }
  }
  function animer(pp, t, ctx, sortie) {
    pp.piloteDehors = -1;
    for (const v of pp.course.voitures) {
      const et = etat(pp, v.id); if (!et) continue;
      const p = point(pp, v.id); if (!p) continue;
      if (et.age > .3) pp.piloteDehors = v.id;
      const liv = v.livree || {}, comb = liv.combinaison || liv.couleur || [.15, .15, .16], casque = liv.casque || comb;
      const couche = et.age >= VOL && et.age < FIN_RELEVE;
      sortie.push(
        { shape: 'sphere', p: [p.x, p.y + (couche ? 0 : .28), p.z],
          s: couche ? [.42, .26, .3] : [.28, .55, .4], r: couche ? [0, 0, Math.PI / 2] : [0, 0, 0],
          mat: 24, color: comb, surface: 'object' },
        { shape: 'sphere', p: [p.x, p.y + (couche ? .1 : .72), p.z], s: [.3, .32, .3], r: [0, 0, 0],
          mat: 24, color: casque, surface: 'object' });
      flamme(sortie, v.id, p.x, p.y, p.z, p.F, t);
    }
  }
  window.BITUME.pilotePiste = { creer, animer, position, cap, auBasCote };
  return 'faux module pilote-piste injecté (contrat du rapport joueur)';
})()`;

// Prescription du choc fatal sur la voiture du joueur (l'épave), état gelé (S.acc = -1).
const PRESCRIRE = `(s) => {
  const J = window.BITUME_JEU, B = window.BITUME, S = J.session, co = S.course;
  const sujet = co.joueur.id, v = co.voitures[sujet], e = v.etat;
  S.acc = -1; J.pauseAuto = false;
  const T0 = 40;
  co.horloge = co.temps = T0;
  e.v = 0; e.gaz = 0; e.frein = 1; e.feu = 1; e.brasier = 0; e.chauffe = 1; e.integriteMoteur = .2;
  if (e._physx) { e._physx.velocity[0] = 0; e._physx.velocity[1] = 0; e._physx.velocity[2] = 0; }
  v.abandon = true; v.causeAbandon = 'explosion'; v.tAbandon = T0;
  window.__X3 = { S, co, sujet, T0 };
  const q = B.circuit.echantillon(co.c, e.s);
  return { s: e.s, d: e.d, cap: q.cap, x: q.x, z: q.z };
}`;

// L'explosion FERRO, à l'horloge des flammes (src/feu-moteur.js), ancrée sur l'épave ; une fois la première
// image rendue (S.tRendu posé), avant de faire vieillir la scène.
const EXPLOSER = `(() => {
  const J = window.BITUME_JEU, S = J.session, x = window.__X3, B = window.BITUME;
  const e = S.course.voitures[x.sujet].etat, q = B.circuit.echantillon(S.course.c, e.s);
  const sa = Math.sin(q.cap), ca = Math.cos(q.cap);
  B.feuMoteur.exploser(S.feu, q.x - sa * e.d, e.y, q.z + ca * e.d, S.tRendu, 7919 * x.sujet + 13);
  return { tRendu: S.tRendu, x: q.x - sa * e.d, y: e.y, z: q.z + ca * e.d };
})()`;

async function capturerPose(s) {
  const dossier = path.join(sortie, s.id);
  mkdirSync(dossier, { recursive: true });
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-x3-'));
  const args = ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil,
    '--window-size=' + taille.join(','), '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
  const proc = spawn(chrome, args, { stdio: 'ignore', detached: true });
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  let ws, suivant = 1; const req = new Map(), erreurs = [];
  const envoyer = (method, params = {}) => new Promise((ok, ko) => {
    const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async e => {
    const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  const rapport = { format: 'bitume-x3-joueur-capture', pose: s.id, date: new Date().toISOString(),
    page: pathToFileURL(path.resolve(page)).href, taille, graine: graineCible, mode: s.mode, age: s.age,
    horloge: 'rAF commandée (aucune performance matérielle qualifiée)', images: [], limites: [
      "Rendu logiciel WebGL2 de cet hôte : aucune performance GPU n'est qualifiée par ces images.",
      "Cœur (course.js) et src/pilote-piste.js hors de l'arbre : état prescrit et FAUX module de capture tenant le contrat du rapport joueur.",
      "Simulation gelée (S.acc = -1) : aucune conduite ni physique n'est mise en cause."] };
  try {
    let port = null;
    for (let i = 0; i < 300 && !port; i++) { try { port = Number(readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { await dormir(50); } }
    if (!port) throw new Error('Port DevTools introuvable');
    const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && req.has(m.id)) { const q = req.get(m.id); req.delete(m.id); m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push((m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 300));
    };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: taille[0], height: taille[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: horlogeCapture(graineCible) });
    await envoyer('Page.navigate', { url: pathToFileURL(path.resolve(page)).href });
    // Démarrage : l'écran titre attend les rAF du voile ; la détection graphique est annulée.
    const fin = Date.now() + 120000;
    for (;;) {
      const etat = await evaluer(`(() => { const J = window.BITUME_JEU; if (!J) return null;
        J.reglages.demo = 'non'; J.pauseAuto = false;
        const d = document.getElementById('autodetection');
        if (J.ecran === 'detection' && d && !d.hidden) document.getElementById('detection-annuler').click();
        return { ecran: J.ecran, rendu: !!J.rendu, chargement: J.chargement ? !J.chargement.enCours : true }; })()`);
      if (etat && etat.ecran === 'titre' && etat.rendu && etat.chargement) break;
      if (Date.now() > fin) throw new Error('Démarrage inachevé : ' + JSON.stringify(etat));
      await evaluer('window.__BITUME_CAPTURE?.avancer(1000 / 60)');
      await dormir(20);
    }
    rapport.environnement = await evaluer(`(() => { const r = BITUME_JEU.rendu, st = r.stats || {};
      return { navigateur: navigator.userAgent, backend: st.backend ?? null, deviceLost: st.deviceLost ?? null,
        erreurs: (st.errorEvents || []).slice(0, 3) }; })()`);
    // PhysX s'initialise en arrière-plan : même promesse attendue avant le premier pas.
    rapport.physx = await evaluer(`(async () => { if (!window.FPhysX || !FPhysX.init) return { disponible: false };
      let erreur = null; try { await FPhysX.init(); } catch (e) { erreur = String(e.message || e); }
      const s2 = FPhysX.status(); return { disponible: true, ready: !!s2.ready, version: s2.version, erreur }; })()`);
    await evaluer('__BITUME_CAPTURE.reinitialiser(); true');
    const reference = Object.assign({}, REFERENCE, { mode: s.mode,
      ...(s.mode === 'duo' ? { vue: 'cockpit', vue2: 'cockpit', partage: 'cote' } : { vue: 'cockpit' }) });
    rapport.referenceJeu = await evaluer(`BITUME_JEU.reference(${JSON.stringify(reference)}); true`) &&
      await evaluer(`(() => { const J = BITUME_JEU; return { ecran: J.ecran, type: J.session && J.session.type }; })()`);
    // chauffe : les programmes de la scène se compilent avant la prescription
    for (let n = 0; n < 30; n++) await evaluer('__BITUME_CAPTURE.avancer(1000 / 60)');
    rapport.module = await evaluer(FAUX_MODULE);
    rapport.choc = await evaluer(`(${PRESCRIRE})(${JSON.stringify(s)})`);
    await evaluer('__BITUME_CAPTURE.avancer(1000 / 60)');
    rapport.explosion = await evaluer(EXPLOSER);
    // l'âge de la scène : l'horloge de course est prescrite image par image (taule gelée, rAF commandé)
    const N = Math.max(1, Math.round(s.age * 30));
    for (let k = 1; k <= N; k++)
      await evaluer(`(() => { const S = window.BITUME_JEU.session; S.course.horloge = window.__X3.T0 + ${(s.age * k / N).toFixed(4)};
        window.__BITUME_CAPTURE.avancer(1000 / 60); return true; })()`);
    if (s.entree) {
      rapport.entree = await evaluer(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }));
        const S = window.BITUME_JEU.session; window.__BITUME_CAPTURE.avancer(1000 / 60);
        return { passerResultats: !!S.passerResultats, ecran: window.BITUME_JEU.ecran }; })()`);
      await evaluer('__BITUME_CAPTURE.avancer(1000 / 60)');
    }
    await evaluer('__BITUME_CAPTURE.avancer(1000 / 60)');
    const capture = await envoyer('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const nomPage = path.join(dossier, 'page.png');
    writeFileSync(nomPage, Buffer.from(capture.data, 'base64'));
    rapport.observation = await evaluer(`(() => { const J = window.BITUME_JEU, S = J.session, co = S.course, v = co.voitures[co.joueur.id];
      const pp = S.pilotePiste;
      return { ecran: J.ecran, horloge: +co.horloge.toFixed(3), age: +(co.horloge - v.tAbandon).toFixed(3),
        abandon: v.abandon, cause: v.causeAbandon, tAbandon: v.tAbandon, feu: v.etat.feu,
        scenePilote: !!pp, piloteDehors: pp ? pp.piloteDehors : null,
        vueDehors: !!S.vueDehors, vueJ2: S.vuesJoueurs && S.vuesJoueurs[1] ? !!S.vuesJoueurs[1].vueDehors : null,
        titreResultats: document.getElementById('res-titre') ? document.getElementById('res-titre').textContent : null }; })()`);
    rapport.images = [{ page: nomPage }];
    rapport.erreursPage = erreurs.slice(0, 20);
  } catch (e) {
    rapport.fatal = String(e && e.stack || e);
    rapport.erreursPage = erreurs.slice(0, 20);
    process.exitCode = 1;
  } finally {
    try { ws && ws.close(); } catch { /* déjà fermé */ }
    try { process.kill(-proc.pid, 'SIGKILL'); } catch { /* déjà arrêté */ }
    await dormir(100);
    try { rmSync(profil, { recursive: true, force: true }); } catch { /* le dossier reste */ }
    writeFileSync(path.join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n');
  }
  return rapport;
}

const POSES = [
  { id: 'cockpit-choc', mode: 'solo', age: 0.1 },
  { id: 'dehors-roule', mode: 'solo', age: 0.9 },
  { id: 'dehors-suit-pilote', mode: 'solo', age: 5.5 },
  { id: 'partage-ejection', mode: 'duo', age: 5.5 },
  { id: 'resultats-explosion', mode: 'solo', age: 6.5 },
  { id: 'resultats-entree', mode: 'solo', age: 1, entree: true }
];

const global = { sortie, poses: [], echec: false };
for (const s of POSES) {
  if (seules && !seules.includes(s.id)) continue;
  const r = await capturerPose(s);
  global.poses.push({ id: s.id, fatal: r.fatal || null, images: r.images.length, backend: r.environnement?.backend ?? null,
    observation: r.observation ?? null, erreursPage: (r.erreursPage || []).length });
  process.stderr.write(`${s.id} : ${r.images.length} image(s), backend ${r.environnement?.backend ?? '?'}${r.fatal ? ' — FATAL ' + r.fatal.split('\n')[0] : ''}\n`);
  if (r.fatal || !r.images.length) global.echec = true;
}
global.echec = global.echec || !global.poses.length || global.poses.some(p => p.fatal || !p.images || p.erreursPage > 0);
writeFileSync(path.join(sortie, 'rapport-x3-joueur.json'), JSON.stringify(global, null, 2) + '\n');
console.log(JSON.stringify(global, null, 2));
process.exitCode = global.echec ? 1 : 0;