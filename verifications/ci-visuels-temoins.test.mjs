import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {MATRICE, comparerReproductions, executerCommande, lireRapports, optionsTemoins} from '../tools/qualification/ci-visuels-temoins.mjs';

const GPU = 'Error: La séquence a quitté la course : erreur/course';
const ANCRE = 'Error: Error: Ancre de circuit absente : panorama';
const cas = {signaturesFatalesOriginales: [GPU, ANCRE], nombrePassagesAttendu: 2, scenariosApresAttendus: ['route', 'trace'],
  passagesOriginaux: [{dossier: 'apres/route', scenario: 'route', variante: 'apres', fatal: GPU},
    {dossier: 'apres/trace', scenario: 'trace', variante: 'apres', fatal: ANCRE}]};
const temporaire = t => {
  const d = mkdtempSync(path.join(tmpdir(), 'bitume-temoins-'));
  t.after(() => rmSync(d, {recursive: true, force: true}));
  return d;
};
function preuves(dossier, scenes = [['route', GPU], ['trace', ANCRE]], images = 1) {
  const passages = [];
  for (const [scenario, fatal] of scenes) {
    const relatif = 'apres/' + scenario, d = path.join(dossier, relatif);
    mkdirSync(d, {recursive: true});
    const fichiers = Array.from({length: images}, (_, i) => ({fichier: i + '.png'}));
    for (const f of fichiers) writeFileSync(path.join(d, f.fichier), 'preuve conservée');
    writeFileSync(path.join(d, 'rapport.json'), JSON.stringify({format: 'bitume-controle-visuel', images: fichiers, erreurs: [], fatal}));
    passages.push({dossier: relatif, scenario, variante: 'apres', erreurs: fatal ? [fatal, 'Nombre de captures incomplet'] : []});
  }
  writeFileSync(path.join(dossier, 'rapport.json'), JSON.stringify({passages, echecs: scenes.filter(s => s[1]).length}));
  return {code: scenes.some(s => s[1]) ? 1 : 0, signal: null, delaiDepasse: false, erreurExecution: null, rapports: lireRapports(dossier)};
}
const clone = x => structuredClone(x);

test('la matrice conserve les 35 groupes et les commandes des six workflows', () => {
  assert.equal(MATRICE.cas.length, 35);
  assert.equal(new Set(MATRICE.cas.map(c => c.id)).size, 35);
  assert.deepEqual(Object.fromEntries(['couverts', 'demo', 'eau-cameras', 'meteo', 'pierres', 'saisons']
    .map(f => [f, MATRICE.cas.filter(c => c.famille === f).length])),
  {couverts: 6, demo: 12, 'eau-cameras': 3, meteo: 7, pierres: 3, saisons: 4});
  for (const c of MATRICE.cas) {
    assert.equal(c.argv[0], 'node');
    assert.ok(c.argv.includes('{page}') && c.argv.includes('{sortie}') && c.argv.includes('{chrome}'));
    assert.ok(c.signaturesFatalesOriginales.length);
    assert.equal(c.codeSortieOriginal, 1);
    assert.ok(c.nombrePassagesAttendu > 0);
    assert.equal(c.delaiCommandeSecondes, c.famille === 'pierres' ? 1500 : 2100);
    assert.equal(c.argv.includes('--avant'), c.famille === 'meteo');
    assert.equal(c.argv.includes('--angle'), false, 'aucune injection de pilote');
    assert.equal(JSON.stringify(c).includes('/workspace/scratch/'), false);
  }
});

test('les options refusent une référence absente, répétée ou identique', () => {
  const argv = ['--cas', MATRICE.cas[0].id, '--temoin', '/t', '--candidat', '/c', '--sortie', '/s', '--chrome', '/chrome'];
  assert.equal(optionsTemoins(argv).cas, MATRICE.cas[0].id);
  assert.throws(() => optionsTemoins(argv.slice(0, -2)), /requise/);
  assert.throws(() => optionsTemoins([...argv, '--cas', MATRICE.cas[0].id]), /doublée/);
  assert.throws(() => optionsTemoins(argv.map(a => a === '/c' ? '/t' : a)), /distinctes/);
});

test('mêmes scènes et mêmes fatals prouvent le même échec sans imposer le nombre de PNG', t => {
  const a = preuves(temporaire(t), undefined, 1), b = preuves(temporaire(t), undefined, 0);
  assert.equal(a.rapports.valide, true); assert.equal(b.rapports.valide, true);
  const r = comparerReproductions(a, b, cas);
  assert.equal(r.etat, 'echec_identique_prouve'); assert.equal(r.code, 0);
  assert.equal(r.controleOriginalToujoursRouge, true);
});

test('un même écran rouge avec une erreur différente est divergent', t => {
  const a = preuves(temporaire(t)), b = clone(a);
  b.rapports.passages[0].fatal = 'Error: Le navigateur ne répond pas';
  assert.equal(comparerReproductions(a, b, cas).etat, 'divergent');
  b.rapports.passages[0].fatal = GPU; b.code = 2;
  assert.equal(comparerReproductions(a, b, cas).etat, 'divergent');
});

test('route seule face à route et trace reste inconclusif', t => {
  const a = preuves(temporaire(t)), b = preuves(temporaire(t), [['route', GPU]]);
  assert.equal(comparerReproductions(a, b, cas).etat, 'inconclusif');
});

test('un délai dépassé, un signal ou un lancement impossible ne prouvent rien', t => {
  const a = preuves(temporaire(t));
  for (const supplement of [{delaiDepasse: true}, {signal: 'SIGTERM'}, {erreurExecution: 'ENOENT'}, {code: null}]) {
    const r = comparerReproductions(a, {...clone(a), ...supplement}, cas);
    assert.equal(r.etat, 'inconclusif'); assert.equal(r.code, 1);
  }
});

test('une nouvelle erreur identique ne vaut pas reproduction du contrôle original', t => {
  const a = preuves(temporaire(t), [['route', 'Error: Erreur nouvelle'], ['trace', null]]);
  assert.equal(comparerReproductions(a, clone(a), cas).etat, 'inconclusif');
});

test('le seul ancien témoin 0.2.62 ne prouve pas l’échec du main courant', t => {
  const a = preuves(temporaire(t), [['route', 'Error: Error: FERRO WebGPU requis']]);
  a.rapports.passages[0].variante = 'avant';
  a.rapports.passages[0].dossier = 'avant/route';
  const c = {...cas, signaturesFatalesOriginales: [...cas.signaturesFatalesOriginales, 'Error: Error: FERRO WebGPU requis']};
  assert.equal(comparerReproductions(a, clone(a), c).etat, 'inconclusif');
  const b = preuves(temporaire(t)); b.rapports.passages[0].fatal = 'Error: Nouveau défaut';
  b.rapports.passages.unshift(a.rapports.passages[0]);
  assert.equal(comparerReproductions(b, clone(b), c).etat, 'divergent');
});

test('un fatal connu doit correspondre à sa scène d’origine', t => {
  const a = preuves(temporaire(t), [['route', ANCRE], ['trace', GPU]]);
  assert.equal(comparerReproductions(a, clone(a), cas).etat, 'divergent');
});

test('une nouvelle erreur de page ou des conditions différentes sont refusées', t => {
  const a = preuves(temporaire(t)), b = clone(a);
  b.rapports.passages[0].erreursPage.push('GPUValidationError: shader invalide');
  assert.equal(comparerReproductions(a, b, cas).etat, 'divergent');
  b.rapports.passages[0].erreursPage = [];
  b.rapports.passages[0].parametres = {qualite: 'low'};
  assert.equal(comparerReproductions(a, b, cas).etat, 'inconclusif');
});

test('les différences de contrôles secondaires sont exposées sans être déclarées égales', t => {
  const a = preuves(temporaire(t)), b = clone(a);
  b.rapports.passages[0].erreurs.push('Échec WebGPU'); b.rapports.passages[0].gpuPerdu = true;
  const r = comparerReproductions(a, b, cas);
  assert.equal(r.etat, 'echec_identique_prouve');
  assert.equal(r.ecartsObserves.length, 1);
  assert.match(r.porteePreuve, /sans être déclarés égaux/);
});

test('seule une campagne complète sans erreur est annoncée réussie', t => {
  const a = preuves(temporaire(t)), b = preuves(temporaire(t), [['route', null], ['trace', null]]);
  assert.equal(comparerReproductions(a, b, cas).etat, 'candidat_reussi');
  assert.equal(comparerReproductions(a, b, cas).code, 0);
  b.rapports.passages[0].gpuPerdu = true;
  assert.notEqual(comparerReproductions(a, b, cas).etat, 'candidat_reussi');
  b.rapports.passages[0].gpuPerdu = false;
  b.rapports.passages.pop();
  assert.equal(comparerReproductions(a, b, cas).etat, 'inconclusif');
});

test('un rapport absent ou JSON mal formé empêche la preuve', t => {
  const absent = temporaire(t), malforme = temporaire(t), a = preuves(temporaire(t));
  writeFileSync(path.join(malforme, 'rapport.json'), '{incorrect');
  for (const d of [absent, malforme]) {
    const r = lireRapports(d);
    assert.equal(r.valide, false);
    assert.equal(comparerReproductions(a, {...clone(a), rapports: r}, cas).etat, 'inconclusif');
  }
});

test('une image manquante ou un rapport de scène non recensé invalide le constat', t => {
  const d = temporaire(t); preuves(d);
  rmSync(path.join(d, 'apres/route/0.png'));
  assert.equal(lireRapports(d).valide, false);
  writeFileSync(path.join(d, 'apres/route/0.png'), 'preuve');
  mkdirSync(path.join(d, 'supplement'));
  writeFileSync(path.join(d, 'supplement/rapport.json'), '{}');
  assert.equal(lireRapports(d).valide, false);
});

test('un rapport ne peut pas chercher des preuves hors de son dossier', t => {
  const d = temporaire(t); preuves(d);
  const f = path.join(d, 'rapport.json'), r = JSON.parse(readFileSync(f, 'utf8'));
  r.passages[0].dossier = '../hors-dossier'; writeFileSync(f, JSON.stringify(r));
  assert.equal(lireRapports(d).valide, false);
});

test('le processus conserve intégralement stdout, stderr et son code non nul', async t => {
  const d = temporaire(t);
  const r = await executerCommande(process.execPath, ['-e', 'process.stdout.write("sortie\\n");process.stderr.write("erreur\\n");process.exitCode=7'],
    {cwd: d, env: process.env, delaiMs: 5000, sortie: d});
  assert.equal(r.code, 7); assert.equal(r.delaiDepasse, false);
  assert.equal(readFileSync(path.join(d, 'stdout.log'), 'utf8'), 'sortie\n');
  assert.equal(readFileSync(path.join(d, 'stderr.log'), 'utf8'), 'erreur\n');
});

test('le délai interrompt un processus bloqué et reste un échec explicite', async t => {
  const d = temporaire(t);
  const r = await executerCommande(process.execPath, ['-e', 'setInterval(()=>{},1000)'],
    {cwd: d, env: process.env, delaiMs: 150, sortie: d});
  assert.equal(r.delaiDepasse, true); assert.notEqual(r.code, 0);
});
