import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio', 'larche-vinadio-decor', 'decor'])
  require('../src/' + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const sol = B.larcheDecor.terrain(B.larche.creer(210)).sol;

// Même échantillonnage que tools/preparer-pietraporzio.py : le minimum et le maximum
// portent sur sommets, milieux d'arêtes et centroïdes ; la médiane solCm[1] porte sur
// les seuls sommets de l'emprise (centimètres locaux convertis en monde).
function echantillons(f) {
  const out = [];
  for (const [u, v] of f.cm) out.push(sol(f.x + u / 100, f.z + v / 100));
  for (let i = 0; i < f.cm.length; i++) {
    const a = f.cm[i], b = f.cm[(i + 1) % f.cm.length];
    out.push(sol(f.x + (a[0] + b[0]) / 200, f.z + (a[1] + b[1]) / 200));
  }
  for (const [a, b, c] of f.tri)
    out.push(sol(f.x + (f.cm[a][0] + f.cm[b][0] + f.cm[c][0]) / 300,
                 f.z + (f.cm[a][1] + f.cm[b][1] + f.cm[c][1]) / 300));
  return out;
}
function medianeSommets(f) {
  const s = f.cm.map(([u, v]) => sol(f.x + u / 100, f.z + v / 100)).sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
}
const ilots = [...(B.pietraporzioCouronne || []), ...(B.argenteraBdtre || [])];

test('les données des îlots BDTRE existent : couronne de Pietraporzio, Argentera', () => {
  assert.ok(B.pietraporzioCouronne?.length > 0, 'couronne de Pietraporzio absente');
  assert.ok(B.argenteraBdtre?.length > 0, 'bâti d\'Argentera absent');
});

test('ancrage sur le terrain réellement joué : les sols médians des îlots ne dérivent pas', () => {
  // Garde anti-dérive du lot larche-ilotfix : les hauteurs gelées (solCm) des îlots
  // de couronne ont flotté de 166 à 215 m au-dessus du terrain joué après le changement
  // de profil du 28/11 (rapport vinadio-place du 9 décembre, §10). Si le relief joué
  // change de nouveau, relancer tools/preparer-pietraporzio.py --village pietraporzio
  // puis --village argentera, ne pas laisser les bâtis flotter au-dessus de la vallée.
  let ecartMax = 0;
  for (const f of ilots) {
    const e = Math.abs(medianeSommets(f) - f.solCm[1] / 100);
    if (e > ecartMax) ecartMax = e;
  }
  assert(ecartMax < 0.5, `sols médians dérivés du terrain de ${ecartMax.toFixed(2)} m : relancer tools/preparer-pietraporzio.py`);
});

test('pied des îlots enterré, aucune dalle en flottement : critère double des soutènements', () => {
  for (const f of ilots) {
    const pied = f.solCm[0] / 100 - 0.45; // base posée par le rendu (src/pietraporzio.js)
    const e = echantillons(f);
    const bas = Math.min(...e);
    assert(pied <= bas - 0.39,
      `îlot ${f.id.slice(0, 8)} (s ${f.s}) : pied à ${(pied - bas).toFixed(2)} m du sol le plus bas — regénérer les solCm`);
  }
});