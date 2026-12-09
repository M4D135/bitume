// Niveaux de réalisme (lot L11 du 9 décembre 2026) : arcade, sport, simulation. Préréglages des aides
// EXISTANTES par les chemins de réglage EXISTANTS : les valeurs préréglées sont celles mêmes des radios
// « Aide au volant » de la page (Aucune, Légère, Forte), et src/conduite.js n'a rien à voir : aucun
// modèle de conduite n'est changé.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('niveaux-realisme.js');
const B = globalThis.BITUME;
const NR = B.niveauxRealisme;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); }
  catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

verifier('trois niveaux, normalisés comme les autres réglages', () => {
  assert.deepEqual(Array.from(NR.NIVEAUX), ['arcade', 'sport', 'simulation']);
  assert.equal(NR.normaliser('arcade'), 'arcade');
  assert.equal(NR.normaliser('sport'), 'sport');
  assert.equal(NR.normaliser('simulation'), 'simulation');
  assert.equal(NR.normaliser('personnalisé'), null, 'une valeur inconnue revient à null');
  assert.equal(NR.normaliser(undefined), null);
  assert.equal(NR.preset('inconnu'), null);
});

verifier('les préréglages sont les valeurs existantes de l’aide au volant (radios de la page)', () => {
  const page = readFileSync(path.join(ici, '..', 'src', 'index.html'), 'utf8');
  const bloc = page.match(/<legend>Aide au volant<\/legend>([\s\S]*?)<\/fieldset>/);
  assert.ok(bloc, 'le réglage existant « Aide au volant » est dans la page');
  const valeurs = [...bloc[1].matchAll(/name="aide" value="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(valeurs.sort(), ['0', '0.35', '0.7'], 'trois niveaux existants : Aucune, Légère, Forte');
  for (const [nom, preset] of Object.entries(NR.PRESETS)) {
    assert.ok(valeurs.includes(String(preset.aide)), 'le préréglage ' + nom + ' existe dans la page : ' + preset.aide);
  }
  assert.equal(NR.PRESETS.arcade.aide, 0.7, 'arcade : aide Forte');
  assert.equal(NR.PRESETS.sport.aide, 0.35, 'sport : aide Légère, la valeur par défaut');
  assert.equal(NR.PRESETS.simulation.aide, 0, 'simulation : aucune aide, donc pas d’antiblocage');
});

verifier('appliquer n’écrit que le chemin de réglage existant : reglages.aide, rien d’autre', () => {
  const reglages = { aide: 0.35, boite: 'auto', difficulte: 1, tours: 3, qualite: 'auto', niveauRealisme: null };
  const avant = JSON.stringify(reglages);
  const appliques = NR.appliquer(reglages, 'simulation');
  assert.deepEqual(appliques, { aide: 0 }, 'ce qui a été appliqué est rendu');
  const apres = JSON.parse(avant);
  apres.aide = 0;
  assert.deepEqual(JSON.parse(JSON.stringify(reglages)), apres, 'seule l’aide a bougé, aucun autre réglage');
  assert.equal(reglages.aide, 0);
  assert.equal(NR.appliquer(reglages, 'inconnu'), null, 'un niveau inconnu n’écrit rien');
  assert.equal(NR.appliquer(null, 'sport'), null, 'pas de réglages, pas d’écriture');
});

verifier('estAPres : le niveau personnalisé détecte un réglage manuel écarté', () => {
  assert.ok(NR.estAPres({ aide: 0.7 }, 'arcade'));
  assert.ok(NR.estAPres({ aide: 0.35 }, 'sport'));
  assert.ok(NR.estAPres({ aide: 0 }, 'simulation'));
  assert.ok(!NR.estAPres({ aide: 0.5 }, 'sport'), '0,5 n’est aucune valeur préréglée');
  assert.ok(!NR.estAPres({ aide: 0 }, 'arcade'));
  assert.ok(NR.estAPres({ aide: 0.9 }, null), 'pas de niveau : jamais écarté');
});

verifier('les niveaux ne changent aucun modèle de conduite : src/conduite.js n’est pas écrit par ce lot', () => {
  const conduite = readFileSync(path.join(ici, '..', 'src', 'conduite.js'), 'utf8');
  assert.ok(!/niveauRealisme|niveaux-realisme/.test(conduite), 'conduite.js ignore les niveaux de réalisme');
  assert.ok(!/realisme/i.test(conduite), 'aucune notion de réalisme dans le modèle de conduite');
});

verifier('les hooooks de src/jeu.js existent : choix mémorisé, préréglage appliqué, personalized', () => {
  const jeu = readFileSync(path.join(ici, '..', 'src', 'jeu.js'), 'utf8');
  assert.match(jeu, /niveauRealisme: null/, 'le niveau est un réglage par défaut, comme les autres');
  assert.match(jeu, /niveauRealisme: \[null, 'arcade', 'sport', 'simulation'\]/, 'le niveau est normalisé aux valeurs connues');
  assert.match(jeu, /function creerReglagesRealisme/, 'le choix vit dans les réglages (injectés par jeu.js)');
  assert.match(jeu, /reglages\.niveauRealisme = B\.niveauxRealisme\.normaliser\(t\.value\)/, 'le choix est mémorisé');
  assert.match(jeu, /B\.niveauxRealisme\.appliquer\(reglages, reglages\.niveauRealisme\)/, 'le préréglage passe par le chemin existant');
  assert.match(jeu, /B\.niveauxRealisme\.estAPres\(reglages, reglages\.niveauRealisme\)/, 'un réglage manuel d’aide personnalise le niveau');
  assert.ok(!/name="niveauRealisme"/.test(readFileSync(path.join(ici, '..', 'src', 'index.html'), 'utf8')),
    'src/index.html reste hors de ce lot : le champ est injecté par jeu.js');
});

console.log('---');
console.log(nbOk + ' tests passes');
process.exit(0);