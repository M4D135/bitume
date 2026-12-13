// Vérification du lot « bande grise de Marseille » (9 décembre 2026) : le diagnostic
// numérique du rapport docs/reprise/rapports/marseille-grise-20261209/RAPPORT.md est
// tenu ici. La « bande grise » de s ≈ 860 (côté terre, vue intérieure face au fort
// Saint-Nicolas) est causée par les boîtes du fort lui-même (matière 23, faces à
// l'ombre du côté terre), pas par une limite d'activation des tuiles de terrain :
// ce test fixe le corridor du regard (tuiles activées en continu, aucun vide) et
// l'état des objets du fort, pour qu'un lot moteur ultérieur puisse revérifier.
// Aucun solide PhysX ; aucune mesure de performance.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '..');
const require = createRequire(import.meta.url);

for (const f of [
  'circuit', 'marseille', 'marseille-decor', 'carene', 'botanique', 'ecologie',
  'saisons', 'vegetation', 'bords', 'decor', 'lieux', 'batiments', 'destinations'
]) require(path.join(racine, 'src', f + '.js'));

const B = globalThis.BITUME;
const TILE = 192, SEA_TILE = 512;
const c = B.marseille.creer(313);
assert.deepEqual(B.marseille.valider(c), []);
const terrain = B.marseilleDecor.terrain(c, { matieres: false }, null, null, null, true);
const tuiles = new Map(), nappesMer = new Map();
for (const nap of terrain.liste) {
  if (nap.surfaceType === 'terrain') tuiles.set(nap.centre[0] - TILE / 2 + ',' + (nap.centre[2] - TILE / 2), nap);
  else if (nap.surfaceType === 'eau') nappesMer.set(nap.centre[0] - SEA_TILE / 2 + ',' + (nap.centre[2] - SEA_TILE / 2), nap);
}
assert.ok(tuiles.size > 200, 'la grille de tuiles de Marseille reste activée (tuiles : ' + tuiles.size + ')');
assert.ok(nappesMer.size > 100, 'la mer tuilée reste posée (tuiles : ' + nappesMer.size + ')');
assert.ok(Math.abs(terrain.niveauEau - (-0.35)) < 1e-9, 'niveau de mer conservé');

// 1. Corridor du regard de la pose de debug (s 860, d -35, h 7, vers le fort) :
//    surface continue, aucun vide — la bande grise n'est pas un trou de tuiles.
const pos = B.circuit.point(c, 860, -35, 7);
const cible = [-898, 24, 567];
const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2];
const dist = Math.hypot(dx, dy, dz);
assert.ok(dist > 90 && dist < 130, 'la pose de debug reste à ~108 m du fort (' + dist.toFixed(1) + ')');
const surface = (x, z) => {
  const cleT = Math.floor(x / TILE) * TILE + ',' + Math.floor(z / TILE) * TILE;
  if (tuiles.has(cleT)) return 'terrain';
  const cleM = Math.floor(x / SEA_TILE) * SEA_TILE + ',' + Math.floor(z / SEA_TILE) * SEA_TILE;
  if (nappesMer.has(cleM)) return 'eau';
  return 'vide';
};
let vides = 0;
for (let t = 0; t <= 3000; t += 5) {
  const k = t / dist;
  if (surface(pos[0] + dx * k, pos[2] + dz * k) === 'vide') vides++;
}
assert.equal(vides, 0, 'aucun vide (ni tuile absente ni nappe manquante) dans le corridor du regard sur 3 000 m');

// 2. Les boîtes du fort Saint-Nicolas sont là, avec leur teinte de calcaire rose :
//    la surface grise du rapport est bien ce fort, pas le terrain.
const { objets } = B.marseilleDecor.poser(c, { terrain, limites: { G: 12, D: 12 }, interroger: null, qualite: 'high', saison: null, ajouter: () => {}, ajouterArbre: () => {} });
const fort = objets.filter(o => o.p && Math.floor(o.mat + .5) === 23 && Math.hypot(o.p[0] + 898, o.p[2] - 567) < 90);
assert.ok(fort.length >= 8, "fort Saint-Nicolas : losange, quatre bastions, bas fort, queue d'hirondelle, chapelle (" + fort.length + " objets mat 23)");
const teintes = fort.filter(o => Array.isArray(o.color) && o.color.length === 3);
assert.ok(teintes.length === fort.length, 'chaque boîte du fort porte sa teinte');
const ros = teintes.filter(o => o.color[0] > o.color[1] && o.color[1] > o.color[2] && o.color[0] - o.color[2] > 0.15);
assert.ok(ros.length >= 6, 'teintes de calcaire rose (r > g > b) sur les maçons du fort (' + ros.length + ')');
// Relief RGE ALTI (lot marseille-relief) : le piton du fort culmine à 41 m mesurés.
const presDuFort = fort.filter(o => o.p[1] > 40 && o.p[1] < 60);
assert.ok(presDuFort.length >= 4, 'le fort tient sur son piton au-dessus du terrain (y entre 40 et 60 m)');

// 3. Déterminisme : deux poses donnent exactement les mêmes objets et teintes.
const second = B.marseilleDecor.poser(c, { terrain, limites: { G: 12, D: 12 }, interroger: null, qualite: 'high', saison: null, ajouter: () => {}, ajouterArbre: () => {} }).objets;
const echantillon = liste => liste.filter(o => o.p && Math.floor(o.mat + .5) === 23 && Math.hypot(o.p[0] + 898, o.p[2] - 567) < 90)
  .map(o => o.p.join(',') + '|' + o.s.join(',') + '|' + (o.color || []).join(',')).sort().join(';');
assert.equal(echantillon(second), echantillon(objets), "les boîtes du fort sont identiques d'une pose à l'autre (mulberry32 à graine)");

// 4. Le corridor ne dépend d'aucune jupe ni du relief périphérique : la grille
//    d'habillage reste la maille de 24 m annoncée par le lot marseille-reel.
// Maille de 12 m depuis le relief réel (lot marseille-relief) : anses, Vallon des Auffes, Malmousque.
assert.equal(terrain.grilleHabillage.pas, 12, "grille d'habillage : maille de 12 m du relief réel");
assert.ok(terrain.sol(-898, 567) > 14, 'le piton du fort reste au-dessus de la mer (preuve du lot V1 conservée)');
console.log('OK marseille-bande-grise : corridor sans vide, fort au relevé, teintes roses déterministes');