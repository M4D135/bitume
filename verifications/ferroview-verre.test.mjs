/* Panneaux de verre et relevés des maquettes FerroView : aucune image, uniquement ce que la couche va tracer. */
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const c = vm.createContext({ console });
for (const f of ['ferroview-geometrie.js', 'ferroview-releves.js', 'ferroview-verre.js'])
  vm.runInContext(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), c, { filename: f });
const { ferroviewReleves: R, ferroviewVerre: V } = c.BITUME;
const source = readFileSync(new URL('../src/ferroview-verre.js', import.meta.url), 'utf8');
const aire = f => f.reduce((t, q, k) => { const r = f[(k + 1) % f.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
const composer = (cle, vue, suite = {}) => {
  const repere = R.reperer(vue);
  return V.composer([], repere.e, { releve: R.ECRANS[cle], repere, selection: () => false, survol: () => false, jauge: () => .5, fenetres: [], ...suite });
};

test('les cinq maquettes ont leur relevé, et chaque panneau est un polygone fini que la couche sait tracer', () => {
  for (const cle of ['titre/accueil', 'preparation/0', 'preparation/1', 'reglages/r-pilotage', 'pause/stands']) {
    const pieces = composer(cle, { x: 0, y: 0, width: 1672, height: 941 });
    assert.ok(pieces.length >= 5, cle + ' : ' + pieces.length + ' pièces');
    const genres = new Set(Object.values(V.GENRES));
    for (const p of pieces) {
      assert.ok(genres.has(p.genre), cle + ' : genre inconnu ' + p.genre);
      assert.ok(p.contour.length >= 3 && p.contour.every(q => q.length >= 2 && q.slice(0, 2).every(Number.isFinite)), cle + ' : contour fini');
      assert.ok(Math.abs(aire(p.contour)) > .5, cle + ' : panneau sans surface, genre ' + p.genre);
    }
  }
});

test('un relevé suit la fenêtre : même dessin, à l’échelle et centré', () => {
  const petit = composer('pause/stands', { x: 0, y: 0, width: 1672, height: 941 }), large = composer('pause/stands', { x: 10, y: 20, width: 4000, height: 1882 });
  assert.equal(petit.length, large.length);
  for (let i = 0; i < petit.length; i++) petit[i].contour.forEach(([x, y], k) => {
    const q = large[i].contour[k];
    if (x <= -80) { assert.ok(q[0] < 10, 'la lame sort toujours de l’écran par la gauche'); return; }
    assert.ok(Math.abs(q[0] - (10 + (4000 - 3344) / 2 + x * 2)) < .02 && Math.abs(q[1] - (20 + y * 2)) < .02, 'pièce ' + i);
  });
});

test('chaque genre de pièce a son traitement dans le nuanceur', () => {
  for (const nom of Object.keys(V.GENRES).filter(n => n !== 'barre')) assert.match(source, new RegExp('uGenre == \\$\\{GENRES\\.' + nom + '\\}'), nom);
});

test('les pneus de la Pause reçoivent un galbe par silhouette, dans le sens attendu par la couche', () => {
  const f = [[100, 100], [100, 300], [260, 300], [260, 100]], vue = { x: 0, y: 0, width: 1672, height: 941 };
  const avant = composer('pause/stands', vue), apres = composer('pause/stands', vue, { fenetres: [f, f.slice().reverse()] });
  const gommes = apres.filter(p => p.genre === V.GENRES.gomme);
  assert.equal(apres.length - avant.length, 2); assert.equal(gommes.length, 2);
  assert.ok(gommes.every(p => aire(p.contour) > 0)); assert.deepEqual(f[1], [100, 300], 'la silhouette reçue n’est pas retournée sur place');
});

test('la feuille de style des relevés ne vise que les grands écrans FerroView', () => {
  const css = R.css(); assert.ok(css.length > 1000); assert.doesNotMatch(css, /undefined|NaN/);
  for (const ligne of css.split('\n').filter(l => l.includes('{') && !l.startsWith('@'))) assert.match(ligne, /data-fv-layout="large"|#jeu/, ligne.slice(0, 120));
});

test('aucun mot réservé de GLSL ES 3.00 ne sert de nom dans les nuanceurs : la couche ne compilerait pas', () => {
  const nuanceurs = [...source.matchAll(/`(#version 300 es[\s\S]*?)`/g)].map(m => m[1].replace(/\/\/.*$/gm, ''));
  assert.ok(nuanceurs.length >= 2, 'nuanceurs retrouvés dans la source');
  const reserves = /\b(active|filter|common|partition|sample|patch|input|output|resource|coherent|restrict|subroutine|half|fixed|double|long|short|unsigned|union|enum|class|template|this|cast|using|namespace|inline|static|extern|interface|goto|sizeof)\b/;
  for (const n of nuanceurs) assert.equal(n.match(reserves)?.[0], undefined);
});
