// Lot vinadio-place : les vrais lieux de Vinadio (place, église, fort, bâti BDTRE/OSM,
// parkings, remparts, station, mobilier). Contrôles de données, de maillages, de
// déterminisme, d'ancrage sur le terrain réellement joué et d'absence de solide PhysX.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const R = new URL('../src/', import.meta.url).pathname;

// Le module enregistre ses formes au chargement : le tampon FRender précède le require.
const formes = new Map();
globalThis.FRender = { forme(nom, triangles) { formes.set(nom, triangles); } };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'vinadio-place-data', 'vinadio-place']) require(R + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const V = B.vinadioPlaceData;
const c = B.larche.creer(210);

function aire(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

test('données : bâti, lieux remarquables et mobilier complet et chaîné', () => {
  assert(V.batiments.length >= 50, `trop peu de bâtiments : ${V.batiments.length}`);
  const bdtre = V.batiments.filter(b => b.source === 'bdtre').length;
  const osm = V.batiments.filter(b => b.source === 'osm').length;
  assert(bdtre >= 40 && osm >= 10, `sources mêlées attendues : ${bdtre} BDTRE, ${osm} OSM`);
  for (const b of V.batiments) {
    assert(b.s >= 31400 && b.s <= 32600, `bâtiment hors secteur : ${b.s}`);
    assert(b.h >= 3 && b.h <= 15, `hauteur absurde : ${b.h}`);
    assert(b.cm.length >= 3 && b.tri.length >= 1);
    for (const t of b.tri) for (const i of t) assert(i >= 0 && i < b.cm.length);
    assert(b.solCm[0] <= b.solCm[1] && b.solCm[1] <= b.solCm[2], 'solCm non borné');
    // la triangulation conserve l'aire de l'emprise (oreilles, pas de recouvrement)
    const tri = b.tri.reduce((s, [i, j, k]) => s + aire([b.cm[i], b.cm[j], b.cm[k]]), 0);
    assert(Math.abs(tri - aire(b.cm)) / aire(b.cm) < 0.01, `aire perdue sur ${b.id}`);
  }
  assert(V.eglise && V.eglise.h === 10, 'église San Fiorenzo : emprise BDTRE et hauteur 10 m');
  assert(V.fort && V.fort.hInterprete, 'Forte Albertino : hauteur interprétée déclarée');
  assert(V.place && V.place.s === 31851.8 && V.place.cote === 'G');
  assert(V.parkings.length >= 3 && V.remparts.length === 3 && V.canope);
  assert(V.pois.length >= 20);
  for (const p of V.pois) assert(Number.isFinite(p.x) && Number.isFinite(p.z) && p.s > 31000);
});

test('maillages au chargement : cube unité, normales unitaires, formes nommées', () => {
  assert(formes.size >= 20, `trop peu de formes : ${formes.size}`);
  for (const [nom, triangles] of formes) {
    assert(nom.startsWith('vinadio-'), nom);
    assert(triangles.length > 0, nom);
    for (const [a, b, cc, n, m, k] of triangles) {
      for (const p of [a, b, cc]) assert(p.every(v => Number.isFinite(v) && Math.abs(v) <= .5 + 1e-9), nom);
      assert(Math.abs(Math.hypot(...n) - 1) < 1e-9, nom);
      assert.equal(m, n); assert.equal(k, n);
    }
  }
  for (const partie of ['facades', 'toits']) {
    assert([...formes.keys()].some(nom => nom.includes('ilot-318') && nom.includes(partie)),
      `îlots du secteur de la place : ${partie} absent`);
  }
  assert([...formes.keys()].some(nom => nom.includes('dalle-place')), 'dalle de la place absente');
  assert([...formes.keys()].some(nom => nom.includes('eglise-corps')), 'église (corps) absente');
  assert([...formes.keys()].some(nom => nom.includes('eglise-toit')), 'église (toiture) absente');
  assert([...formes.keys()].some(nom => nom.includes('fort')), 'fort absent');
  assert([...formes.keys()].some(nom => nom.includes('lampadaire')), 'lampadaire absent');
});

function poser(stub, qualite = 'high', saison = { id: 'ete' }) {
  const recus = [];
  const outils = {
    terrain: { sol: (x, z) => 20 + (x - 21500) * .01 - (z - 13800) * .02 },
    limites: { G: c.limiteG, D: c.limiteD }, qualite, saison,
    ajouter(objets, loin) { recus.push({ objets, loin }); }
  };
  const rendu = B.vinadioPlace.poser(c, outils);
  return { rendu, recus };
}

test('pose : objets complets, aucun solide PhysX, ancrés dans le secteur de Vinadio', () => {
  const { rendu, recus } = poser({});
  assert(rendu && Array.isArray(rendu.objets) && rendu.objets.length > 100);
  assert.equal(rendu.lotsDetail.length, 0);
  assert(rendu.marqueurs.length >= 4);
  for (const nom of ['Place de Vinadio', 'Église San Fiorenzo', 'Forte Albertino', 'Mairie']) {
    assert(rendu.marqueurs.some(m => m.nom.includes(nom)), `marqueur ${nom} absent`);
  }
  for (const { objets } of recus) for (const o of objets) {
    assert(o.shape && o.p && o.s, 'objet sans pose');
    assert(!('solidePhysX' in o), `solide PhysX interdit sur ${o.architecture}/${o.partie}`);
    assert(o.p.every(Number.isFinite) && o.s.every(v => Number.isFinite(v) && v > 0));
    assert(o.p[0] > 20500 && o.p[0] < 23000 && o.p[2] > 12500 && o.p[2] < 14500,
      `objet hors du secteur : ${o.architecture} en ${o.p}`);
  }
  // les auvents des bars et hôtels sont posés, teintes interprétées bornées
  const auvents = rendu.objets.filter(o => o.partie === 'Auvent');
  assert(auvents.length >= 5, `auvents attendus le long de la SS21 : ${auvents.length}`);
});

test('déterminisme : même graine, même décor au bit près ; une autre graine ne casse rien', () => {
  const a = JSON.stringify(poser({}).rendu.objets);
  const b = JSON.stringify(poser({}).rendu.objets);
  assert.equal(a, b, 'la pose doit être répétable');
  const autre = B.larche.creer(211);
  const c2 = JSON.stringify(B.vinadioPlace.poser(autre, {
    terrain: { sol: () => 20 }, qualite: 'high', saison: { id: 'ete' }, ajouter() {}
  }).objets);
  assert(c2.length > 1000);
});

test('hiver et qualité légère : toitures enneigées, ouvertures retirées', () => {
  const { rendu } = poser({}, 'high', { id: 'hiver', neige: true });
  assert(rendu.objets.some(o => o.partie === 'toits' && o.mat === 25), 'toiture hiver absente');
  const low = poser({}, 'low').rendu.objets;
  assert(!low.some(o => o.partie === 'baies' || o.partie === 'volets'), 'ouvertures en qualité légère');
  assert(low.some(o => o.partie === 'facades'));
});

test('ancrage sur le terrain réellement joué : les sols grabonnés ne dérivent pas', () => {
  // Garde anti-dérive du lot BDTRE de Pietraporzio/Argentera : si le relief joué change,
  // les sols médians embarqués doivent être regénérés, pas laisser flotter les bâtis.
  globalThis.FRender = { forme() {} };
  for (const f of ['larche-vinadio-decor']) require(R + f + '.js');
  const sol = B.larcheDecor.terrain(B.larche.creer(210)).sol;
  let ecartMax = 0;
  for (const b of V.batiments) {
    const e = Math.abs(sol(b.x, b.z) - b.solCm[1] / 100);
    if (e > ecartMax) ecartMax = e;
  }
  assert(ecartMax < 0.5, `sols médians dérivés du terrain de ${ecartMax.toFixed(2)} m : regénérer`);
  for (let i = 0; i < V.place.cm.length; i += 7) {
    const e = Math.abs(sol(V.place.x + V.place.cm[i][0], V.place.z + V.place.cm[i][1]) - V.place.yCm[i] / 100);
    assert(e < 0.3, `dalle de la place dérivée de ${e.toFixed(2)} m au point ${i}`);
  }
});

test('le module reste procédural : ni Math.random, ni réseau, ni fichier importé', () => {
  const source = readFileSync(new URL('../src/vinadio-place.js', import.meta.url), 'utf8');
  assert(!/Math\.random/.test(source), 'Math.random interdit : mulberry32 à graine');
  assert(!/fetch\(|XMLHttpRequest|WebSocket|import\(/.test(source), 'aucun appel réseau ni import');
  assert(!/\.(png|jpg|jpeg|gif|webp|svg|mp3|ogg|wav|ttf|woff)/.test(source), 'aucun fichier média');
  const donnees = readFileSync(new URL('../src/vinadio-place-data.js', import.meta.url), 'utf8');
  assert(!/fetch\(|XMLHttpRequest/.test(donnees));
});