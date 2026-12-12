// Hiver : la teinte des nappes d'accotement suit la saison comme le terrain voisin (diagnostic de Claude
// du 12/12/2026, rapport sols-ferro-0354-20261211, corrigé le 12/12) : le voile saisonnier de src/decor.js
// (B.saisons.teinte, famille « sol ») teint déjà les sommets d'accotement en matériau 8 en neige ; cette
// suite GELVE ce comportement pour qu'un futur refactor ne le casse plus, et vérifie que les autres
// saisons laissent l'accotement à sa teinte de référence. Le voile ne touche que l'accotement en matériau 8
// et le terrain : lignes (14.25/14.125), congères 3D (25) et chaussée gardent leur teinte de référence.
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

// Sommets d'accotement en matériau 8 : (couleur, normale y) par sommet.
function mat8(nappes) {
  const out = [];
  for (const n of nappes) {
    if (n.surfaceType !== 'accotement') continue;
    const V = n.sommets;
    for (let k = 0; k < V.length; k += 13)
      if (V[k + 9] === 8) out.push([V[k + 10], V[k + 11], V[k + 12], V[k + 4]]);
  }
  return out;
}
const classe = c => (c[0] > .7 && c[1] > .7 && c[2] > .7) ? 'neige' : (c[1] > c[0] && c[1] > c[2]) ? 'vert' : 'autre';

test('hiver : l\'accotement en matériau 8 prend la neige comme le terrain voisin', () => {
  const d = B.decor.construire(circuit(), { saison: 'hiver' });
  const verts = mat8(d.nappes);
  assert(verts.length > 1000, 'assez de sommets d\'accotement en matériau 8 : ' + verts.length);
  let neige = 0;
  for (const v of verts) if (classe(v) === 'neige') neige++;
  // Le voile saisonnier teint à 93-97 % la neige : aucun sommet mat 8 ne doit rester à sa teinte verte.
  assert.equal(neige, verts.length,
    `tous les sommets mat 8 en neige : ${neige}/${verts.length} — ${verts.filter(v => classe(v) !== 'neige').length} restés verts`);
});

test('autres saisons : l\'accotement garde sa teinte de référence (vert dominante)', () => {
  for (const saison of [null, 'ete', 'printemps', 'automne']) {
    const d = B.decor.construire(circuit(), saison ? { saison } : {});
    const verts = mat8(d.nappes);
    let vert = 0;
    for (const v of verts) if (classe(v) === 'vert') vert++;
    assert.equal(vert, verts.length,
      `saison ${saison ?? 'sans'} : accotement vert de référence (${vert}/${verts.length})`);
  }
});

test('le voile saisonnier ne teint pas les lignes sombres de l\'accotement', () => {
  const d = B.decor.construire(circuit(), { saison: 'hiver' });
  let sombres = 0, sombresNeige = 0;
  for (const n of d.nappes) {
    if (n.surfaceType !== 'accotement') continue;
    const V = n.sommets;
    for (let k = 0; k < V.length; k += 13) {
      if (V[k + 9] !== 14.125) continue;
      sombres++;
      if (V[k + 10] > .7 && V[k + 11] > .7 && V[k + 12] > .7) sombresNeige++;
    }
  }
  assert(sombres > 1000, 'assez de sommets de lignes sombres : ' + sombres);
  assert.equal(sombresNeige, 0, 'aucune ligne sombre (14.125) ne doit devenir neige : ' + sombresNeige + '/' + sombres);
});

test('déterminisme : même graine, même saison, mêmes couleurs bit à bit', () => {
  const a = mat8(B.decor.construire(circuit(), { saison: 'hiver' }).nappes);
  const b = mat8(B.decor.construire(circuit(), { saison: 'hiver' }).nappes);
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++)
    for (let k = 0; k < 4; k++) assert.equal(a[i][k], b[i][k], `sommets identiques au ${i}`);
});