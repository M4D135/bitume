// Lot vinadio-place : l'arrivée du parcours de Larche se tient sur la place du village de
// Vinadio (Piazza Vittorio Veneto), sans rebouclage. Contrôles de données, de géométrie et
// de non-régression : l'ancienne sortie Via Roma (s = 32249,33) devient une simple abscisse
// de la zone de décélération.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = new URL('../src/', import.meta.url).pathname;
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio']) require(R + f + '.js');
const B = globalThis.BITUME;

const c = B.larche.creer(210);
const D = B.larcheData;
const V = B.vinadioPlaceData ?? require(R + 'vinadio-place-data.js');

test('la ligne d’arrivée est celle de la place : données et moteur d’accord', () => {
  assert.equal(D.longueurCourseM, 31851.8);
  assert.equal(D.altitudeArriveeM, 901.2);
  assert.equal(D.provenance.arriveePlace.lot, 'vinadio-place-2026-12-09');
  assert.match(D.provenance.arriveePlace.justification, /Piazza Vittorio Veneto/);
  assert.equal(c.arrivee, 31851.8);
  assert.deepEqual(B.larche.valider(c), []);
});

test('parcours ouvert : franchissement unique, décélération après la ligne, aucun rebouclage', () => {
  assert.equal(c.ouvert, true);
  assert.equal(c.topologie, 'ouvert');
  assert.equal(c.depart, 0);
  assert.deepEqual(c.zoneDeceleration, [c.arrivee, c.longueur]);
  assert(c.longueur > c.arrivee + 200, 'la zone de décélération tient après la ligne');
  // les deux bouts restent à plus de 20 km : rien ne se raccroche
  const iA = Math.round(c.arrivee / c.pas);
  assert(Math.hypot(c.x[iA] - c.x[0], c.z[iA] - c.z[0]) > 20000);
  // l’ancienne arrivée (sortie Via Roma) est maintenant dans la zone de décélération
  assert(c.arrivee < 32249.33 && 32249.33 < c.longueur);
});

test('la ligne est sur la place : à moins de 90 m du centre de la Piazza Vittorio Veneto', () => {
  const iA = Math.round(c.arrivee / c.pas);
  const place = V.place;
  assert.equal(place.s, c.arrivee, 'le chaînage de la place porte la ligne');
  const d = Math.hypot(c.x[iA] - place.x, c.z[iA] - place.z);
  assert(d < 90, `ligne trop éloignée du centre de la place : ${d.toFixed(1)} m`);
  // le Caffè Piazza, node OSM 2956114126, est au même chaînage, de l’autre côté de la chaussée
  const cafe = V.pois.find(p => p.osm === 2956114126);
  assert(cafe, 'Caffè Piazza absent des données');
  assert(Math.abs(cafe.s - c.arrivee) < 6, `Caffè Piazza pas à l’arrivée : ${cafe.s}`);
});

test('déterminisme : même graine, même arrivée au bit près', () => {
  const c2 = B.larche.creer(210);
  const iA = Math.round(c.arrivee / c.pas);
  assert.equal(c2.arrivee, c.arrivee);
  for (const i of [0, 7000, iA, c.n - 1]) {
    assert.equal(c2.x[i], c.x[i]);
    assert.equal(c2.y[i], c.y[i]);
    assert.equal(c2.z[i], c.z[i]);
  }
});