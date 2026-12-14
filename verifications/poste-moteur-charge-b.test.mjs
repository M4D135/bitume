import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/moteur-charge-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/moteur-charge-b.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Float32Array,
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') })
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw Error("Math.random interdit"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['moteur-charge-b'].creer };
}

function verifier(son, taux, force = 1) {
  const { gauche, droite } = son, n = 3 * taux;
  let energie = 0, pic = 0, joint = 0;
  for (const x of [gauche, droite]) {
    assert.ok(x instanceof Float32Array);
    assert.equal(x.length, n);
    let somme = 0, p = 0, d = 0;
    for (let i = 0; i < n; i++) {
      const v = x[i], precedent = x[i ? i - 1 : n - 1];
      assert.ok(Number.isFinite(v) && Math.abs(v) < .9, 'amplitude finie sous 0,9');
      somme += v; p += v * v; d += (v - precedent) ** 2;
      pic = Math.max(pic, Math.abs(v));
    }
    assert.ok(Math.abs(somme / n) < 1e-7, 'pas de composante continue');
    const rms = Math.sqrt(p / n), pas = Math.sqrt(d / n);
    const raccord = Math.abs(x[0] - x[n - 1]);
    // Le raccord est un pas d'échantillonnage, pas une égalité artificielle
    // des deux échantillons. Tester aussi les deux pentes adjacentes.
    assert.ok(raccord <= 6 * pas + 1e-9, 'raccord sans saut anormal');
    assert.ok(Math.abs((x[1] - x[0]) - (x[0] - x[n - 1])) <= 10 * pas + 1e-9);
    assert.ok(Math.abs((x[0] - x[n - 1]) - (x[n - 1] - x[n - 2])) <= 10 * pas + 1e-9);
    if (force > 0) assert.ok(rms > .075 * force && rms < .45 * force, 'niveau utile');
    else assert.equal(rms, 0);
    energie += p / n; joint = Math.max(joint, raccord / (pas || 1));
  }
  assert.notEqual(gauche.buffer, droite.buffer);
  return { rms: Math.sqrt(energie / 2), pic, joint };
}

function puissance(x, taux, f) {
  const w = 2 * Math.PI * f / taux, c = 2 * Math.cos(w);
  let a = 0, b = 0;
  for (let i = 0; i < x.length; i++) { const y = x[i] + c * a - b; b = a; a = y; }
  return 2 * (a * a + b * b - c * a * b) / x.length ** 2;
}
function bande(x, taux, f, largeur) {
  let p = 0;
  for (let k = -largeur; k <= largeur; k++) p += puissance(x, taux, f + k / 3);
  return p;
}

test('moteur-charge-b : registre autonome, taille et options par défaut', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['moteur-charge-b', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
  assert.equal(empreinte(creer()), empreinte(creer({ taux: 48000, force: 1, graine: 441 })));
  assert.equal(empreinte(creer({ taux: NaN, force: NaN, graine: Infinity })), empreinte(creer()));
});

test('moteur-charge-b : 3 s, niveaux, DC, raccord et stéréo à divers taux', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 32000, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, 441, 'turbo-cockpit']) verifier(creer({ taux, graine }), taux);
  }
  const taux = 48000, graine = 441;
  const fort = verifier(creer({ taux, graine }), taux);
  const faible = verifier(creer({ taux, graine, force: .3 }), taux, .3);
  verifier(creer({ taux, graine, force: 0 }), taux, 0);
  assert.ok(faible.rms < .4 * fort.rms);
});

test('moteur-charge-b : six cylindres, ordres 500/1000/1500 Hz et souffle', () => {
  const { creer } = charger(), taux = 48000;
  const { gauche, droite } = creer({ taux, graine: 441 });
  const mono = Float32Array.from(gauche, (x, i) => (x + droite[i]) * .5);
  const fondamentale = bande(mono, taux, 500, 33);
  const h2 = bande(mono, taux, 1000, 60), h3 = bande(mono, taux, 1500, 90);
  assert.ok(fondamentale > .006 && h2 > .001 && h3 > .00008);
  assert.ok(fondamentale > 12 * bande(mono, taux, 390, 24));
  assert.ok(bande(mono, taux, 3361, 120) > .000025, 'turbine modulée');
  let gg = 0, dd = 0, gd = 0, different = 0;
  for (let i = 0; i < mono.length; i++) {
    gg += gauche[i] ** 2; dd += droite[i] ** 2; gd += gauche[i] * droite[i];
    if (i >= 576 && mono[i] !== mono[i - 576]) different++;
  }
  const correlation = gd / Math.sqrt(gg * dd);
  assert.ok(correlation > .45 && correlation < .98, 'moteur centré, bancs distincts');
  assert.ok(different > .98 * mono.length, 'cycles non copiés à l’identique');
});

test('moteur-charge-b : graines, variante, indépendance entre créations', () => {
  const a = charger(), b = charger(), options = Object.freeze({ taux: 44100, graine: 'V6', force: .8, variante: 2 });
  const s = a.creer(options), attendu = empreinte(s);
  assert.notEqual(empreinte(a.creer({ ...options, graine: 'autre' })), attendu);
  assert.notEqual(empreinte(a.creer({ ...options, variante: 3 })), attendu);
  s.gauche[0] = 123;
  assert.equal(empreinte(a.creer(options)), attendu);
  assert.equal(empreinte(b.creer(options)), attendu);
});

test('moteur-charge-b : moins de 60 ms de calcul par seconde de son', () => {
  // VM native pour les fonctions Math ; mesure sur plusieurs créations chaudes.
  const { creer } = charger();
  creer({ taux: 48000 });
  for (const taux of [48000, 96000, 192000]) {
    const durees = [];
    for (let k = 0; k < 5; k++) {
      const debut = performance.now();
      creer({ taux, graine: k });
      durees.push((performance.now() - debut) / 3);
    }
    durees.sort((a, b) => a - b);
    assert.ok(durees[2] < 60, taux + ' Hz : médiane ' + durees[2].toFixed(2) + ' ms/s');
  }
});
