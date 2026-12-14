// Poste de pilotage FerroView : caméra de la maquette 05-pause, pièces réunies, commandes animées, forêt derrière les limites.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => fs.readFileSync(path.join(racine, 'src', f), 'utf8');
const c = vm.createContext({ console });
vm.runInContext('globalThis.window = globalThis;', c);
const formes = new Map();
c.FRender = { forme: (nom, tri) => formes.set(nom, tri) };
for (const f of ['carene.js', 'main.js', 'poste/coque.js', 'poste/cuve.js', 'poste/cadrans.js', 'poste/volant.js', 'poste/gants.js', 'poste/retroviseurs.js', 'poste/suspension.js', 'poste/pneus.js', 'poste/gouttes.js', 'poste/arbres.js', 'poste/lisiere.js', 'lisiere-route.js', 'poste-pilotage.js'])
  vm.runInContext(lire(f), c, { filename: f });
const B = c.BITUME, P = B.postePilotage;

test('le poste est actif et ses pièces tiennent dans un nombre raisonnable d\'objets', () => {
  assert(P.actif);
  const m = P.creer({ couleur: [.8, .1, .08], seconde: [.9, .88, .8] });
  assert(m.pieces.length > 20 && m.pieces.length <= 110, 'objets : ' + m.pieces.length);
  for (const [nom, tri] of formes) for (const t of tri) for (const v of t) assert(v.every(Number.isFinite), nom);
});
test('chaque pièce livrée a son groupe et une matière', () => {
  for (const n of ['coque', 'cadrans', 'volant', 'gants', 'retroviseurs', 'suspension', 'pneus'])
    for (const p of B.poste[n].creer({})) { assert(Number.isFinite(p.mat), p.nom); assert(p.couleur.length >= 3, p.nom); }
});
test('les deux glaces ont quatre coins et sont devant l\'œil', () => {
  const g = Object.values(P.glaces); assert.equal(g.length, 2);
  for (const q of g) { assert.equal(q.coins.length, 4); for (const v of q.coins) assert(v[0] > P.OEIL[0], 'glace derrière l\'œil'); }
});
test('les formes de la forêt existent dès le chargement, aux deux niveaux', () => {
  const noms = [...formes.keys()].filter(n => n.startsWith('lisiere-'));
  assert(noms.length >= 36, 'formes : ' + noms.length);
  assert(noms.some(n => /-1-tronc$/.test(n)) && noms.some(n => /-2-tronc$/.test(n)));
});

test('les matières du poste suivent la livrée et conservent les reflets des pièces mobiles', () => {
  const modele = c => P.creer({ couleur: c, seconde: [.9, .88, .8] }).pieces.map(p => p.objet);
  const a = modele([.8, .03, .03]), b = modele([.03, .03, .8]);
  for (const [famille, mat] of [['gants', 28.25], ['volant', 28.25], ['volant', 1.4375],
    ['volant', 1.375], ['suspension', 17.375], ['pneus', 7.25], ['coque', 1.375]]) {
    assert(a.some(p => p.shape.startsWith('bitume-poste-' + famille + '-') && p.mat === mat), famille + ' ' + mat);
  }
  const miroir = liste => liste.filter(p => p.shape.startsWith('bitume-poste-retroviseurs-') && p.mat === 17.125);
  assert(miroir(a).length && miroir(a).every(p => p.color[0] > p.color[2]));
  assert(miroir(b).length && miroir(b).every(p => p.color[0] < p.color[2]));
});

test('le cuir mat, la patine et le lustre du volant restent distincts sans lumière émise', () => {
  const volant = P.creer({}).pieces.map(p => p.objet)
    .filter(p => p.shape.startsWith('bitume-poste-volant-') && p.mat === 28.25);
  const niveaux = new Set(volant.map(p => p.color.join(',')));
  assert.equal(niveaux.size, 3);
  assert(volant.every(p => !p.emissive && p.color.every(c => c > 0 && c < .25)));
});

test('chaque glace renvoie son côté de piste et les deux couvrent le poursuivant', () => {
  for (const glace of Object.values(P.glaces)) {
    const d = glace.c.map((q, i) => q - P.OEIL[i]), l = Math.hypot(...d);
    const n = glace.optique, dot = d.reduce((t, v, i) => t + v * n[i], 0);
    const [x, y, z] = d.map((q, i) => (q - 2 * dot * n[i]) / l);
    assert.ok(x < -.95 && y < 0 && y > -.11, 'angle de la piste derrière');
    assert.ok(z * Math.sign(glace.c[2]) > .10, 'ouvrir la vue côté extérieur');
    assert.ok(Math.abs(Math.atan2(z, -x)) < 12 * Math.PI / 180, 'garder la voie centrale');
  }
});

test('les trois fonds de cadran gardent chacun leur propre centre de réflexion', () => {
  const fonds = P.creer({}).pieces.map(p => p.objet).filter(p => p.mat === 18.0625);
  assert.equal(fonds.length, 3);
  assert.equal(new Set(fonds.map(p => p.shape)).size, 3);
  for (const p of fonds) {
    assert.ok(p.shape.startsWith('bitume-poste-cadrans-'));
    assert.ok(!p.emissive && p.s[1] > .035 && p.s[1] < .11);
  }
});
