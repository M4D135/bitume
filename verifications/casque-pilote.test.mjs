// Géométrie du casque utilisée par le pilote, les rivaux et les mécaniciens.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const fichier of ['carene', 'main', 'humain-donnees', 'humain-corps', 'poste/coque', 'voiture',
  'circuit', 'pneus', 'physique', 'equipe-stands']) require('../src/' + fichier + '.js');
const B = globalThis.BITUME, V = B.voiture;
const pieces = ['casque', 'visiere', 'bande', 'joint', 'attaches'];
const forme = nom => V.FORMES['pilote-' + nom];
const sommets = nom => {
  const f = forme(nom);
  return f.tri.map(t => t.slice(0, 3).map(p => p.map((v, k) => v * f.taille[k] + f.centre[k])));
};

test('coque, garniture, bandeaux et visière partagent leurs arêtes sans trou aux tempes', () => {
  const aretes = new Map(), cle = p => p.map(v => Math.round(v * 1e6)).join('/');
  for (const nom of pieces) {
    for (const t of forme(nom).tri) for (const p of t) assert.ok(p.every(Number.isFinite));
    for (const t of sommets(nom)) for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3];
      const id = [cle(a), cle(b)].sort().join(' ');
      assert.notEqual(cle(a), cle(b));
      const info = aretes.get(id) || { n: 0, a, b, nom };
      info.n++;
      aretes.set(id, info);
    }
  }
  // Seuls le tour de cou et la périphérie des deux rondelles reposant sur le joint sont libres.
  let cou = 0, pivots = 0;
  for (const { n, a, b, nom } of aretes.values()) {
    if (n === 2) continue;
    assert.equal(n, 1);
    if (nom === 'attaches') pivots++;
    else {
      assert.equal(nom, 'joint');
      assert.ok([a, b].every(p => Math.abs(p[1] - .764) < .000001));
      cou++;
    }
  }
  assert.equal(cou, 36);
  assert.equal(pivots, 32);
  const nez = Math.max(...sommets('casque').flat().map(p => p[0]));
  assert.ok(nez > Math.max(...sommets('visiere').flat().map(p => p[0])) + .02);
});

test('casque fermé à moyenne distance, aucune garniture à travers les yeux ni sur le modèle lointain', () => {
  const mod = V.modele({ couleur: [.8, .1, .1], numero: 27 });
  const ev = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: .2, roule: 0, v: 0 };
  for (const detail of ['complet', 'moyen', 'simple', 'cockpit']) {
    const out = [];
    if (detail === 'cockpit') V.cockpit(mod, ev, out, {});
    else V.poser(mod, ev, out, { detail });
    for (const nom of pieces) {
      const o = out.find(o => o.shape === forme(nom).nom);
      assert.equal(!!o, detail === 'complet' || (detail === 'moyen' && nom !== 'attaches'), detail + ' ' + nom);
      if (o && nom === 'visiere') assert.ok(!o.fx && o.mat === 16);
    }
  }
});

test('les casques de stand emploient aussi les pièces qui ferment la coque', () => {
  const circuit = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const eq = B.equipeStands.creer(circuit, {});
  const { s, d } = eq.box;
  const stands = { phase: 'service', t: 1, duree: 18, sService: s, dService: d, pneus: 'pluie', pneusAvant: 'slicks' };
  const voiture = { id: 0, livree: { vehicule: 'f1' }, etat: { vehicule: 'f1', s, d, v: 0, stands }, degats: { roues: [] } };
  const out = [];
  B.equipeStands.animer(eq, 1, { course: { voitures: [voiture] }, cameraPos: [eq.fBox.x, 3, eq.fBox.z] }, out);
  assert.ok(eq.mecs.length > 0);
  assert.ok(out.some(o => o.shape === forme('joint').nom));
  for (const m of eq.mecs) for (const nom of pieces)
    assert.ok(m.casques.some(([o, f]) => f === forme(nom) && m.pieces.includes(o)), nom);
});
