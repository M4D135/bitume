// Podium du résultat de course (lot L5 : « podium — vérifier l'existant, compléter si manque »). Le championnat
// comptait déjà les podiums ; l'écran de résultat d'une course donne maintenant le trio des trois premiers dans
// sa sous-titre, sans toucher au tableau détaillé. La vraie fonction de src/jeu.js est extraite et exercée
// dans un contexte minimal, comme resultats-course.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const resultat = jeu.match(/  function montrerResultats\([^)]*\) \{[\s\S]*?\n  \}/)[0];
const chrono = jeu.match(/  function chrono\(t\) \{[\s\S]*?\n  \}/)[0];
const cles = jeu.match(/  const cleCircuit = [^\n]*\n/)[0];

function afficher({ nb = 3, duo = false } = {}) {
  const voitures = [], classement = [];
  for (let k = 0; k < nb; k++) {
    const v = { id: k, joueur: k === 0, position: k + 1, nom: k === 0 ? (duo ? 'Pilote 1' : 'Vous') : 'Pilote ' + (k + 1), numero: k + 1,
      couleur: [.2 * k + .1, .3, .5], tours: 3, fini: true, abandon: false,
      tempsFinal: 100 + k, tempsTours: [100 + k], meilleur: 60 + k };
    voitures.push(v); classement.push(k);
  }
  const course = { c: { ouvert: false }, mode: 'course', termine: true, joueur: voitures[0], voitures, classement,
    toursTotal: 3, difficulte: 1, duo };
  const noeuds = { 'res-sous': {}, 'res-titre': {}, 'res-lignes': {} };
  const contexte = { S: { i: 0, course }, final: true, CATALOGUE: [{ id: 'x', nom: 'Circuit X' }], records: {},
    $: id => noeuds[id],
    document: { querySelector(selecteur) {
      assert.equal(selecteur, '#resultats .tableau-resultats thead tr', 'le tableau conserve son en-tête');
      return {};
    } },
    boutonsResultats() {}, aller() {}, finirClassement() {},
    ecartTexte: e => (e >= 0 ? '+' : '') + e.toFixed(3).replace('.', ',') };
  runInNewContext(cles + chrono + '\n' + resultat + '\nmontrerResultats(S, final);', contexte);
  return [noeuds['res-titre'].textContent, noeuds['res-sous'].textContent, noeuds['res-lignes'].innerHTML];
}

test('trois arrivalées : le sous-titre porte le trio du podium, le tableau garde chaque ligne', () => {
  const [titre, sous, lignes] = afficher({ nb: 3 });
  assert.match(titre, /Victoire/);
  assert.match(sous, /Podium : 1\. Vous · 2\. Pilote 2 · 3\. Pilote 3/);
  assert.match(lignes, /Pilote 2/);
  assert.match(lignes, /Pilote 3/);
  // sans la fonction des couleurs (contexte minimal), la pastille retombe sur la livrée pure
  assert.match(lignes, /background:rgb\(/);
});

test('moins de trois voitures : pas de podium annoncé', () => {
  const [, sous] = afficher({ nb: 2 });
  assert.ok(!sous.includes('Podium'), 'deux voitures, pas de trio');
});

test('écran partagé : le joueur y est nommé comme les autres, le podium reste lu', () => {
  const [, sous] = afficher({ nb: 3, duo: true });
  assert.match(sous, /Podium : 1\. Pilote 1 · 2\. Pilote 2 · 3\. Pilote 3/);
});