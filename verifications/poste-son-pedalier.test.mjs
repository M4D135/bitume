import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-pedalier.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-pedalier.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'pedalier', ''];
const tauxTest = [8000, 11025, 44100, 48000, 96000, 192000];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Float32Array, Date: interdit('Date'), fetch: interdit('fetch'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['son-pedalier'].creer };
}

function pic(canal, debut = 0, fin = canal.length) {
  let p = 0;
  for (let i = Math.round(debut); i < Math.round(fin); i++) p = Math.max(p, Math.abs(canal[i]));
  return p;
}
function energie(canal) {
  return canal.reduce((s, x) => s + x * x, 0);
}
function verifier(son, taux, force) {
  const { gauche, droite } = son;
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.notEqual(gauche.buffer, droite.buffer);
  for (const canal of [gauche, droite]) {
    assert.equal(canal.length, Math.round(.160 * taux));
    let somme = 0, max = 0;
    for (const x of canal) {
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; max = Math.max(max, Math.abs(x));
    }
    assert.ok(max < .9, 'crête stricte');
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'composante continue');
    assert.ok(force === 0 ? max === 0 : max > 0);
    assert.equal(pic(canal, 0, Math.round(.002 * taux)), 0, 'pas de pré-bruit');
    assert.equal(pic(canal, Math.ceil(.085 * taux) + 1), 0, 'silence final exact');
    assert.equal(canal[0], canal[canal.length - 1], 'jonction sans saut');
    assert.equal(canal[1], canal[canal.length - 2], 'jonction sans pente');
  }
  if (force > 0) {
    const eg = energie(gauche), ed = energie(droite);
    assert.ok(eg / ed > .6 && eg / ed < 1.7, 'stéréo centrée');
    assert.notEqual(empreinte({ gauche, droite: gauche }), empreinte(son), 'stéréo distincte');
  }
}

test('pédalier : registre autonome, contrat et taille', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-pedalier', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste['son-pedalier']), ['creer']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(), 48000, .7);
});

test('pédalier : amplitudes, silence et DC aux six taux et forces extrêmes', () => {
  const { creer } = charger();
  for (const taux of tauxTest) for (const graine of graines)
    for (const variante of [0, 1]) for (const force of [0, .08, .5, 1])
      verifier(creer({ taux, graine, variante, force }), taux, force);
});

test('pédalier : déterminisme, graines, absence de mémoire et options immuables', () => {
  const a = charger(), b = charger();
  for (const variante of [0, 1]) {
    const hashes = [];
    for (const graine of graines) {
      const o = Object.freeze({ taux: 44100, graine, force: .8, variante });
      const x = a.creer(o), h = empreinte(x);
      a.creer({ graine: 99, variante: 1 - variante });
      assert.equal(empreinte(a.creer(o)), h);
      const y = b.creer(o);
      assert.equal(empreinte(y), h);
      x.gauche[10] = .5; x.droite[11] = -.5;
      assert.equal(empreinte(y), h);
      assert.equal(empreinte(a.creer(o)), h);
      hashes.push(h);
    }
    assert.equal(new Set(hashes).size, graines.length);
  }
});

test('pédalier : replis et saturation des paramètres', () => {
  const { creer } = charger(), h = empreinte(creer());
  for (const o of [undefined, null, false, 1, 'son', {}, { taux: NaN, force: Infinity, graine: null }])
    assert.equal(empreinte(creer(o)), h);
  assert.equal(empreinte(creer({ taux: -1 })), empreinte(creer({ taux: 8000 })));
  assert.equal(empreinte(creer({ taux: 1e9 })), empreinte(creer({ taux: 192000 })));
  assert.equal(empreinte(creer({ force: -1 })), empreinte(creer({ force: 0 })));
  assert.equal(empreinte(creer({ force: 7 })), empreinte(creer({ force: 1 })));
  for (const variante of ['rapide', 'relache-vite'])
    assert.equal(empreinte(creer({ variante })), empreinte(creer({ variante: 1 })));
  assert.notEqual(empreinte(creer({ variante: 1 })), h);
  // Les saisons n'ont aucun effet sur un mécanisme non végétal.
  for (const saison of ['printemps', 'ete', 'automne', 'hiver'])
    assert.equal(empreinte(creer({ saison })), h);
});

// Analyse de fréquence dans le retour du ressort, après la première attaque.
function dominante(canal, taux, debut, duree, bas, haut) {
  const n = Math.round(duree * taux), offset = Math.round(debut * taux);
  let meilleur = -1, freq = 0;
  for (let hz = bas; hz <= haut; hz += 5) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) {
      const x = canal[offset + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)));
      const a = 2 * Math.PI * hz * i / taux;
      re += x * Math.cos(a); im += x * Math.sin(a);
    }
    const e = re * re + im * im;
    if (e > meilleur) { meilleur = e; freq = hz; }
  }
  return freq;
}

test('pédalier : clac court, ressort léger, retour vif et fréquence doublée', () => {
  const { creer } = charger(), taux = 48000;
  for (const graine of graines) {
    const normal = creer({ taux, graine, force: 1, variante: 0 }).gauche;
    const rapide = creer({ taux, graine, force: 1, variante: 1 }).gauche;
    const p = pic(normal, 0, .016 * taux);
    assert.ok(p > .3);
    assert.ok(pic(normal, .019 * taux, .05 * taux) < p * .45, 'ressort discret');
    assert.ok(pic(normal, .07 * taux) < .002, 'extinction rapide');
    assert.ok(pic(rapide, .026 * taux, .034 * taux) > pic(normal, .026 * taux, .034 * taux) * 1.4, 'seconde butée');
    const f0 = dominante(normal, taux, .023, .009, 850, 1120);
    const f1 = dominante(rapide, taux, .014, .009, 1700, 2240);
    assert.ok(f1 / f0 > 1.85 && f1 / f0 < 2.15, `rapport ${f1}/${f0}`);
    assert.ok(energie(creer({ taux, graine, force: .2 }).gauche) < energie(creer({ taux, graine, force: .6 }).gauche));
    assert.ok(energie(creer({ taux, graine, force: .6 }).gauche) < energie(normal));
  }
});

test('pédalier : coût inférieur à 60 ms par seconde de son', t => {
  // VM native pour mesurer le DSP, sans les interceptions du test d'autonomie.
  const contexte = vm.createContext({ Float32Array });
  script.runInContext(contexte);
  const creer = contexte.BITUME.poste['son-pedalier'].creer;
  for (const taux of [48000, 192000]) {
    const o = { taux, graine: 46, force: 1, variante: 1 };
    for (let i = 0; i < 16; i++) creer(o);
    const mesures = [];
    for (let j = 0; j < 5; j++) {
      const debut = performance.now();
      for (let i = 0; i < 16; i++) creer(o);
      mesures.push((performance.now() - debut) / (16 * .160));
    }
    mesures.sort((a, b) => a - b);
    t.diagnostic(`${taux} Hz : ${mesures[2].toFixed(2)} ms/s (médiane)`);
    assert.ok(mesures[2] < 60, 'coût par seconde de son');
  }
});
