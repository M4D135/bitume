import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/drag-ghost.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/drag-ghost.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    setTimeout: interdit('setTimeout'), require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['drag-ghost', 'temoin']);
  return contexte.BITUME.poste['drag-ghost'];
}
const instant = s => JSON.stringify(s);
function verifier(s) {
  for (const k of ['x', 'y', 'opacite', 'scale', 'ombreOpacite', 'ombreRayon', 'ombreY']) {
    assert.ok(Number.isFinite(s[k]), k + ' fini');
  }
  assert.ok(Math.abs(s.x) <= 1e7 && Math.abs(s.y) <= 1e7);
  assert.ok(s.opacite >= 0 && s.opacite <= .5);
  assert.ok(s.scale >= .9 && s.scale <= 1);
  assert.ok(s.ombreOpacite >= 0 && s.ombreOpacite <= .58);
  assert.ok(s.ombreRayon >= 0 && s.ombreRayon <= 22);
  assert.ok(s.ombreY >= 0 && s.ombreY <= 10);
  for (const k of ['visible', 'termine', 'depose']) assert.equal(typeof s[k], 'boolean');
}

test('drag-ghost : registre autonome et budget de 14 Ko', () => {
  const p = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof p.creer, 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|Date|require|importScripts)\b|\bMath\s*\.\s*random/);
  verifier(p.creer());
});

test('drag-ghost : suivi de la prise, alpha et échelle exacts, ombre renforcée', () => {
  const p = charger(), s = Object.seal(p.creer());
  assert.equal(p.glisser(s, 220, 180, -10, 5), s);
  assert.equal(s.x, 210); assert.equal(s.y, 185);
  assert.equal(s.opacite, .5); assert.equal(s.scale, .9);
  assert.equal(s.ombreOpacite, .58); assert.equal(s.ombreRayon, 22); assert.equal(s.ombreY, 10);
  assert.equal(s.visible, true); assert.equal(s.termine, false); assert.equal(s.depose, false);
  verifier(s);
});

test('drag-ghost : continuité au lâcher refusé, rebond borné, fin exacte', () => {
  const p = charger(), s = p.creer();
  for (const [x, y, ox, oy] of [[365, 85, 110, 85], [4, -20, 200, 125], [2, 2, 2, 2], [1, 0, 0, 0]]) {
    const debut = instant(p.glisser(s, x, y));
    assert.equal(instant(p.relacher(s, false, x, y, ox, oy, 0)), debut);
    const dx = x - ox, dy = y - oy, distance = Math.hypot(dx, dy);
    let rebond = false, dernierAlpha = .5, derniereScale = .9, derniereOmbre = .58;
    for (let t = 0; t <= p.dureeRetour; t++) {
      assert.equal(p.relacher(s, false, x, y, ox, oy, t), s); verifier(s);
      if (distance) {
        const projection = ((s.x - ox) * dx + (s.y - oy) * dy) / distance;
        assert.ok(projection >= -14 - 1e-8 && projection <= distance + 1e-8);
        assert.ok(Math.abs((s.x - ox) * dy - (s.y - oy) * dx) < 1e-8 * Math.max(1, distance));
        if (projection < -1e-5) rebond = true;
      }
      assert.ok(s.opacite <= dernierAlpha + 1e-12 && s.scale >= derniereScale - 1e-12);
      assert.ok(s.ombreOpacite <= derniereOmbre + 1e-12);
      dernierAlpha = s.opacite; derniereScale = s.scale; derniereOmbre = s.ombreOpacite;
      assert.equal(s.depose, false);
    }
    if (distance) assert.ok(rebond, 'dépassement élastique');
    assert.equal(s.x, ox); assert.equal(s.y, oy); assert.equal(s.opacite, 0); assert.equal(s.scale, 1);
    assert.equal(s.ombreOpacite, 0); assert.equal(s.visible, false); assert.equal(s.termine, true);
    const fin = instant(s);
    assert.equal(instant(p.relacher(s, false, x, y, ox, oy, 100000)), fin);
  }
});

test('drag-ghost : dépôt accepté sans retour et réutilisation au geste suivant', () => {
  const p = charger(), s = p.creer();
  p.glisser(s, 45, 70);
  p.relacher(s, true, 45, 70, 5, 5);
  assert.equal(s.x, 45); assert.equal(s.y, 70); assert.equal(s.visible, false);
  assert.equal(s.depose, true); assert.equal(s.termine, true); assert.equal(s.opacite, 0);
  p.glisser(s, 50, 80); assert.equal(s.depose, false); assert.equal(s.visible, true);
});

test('drag-ghost : NaN, infinis, coordonnées et temps hors domaine', () => {
  const p = charger(), s = p.creer();
  for (const n of [undefined, null, NaN, Infinity, -Infinity, -1e308, 1e308, '12', {}, 0]) {
    verifier(p.glisser(s, n, n, n, n));
    verifier(p.relacher(s, false, n, n, n, n, n));
    verifier(p.relacher(s, false, 1e308, -1e308, -1e308, 1e308, n));
  }
  assert.equal(instant(p.relacher(s, false, 20, 30, 0, 0, -100)), instant(p.glisser(s, 20, 30)));
  assert.equal(p.relacher(s, false, 20, 30, 0, 0, Infinity).termine, true);
});

test('drag-ghost : déterminisme inter-VM, sans dépendance au nombre d’images ni à la saison', () => {
  const p = charger(), q = charger(), a = p.creer(), b = q.creer();
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    const c = p.creer({ saison, graine: 123 });
    for (const t of [0, 137, 12, 340, 42, 137]) {
      const attendu = instant(q.relacher(b, false, 360, 80, 110, 95, t));
      p.glisser(a, 100, -20);
      assert.equal(instant(p.relacher(a, false, 360, 80, 110, 95, t)), attendu);
      assert.equal(instant(p.relacher(c, false, 360, 80, 110, 95, t)), attendu);
    }
  }
});

test('drag-ghost : tampon unique, aucun tableau ni objet créé dans l’échantillonnage', () => {
  const p = charger(), a = Object.seal(p.creer()), b = p.creer(), initial = instant(b);
  for (let i = 0; i < 5000; i++) {
    assert.equal(p.glisser(a, i, -i), a);
    assert.equal(p.relacher(a, false, i, -i, 0, 0, i % 341), a);
  }
  assert.equal(instant(b), initial);
  assert.notEqual(a, b);
  for (const fn of [p.glisser, p.relacher]) assert.doesNotMatch(fn.toString(), /\bnew\s|=>|\bArray\s*\(|\bObject\s*\(/);
});
