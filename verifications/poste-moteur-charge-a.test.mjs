import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/moteur-charge-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/moteur-charge-a.js' });
const nom = 'moteur-charge-a';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste[nom]), ['creer']);
  return contexte.BITUME.poste[nom].creer;
}
function empreinte(a) {
  return createHash('sha256').update(Buffer.from(a.gauche.buffer)).update(Buffer.from(a.droite.buffer)).digest('hex');
}
function verifier(a, taux, force = 1) {
  assert.deepEqual(Object.keys(a).sort(), ['droite', 'gauche']);
  assert.notEqual(a.gauche.buffer, a.droite.buffer);
  let pic = 0, gd = 0, g2 = 0, d2 = 0;
  for (const x of [a.gauche, a.droite]) {
    assert.equal(Object.prototype.toString.call(x), '[object Float32Array]');
    assert.equal(x.length, 3 * taux);
    let somme = 0, energie = 0, diff2 = 0, maxDiff = 0, debut = 0, fin = 0;
    const fenetre = Math.floor(taux*.025);
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      assert.ok(Number.isFinite(v) && Math.abs(v) < .9, 'amplitude finie et bornée');
      pic = Math.max(pic, Math.abs(v)); somme += v; energie += v*v;
      if (i) { const delta = v-x[i-1]; diff2 += delta*delta; maxDiff = Math.max(maxDiff, Math.abs(delta)); }
      if (i < fenetre) debut += v*v;
      if (i >= x.length-fenetre) fin += v*v;
    }
    assert.ok(Math.abs(somme/x.length) < 1e-7, 'pas de composante continue');
    if (!force) { assert.equal(energie, 0); continue; }
    assert.ok(energie/x.length > .008*force*force, 'charge audible');
    const raccord = Math.abs(x[0]-x[x.length-1]);
    assert.ok(raccord <= maxDiff + 1e-6 && raccord < 6*Math.sqrt(diff2/(x.length-1)), 'raccord sans impulsion aberrante');
    assert.ok(debut > .4*fin && fin > .4*debut, 'pas de fondu vers le silence');
  }
  assert.ok(Math.abs(pic-.86*force) < 1e-6);
  for (let i = 0; i < a.gauche.length; i++) {
    const g = a.gauche[i], d = a.droite[i]; gd += g*d; g2 += g*g; d2 += d*d;
  }
  if (force) assert.ok(gd/Math.sqrt(g2*d2) > .3 && gd/Math.sqrt(g2*d2) < .995, 'stéréo cohérente sans duplication');
}
// Énergie d'une bande de fréquences sur trois fenêtres de 250 ms, sans FFT externe.
function bande(a, taux, centre, marge) {
  const n = Math.floor(taux/4); let total = 0;
  for (let w = 0; w < 3; w++) {
    const debut = Math.floor(taux*(.2+.8*w));
    for (let f = centre-marge; f <= centre+marge; f += 4) {
      const c = 2*Math.cos(2*Math.PI*f/taux); let p = 0, q = 0;
      for (let j = 0; j < n; j++) {
        const v = .5*(a.gauche[debut+j]+a.droite[debut+j]) + c*p-q; q=p; p=v;
      }
      total += (p*p+q*q-c*p*q)/(n*n);
    }
  }
  return total;
}

test('charge : registre autonome et source de moins de 14 Ko', () => {
  charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
});
test('charge : durée, amplitudes, stéréo, moyenne et raccord sur plusieurs taux et graines', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'turbo']) verifier(creer({ taux, graine }), taux);
  }
  verifier(creer({ taux: 44100, force: .35, variante: 'proche' }), 44100, .35);
  verifier(creer({ taux: 48000, force: 0 }), 48000, 0);
});
test('charge : déterminisme, variantes, options invalides et buffers indépendants', () => {
  const a = charger(), b = charger(), o = Object.freeze({ taux: 24000, graine: 'V6', variante: 2, force: .8 });
  const attendu = empreinte(a(o));
  a({ taux: 8000, graine: 11 });
  assert.equal(empreinte(a(o)), attendu); assert.equal(empreinte(b(o)), attendu);
  assert.notEqual(empreinte(a({ ...o, graine: 'autre' })), attendu);
  assert.notEqual(empreinte(a({ ...o, variante: 3 })), attendu);
  assert.equal(empreinte(a({ taux: NaN, force: Infinity, graine: null, variante: {} })), empreinte(a()));
  const x = a(o), y = a(o); x.gauche[0] = 123;
  assert.equal(empreinte(y), attendu); assert.equal(empreinte(a(o)), attendu);
});
test('charge : ordre d’allumage 500 Hz, harmoniques et souffle de turbo', () => {
  const taux = 48000, a = charger()({ taux, graine: 348 });
  const f = bande(a,taux,500,24), h2 = bande(a,taux,1000,40), h3 = bande(a,taux,1500,60);
  assert.ok(f > 12*bande(a,taux,400,24) && f > 12*bande(a,taux,600,24), 'ordre six cylindres quatre temps');
  assert.ok(h2 > .025*f && h3 > .006*f, 'harmoniques d’échappement');
  assert.ok(bande(a,taux,3600,240) > .0005*f, 'souffle et sifflement de compresseur');
});
test('charge : budget de calcul à 48 kHz, après échauffement', () => {
  const creer = charger(); creer({ taux: 48000, graine: 0 });
  const temps = [];
  for (let i = 0; i < 3; i++) {
    const t = performance.now(); creer({ taux: 48000, graine: i+1 }); temps.push((performance.now()-t)/3);
  }
  temps.sort((a,b) => a-b);
  assert.ok(temps[1] < 60, 'médiane ' + temps[1].toFixed(1) + ' ms par seconde de son');
});
