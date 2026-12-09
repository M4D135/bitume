// Défis (lot L8 du 9 décembre 2026) : l'épreuve de la semaine (graine tirée du numéro ISO, jamais
// Math.random), le classement local borné par semaine et par circuit, les échelles de carrière et la
// fiche du pilote — lecture seule des records (src/records.js n'est ni écrit ni changé par ce lot).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('defis.js');
const D = globalThis.BITUME.defis;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); }
  catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

function stockFaux(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    map
  };
}

const CATALOGUE = [
  { id: 'forets-du-pacifique', nom: 'Circuit des Longues Ombres' },
  { id: 'marseille', nom: 'Promenade de la Corniche' },
  { id: 'larche', nom: 'Descente des Freins Chauds' }
];

verifier('la semaine ISO est celle du calendrier (comparée au calcul Python du dépôt)', () => {
  assert.deepEqual(D.semaineISO(new Date(2026, 11, 9)), { annee: 2026, semaine: 50 });
  assert.deepEqual(D.semaineISO(new Date(2026, 0, 1)), { annee: 2026, semaine: 1 });
  assert.deepEqual(D.semaineISO(new Date(2024, 11, 30)), { annee: 2025, semaine: 1 });
  assert.deepEqual(D.semaineISO(new Date(2020, 11, 28)), { annee: 2020, semaine: 53 });
  assert.equal(D.cle(new Date(2026, 11, 9)), '2026-W50');
  assert.equal(D.cle(new Date(2027, 0, 1)), '2026-W53');
});

verifier('la graine de la semaine vient du numéro ISO, jamais de Math.random', () => {
  const source = readFileSync(path.join(ici, '..', 'src', 'defis.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.ok(!/Math\s*\.\s*random/.test(source), 'aucun appel Math.random dans defis.js');
  const g1 = D.graine(new Date(2026, 11, 9)), g2 = D.graine(new Date(2026, 11, 13));   // même semaine ISO
  assert.equal(g1, g2, "tout jour d'une même semaine ISO donne la même graine");
  assert.notEqual(g1, D.graine(new Date(2026, 11, 16)), 'la semaine suivante a une autre graine');
  assert.ok(Number.isInteger(g1) && g1 >= 0 && g1 <= 0xFFFFFFFF);
});

verifier('le mulberry32 est celui de la simulation : même graine, même suite', () => {
  const a = D.mulberry32(12345), b = D.mulberry32(12345);
  for (let i = 0; i < 50; i++) assert.equal(a(), b());
  const c = D.mulberry32(54321);
  assert.notEqual(D.mulberry32(12345)(), c());
});

verifier('tirer : même semaine, même épreuve ; conditions dans les valeurs connues du jeu', () => {
  const date = new Date(2026, 11, 9);
  const un = D.tirer(CATALOGUE, date), deux = D.tirer(CATALOGUE, new Date(2026, 11, 10));
  assert.deepEqual(un, deux, 'la même semaine ISO tire la même épreuve');
  assert.ok(CATALOGUE.some(c => c.id === un.circuitId));
  assert.ok(Number.isInteger(un.index) && un.index >= 0 && un.index < CATALOGUE.length);
  assert.ok(un.tours >= 3 && un.tours <= 7 && Number.isInteger(un.tours));
  assert.ok([0, 1, 2].includes(un.difficulte));
  assert.ok(['printemps', 'ete', 'automne', 'hiver'].includes(un.conditions.saison));
  assert.ok(['jour', 'crepuscule', 'nuit'].includes(un.conditions.moment));
  assert.ok(['soleil', 'pluie', 'variable'].includes(un.conditions.meteo));
  assert.ok(['fine', 'moderee', 'forte'].includes(un.conditions.forcePluie));
  assert.equal(D.tirer([], date), null, "catalogue vide : pas d'épreuve, pas de blocage");
  assert.equal(D.tirer(null, date), null);
});

verifier('des semaines différentes mènent à des épreuves différentes (au fil des semaines)', () => {
  const vue = new Set();
  for (let s = 0; s < 30; s++) {
    const date = new Date(2026, 0, 1 + s * 7);
    vue.add(D.tirer(CATALOGUE, date).circuitId);
  }
  assert.ok(vue.size >= 2, 'trente semaines ne tournent pas jamais sur le même circuit');
});

verifier("le classement est borné : dix séances par semaine et par circuit, les mieux classées d'abord", () => {
  let tableau = D.lireTableau(stockFaux());
  const date = new Date(2026, 11, 9);
  for (let i = 1; i <= 25; i++) D.noterSeance(tableau, date, 'marseille', { ms: (30000 - i * 100), rang: i });
  const liste = D.seances(tableau, '2026-W50', 'marseille');
  assert.equal(liste.length, 10, 'dix séances gardées, pas une de plus');
  assert.equal(liste[0].ms, 27500, 'la plus rapide en tête');
  for (let i = 1; i < liste.length; i++) assert.ok(liste[i - 1].ms <= liste[i].ms, 'tri par temps croissant');
  assert.ok(!D.seances(tableau, '2026-W50', 'inconnu').length);
});

verifier('quatre semaines de classement sont gardées, les plus vieilles taillées', () => {
  let tableau = D.lireTableau(stockFaux());
  for (let s = 1; s <= 8; s++) D.noterSeance(tableau, new Date(2026, 0, 1 + s * 7), 'larche', { ms: 60000 + s });
  const cles = Object.keys(tableau.semaines).sort();
  assert.equal(cles.length, 4, 'stockage borné à quatre semaines');
  assert.deepEqual(cles, cles.slice(-4), 'ce sont les quatre dernières semaines');
});

verifier('le stockage corrompu ou absent donne une table neuve, jamais une exception', () => {
  assert.deepEqual(Object.keys(D.lireTableau(stockFaux({ 'bitume.defis.v1': '{pas du json' })).semaines), []);
  assert.deepEqual(Object.keys(D.lireTableau(stockFaux({ 'bitume.defis.v1': '{"semaines":{"2026-W99":{"circuits":{"a":"pas une liste"}}}}' })).semaines), []);
  const rejete = stockFaux({ setItem: null });
  assert.equal(D.sauverTableau({ setItem() { throw new Error('quota'); } }, { a: 1 }), false, 'quota : silencieux');
  assert.equal(D.sauverTableau(null, null), false);
});

verifier('une table relue conserve les bonnes séances et rejette le reste', () => {
  const brut = { version: 1, semaines: { '2026-W50': { circuits: { marseille: [
    { ms: 90000, rang: 3, date: '2026-12-09', pilote: 'David' },
    { ms: -5, rang: 0 }, { ms: 'pas un nombre' }, null ] } } } };
  const t = D.normaliser(brut);
  assert.equal(t.semaines['2026-W50'].circuits.marseille.length, 1);
  assert.equal(t.semaines['2026-W50'].circuits.marseille[0].ms, 90000);
});

verifier('les échelles de carrière se dérivent des résultats : courses, podiums, victoires, records', () => {
  assert.equal(D.niveau(null, 0).nom, 'Novice');
  assert.equal(D.score({ courses: 10, podiums: 2, victoires: 1 }, 3), 10 + 4 + 4 + 3);
  const c = { courses: 5, podiums: 1, victoires: 1 };
  D.noterCarriere({ carriere: c }, { courses: 1, victoires: 1, podiums: 1 });
  assert.deepEqual([c.courses, c.victoires, c.podiums], [6, 2, 2]);
  D.noterCarriere({ carriere: c }, { courses: -3 });
  assert.equal(c.courses, 6, 'un delta négatif ne retrograde jamais');
  const riche = { courses: 40, victoires: 8, podiums: 10 };
  assert.equal(D.niveau(riche, 5).nom, 'Légende');
  assert.ok(D.NIVEAUX[0].nom === 'Novice' && D.NIVEAUX.at(-1).nom === 'Légende');
});

verifier('la fiche du pilote lit les records sans les changer (aucune écriture)', () => {
  const records = {
    'bitume:marseille:normal:course:auto:p63': { meilleurTourMs: 95000, meilleureCourseMs: 300000 },
    'bitume:marseille:normal:chrono:auto:p63': { meilleurTourMs: 94000, meilleureCourseMs: null },
    'bitume:larche:normal:course:auto:p63': { meilleurTourMs: 120000, meilleureCourseMs: null },
    'bitume:forets-du-pacifique:normal:course:auto:p63': { meilleurTourMs: null, meilleureCourseMs: null }
  };
  const avant = JSON.stringify(records);
  const tableau = { carriere: { courses: 12, victoires: 3, podiums: 5 } };
  const f = D.fiche(CATALOGUE, tableau, records, 184000);
  assert.equal(JSON.stringify(records), avant, 'les records sont lus, jamais modifiés');
  assert.equal(f.courses, 12);
  assert.equal(f.victoires, 3);
  assert.equal(f.podiums, 5);
  assert.equal(f.records, 2, 'deux circuits avec un meilleur tour');
  assert.equal(f.meilleurs.find(m => m.circuitId === 'marseille').tourMs, 94000, 'le meilleur des sens et modes');
  assert.equal(f.routeSansFinKm, 184);
  assert.ok(f.niveau.nom !== 'Novice');
});

verifier('les hooooks de src/jeu.js existent : épreuve notée aux résultats, panel injecté, outils exposés', () => {
  const jeu = readFileSync(path.join(ici, '..', 'src', 'jeu.js'), 'utf8');
  assert.match(jeu, /function noterDefis/, "les résultats d'une séance se notent aux Défis");
  assert.match(jeu, /B\.defis\.noterSeance/, 'la séance de la semaine entre au classement borné');
  assert.match(jeu, /B\.defis\.noterCarriere/, 'la carrière se nourrit des résultats existants');
  assert.match(jeu, /function creerReglagesDefis/, 'le panel Défis est injecté par jeu.js, pas par index.html');
  assert.match(jeu, /defis\.tirer\(CATALOGUE/, "l'épreuve de la semaine vient du catalogue et de la date locale");
  assert.match(jeu, /get defis\(\)/, "BITUME_JEU.defis expose l'épreuve et la carrière pour les essais");
  assert.ok(!/Math\.random/.test(jeu.slice(jeu.indexOf('function noterDefis'), jeu.indexOf('function noterDefis') + 4000)),
    'le chemin des Défis ne tire jamais au Math.random');
});

console.log('\ndefis : ' + nbOk + '/12 vert');