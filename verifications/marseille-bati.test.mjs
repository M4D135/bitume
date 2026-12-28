// Lot marseille-bati : le vrai bâti BD TOPO le long du circuit de Marseille. Contrôles de données
// et de provenance, de fraîcheur du générateur, de dégagement de la route recalculé, d'ancrage sur
// le terrain réellement joué, de maillages, de qualité basse, d'absence de solide et de déterminisme.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const RACINE = new URL('../', import.meta.url).pathname;
const R = RACINE + 'src/';

// Le module enregistre ses formes au chargement : le tampon FRender précède le require.
const formes = new Map();
globalThis.FRender = { forme(nom, triangles) { formes.set(nom, triangles); } };
for (const f of ['circuit', 'marseille', 'marseille-decor', 'marseille-bati-data', 'marseille-bati']) require(R + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const D = B.marseilleBatiData;
const c = B.marseille.creer(313);
const sol = B.marseilleDecor.terrain(c).sol;
const poly = f => { const p = []; for (let i = 0; i < f.cm.length; i += 2) p.push([(f.x + f.cm[i]) / 100, (f.z + f.cm[i + 1]) / 100]); return p; };
// Le Vallon des Auffes n'est plus réservé (lot marseille-relief) : ses vrais cabanons BD TOPO remplacent ceux faits main.
const RESERVES = [[-898, 567, 62], [-1222, 226, 64], [115, 3948, 45]];

function distanceAxe(x, z) {
  let m = Infinity;
  for (let i = 0; i + 1 < c.n; i++) {
    const ax = c.x[i], az = c.z[i];
    if (Math.abs(ax - x) > 60 || Math.abs(az - z) > 60) continue;
    const dx = c.x[i + 1] - ax, dz = c.z[i + 1] - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return m;
}

test('données et provenance : source BD TOPO archivée, empreinte exacte, comptes cohérents', () => {
  assert.ok(D && Array.isArray(D.batiments) && D.batiments.length > 2500, 'bâti chargé');
  const P = D.provenance;
  assert.match(P.source, /BD TOPO.*IGN.*Licence Ouverte 2\.0/);
  assert.equal(P.sha256, createHash('sha256').update(readFileSync(RACINE + P.fichier)).digest('hex'));
  assert.equal(P.comptes.gardes, D.batiments.length);
  assert.equal(P.comptes.gardes + Object.values(P.comptes.rejets).reduce((a, b) => a + b, 0), P.comptes.lus);
  assert.equal(P.sommets, D.batiments.reduce((a, f) => a + f.cm.length / 2, 0));
  for (const f of D.batiments) {
    assert.ok(f.cm.length >= 6 && f.cm.length % 2 === 0 && f.h >= 300 && f.h <= 6000, 'bâtiment ' + f.ref);
    assert.ok(f.solCm[0] <= f.solCm[1] && f.solCm[1] <= f.solCm[2] && f.solCm[1] >= 10, 'sol ' + f.ref);
    assert.ok(['t', 'p'].includes(f.toit) && f.teinte >= 0 && f.teinte < 5 && f.volet >= 0 && f.volet < 3);
    assert.ok(f.rue.every(i => Number.isInteger(i) && i >= 0 && i < f.cm.length / 2));
  }
});

test('générateur : src/marseille-bati-data.js est à jour (--check)', () => {
  execFileSync('node', [RACINE + 'tools/preparer-marseille-bati.mjs', '--check'], { stdio: 'pipe' });
});

test('route dégagée : chaque empreinte à 9,5 m ou plus de l’axe joué, hors des monuments faits main', () => {
  for (const f of D.batiments) {
    const p = poly(f);
    let m = Infinity;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5));
      for (let k = 0; k <= n; k++) m = Math.min(m, distanceAxe(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n));
    }
    assert.ok(m >= 9.5 - 1e-6, `bâtiment ${f.ref} à ${m.toFixed(2)} m de l’axe`);
    for (const [x, z, r] of RESERVES) assert.ok(p.every(q => Math.hypot(q[0] - x, q[1] - z) > r), `bâtiment ${f.ref} dans un monument`);
  }
});

test('ancrage : solCm suit le terrain joué actuel (±1 cm) sur 60 bâtiments', () => {
  const pas = Math.floor(D.batiments.length / 60);
  for (let k = 0; k < 60; k++) {
    const f = D.batiments[k * pas], p = poly(f);
    const ech = p.map(q => Math.round(sol(q[0], q[1]) * 100));
    assert.ok(Math.min(...ech) >= f.solCm[0] - 1 && Math.max(...ech) <= f.solCm[2] + 1, `bâtiment ${f.ref} : sol déplacé`);
  }
});

test('maillages : formes saines dans le cube unité, budget de triangles tenu', () => {
  let total = 0;
  for (const [nom, tris] of formes) {
    if (!nom.startsWith('marseille-bati-')) continue;
    for (const t of tris) {
      for (let i = 0; i < 3; i++) for (const v of t[i]) assert.ok(Number.isFinite(v) && Math.abs(v) <= .5 + 1e-9, nom);
      assert.ok(Math.abs(Math.hypot(...t[3]) - 1) < 1e-6, nom + ' : normale');
    }
    total += tris.length;
  }
  assert.ok(total > 50000 && total < 900000, 'triangles : ' + total);
  assert.equal(total, Object.values(B.marseilleBati.stats.triangles).reduce((a, b) => a + b, 0));
});

test('pose : qualité basse sans fenêtres, aucun solide, rien hors Marseille', () => {
  const haut = B.marseilleBati.poser(c, { qualite: 'high' }), bas = B.marseilleBati.poser(c, { qualite: 'low' });
  const detail = /^(baies|volets-|bandeaux|vitrines)/;
  assert.ok(haut.some(o => detail.test(o.partie)));
  assert.ok(!bas.some(o => detail.test(o.partie)));
  assert.equal(haut.filter(o => !detail.test(o.partie)).length, bas.length);
  for (const o of haut) {
    assert.ok(formes.has(o.shape) && o.architecture === 'marseille-bati');
    assert.ok(!('solide' in o) && !o.physique && !o.collision);
  }
  assert.equal(B.marseilleBati.poser({ id: 'larche' }, { qualite: 'high' }), null);
  // le décor de Marseille remplace ses façades génériques par le bâti relevé
  const decor = B.marseilleDecor.poser(c, { terrain: B.marseilleDecor.terrain(c), qualite: 'high' });
  assert.equal(decor.objets.filter(o => o.architecture === 'marseille-bati').length, haut.length);
});

test('au loin, une façade double face par bâtiment et aucun détail de rue', () => {
  let triangles = 0;
  B.marseilleBati.poser({ id: 'marseille' }, {qualite:'high', ajouter([pres], loin) {
    if (!pres.partie.startsWith('facades-')) return assert.equal(loin.length, 0);
    assert.equal(loin.length, 1);
    assert.notEqual(pres.shape, loin[0].shape);
    assert.deepEqual(pres.color, loin[0].color);
    triangles += formes.get(loin[0].shape).length;
  }});
  assert.equal(triangles, 4 * D.batiments.length);
});

test('déterminisme : deux chargements donnent les mêmes formes', () => {
  const empreinte = () => {
    const h = createHash('sha256');
    for (const [nom, tris] of [...formes].filter(([n]) => n.startsWith('marseille-bati-')).sort()) h.update(nom + JSON.stringify(tris));
    return h.digest('hex');
  };
  const premier = empreinte();
  formes.clear();
  delete require.cache[require.resolve(R + 'marseille-bati.js')];
  globalThis.FRender = { forme(nom, triangles) { formes.set(nom, triangles); } };
  require(R + 'marseille-bati.js');
  delete globalThis.FRender;
  assert.equal(empreinte(), premier);
});
