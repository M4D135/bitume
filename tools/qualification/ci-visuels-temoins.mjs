#!/usr/bin/env node
// Rejoue chaque contrôle avec les outils de son propre commit, sans modifier le rendu.
// Un échec identique prouve sa préexistence ; il ne rend pas vert le contrôle d'origine.
import {createHash} from 'node:crypto';
import {spawn, execFileSync} from 'node:child_process';
import {createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync} from 'node:fs';
import {finished} from 'node:stream/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const MATRICE = JSON.parse(readFileSync(new URL('./ci-visuels-matrice.json', import.meta.url), 'utf8'));
const LIMITE = 'Banc de diagnostic : les contrôles originaux restent rouges. Une reproduction ne qualifie ni les pixels ni les performances.';
const sha256 = contenu => createHash('sha256').update(contenu).digest('hex');
const ecrireJSON = (fichier, valeur) => writeFileSync(fichier, JSON.stringify(valeur, null, 2) + '\n');
const premiereLigne = valeur => typeof valeur === 'string' ? valeur.split(/\r?\n/, 1)[0].trim() : null;
const git = (dossier, ...args) => execFileSync('git', args, {cwd: dossier, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024}).trim();

export function optionsTemoins(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 2) {
    const cle = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !['cas', 'temoin', 'candidat', 'sortie', 'chrome'].includes(cle)
      || o[cle] !== undefined || !argv[i + 1] || argv[i + 1].startsWith('--')) throw Error('Option inconnue, doublée ou incomplète : ' + argv[i]);
    o[cle] = argv[i + 1];
  }
  for (const cle of ['cas', 'temoin', 'candidat', 'sortie', 'chrome']) if (!o[cle]) throw Error('Option requise : --' + cle);
  if (!MATRICE.cas.some(c => c.id === o.cas)) throw Error('Contrôle inconnu : ' + o.cas);
  for (const cle of ['temoin', 'candidat', 'sortie', 'chrome']) o[cle] = path.resolve(o[cle]);
  if (o.temoin === o.candidat) throw Error('Deux copies distinctes du dépôt sont nécessaires');
  return o;
}

function cheminInterieur(racine, relatif) {
  if (typeof relatif !== 'string' || !relatif || path.isAbsolute(relatif) || relatif.includes('\\')) throw Error('Chemin de rapport invalide');
  const morceaux = relatif.split('/');
  if (morceaux.some(s => s === '..' || s === '.' || !s)) throw Error('Chemin de rapport hors du dossier');
  const fichier = path.resolve(racine, relatif);
  if (!fichier.startsWith(path.resolve(racine) + path.sep)) throw Error('Chemin de rapport hors du dossier');
  return fichier;
}

function fichiersSous(dossier) {
  if (!existsSync(dossier)) return [];
  const fichiers = [];
  for (const entree of readdirSync(dossier, {withFileTypes: true})) {
    if (entree.isSymbolicLink()) throw Error('Lien symbolique inattendu dans les preuves : ' + entree.name);
    const fichier = path.join(dossier, entree.name);
    if (entree.isDirectory()) fichiers.push(...fichiersSous(fichier));
    else if (entree.isFile()) fichiers.push(fichier);
  }
  return fichiers.sort();
}

// Les tuples conservent aussi les passages sans fatal ; une campagne interrompue
// à une scène différente ne peut donc pas servir de preuve par simple égalité de message.
export function lireRapports(sortie) {
  const resultat = {valide: false, erreursLecture: [], passages: [], echecs: null, nonExecutes: [], fichiers: []};
  try {
    const fichiers = fichiersSous(sortie);
    resultat.fichiers = fichiers.filter(f => /(?:\.png|rapport\.json)$/i.test(f)).map(f => {
      const octets = readFileSync(f);
      return {chemin: path.relative(sortie, f).split(path.sep).join('/'), octets: octets.length, sha256: sha256(octets)};
    });
    const racine = JSON.parse(readFileSync(path.join(sortie, 'rapport.json'), 'utf8'));
    if (!racine || !Array.isArray(racine.passages) || !racine.passages.length || !Number.isInteger(racine.echecs) || racine.echecs < 0)
      throw Error('Rapport de campagne absent, incomplet ou mal formé');
    resultat.echecs = racine.echecs;
    if (racine.nonExecutes !== undefined && !Array.isArray(racine.nonExecutes)) throw Error('Liste des scènes non exécutées mal formée');
    resultat.nonExecutes = racine.nonExecutes || [];
    const rapportsAttendus = new Set(['rapport.json']);
    for (const p of racine.passages) {
      if (!p || typeof p.scenario !== 'string' || !p.scenario || !Array.isArray(p.erreurs)) throw Error('Passage de campagne mal formé');
      const dossier = cheminInterieur(sortie, p.dossier);
      const rapport = p.dossier + '/rapport.json';
      if (rapportsAttendus.has(rapport)) throw Error('Passage dupliqué : ' + p.dossier);
      rapportsAttendus.add(rapport);
      const r = JSON.parse(readFileSync(path.join(dossier, 'rapport.json'), 'utf8'));
      if (r?.format !== 'bitume-controle-visuel' || !Array.isArray(r.images) || !Array.isArray(r.erreurs)
        || (r.fatal !== undefined && r.fatal !== null && typeof r.fatal !== 'string')) throw Error('Rapport de scène mal formé : ' + rapport);
      for (const im of r.images) {
        const fichier = cheminInterieur(dossier, im.fichier);
        if (!statSync(fichier).isFile() || !statSync(fichier).size) throw Error('Image de scène absente ou vide : ' + im.fichier);
      }
      resultat.passages.push({dossier: p.dossier, scenario: p.scenario, variante: p.variante || null,
        fatal: premiereLigne(r.fatal), images: r.images.length, erreurs: p.erreurs,
        erreursPage: r.erreurs, parametres: r.parametres || null,
        gpuPerdu: r.images.length ? r.images.some(im => im.observation?.gpuPerdu === true) : null});
    }
    const rapportsTrouves = resultat.fichiers.filter(f => f.chemin.endsWith('rapport.json')).map(f => f.chemin);
    if (rapportsTrouves.length !== rapportsAttendus.size || rapportsTrouves.some(f => !rapportsAttendus.has(f)))
      throw Error('Rapports de scènes non recensés dans la campagne');
    resultat.valide = true;
  } catch (e) {
    resultat.erreursLecture.push(e.message);
  }
  return resultat;
}

function campagneReussie(execution, cas) {
  const r = execution.rapports;
  if (execution.code !== 0 || execution.signal || execution.delaiDepasse || execution.erreurExecution || !r?.valide
    || r.echecs !== 0 || r.nonExecutes.length || r.passages.length !== cas.nombrePassagesAttendu
    || r.passages.some(p => p.fatal || p.erreurs.length || p.erreursPage.length || p.gpuPerdu || !p.images)) return false;
  if (cas.scenariosApresAttendus) {
    const executes = r.passages.filter(p => p.variante !== 'avant').map(p => p.scenario).sort();
    if (JSON.stringify(executes) !== JSON.stringify([...cas.scenariosApresAttendus].sort())) return false;
  }
  return true;
}

export function comparerReproductions(temoin, candidat, cas) {
  const verdict = (etat, motif, code = 1) => ({etat, motif, code, controleOriginalToujoursRouge: true, limite: LIMITE});
  if (campagneReussie(candidat, cas)) return verdict('candidat_reussi', 'La campagne complète du candidat réussit lors de ce replay.', 0);
  for (const [nom, e] of [['témoin', temoin], ['candidat', candidat]]) {
    if (e.delaiDepasse || e.signal || e.erreurExecution || !Number.isInteger(e.code) || !e.rapports?.valide)
      return verdict('inconclusif', 'Exécution ' + nom + ' incomplète : délai, signal, erreur de lancement ou rapport invalide.');
  }
  const tuples = e => e.rapports.passages.map(p => [p.dossier, p.scenario, p.variante, p.fatal]);
  const a = tuples(temoin), b = tuples(candidat);
  const couverture = ts => ts.map(t => t.slice(0, 3));
  if (JSON.stringify(couverture(a)) !== JSON.stringify(couverture(b)))
    return verdict('inconclusif', 'Les deux versions n’ont pas exécuté les mêmes scènes ; les messages communs ne suffisent pas.');
  if (temoin.code !== candidat.code || JSON.stringify(a) !== JSON.stringify(b))
    return verdict('divergent', 'Codes de sortie ou erreurs fatales différents à scènes identiques.');
  if (candidat.code === 0) return verdict('inconclusif', 'Le code zéro ne correspond pas à une campagne complète sans erreur.');
  const connues = new Set(cas.signaturesFatalesOriginales);
  const courants = a.filter(t => t[2] !== 'avant');
  if (!courants.length || !courants.some(t => connues.has(t[3])))
    return verdict('inconclusif', 'Aucun fatal original de la version courante n’est reproduit ; le témoin historique 0.2.62 ne suffit pas.');
  if (courants.some(t => t[3] && !connues.has(t[3])))
    return verdict('divergent', 'Un fatal courant diffère des erreurs du contrôle original.');
  if (cas.passagesOriginaux && courants.some(t => !cas.passagesOriginaux.some(p =>
    p.dossier === t[0] && p.scenario === t[1] && p.variante === t[2] && p.fatal === t[3])))
    return verdict('divergent', 'Un passage courant ne reproduit pas son erreur fatale d’origine.');
  const ecartsObserves = [];
  for (let i = 0; i < a.length; i++) {
    const x = temoin.rapports.passages[i], y = candidat.rapports.passages[i];
    if (JSON.stringify(x.erreursPage) !== JSON.stringify(y.erreursPage))
      return verdict('divergent', 'Erreurs de page différentes : ' + x.dossier);
    // Les chemins de sortie/provenance diffèrent nécessairement entre les copies.
    const conditions = p => Object.fromEntries(Object.entries(p || {}).filter(([k]) => !['url', 'sortie', 'reference', 'chrome'].includes(k)));
    if (JSON.stringify(conditions(x.parametres)) !== JSON.stringify(conditions(y.parametres)))
      return verdict('inconclusif', 'Paramètres de capture différents : ' + x.dossier);
    if (x.images !== y.images || x.gpuPerdu !== y.gpuPerdu || JSON.stringify(x.erreurs) !== JSON.stringify(y.erreurs))
      ecartsObserves.push({dossier: x.dossier, temoin: {images: x.images, gpuPerdu: x.gpuPerdu, controlesSecondaires: x.erreurs},
        candidat: {images: y.images, gpuPerdu: y.gpuPerdu, controlesSecondaires: y.erreurs}});
  }
  if (JSON.stringify(temoin.rapports.nonExecutes) !== JSON.stringify(candidat.rapports.nonExecutes))
    return verdict('inconclusif', 'Listes des scènes non exécutées différentes.');
  return {...verdict('echec_identique_prouve', 'Même code non nul, mêmes scènes et mêmes erreurs fatales originales courantes reproduites sur main.', 0),
    ecartsObserves, porteePreuve: 'Préexistence des erreurs fatales du contrôle rouge ; les nombres de PNG et contrôles secondaires sont consignés sans être déclarés égaux.'};
}

export async function executerCommande(executable, argv, {cwd, env, delaiMs, sortie}) {
  mkdirSync(sortie, {recursive: true});
  const stdout = createWriteStream(path.join(sortie, 'stdout.log'));
  const stderr = createWriteStream(path.join(sortie, 'stderr.log'));
  const debut = Date.now(), groupe = process.platform !== 'win32';
  let delaiDepasse = false, erreurExecution = null, tuerForce;
  const enfant = spawn(executable, argv, {cwd, env, detached: groupe, stdio: ['ignore', 'pipe', 'pipe'], shell: false});
  enfant.stdout.pipe(stdout); enfant.stderr.pipe(stderr);
  const tuer = signal => {
    try { if (groupe && enfant.pid) process.kill(-enfant.pid, signal); else enfant.kill(signal); }
    catch (e) { if (e.code !== 'ESRCH') erreurExecution ||= e.message; }
  };
  const arret = setTimeout(() => {
    delaiDepasse = true; tuer('SIGTERM');
    tuerForce = setTimeout(() => tuer('SIGKILL'), 5000);
  }, delaiMs);
  const terminaison = await new Promise(resolve => {
    enfant.on('error', e => { erreurExecution = e.message; });
    enfant.on('close', (code, signal) => resolve({code, signal}));
  });
  clearTimeout(arret); clearTimeout(tuerForce);
  await Promise.all([finished(stdout), finished(stderr)]);
  return {...terminaison, delaiDepasse, erreurExecution, dureeMs: Date.now() - debut,
    stdout: 'stdout.log', stderr: 'stderr.log'};
}

function provenance(dossier, attendu, cas) {
  const commit = git(dossier, 'rev-parse', 'HEAD');
  if (commit !== attendu) throw Error('Commit inattendu : ' + commit + ', demandé : ' + attendu);
  if (git(dossier, 'diff', '--name-only', 'HEAD', '--', 'src/', 'tools/', 'construire.py', 'FERRO.lock.json'))
    throw Error('Sources ou outils modifiés dans la copie figée');
  const fichiers = git(dossier, 'ls-files', '-z', '--', 'tools/').split('\0').filter(Boolean).sort();
  const outils = fichiers.map(fichier => ({fichier, sha256: sha256(readFileSync(path.join(dossier, fichier)))}));
  const html = readFileSync(path.join(dossier, 'dist/bitume.html'));
  const r = {commit, arbre: git(dossier, 'rev-parse', 'HEAD^{tree}'), sources: git(dossier, 'rev-parse', 'HEAD:src'),
    html: {fichier: 'dist/bitume.html', octets: html.length, sha256: sha256(html)}, outils,
    sha256Outils: sha256(JSON.stringify(outils)), statutSuivi: git(dossier, 'status', '--porcelain', '--untracked-files=no')};
  if (cas.referenceAncienne) {
    const fichier = cas.referenceAncienne.destination, contenu = readFileSync(path.join(dossier, fichier));
    const origine = execFileSync('git', ['show', cas.referenceAncienne.commit + ':' + cas.referenceAncienne.fichier], {cwd: dossier, maxBuffer: 64 * 1024 * 1024});
    if (sha256(contenu) !== sha256(origine)) throw Error('Le témoin 0.2.62 ne correspond pas à son commit');
    r.referenceAncienne = {...cas.referenceAncienne, sha256: sha256(contenu)};
  }
  return r;
}

async function executerVersion(nom, dossier, attendu, cas, o, environnement) {
  const sortie = path.join(o.sortie, nom), captures = path.join(sortie, 'captures');
  mkdirSync(sortie, {recursive: true});
  const resultat = {nom, attendu, dossier, code: null, signal: null, delaiDepasse: false, erreurExecution: null};
  try {
    resultat.provenance = provenance(dossier, attendu, cas);
    const remplacements = {'{page}': pathToFileURL(path.join(dossier, 'dist/bitume.html')).href,
      '{sortie}': captures, '{chrome}': o.chrome,
      '{reference0262}': pathToFileURL(path.join(dossier, 'qualification/reference-0262.html')).href};
    const argv = cas.argv.slice(1).map(a => remplacements[a] || a);
    resultat.commande = {executable: process.execPath, argv, cwd: dossier, delaiMs: cas.delaiCommandeSecondes * 1000};
    resultat.environnement = {...environnement, variables: {...environnement.variables, GITHUB_WORKSPACE: dossier}};
    ecrireJSON(path.join(sortie, 'execution.json'), resultat);
    Object.assign(resultat, await executerCommande(process.execPath, argv, {cwd: dossier,
      env: {...process.env, ...cas.variablesOriginales, GITHUB_WORKSPACE: dossier}, delaiMs: cas.delaiCommandeSecondes * 1000, sortie}));
    resultat.rapports = lireRapports(captures);
    const apres = provenance(dossier, attendu, cas);
    resultat.provenanceApres = {html: apres.html, sha256Outils: apres.sha256Outils};
    if (apres.html.sha256 !== resultat.provenance.html.sha256 || apres.sha256Outils !== resultat.provenance.sha256Outils)
      resultat.erreurExecution = 'HTML ou outils modifiés pendant le contrôle';
  } catch (e) {
    resultat.erreurExecution = e.stack || e.message;
    resultat.rapports ||= lireRapports(captures);
  }
  ecrireJSON(path.join(sortie, 'execution.json'), resultat);
  return resultat;
}

export async function campagneTemoins(o) {
  const cas = MATRICE.cas.find(c => c.id === o.cas);
  if (!cas) throw Error('Contrôle inconnu : ' + o.cas);
  if (existsSync(o.sortie) && readdirSync(o.sortie).length) throw Error('Le dossier de preuves doit être neuf ou vide');
  mkdirSync(o.sortie, {recursive: true});
  const environnement = {node: process.version, executableNode: process.execPath, systeme: process.platform, architecture: process.arch,
    chrome: {chemin: o.chrome, reel: realpathSync(o.chrome), version: execFileSync(o.chrome, ['--version'], {encoding: 'utf8'}).trim()},
    variables: Object.fromEntries(['DISPLAY', 'WAYLAND_DISPLAY', 'PILOTE_WEBGPU', 'VK_DRIVER_FILES', 'VK_ICD_FILENAMES', 'LIBGL_ALWAYS_SOFTWARE', 'NODE_OPTIONS']
      .map(k => [k, process.env[k] ?? null])), variablesOriginales: cas.variablesOriginales};
  const resultat = {format: 'bitume-ci-visuels-temoins-v1', date: new Date().toISOString(), cas: cas.id,
    original: {job: cas.jobOriginal, url: cas.urlJobOriginal, signatures: cas.signaturesFatalesOriginales}, environnement,
    limite: LIMITE, empreinteBanc: {script: sha256(readFileSync(fileURLToPath(import.meta.url))),
      matrice: sha256(readFileSync(new URL('./ci-visuels-matrice.json', import.meta.url)))}};
  ecrireJSON(path.join(o.sortie, 'rapport.json'), resultat);
  resultat.temoin = await executerVersion('temoin', o.temoin, MATRICE.temoin, cas, o, environnement);
  ecrireJSON(path.join(o.sortie, 'rapport.json'), resultat);
  resultat.candidat = await executerVersion('candidat', o.candidat, MATRICE.candidat, cas, o, environnement);
  resultat.comparaison = comparerReproductions(resultat.temoin, resultat.candidat, cas);
  ecrireJSON(path.join(o.sortie, 'rapport.json'), resultat);
  return resultat;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const o = optionsTemoins(process.argv.slice(2)), r = await campagneTemoins(o);
    console.log(JSON.stringify({cas: r.cas, comparaison: r.comparaison, rapport: path.join(o.sortie, 'rapport.json')}, null, 2));
    process.exitCode = r.comparaison.code;
  } catch (e) {
    console.error(e.stack || e.message);
    process.exitCode = 1;
  }
}
