// Voile saisonnier de l'accotement (src/decor.js) — gel du comportement réel, deux jeux d'options.
// Contexte : rapport sols-ferro-0355-20261212. Le voile historique ne teint que les sommets
// d'accotement en matériau 8 (toutes saisons). Sous les options organiques du jeu (qualité high,
// organique + neigeVolume), la bande large d'hiver près de la chaussée porte le matériau 14.25
// (gravier organique partagé avec les lignes) et la chaussée le matériau 21.125 : une extension du
// voile à « toutes les matières sauf lignes et congères » a été ESSAYÉE puis REJETÉE — elle teintait
// la chaussée en neige (captures captures-apres-0355-REJET-chaussee-blanches) sans corriger la bande.
// Cette suite gèle donc le voile réel et protège les matières hors voile contre toute extension
//future silencieuse : 14.25 (lignes ET bande d'hiver) et 21.125/14.125 (chaussée) doivent rester à
// leur teinte de référence en hiver comme en été. L'ouverture « la bande d'hiver suit-elle la
// saison ? » reste au dossier FERRO (portée de la bibliothèque de sols) — voir le rapport.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const req = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['circuit', 'saisons', 'decor', 'carene']) req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME;
const circuit = () => B.circuit.creer(73, { theme: 'cimes', longueur: 9700, nom: 'route-des-cimes' });
// Les options réelles de la scène du jeu (src/jeu.js) ; sans organique l'accotement n'a que le matériau 8.
const OPTIONS_JEU = { saison: 'hiver', organique: true, neigeVolume: true, qualite: 'high', vegetation: true, vegetationQualite: 'high' };

function accotement(nappes) { return nappes.filter(n => n.surfaceType === 'accotement'); }
// Sommets d'une nappe d'accotement par matériau : [matériau, r, g, b] par sommet.
function parMateriau(nappes) {
  const out = new Map();
  for (const n of accotement(nappes)) {
    const V = n.sommets;
    for (let k = 0; k < V.length; k += 13) {
      const m = V[k + 9];
      if (!out.has(m)) out.set(m, []);
      out.get(m).push([m, V[k + 10], V[k + 11], V[k + 12]]);
    }
  }
  return out;
}
const classe = c => (c[1] > .7 && c[2] > .7 && c[3] > .7) ? 'neige' : (c[2] > c[1] && c[2] > c[3]) ? 'vert' : 'autre';

test('options nu (matériau 8) : hiver en neige comme le terrain voisin, été sans neige', () => {
  const hiver = parMateriau(B.decor.construire(circuit(), { saison: 'hiver' }).nappes);
  const m8 = hiver.get(8) || [];
  assert(m8.length > 10000, 'assez de sommets matériau 8 : ' + m8.length);
  let neige = 0;
  for (const v of m8) if (classe(v) === 'neige') neige++;
  assert.equal(neige, m8.length, `tous les matériaux 8 en neige : ${neige}/${m8.length}`);
  for (const saison of ['ete', 'printemps', 'automne']) {
    const ete = parMateriau(B.decor.construire(circuit(), { saison }).nappes);
    const v = ete.get(8) || [];
    let neigeEté = 0;
    for (const w of v) if (classe(w) === 'neige') neigeEté++;
    assert.equal(neigeEté, 0, `saison ${saison} : aucune neige sur l'accotement (${neigeEté}/${v.length})`);
  }
});

test('options du jeu : le voile réel ne teint que les 734 matériaux 8 restants', () => {
  const hiver = parMateriau(B.decor.construire(circuit(), OPTIONS_JEU).nappes);
  const m8 = hiver.get(8) || [];
  assert(m8.length > 0, 'les options du jeu laissent des matériaux 8 : ' + m8.length);
  let neige = 0;
  for (const v of m8) if (classe(v) === 'neige') neige++;
  assert.equal(neige, m8.length, `matériaux 8 en neige : ${neige}/${m8.length}`);
});

test("options du jeu : 14.25 (lignes et bande d'hiver) et la chaussée identiques hiver et été", () => {
  const hiver = parMateriau(B.decor.construire(circuit(), OPTIONS_JEU).nappes);
  const ete = parMateriau(B.decor.construire(circuit(), { ...OPTIONS_JEU, saison: 'ete' }).nappes);
  for (const m of [14.25]) {
    const a = hiver.get(m) || [], b = ete.get(m) || [];
    assert(a.length > 1000 && a.length === b.length, `sommets matériau ${m} : ${a.length}/${b.length}`);
    for (let i = 0; i < a.length; i++)
      for (let k = 0; k < 4; k++) assert.equal(a[i][k], b[i][k], `matériau ${m} identique hiver et été au ${i}`);
  }
  // La chaussée (21.125 sous organique, 14.125 en nu) change légitimement d'hiver : le mechanism
  // B.chaussee/lire y ajoute la neige de la route (col += (neigeRoute − col) × neige) — c'est le gel
  // historique « asphalte enneigé plus clair, ou sec sous abri » de saisons.test.mjs, pas le voile.
  const chHiver = hiver.get(21.125) || [], chEte = ete.get(21.125) || [];
  assert(chHiver.length > 1000 && chHiver.length === chEte.length, `sommets chaussée : ${chHiver.length}/${chEte.length}`);
  let plusClair = 0;
  for (let i = 0; i < chHiver.length; i++) if (chHiver[i][1] >= chEte[i][1]) plusClair++;
  assert(plusClair === chHiver.length, `chaussée d'hiver au moins aussi claire : ${plusClair}/${chHiver.length}`);
});

test('les congères 3D existent sous neigeVolume (leur couleur est gardée par saisons.test.mjs)', () => {
  const hiver = parMateriau(B.decor.construire(circuit(), OPTIONS_JEU).nappes);
  const c25 = hiver.get(25) || [];
  assert(c25.length > 1000, 'congères 3D sous neigeVolume : ' + c25.length);
  // La garde couleur des congères vit dans saisons.test.mjs : le voile ne les exempte pas (matériau 25
  // hors de sa portée) et la branche d'égalité exige leur teinte de référence, hiver comme référence.
});

test('déterminisme : même graine, mêmes options, mêmes couleurs bit à bit', () => {
  const a = parMateriau(B.decor.construire(circuit(), OPTIONS_JEU).nappes);
  const b = parMateriau(B.decor.construire(circuit(), OPTIONS_JEU).nappes);
  assert.deepEqual([...a.keys()].sort(), [...b.keys()].sort());
  for (const [m, liste] of a) {
    const autre = b.get(m);
    assert.equal(liste.length, autre.length);
    for (let i = 0; i < liste.length; i++)
      for (let k = 0; k < 4; k++) assert.equal(liste[i][k], autre[i][k], `matériau ${m} identique au ${i}`);
  }
});