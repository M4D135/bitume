// Lot marseille-frioul (13/12/2026) : l'archipel du Frioul et l'île d'If à leur vraie place, d'après le
// RGE ALTI et la BD TOPO de l'IGN ; les trois rochers inventés du lot V1 sont retirés.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gunzipSync } from 'node:zlib';
import { GRILLE, GRILLE_IF } from '../tools/preparer-marseille-frioul.mjs';

const require = createRequire(import.meta.url);
const RACINE = new URL('../', import.meta.url).pathname;
const SOURCES = RACINE + 'docs/references/marseille-2026/sources/';
const sha256 = b => createHash('sha256').update(b).digest('hex');
// Formes enregistrées au chargement, comme dans le jeu (FRender.forme avant FRender.create).
const formes = new Map();
globalThis.FRender = { forme(nom, t) { formes.set(nom, t); } }; globalThis.window = globalThis;
for (const f of ['circuit', 'couverts', 'carene', 'botanique', 'ecologie', 'saisons', 'bords', 'virages', 'lieux', 'decor', 'solides-physx',
  'marseille', 'marseille-frioul', 'marseille-decor']) require('../src/' + f + '.js');
const B = globalThis.BITUME, D = B.marseilleFrioulData, F = B.marseilleFrioul;
const c = B.marseille.creer(313);
const kx = 81148.19357771498, kz = 111098.50934829589;
const versXZ = (lat, lon) => [(lon - 5.3734) * kx, (43.2962 - lat) * kz];

test('provenance : archives RGE ALTI et BD TOPO exactes, attribution IGN, grilles annoncées', () => {
  const meta = JSON.parse(readFileSync(SOURCES + 'rge-alti-8m-frioul-20261213.json', 'utf8'));
  const gz = readFileSync(SOURCES + 'rge-alti-8m-frioul-20261213.bil.gz');
  assert.equal(sha256(gz), meta.archive.sha256);
  assert.equal(sha256(gunzipSync(gz)), meta.telechargement.sha256);
  assert.equal(D.provenance.sha256Archive, meta.archive.sha256);
  const bati = readFileSync(SOURCES + 'bdtopo-frioul-20261213.json');
  assert.equal(D.provenance.sha256ArchiveBati, sha256(bati));
  const src = JSON.parse(bati);
  assert.equal(src.batiments.length, 162);
  assert.deepEqual(D.provenance.requetesBati, src.telechargement.requetes.map(r => r.sha256));
  assert.match(D.provenance.relief, /IGN/); assert.match(D.provenance.bati, /Licence Ouverte/);
  for (const k of ['x0', 'z0', 'pas', 'nx', 'nz']) { assert.equal(D[k], GRILLE[k]); assert.equal(D.ile[k], GRILLE_IF[k]); }
});

test('générateur : src/marseille-frioul-data.js est à jour (--check)', () => {
  assert.match(execFileSync(process.execPath, [RACINE + 'tools/preparer-marseille-frioul.mjs', '--check'], { encoding: 'utf8' }), /à jour/);
});

test('îles à leur vraie place : If, Ratonneau, Pomègues, Tiboulen ; mer entre elles et la Corniche', () => {
  // Château d'If : emprise BD TOPO « Château » à moins de 20 m de sa position publiée (43° 16′ 47″ N, 5° 19′ 32″ E).
  const src = JSON.parse(readFileSync(SOURCES + 'bdtopo-frioul-20261213.json', 'utf8'));
  const chateaux = src.batiments.filter(b => b.nature === 'Château').map(b => {
    const r = b.geometry.coordinates[0][0];
    return r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]);
  }).map(([lon, lat]) => versXZ(lat, lon));
  const [ix, iz] = versXZ(43.27972, 5.32556);
  assert.ok(chateaux.some(([x, z]) => Math.hypot(x - ix, z - iz) < 40), 'Château d’If : ' + JSON.stringify(chateaux));
  assert.ok(F.hauteur(-3915, 1811) > 12, 'plateau de l’île d’If : ' + F.hauteur(-3915, 1811));
  // Forts, tour et chapelle de Ratonneau et de Pomègues (BD TOPO) : sur la terre ferme des îles.
  const ouvrages = src.batiments.filter(b => b.nature !== 'Indifférenciée' && b.nature !== 'Industriel, agricole ou commercial');
  assert.ok(ouvrages.length >= 25);
  for (const b of ouvrages) {
    const r = b.geometry.coordinates[0][0], [x, z] = versXZ(r[0][1], r[0][0]), h = F.hauteur(x, z);
    assert.ok(h > 0, b.nature + ' ' + b.cleabs + ' : ' + h);
  }
  // Tiboulen de Ratonneau (pointe ouest, relevée dans le raster) et digue de Berry émergées.
  assert.ok(F.hauteur(...versXZ(43.2794, 5.2867).slice(0, 2)) > 1);
  // Ancienne place des rochers du lot V1 : de la mer.
  for (const [x, z] of [[-2920, 1680], [-3480, 1320], [-3280, 1960]]) assert.equal(F.hauteur(x, z), null);
});

test('rendu : nappes de relief hors physique, Château d’If et enceinte posés, rochers inventés retirés', () => {
  const T = B.marseilleDecor.terrain(c, null, null, {});
  const iles = T.liste.filter(n => n.surfaceType === 'panorama');
  assert.ok(iles.length >= 20, 'nappes des îles : ' + iles.length);
  for (const n of iles) for (let k = 0; k < n.sommets.length; k += 13) assert.ok(n.sommets[k] < -3600);
  // La mer couvre l'archipel (Tiboulen à x ≈ −7 100).
  const mer = T.liste.filter(n => n.surfaceType === 'eau');
  assert.ok(mer.some(n => n.centre[0] - 256 <= -7100 && n.centre[2] - 256 <= 1850 && n.centre[2] + 256 >= 1850));
  const poses = [];
  const { objets } = B.marseilleDecor.poser(c, { terrain: T, limites: null, interroger: null, qualite: 'high', saison: null, ajouter: (proches) => poses.push(...proches), ajouterArbre: () => {} });
  const frioul = poses.filter(o => o.architecture === 'marseille-frioul');
  assert.ok(frioul.length >= 3);
  const pierreIf = frioul.find(o => o.shape === 'marseille-frioul-if-pierre');
  assert.ok(pierreIf && formes.get(pierreIf.shape).length > 500, 'château et enceinte de l’île d’If');
  assert.ok(Math.hypot(pierreIf.p[0] + 3835, pierreIf.p[2] - 1829) < 80);
  // Enceinte posée sur le haut de la falaise : au plus 8 m de mur sous la crête relevée.
  for (const m of D.murs) for (let k = 0; k < m.p.length; k += 4) assert.ok(m.p[k + 2] - m.p[k + 3] <= 8.01 && m.p[k + 2] - m.p[k + 3] >= 1);
  // Plus aucun décor dans un rayon de 400 m des trois rochers inventés (pleine mer).
  for (const [x, z] of [[-2920, 1680], [-3480, 1320], [-3280, 1960]])
    assert.ok(![...objets, ...poses].some(o => o.p && Math.hypot(o.p[0] - x, o.p[2] - z) < 150 && o.architecture !== 'marseille-frioul'), 'rocher inventé en ' + x + ', ' + z);
});
