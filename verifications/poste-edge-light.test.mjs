import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/edge-light.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/edge-light.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const proche = (a, b, tol = 1e-12) => assert.ok(Math.abs(a-b) <= tol, a + ' != ' + b);
const n = Object.freeze([0, 0, 1]);
const v = c => [Math.sqrt(1-c*c), 0, c];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, poste: contexte.BITUME.poste['edge-light'] };
}

test('edge-light : registre isolé, module autonome et taille', () => {
  const { contexte, poste } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['edge-light', 'temoin']);
  for (const nom of ['creer', 'fresnel', 'intensite', 'evaluer']) assert.equal(typeof poste[nom], 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|new)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('edge-light : réponse angulaire rasante, continue et bornée', () => {
  const { poste } = charger();
  assert.equal(poste.fresnel(1), 0);
  assert.equal(poste.fresnel(-.01), 0);
  assert.ok(poste.fresnel(0) > .8 && poste.fresnel(0) < 1);
  assert.ok(poste.fresnel(.75) < .02, 'face peu éclairée');
  assert.ok(poste.fresnel(.1) > .45, 'biseau brillant');
  let avant = Infinity;
  for (let k=0; k<=1000; k++) {
    const c = k/1000, i = poste.fresnel(c);
    assert.ok(Number.isFinite(i) && i >= 0 && i <= 1 && i <= avant);
    if (k) assert.ok(avant-i < .006, 'pas de saut sur la face visible');
    proche(poste.intensite(n, v(c)), i);
    avant = i;
  }
});

test('edge-light : invariance de repère et de longueur des normales et vues', () => {
  const { poste } = charger();
  for (const c of [0, .1, .4, .75, 1]) {
    const a = poste.intensite(n, v(c));
    for (const s of [Number.MIN_VALUE, 1e-250, 1, 1e250, Number.MAX_VALUE]) {
      proche(poste.intensite([0, 0, s], v(c)), a);
    }
    for (const s of [1e-250, 1, 1e250]) {
      proche(poste.intensite(n, v(c).map(x => s*x)), a);
    }
    for (const theta of [-1, 0, .33, 2.7]) {
      const rot = p => [p[0]*Math.cos(theta)+p[2]*Math.sin(theta), p[1], -p[0]*Math.sin(theta)+p[2]*Math.cos(theta)];
      // À la silhouette exacte, les arrondis peuvent placer un point au dos.
      if (c > 0) proche(poste.intensite(rot(n), rot(v(c))), a);
    }
  }
});

test('edge-light : zéro, dos et données invalides éteignent sans NaN', () => {
  const { poste } = charger();
  const sortie = new Float32Array(4);
  for (const p of [undefined, null, [], [0,0,0], [1,2], [NaN,0,1], [0,Infinity,1], ['0',0,1]]) {
    assert.equal(poste.intensite(p,n), 0);
    assert.equal(poste.intensite(n,p), 0);
    sortie.fill(123);
    assert.equal(poste.evaluer(p,n,sortie), sortie);
    assert.deepEqual([...sortie], [0,0,0,0]);
  }
  for (const c of [NaN, Infinity, -Infinity, undefined, '0', -1]) assert.equal(poste.fresnel(c), 0);
  assert.equal(poste.intensite(n,[0,0,-1]), 0);
  assert.equal(poste.evaluer(n,n,null), null);
  assert.equal(poste.evaluer(n,n,new Float32Array(3)), null);
});

test('edge-light : intensité, épaisseur métrique et couleur ambre linéaire', () => {
  const { poste } = charger();
  const sortie = new Float64Array(4);
  for (const c of [0,.15,.4,.7,1]) for (const e of [0,.003,.006,.012]) {
    const i = poste.fresnel(c,1,e);
    proche(poste.fresnel(c,.5,e), i*.5);
    assert.equal(poste.fresnel(c,0,e), 0);
    assert.equal(poste.fresnel(c,-1,e), 0);
    proche(poste.fresnel(c,2,e), i);
    assert.equal(poste.evaluer(n,v(c),sortie,1,e), sortie);
    assert.ok(sortie.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
    proche(sortie[0], i); proche(sortie[3], i);
    assert.ok(sortie[0] >= sortie[1] && sortie[1] >= sortie[2]);
  }
  assert.ok(poste.fresnel(.1,1,.012) > poste.fresnel(.1,1,.006));
  proche(poste.fresnel(.1,1,1), poste.fresnel(.1,1,.012));
  proche(poste.fresnel(.1,1,-1), poste.fresnel(.1,1,0));
  proche(poste.fresnel(.1,NaN,Infinity), poste.fresnel(.1));
  poste.evaluer(n,v(.4),sortie);
  const vert = sortie[1]/sortie[0];
  poste.evaluer(n,v(0),sortie);
  assert.ok(sortie[1]/sortie[0] > vert, 'coeur plus clair à la silhouette');
});

test('edge-light : sorties réutilisées et absence de mémoire partagée', () => {
  const { poste } = charger();
  const options = Object.freeze({ force:.65, epaisseur:.009 });
  const a = poste.creer(options), b = poste.creer(options);
  const sortie = new Float32Array(5), autre = new Float32Array(4), vue = [0,0,1];
  sortie[4] = 123;
  assert.ok(Object.isFrozen(a));
  b.evaluer(n,v(.2),autre);
  const avant = empreinte(autre);
  for (let j=0; j<20000; j++) {
    vue[2] = j%100/100; vue[0] = Math.sqrt(1-vue[2]*vue[2]);
    assert.equal(a.evaluer(n,vue,sortie), sortie);
    proche(sortie[3], a.intensite(n,vue), 1e-7);
    proche(a.fresnel(vue[2]), a.intensite(n,vue));
    assert.equal(sortie[4], 123);
  }
  assert.equal(empreinte(autre), avant);
  assert.deepEqual(options, { force:.65, epaisseur:.009 });
});

test('edge-light : déterminisme entre VM et paramètres hors domaine', () => {
  const a = charger().poste, b = charger().poste;
  for (const o of [undefined, null, {}, {force:0}, {force:NaN,epaisseur:NaN}, {force:.8,epaisseur:.004}]) {
    const aa = a.creer(o), bb = b.creer(o), t = new Float64Array(4), s = new Float64Array(4);
    for (let k=0; k<=100; k++) {
      const vue = v(k/100);
      aa.evaluer(n,vue,t); bb.evaluer(n,vue,s);
      assert.equal(empreinte(t), empreinte(s));
      a.evaluer(n,v(.33),new Float64Array(4));
      aa.evaluer(n,vue,s);
      assert.equal(empreinte(t), empreinte(s));
    }
  }
});
