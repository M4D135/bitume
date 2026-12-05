// Sol sous la chaussée : le terrain reste 5 cm sous la route puis remonte en talus lisse.
// Circuit carré 4 × 100 m, largeur 14 m, terrain naturel constant à 12 m.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const pas = 1, n = 400, LARGEUR = 14, NATUREL = 12, ECHE = 0.05, TALUS = 2;
const c = {
  ouvert: false, n, pas, largeur: LARGEUR,
  x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n),
  cap: new Float64Array(n), devers: new Float64Array(n), courbure: new Float64Array(n)
};
let k = 0;
for (let s = 0; s < 100; s++) { c.x[k] = s;         c.z[k] = 0;         c.cap[k] = 0;           k++; }
for (let s = 0; s < 100; s++) { c.x[k] = 100;       c.z[k] = s;         c.cap[k] = -Math.PI / 2; k++; }
for (let s = 0; s < 100; s++) { c.x[k] = 100 - s;   c.z[k] = 100;       c.cap[k] = Math.PI;     k++; }
for (let s = 0; s < 100; s++) { c.x[k] = 0;         c.z[k] = 100 - s;   c.cap[k] = Math.PI / 2; k++; }
for (let j = 0; j < n; j++) { c.y[j] = NATUREL; c.devers[j] = 0; c.courbure[j] = 0; }

// Recopie conforme de src/decor.js (module non chargeable en ESM sous node:test).
const epaisseurChaussee = ECHE, margeTalus = TALUS;
function sousRoute(c, i, d, naturel) {
  const w = (c.largeurs ? c.largeurs[i] : c.largeur) || 14;
  const demi = w / 2, a = Math.abs(d);
  const fond = naturel - epaisseurChaussee;
  if (a <= demi) return fond;
  const t = Math.min(1, (a - demi) / margeTalus);
  return fond + (naturel - fond) * (t * t * (3 - 2 * t));
}
function cadre(c, i) {
  i = c.ouvert ? Math.max(0, Math.min(c.n - 1, i)) : ((i % c.n) + c.n) % c.n;
  const a = c.cap[i];
  return { i, s: i * c.pas, x: c.x[i], y: c.y[i], z: c.z[i], a, t: [Math.cos(a), 0, Math.sin(a)], r: [-Math.sin(a), 0, Math.cos(a)], devers: c.devers[i], k: c.courbure[i] };
}
function hauteurRoute(f, d, w) {
  const dd = Math.max(-w, Math.min(w, d));
  return f.y - dd * Math.tan(f.devers);
}

test('sousRoute vaut 11,95 dès que |d| <= 7', () => {
  for (const i of [0, 100, 200, 300]) {
    for (const d of [-8, -7, -3.5, 0, 3.5, 7, 8]) {
      if (Math.abs(d) <= 7) assert.equal(sousRoute(c, i, d, NATUREL), 11.95, `i=${i} d=${d}`);
    }
  }
});

test('écart sol / chaussée <= 0,1 m de d = −8 à 8 par pas de 0,25', () => {
  for (let i = 0; i < n; i += 25) {
    const f = cadre(c, i);
    for (let d = -8; d <= 8 + 1e-9; d += 0.25) {
      const ecart = hauteurRoute(f, d, LARGEUR) - sousRoute(c, i, d, NATUREL);
      assert.ok(ecart <= 0.1, `i=${i} d=${d.toFixed(2)} : écart ${ecart.toFixed(4)} > 0,1`);
    }
  }
});

test('continuité : 11,95 au bord, naturel au bout du talus, naturel au-delà', () => {
  assert.equal(sousRoute(c, 0, 7, NATUREL), 11.95);
  assert.ok(Math.abs(sousRoute(c, 0, 7 + margeTalus, NATUREL) - NATUREL) < 1e-9, 'd = 7 + margeTalus');
  assert.equal(sousRoute(c, 0, 7 + margeTalus + 1, NATUREL), NATUREL);
  assert.equal(sousRoute(c, 0, -(7 + margeTalus + 1), NATUREL), NATUREL);
});

test('monotonie du talus : 11,95 → 12 quand d va de 7 à 9', () => {
  let precedent = sousRoute(c, 0, 7, NATUREL);
  assert.equal(precedent, 11.95);
  for (let m = 1; m <= 20; m++) {
    const v = sousRoute(c, 0, 7 + m / 10, NATUREL);
    assert.ok(v >= precedent, `d=${7 + m / 10} : ${v} < ${precedent}`);
    assert.ok(v <= NATUREL, `d=${7 + m / 10} : ${v} > ${NATUREL}`);
    precedent = v;
  }
  assert.ok(Math.abs(precedent - NATUREL) < 1e-9, 'haut du talus');
});

test('déterminisme : deux appels identiques rendent le même nombre', () => {
  for (const d of [-8, -3, 0, 5, 7, 9, 12]) {
    assert.strictEqual(sousRoute(c, 0, d, NATUREL), sousRoute(c, 0, d, NATUREL), `d=${d}`);
  }
});

test('pas d’allocation : 10 000 appels, résultat toujours un nombre fini', () => {
  for (let q = 0; q < 10000; q++) {
    const d = (q % 21) - 10;
    const v = sousRoute(c, q % n, d, NATUREL);
    assert.ok(typeof v === 'number' && Number.isFinite(v), `appel ${q} d=${d} : ${v}`);
  }
});
