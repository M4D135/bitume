import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/passage-rapport-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/passage-rapport-a.js' });
const nom = 'passage-rapport-a';
const graines = [0, 1, 349, -17, 0xffffffff, 'boîte', ''];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = a => createHash('sha256').update(Buffer.from(a.gauche.buffer)).update(Buffer.from(a.droite.buffer)).digest('hex');
function statistiques(a, debut = 0, fin = a.length) {
  let somme = 0, energie = 0, pic = 0, derivee = 0;
  for (let i = debut; i < fin; i++) {
    const v = a[i];
    assert.ok(Number.isFinite(v), 'échantillon fini');
    somme += v; energie += v * v; pic = Math.max(pic, Math.abs(v));
    if (i > debut) derivee += (v - a[i - 1]) ** 2;
  }
  return { moyenne: somme / (fin - debut), rms: Math.sqrt(energie / (fin - debut)), pic,
    aigu: Math.sqrt(derivee / Math.max(energie, 1e-12)) };
}

test('module autonome, taille et interface', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof charger(), 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('stéréo 0,6 s, crête, composante continue, extrémités et absence de NaN', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of graines) {
      const a = creer({ taux, graine, force: 1 });
      assert.deepEqual(Object.keys(a).sort(), ['droite', 'gauche']);
      assert.notEqual(a.gauche.buffer, a.droite.buffer);
      for (const c of [a.gauche, a.droite]) {
        assert.equal(Object.prototype.toString.call(c), '[object Float32Array]');
        assert.equal(c.length, Math.round(.6 * taux));
        const s = statistiques(c);
        assert.ok(s.pic < .9 && s.pic > .15);
        assert.ok(Math.abs(s.moyenne) < 1e-7);
        assert.equal(c[0], 0); assert.equal(c.at(-1), 0);
        assert.ok(Math.abs(c[1]) < .02 && Math.abs(c.at(-2)) < .02);
      }
      assert.notDeepEqual(a.gauche, a.droite);
    }
  }
});

test('coupure de couple, claquement aigu, détonation puis reprise', () => {
  const creer = charger(), taux = 48000;
  for (const graine of graines) {
    const { gauche } = creer({ taux, graine, force: 1 });
    const s = (a, b) => statistiques(gauche, Math.round(a * taux), Math.round(b * taux));
    const avant = s(.025, .08), coupure = s(.116, .133), choc = s(.14, .18),
      explosion = s(.17, .24), reprise = s(.36, .55);
    assert.ok(coupure.rms < avant.rms * .30, 'coupure audible');
    assert.ok(choc.aigu > avant.aigu * 1.15 && choc.pic > avant.rms, 'attaque métallique');
    assert.ok(explosion.pic > avant.rms * 1.4, 'détonation');
    assert.ok(reprise.rms > avant.rms * .70, 'retour du moteur');
    // Projection sur l'ordre d'allumage : environ 480 Hz avant, 360–450 Hz après.
    const dominant = (a, b) => {
      let meilleur = 0, energie = -1;
      for (let f = 320; f <= 510; f += 3) {
        let re = 0, im = 0;
        for (let i = Math.round(a * taux); i < Math.round(b * taux); i += 4) {
          const p = 2 * Math.PI * f * i / taux;
          re += gauche[i] * Math.cos(p); im += gauche[i] * Math.sin(p);
        }
        if (re * re + im * im > energie) { energie = re * re + im * im; meilleur = f; }
      }
      return meilleur;
    };
    assert.ok(dominant(.025, .08) - dominant(.34, .42) >= 30, 'régime inférieur après le changement');
  }
});

test('déterminisme, variantes, force et isolation des tableaux', () => {
  const a = charger(), b = charger();
  for (const graine of graines) {
    const o = Object.freeze({ graine, taux: 44100, force: .8, variante: 'montée' });
    const p = a(o), h = empreinte(p);
    assert.equal(empreinte(b(o)), h);
    assert.notEqual(empreinte(a({ ...o, variante: 'autre' })), h);
    p.gauche[10] = 123; p.droite[20] = 123;
    assert.equal(empreinte(a(o)), h);
    const plein = a({ ...o, force: 1 }), demi = a({ ...o, force: .5 });
    assert.ok(Math.abs(statistiques(plein.gauche).rms * .5 - statistiques(demi.gauche).rms) < 1e-7);
    assert.equal(statistiques(a({ ...o, force: 0 }).gauche).pic, 0);
  }
  assert.equal(new Set(graines.map(graine => empreinte(a({ graine })))).size, graines.length);
  for (const o of [null, {}, false, { taux: NaN, graine: Infinity, force: NaN, variante: {} }]) {
    assert.equal(empreinte(a(o)), empreinte(a()));
  }
});

test('coût de synthèse dans le moteur JS natif, après échauffement', () => {
  // La VM isolée instrumentée des autres tests n’est pas le moteur du jeu.
  const precedent = globalThis.BITUME;
  let creer;
  try {
    globalThis.BITUME = {};
    script.runInThisContext();
    creer = globalThis.BITUME.poste[nom].creer;
  } finally {
    if (precedent === undefined) delete globalThis.BITUME;
    else globalThis.BITUME = precedent;
  }
  const o = { taux: 48000, graine: 349, force: 1 };
  for (let i = 0; i < 12; i++) creer(o);
  let meilleur = Infinity;
  for (let bloc = 0; bloc < 3; bloc++) {
    const t = performance.now();
    for (let i = 0; i < 10; i++) creer(o);
    meilleur = Math.min(meilleur, (performance.now() - t) / 6);
  }
  assert.ok(meilleur < 60, meilleur.toFixed(2) + ' ms/s de son');
});
