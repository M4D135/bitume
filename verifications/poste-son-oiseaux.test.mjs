import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-oiseaux.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-oiseaux.js' });
const variantes = ['foret', 'mouette', 'rapace'];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const temoin = Object.freeze({ intact: true });
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random interdit"); }; Object.freeze(Math);', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer(options) {
    contexte.options = options;
    try { return vm.runInContext('BITUME.poste["son-oiseaux"].creer(options)', contexte, { timeout: 5000 }); }
    finally { delete contexte.options; }
  } };
}

// Mesure native sans le surcoût des accès aux objets d'un autre contexte VM.
const espace = {};
vm.compileFunction(source, ['globalThis'])(espace);
const creerNatif = espace.BITUME.poste['son-oiseaux'].creer;

function verifier(son, taux, variante, silencieux = false) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const n = Math.round(taux * (variante === 'foret' ? 20 : 2.4));
  let energieStereo = 0, pic = 0;
  for (const canal of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, n);
    let somme = 0, puissance = 0, max = 0;
    for (const x of canal) {
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; puissance += x * x; max = Math.max(max, Math.abs(x));
    }
    assert.ok(max < .9, 'crête sous 0,9');
    assert.ok(Math.abs(somme / n) < 1e-8, 'sans composante continue');
    assert.ok(Math.abs(canal[0] - canal[n - 1]) < 1e-7, 'jonction sans saut');
    assert.ok(Math.abs(canal[1] - canal[0]) < 1e-7 && Math.abs(canal[n - 1] - canal[n - 2]) < 1e-7, 'jonction sans pente');
    if (silencieux) assert.equal(max, 0);
    else assert.ok(puissance / n > 1e-7 && max > .005, 'chant non silencieux');
    pic = Math.max(pic, max);
  }
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (let i = 0; i < n; i++) energieStereo += (son.gauche[i] - son.droite[i]) ** 2;
  if (!silencieux) assert.ok(energieStereo / n > 1e-8, 'spatialisation audible');
  return pic;
}

test('oiseaux : registre autonome et poids du module', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-oiseaux', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g, ''), /\b(?:Math\.random|Date|document|window|fetch|require|import|XMLHttpRequest)\b/);
  verifier(creer({ taux: 8000, variante: 'mouette' }), 8000, 'mouette');
});

test('oiseaux : durées, stéréo, amplitudes, moyenne et raccord sur plusieurs taux', () => {
  for (const taux of [8000, 22050, 44100, 48000, 96000]) for (const variante of variantes) {
    for (const graine of [0, 'lisière', 0xffffffff]) verifier(creerNatif({ taux, variante, graine, force: 1 }), taux, variante);
  }
});

test('oiseaux : chants espacés, distance et signatures distinctes', () => {
  const taux = 16000, son = creerNatif({ taux, graine: 46, force: 1 });
  const energies = [];
  for (let i = 0; i < son.gauche.length; i += taux / 10) {
    let e = 0;
    for (let j = i; j < i + taux / 10; j++) e += son.gauche[j] ** 2 + son.droite[j] ** 2;
    energies.push(Math.sqrt(e / (taux / 5)));
  }
  const actives = energies.filter(e => e > .003);
  assert.ok(actives.length > 15 && actives.length < energies.length * .65, 'des phrases et des silences');
  assert.ok(Math.max(...actives) > 3 * Math.min(...actives), 'plusieurs profondeurs sonores');
  assert.equal(new Set(variantes.map(variante => empreinte(creerNatif({ taux, variante })))).size, 3);
});

test('oiseaux : déterminisme inter-VM, options intactes et tableaux indépendants', () => {
  const a = charger(), b = charger();
  for (const variante of variantes) {
    const o = Object.freeze({ taux: 8000, graine: 'lisière', variante, force: .7 });
    const premier = a.creer(o), hash = empreinte(premier);
    a.creer({ ...o, graine: 123 });
    const second = a.creer(o);
    assert.equal(empreinte(second), hash);
    assert.equal(empreinte(b.creer(o)), hash);
    assert.notEqual(empreinte(a.creer({ ...o, graine: 123 })), hash);
    premier.gauche[0] = 123;
    assert.equal(empreinte(second), hash);
    assert.equal(empreinte(a.creer(o)), hash);
  }
});

test('oiseaux : replis, variantes numériques et force linéaire', () => {
  const taux = 8000;
  const defaut = empreinte(creerNatif({ taux }));
  for (const graine of [NaN, Infinity, null, {}, undefined]) assert.equal(empreinte(creerNatif({ taux, graine })), defaut);
  assert.equal(empreinte(creerNatif({ taux, force: NaN, variante: 'inconnue' })), defaut);
  assert.equal(empreinte(creerNatif()), empreinte(creerNatif(null)));
  for (const [i, variante] of variantes.entries()) {
    assert.equal(empreinte(creerNatif({ taux, variante })), empreinte(creerNatif({ taux, variante: i })));
    const fort = creerNatif({ taux, variante, force: 1 }), doux = creerNatif({ taux, variante, force: .5 });
    verifier(creerNatif({ taux, variante, force: -1 }), taux, variante, true);
    assert.equal(empreinte(fort), empreinte(creerNatif({ taux, variante, force: 2 })));
    for (let j = 0; j < fort.gauche.length; j++) assert.ok(Math.abs(fort.gauche[j] * .5 - doux.gauche[j]) < 1e-7);
  }
});

test('oiseaux : synthèse en moins de 60 ms par seconde de son à 48 kHz', () => {
  const taux = 48000;
  for (const variante of variantes) {
    creerNatif({ taux, variante, force: 1 }); // échauffement JIT
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      const son = creerNatif({ taux, variante, graine: i, force: 1 });
      mesures.push((performance.now() - debut) / (son.gauche.length / taux));
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, variante + ' : ' + mesures[1].toFixed(2) + ' ms/s');
  }
});
