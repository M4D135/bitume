import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-fermeture.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-fermeture.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-fermeture', 'temoin']);
  return contexte.BITUME.poste['son-fermeture'].creer;
}

function verifier(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const canal of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, Math.round(.350 * taux));
    let somme = 0, pic = 0, energie = 0;
    for (const x of canal) {
      assert.ok(Number.isFinite(x));
      pic = Math.max(pic, Math.abs(x)); somme += x; energie += x * x;
    }
    assert.ok(pic < .9 && pic <= .781 * force);
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'aucune composante continue');
    assert.equal(canal[0], 0); assert.equal(canal[canal.length - 1], 0);
    if (force > 0) assert.ok(energie / canal.length > 1e-5 * force ** 2);
    else assert.equal(energie, 0);
  }
}

function rms(a, taux, debut, fin) {
  let energie = 0;
  const i0 = Math.round(taux * debut), i1 = Math.round(taux * fin);
  for (let i = i0; i < i1; i++) energie += a[i] ** 2;
  return Math.sqrt(energie / (i1 - i0));
}

// Puissance locale, fenêtre de Hann : vérifie la descente plutôt que le seul pic.
function frequenceDominante(a, taux, centre, duree) {
  const n = Math.round(taux * duree), debut = Math.round(taux * centre - n / 2);
  const fenetre = new Float64Array(n);
  for (let i = 0; i < n; i++) fenetre[i] = a[debut + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)));
  let maximum = -1, dominant = 0;
  for (let f = 150; f <= 4200; f += 25) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) {
      const p = 2 * Math.PI * f * i / taux;
      re += fenetre[i] * Math.cos(p); im += fenetre[i] * Math.sin(p);
    }
    const puissance = re * re + im * im;
    if (puissance > maximum) { maximum = puissance; dominant = f; }
  }
  return dominant;
}

test('fermeture : registre isolé, source autonome sous 14 Ko', () => {
  charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('fermeture : 350 ms, stéréo, amplitude, silence aux bornes et DC', () => {
  const creer = charger();
  for (const taux of [8000, 16000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, 46, -17, 0xffffffff, 'fermeture']) {
      const son = creer({ taux, graine });
      verifier(son, taux);
      assert.notEqual(empreinte({ gauche: son.gauche, droite: son.gauche }), empreinte(son));
    }
  }
});

test('fermeture : balayage descendant et clic final distinct puis amorti', () => {
  const taux = 48000, { gauche, droite } = charger()({ taux, graine: 46 });
  const mono = gauche.map((x, i) => (x + droite[i]) * .5);
  const frequences = [.035, .125, .225, .285].map(t => frequenceDominante(mono, taux, t, .020));
  assert.ok(frequences[0] > 2300 && frequences[0] < 3600, frequences.join(','));
  assert.ok(frequences[1] > 800 && frequences[1] < 1600);
  assert.ok(frequences[2] > 300 && frequences[2] < 600);
  assert.ok(frequences[3] >= 175 && frequences[3] <= 350);
  assert.ok(rms(mono, taux, .040, .080) > rms(mono, taux, .250, .290));
  assert.ok(rms(mono, taux, .316, .323) > 2 * rms(mono, taux, .335, .342));
  assert.ok(rms(mono, taux, .345, .350) < .001);
  const fClic = frequenceDominante(mono, taux, .323, .012);
  assert.ok(fClic >= 600 && fClic <= 1000, 'résonance du clic : ' + fClic);
});

test('fermeture : déterminisme, diversité des graines et variantes, sans partage mutable', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 44100, graine: 'ambre', force: .6, variante: 2 });
  const a = creer(options), attendu = empreinte(a);
  creer({ graine: 7 });
  assert.equal(empreinte(creer(options)), attendu);
  assert.equal(empreinte(autre(options)), attendu);
  assert.notEqual(empreinte(creer({ ...options, graine: 'verre' })), attendu);
  assert.notEqual(empreinte(creer({ ...options, variante: 3 })), attendu);
  a.gauche[10] = 123;
  assert.equal(empreinte(creer(options)), attendu);
});

test('fermeture : force linéaire et options hors domaine sans NaN', () => {
  const creer = charger(), base = creer(), attendu = empreinte(base);
  for (const o of [null, undefined, false, 'son', {}, { taux: NaN, graine: {}, force: Infinity, variante: null }]) {
    assert.equal(empreinte(creer(o)), attendu);
  }
  for (const force of [0, .1, .5, 1, -3, 10]) {
    const gain = Math.max(0, Math.min(1, force)), son = creer({ force });
    verifier(son, 48000, gain);
    for (const canal of ['gauche', 'droite']) for (let i = 0; i < son[canal].length; i++) {
      assert.ok(Math.abs(son[canal][i] - base[canal][i] * gain) < 1e-7);
    }
  }
  verifier(creer({ taux: -1 }), 8000);
  verifier(creer({ taux: 1e10 }), 192000);
});

test('fermeture : calcul sous 60 ms par seconde audio à 48 kHz', () => {
  // VM isolée avec Math natif : évite le surcoût des accesseurs de garde.
  const contexte = vm.createContext({});
  script.runInContext(contexte);
  const creer = contexte.BITUME.poste['son-fermeture'].creer;
  for (let i = 0; i < 20; i++) creer({ graine: i });
  const temps = performance.now();
  for (let i = 0; i < 60; i++) creer({ graine: i });
  const parSeconde = (performance.now() - temps) / (60 * .350);
  assert.ok(parSeconde < 60, parSeconde.toFixed(2) + ' ms/s');
});
