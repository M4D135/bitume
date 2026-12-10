#!/usr/bin/env node
/* BITUME — lot « brume-retro » (10 décembre 2026) : fumage de l'état réel puis captures avant/après.
   Mandat David du 10 décembre : « oui brume retro » — la brume de chaleur (lot S5) doit aller
   jusque dans les rétroviseurs, et la vue J2 est vérifiée.

   Mesure (Chrome headless ; le rendu de cette hôte est WebGL2 — le WebGPU SwiftShader meurt
   « Device was destroyed ») : séance été/jour/sec, qualité high, voitures à la grille de la
   référence (aucune entrée : la scène est immobile), intensité forcée par une sonde qui impose
   contexte.force au module (le module expose `force` ; aucune source du jeu modifiée). Chaque
   toile se copie par export de toile (toDataURL / getImageData) ; la page entière est capturée
   par Page.captureScreenshot (WebKit2, toléré ; interdit en WebGPU).

   Phases :
     solo — J1 seul, vue cockpit : page entière, glaces #glace-g/#glace-d ;
     duo  — écran partagé, J1 et J2 en cockpit : toile #scene2 (vue J2), glaces #glace-g2/#glace-d2.
   Dans chaque phase : force 0,95 (deux passages, pour le plancher de bruit d'animation), puis
   force 0. Diff force 0,95 contre force 0 = contribution de la brume ; diff entre les deux
   passages à force égale = plancher ambiant à comparer.

   Session Chrome par lancement, profil jetable, CDP, arrêt par PID du groupe — jamais par motif.

   CHROME=/usr/bin/google-chrome node brume-retro-captures.mjs <bitume.html> --sortie dossier [--phases solo,duo] */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2), page = argv[0];
const opt = (k, d = null) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (!page) { console.error('usage : node brume-retro-captures.mjs <bitume.html> [--sortie dossier] [--phases solo,duo]'); process.exit(2); }
const sortie = path.resolve(opt('sortie', 'captures-brume-retro'));
const phases = opt('phases') ? opt('phases').split(',') : ['solo', 'duo'];
const taille = [960, 540], FORCE = .95;
mkdirSync(sortie, { recursive: true });

// Sonde injectée dans la page : impose la force, journalise les appels du module, copie et
// compare les toiles. Aucune source du jeu n'est modifiée.
const SONDE = `(() => {
  const B = BITUME, J = BITUME_JEU;
  globalThis.__BRUME = { force: ${FORCE}, phase: 'solo', journal: [], segment: 0, imgs: {} };
  const R = globalThis.__BRUME;
  if (B.brumeChaleur) {
    const d = B.brumeChaleur.dessiner;
    B.brumeChaleur.dessiner = function (etat, temps, contexte, sortieS) {
      const S = J.session;
      let vue = '?';
      if (S && S.course && contexte && Number.isFinite(contexte.s)) {
        const loc = S.locaux || [0];
        const s1 = (S.course.voitures[loc[0]] || {}).etat?.s, s2 = loc[1] != null ? (S.course.voitures[loc[1]] || {}).etat?.s : NaN;
        if (s2 === s2 && Math.abs(contexte.s - s2) < Math.abs(contexte.s - s1)) vue = 'j2'; else vue = 'j1';
      }
      const avant = sortieS ? sortieS.length : 0;
      let nat = null;
      try { nat = +B.brumeChaleur.intensite(contexte || {}).toFixed(3); } catch {}
      if (Number.isFinite(R.force) && contexte) contexte.force = R.force;
      const r = d.apply(this, arguments);
      const st = (r && typeof r === 'object') ? r : (etat && etat.stats) || {};
      R.journal.push({ seq: R.journal.length, phase: R.phase, type: 'brume', vue, segment: R.segment,
        miroir: !!(contexte && contexte.miroir), s: contexte ? +(contexte.s || 0).toFixed(1) : null,
        pose: contexte && contexte.pose ? contexte.pose.map(v => +v.toFixed(1)) : null,
        pousser: (sortieS ? sortieS.length : 0) - avant,
        force: st.force, dessines: st.dessines, ancrages: st.ancrages, nat });
      if (R.journal.length > 500) R.journal.splice(0, R.journal.length - 500);
      return r;
    };
  }
  const t = B.traces.dessiner;
  B.traces.dessiner = function () {
    R.segment++;
    R.journal.push({ seq: R.journal.length, phase: R.phase, type: 'traces', segment: R.segment,
      tRendu: J.session ? +(J.session.tRendu || 0).toFixed(2) : null });
    return t.apply(this, arguments);
  };
  globalThis.__BRUME.getImage = (sel, tag) => {
    const el = document.querySelector(sel);
    if (!el || !el.width || !el.height) return null;
    const c = document.createElement('canvas'); c.width = el.width; c.height = el.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(el, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    R.imgs[tag] = d;
    return { w: d.width, h: d.height };
  };
  globalThis.__BRUME.variance = sel => {
    const el = document.querySelector(sel);
    if (!el || !el.width || !el.height) return null;
    const c = document.createElement('canvas'); c.width = el.width; c.height = el.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(el, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let m = 0, v = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; m += l; n++; }
    m /= n;
    for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; v += (l - m) * (l - m); n; }
    return { w: el.width, h: el.height, moyenne: +m.toFixed(1), ecart: +Math.sqrt(v / n).toFixed(1) };
  };
  globalThis.__BRUME.exporter = sel => {
    const el = document.querySelector(sel);
    return el && el.toDataURL ? el.toDataURL('image/png') : null;
  };
  globalThis.__BRUME.diff = (a, b) => {
    const A = R.imgs[a], Bb = R.imgs[b];
    if (!A || !Bb || A.width !== Bb.width || A.height !== Bb.height) return null;
    let s = 0, mx = 0, nd = 0; const n = A.data.length;
    for (let i = 0; i < n; i += 4) {
      const m = (Math.abs(A.data[i] - Bb.data[i]) + Math.abs(A.data[i + 1] - Bb.data[i + 1]) + Math.abs(A.data[i + 2] - Bb.data[i + 2])) / 3;
      s += m; if (m > mx) mx = m; if (m > 2) nd++;
    }
    return { moyen: +(s / (n / 4)).toFixed(3), max: +mx.toFixed(1), pixelsDifferents: nd, pixels: n / 4 };
  };
  // Profil par bande horizontale (15 bandes) : où la différence se concentre-elle ? La bande de
  // brume occupe le bitume mi-distance ; un bruit d'animation se répartit partout.
  globalThis.__BRUME.diffBandes = (a, b, nb = 15) => {
    const A = R.imgs[a], Bb = R.imgs[b];
    if (!A || !Bb || A.width !== Bb.width || A.height !== Bb.height) return null;
    const h = Math.floor(A.height / nb), out = [];
    for (let k = 0; k < nb; k++) {
      let s = 0, n = 0;
      for (let y = k * h; y < (k === nb - 1 ? A.height : (k + 1) * h); y++)
        for (let x = 0; x < A.width; x++) {
          const i = (y * A.width + x) * 4;
          s += (Math.abs(A.data[i] - Bb.data[i]) + Math.abs(A.data[i + 1] - Bb.data[i + 1]) + Math.abs(A.data[i + 2] - Bb.data[i + 2])) / 3; n++;
        }
      out.push(+(s / n).toFixed(2));
    }
    return { bandes: out, hauteur: A.height };
  };
  return true;
})()`;

async function main() {
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-brume-retro-'));
  writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
  const args = ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + profil,
    '--window-size=' + taille.join(','), '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'];
  const proc = spawn(process.env.CHROME || '/usr/bin/google-chrome', args, { stdio: 'ignore', detached: true });
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  let ws, suivant = 1; const req = new Map(), erreurs = [];
  const envoyer = (method, params = {}) => new Promise((ok, ko) => { const id = suivant++; req.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluer = async e => { const r = await envoyer('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  const fichier = (nom, dataUrl) => { if (!dataUrl) return null; const f = path.join(sortie, nom); writeFileSync(f, Buffer.from(dataUrl.split(',')[1], 'base64')); return f; };
  const pageEntiere = async nom => {
    const s = await envoyer('Page.captureScreenshot', { format: 'png' });
    return fichier(nom, 'data:image/png;base64,' + s.data);
  };
  const toile = async (sel, nom) => fichier(nom, await evaluer(`__BRUME.exporter(${JSON.stringify(sel)})`));
  const rapport = { FORCE, images: [], diffs: {}, variances: {}, journaux: {}, erreurs };

  try {
    let port = null;
    for (let i = 0; i < 300 && !port; i++) { try { port = readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await dormir(50); } }
    const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.id && req.has(m.id)) { const q = req.get(m.id); req.delete(m.id); m.error ? q.ko(new Error(m.error.message)) : q.ok(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') erreurs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push((m.params.args || []).map(a => a.value ?? a.description).join(' ').slice(0, 300)); };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: taille[0], height: taille[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.navigate', { url: 'file://' + path.resolve(page) });
    const fin = Date.now() + 120000;
    for (;;) {
      const e = await evaluer(`(() => { if (!(window.BITUME_JEU && BITUME_JEU.rendu)) return null; const a = document.getElementById('autodetection'); if (a && !a.hidden) { document.getElementById('detection-annuler').click(); return 'detection'; } return BITUME_JEU.ecran; })()`).catch(() => null);
      if (e === 'titre') break; if (Date.now() > fin) throw new Error('écran titre jamais atteint'); await dormir(100);
    }
    await evaluer('BITUME_JEU.pauseAuto = false; true');
    await evaluer(SONDE);
    const circuit = await evaluer('BITUME_JEU.CATALOGUE.findIndex(k => k.id === "forets-du-pacifique")');
    rapport.circuit = circuit >= 0 ? circuit : 0;
    const REF = extra => `BITUME_JEU.reference(Object.assign({ circuit: ${rapport.circuit}, qualite: 'high', vue: 'cockpit', vitesse: 0, pilote: false, saison: 'ete', moment: 'jour', meteo: 'sec' }, ${JSON.stringify(extra)})); true`;
    const etatScene = () => evaluer(`(() => { const S = BITUME_JEU.session, co = S.course;
      return { s: co.voitures.map(v => +v.etat.s.toFixed(1)), v: co.voitures.map(v => +v.etat.v.toFixed(2)),
        tRendu: +(S.tRendu || 0).toFixed(2),horloge: +co.horloge.toFixed(2), suivie: S.suivie, acc: S.acc,
        loc: S.locaux, type: S.type, nature: !!S.nature, brume: !!(S.nature && S.nature.brumeChaleur) }; })()`);

    const phase = async (nom, extra, cibles) => {
      await evaluer(`__BRUME.phase = ${JSON.stringify(nom)}; __BRUME.journal.length = 0; true`);
      await evaluer(REF(extra));
      await dormir(2000);
      // Gèle la simulation (S.acc négatif : la boucle ne fait plus aucun pas, comme les scripts de
      // captures) : les voitures restent à la grille, le rendu et la cadence des glaces continuent.
      await evaluer('BITUME_JEU.session.acc = -1; true');
      // la toile J2 se copie à la taille de la toile principale : agrandir avant de capturer
      await evaluer(`(() => { const t2 = document.getElementById('scene2');
        if (t2 && t2.width !== 960) { t2.width = 960; t2.height = 540; } return true; })()`);
      await dormir(1000);
      rapport[nom] = { etat: await etatScene() };
      // passage 1 à force 0,95
      await dormir(1500);
      rapport.images.push(await pageEntiere(nom + '--page-force095-a.png'));
      for (const [sel, tag] of cibles) {
        await evaluer(`__BRUME.getImage(${JSON.stringify(sel)}, ${JSON.stringify(tag + '-on1')}); true`);
        await toile(sel, nom + '--' + tag + '-force095-a.png');
      }
      // passage 2, même force : plancher de bruit d'animation
      await dormir(1500);
      for (const [sel, tag] of cibles) {
        await evaluer(`__BRUME.getImage(${JSON.stringify(sel)}, ${JSON.stringify(tag + '-on2')}); true`);
        await toile(sel, nom + '--' + tag + '-force095-b.png');
      }
      // force 0 : la scène doit redevenir celle du témoin
      await evaluer('__BRUME.force = 0; true');
      await dormir(2500);
      rapport.images.push(await pageEntiere(nom + '--page-force0.png'));
      for (const [sel, tag] of cibles) {
        await evaluer(`__BRUME.getImage(${JSON.stringify(sel)}, ${JSON.stringify(tag + '-off')}); true`);
        await toile(sel, nom + '--' + tag + '-force0.png');
      }
      for (const [sel, tag] of cibles) {
        rapport.variances[nom + '-' + tag] = await evaluer(`__BRUME.variance(${JSON.stringify(sel)})`);
        rapport.diffs[nom + '-' + tag + '-brume'] = await evaluer(`__BRUME.diff(${JSON.stringify(tag + '-on1')}, ${JSON.stringify(tag + '-off')})`);
        rapport.diffs[nom + '-' + tag + '-ambiant'] = await evaluer(`__BRUME.diff(${JSON.stringify(tag + '-on1')}, ${JSON.stringify(tag + '-on2')})`);
        rapport.diffs[nom + '-' + tag + '-brume-bandes'] = await evaluer(`__BRUME.diffBandes(${JSON.stringify(tag + '-on1')}, ${JSON.stringify(tag + '-off')})`);
        rapport.diffs[nom + '-' + tag + '-ambiant-bandes'] = await evaluer(`__BRUME.diffBandes(${JSON.stringify(tag + '-on1')}, ${JSON.stringify(tag + '-on2')})`);
      }
      await evaluer(`__BRUME.force = ${FORCE}; true`);
      rapport.journaux[nom] = await evaluer('__BRUME.journal.slice(-90)');
      rapport[nom].etatApres = await etatScene();
    };

    if (phases.includes('solo')) await phase('solo', {}, [
      ['#glace-g', 'glace-g'], ['#glace-d', 'glace-d']]);
    if (phases.includes('duo')) await phase('duo', { mode: 'duo', vue2: 'cockpit' }, [
      ['#scene2', 'scene2'], ['#glace-g2', 'glace-g2'], ['#glace-d2', 'glace-d2']]);
  } catch (e) {
    console.error('erreur :', String(e && e.stack || e));
    rapport.erreur = String(e && e.message || e);
  } finally {
    try { ws && ws.close(); } catch {}
    try { process.kill(-proc.pid, 'SIGKILL'); } catch {}
    rmSync(profil, { recursive: true, force: true });
    rapport.erreursPage = erreurs.slice(0, 20);
    writeFileSync(path.join(sortie, 'rapport.json'), JSON.stringify(rapport, null, 1) + '\n');
    console.log('rapport :', path.join(sortie, 'rapport.json'));
  }
  process.exit(0);
}

await main();