// Partage effectif des états identiques : aucun doublon de géométrie à préparer
// pour l'instant où un geste commence depuis la main ouverte.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const registres = new Map(), contexte = vm.createContext({ console,
  window: { FRender: { forme(nom, triangles) {
    assert.ok(!registres.has(nom), 'forme enregistrée une seule fois : ' + nom);
    registres.set(nom, triangles);
  } } }
});
for (const nom of ['carene.js', 'main.js', 'world/ferro-human.js', 'pilote-anatomie.js',
  'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'chaussee.js', 'conduite.js', 'poste/train.js', 'voiture.js']) {
  vm.runInContext(fs.readFileSync(path.join(racine, 'src', nom), 'utf8'), contexte, { filename: nom });
}
const { main: M, voiture: V } = contexte.BITUME;
const modele = V.modele({ couleur: [.8, .12, .1], combinaison: [.9, .85, .7], numero: 27 });

test('les trains et passages de roue livrent chaque maillage définitif exactement une fois', () => {
  // Le registre ci-dessus refuse la deuxième inscription, même si les triangles sont identiques.
  for (const nom of ['basculeurs','triangles','etriers-freins','suspension-arriere','cardans-arriere','freins-arriere']) {
    const f = V.FORMES[nom];
    assert.ok(f.tri.length > 0, nom);
    assert.equal(registres.get(f.nom), f.tri, nom + ' du train détaillé');
  }
  for (const nom of ['caisson-claire','caisson-vive','caisson-bouche','avant-derives','avant-lames','deflecteur']) {
    const f = V.FORMES['robe-' + nom];
    assert.ok(f.tri.length > 0, nom);
    assert.equal(registres.get(f.nom), f.tri, nom + ' après dégagement des roues');
  }
});

test('la F1 dessine le maillage des gants de la 205 avec des sommets partagés immuables', () => {
  let references = 0, uniques = 0;
  const mains = [...registres].filter(([nom]) => nom.startsWith('bitume-main-'));
  assert.equal(mains.length, 98);
  for (const [nom, triangles] of mains) {
    const points = new Set(triangles.flat());
    assert.equal(V.FORMES[nom.slice(7)].tri, triangles, 'même surface dans la F1 et dans le moteur');
    const cote = nom.includes('-g') && /-g(?:$|-)/.test(nom) ? -1 : 1;
    if (nom === 'bitume-main-gant-' + (cote < 0 ? 'g' : 'd')) {
      assert.equal(triangles, M.peauCourse(cote,0).tri, 'la 205 réutilise cet objet de géométrie');
    }
    references += triangles.length * 6; uniques += points.size;
    assert.ok([...points].every(Object.isFrozen), nom + ' : les coordonnées partagées sont immuables');
  }
  assert.ok(uniques < references * .4, 'au moins 60 % de tableaux évités à géométrie identique');
  console.log(JSON.stringify({ partageMains: { references, tableauxUniques: uniques } }));
});

test('le premier état de chaque geste est exactement la prise ouverte partagée', () => {
  const ouvert = M.construire(1).prise;
  for (const geste of ['majeur', 'poing', 'salut'])
    assert.deepEqual(M.construire(1, { geste, progression: 0 }).prise, ouvert,
      'le partage est licite seulement si les vrais triangles sont identiques : ' + geste);
  for (const main of modele.objetsRendu.habitacle.mains) {
    const doigts = main.pieces[0], prise = doigts.prises.at(-1);
    assert.equal(doigts.prises.length, 13, 'treize états d’ouverture conservés');
    for (const etats of doigts.gestes.slice(1)) {
      assert.equal(etats.length, 13, 'treize états de geste conservés');
      assert.deepEqual(etats[0], prise, 'mêmes forme, centre et taille pour la transition');
      assert.ok(etats.slice(1).every(f => f.nom !== prise.nom), 'les autres états restent distincts');
    }
  }
});

test('chaque géométrie utilisée est préparée une seule fois par packer, sans créer de forme', () => {
  const avant = registres.size, sortie = [], attendues = new Set();
  for (const main of modele.objetsRendu.habitacle.mains) {
    const doigts = main.pieces[0];
    for (const f of [...doigts.prises, ...doigts.gestes.slice(1).flat()]) attendues.add(f.nom);
  }
  const nombre = V.preparerExpressions(sortie, [1, 2, 3]);
  assert.equal(nombre, sortie.length);
  assert.equal(nombre, attendues.size * 2, 'exactement une préparation par forme et packer');
  assert.equal(new Set(sortie.map(o => o.shape + '/' + o.overlay)).size, sortie.length, 'aucun doublon');
  assert.deepEqual(new Set(sortie.map(o => o.shape)), attendues, 'toutes les formes réellement sélectionnables');
  for (const f of attendues) {
    assert.ok(registres.has(f), 'géométrie enregistrée avant la chauffe : ' + f);
    for (const overlay of [false, true]) assert.ok(sortie.some(o => o.shape === f && o.overlay === overlay));
  }
  assert.equal(registres.size, avant, 'aucune forme enregistrée pendant le préchauffage');
});
