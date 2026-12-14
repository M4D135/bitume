import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';

const source = readFileSync(new URL('../src/poste/son-glisse.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-glisse.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, document: undefined, window: undefined,
    AudioContext: interdit, Float32Array }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-glisse', 'temoin']);
  return contexte.BITUME.poste['son-glisse'];
}
const proche = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
function signal(api, taux, position, vitesse, taille = 128) {
  const e = api.creer({ taux, taille });
  const n = Math.ceil(taux / taille) * taille;
  const s = new Float32Array(n);
  for (let i = 0; i < n; i += taille) {
    api.rendre(e, position, vitesse);
    s.set(e.gauche, i);
  }
  return s;
}

test('son-glisse : registre autonome, taille et fonctions pures bornées', () => {
  const a = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  for (const [p, hz] of [[-1,200],[0,200],[.25,450],[.5,700],[1,1200],[2,1200],[NaN,200],[Infinity,200]]) {
    assert.equal(a.frequence(p), hz);
  }
  for (const [v, g] of [[0,0],[.5,.11],[-.5,.11],[1,.22],[99,.22],[NaN,0],[Infinity,0]]) {
    proche(a.volume(v), g, 1e-12);
  }
  const e = a.creer({ taux: NaN, taille: Infinity });
  assert.equal(e.taux, 48000);
  assert.equal(e.taille, 128);
  assert.ok(e.gauche instanceof Float32Array && e.droite instanceof Float32Array);
  assert.notEqual(e.gauche, e.droite);
  assert.equal(a.creer({ taux: -1, taille: -1 }).taux, 8000);
  assert.equal(a.creer({ taux: 1e9, taille: 1e9 }).taille, 4096);
  assert.doesNotMatch(source, /\b(?:new AudioContext|Math\.random|Date\s*\(|fetch\s*\()/);
});

test('son-glisse : fréquences réelles, crête, composante continue et gain', () => {
  const a = charger();
  for (const taux of [8000, 44100, 48000, 96000, 192000]) {
    for (const position of [0,.25,.5,.75,1]) {
      const s = signal(a, taux, position, 1).subarray(Math.round(.1 * taux));
      let passages = 0, somme = 0, max = 0;
      for (let i = 0; i < s.length; i++) {
        const x = s[i];
        assert.ok(Number.isFinite(x));
        if (i && s[i - 1] <= 0 && x > 0) passages++;
        somme += x;
        max = Math.max(max, Math.abs(x));
      }
      proche(passages * taux / s.length, a.frequence(position), 2);
      assert.ok(max <= .220001 && max > .20);
      assert.ok(Math.abs(somme / s.length) < .001);
    }
  }
  const fort = signal(a, 48000, .5, 1).subarray(4800);
  const doux = signal(a, 48000, .5, -.25).subarray(4800);
  proche(rms(doux) / rms(fort), .25, 1e-6);
});

test('son-glisse : continuité interblocs, balayage et tableaux réutilisés', () => {
  const a = charger(), e = a.creer({ taille: 128 }), g = e.gauche, d = e.droite;
  let dernier = 0, saut = 0;
  for (let j = 0; j < 375; j++) {
    const p = j < 180 ? j / 180 : 1 - (j - 180) / 195;
    assert.equal(a.rendre(e, p, .75), e);
    assert.equal(e.gauche, g);
    assert.equal(e.droite, d);
    for (let i = 0; i < g.length; i++) {
      assert.equal(g[i], d[i]);
      saut = Math.max(saut, Math.abs(g[i] - dernier));
      dernier = g[i];
    }
    assert.ok(e.phase >= 0 && e.phase < 1 && e.hz >= 200 && e.hz <= 1200);
  }
  assert.ok(saut < .028, 'pas de rupture de phase pendant le glissement');
  assert.deepEqual(signal(a, 48000, .73, .8, 128).subarray(0,48000),
    signal(a, 48000, .73, .8, 256).subarray(0,48000));
});

test('son-glisse : extinction sans clic en 1,5 ms, vitesse nulle et redémarrage', () => {
  const a = charger(), e = a.creer();
  for (const mode of [0,1,2,3]) {
    for (let i = 0; i < 40; i++) a.rendre(e, .5, 1);
    assert.ok(rms(e.gauche) > .1);
    const avant = e.gauche[e.taille - 1];
    if (mode === 0) a.arreter(e);
    if (mode === 1) a.rendre(e, .5, 1, false);
    if (mode === 2) a.rendre(e, .5, 0);
    if (mode === 3) a.rendre(e, NaN, NaN);
    assert.ok(Math.abs(e.gauche[0] - avant) < .035, 'phase conservée à la coupure');
    assert.ok(e.gauche.subarray(e.dureeArret - 1).every(x => x === 0));
    assert.deepEqual(e.gauche, e.droite);
    a.arreter(e);
    assert.ok(e.gauche.every(x => x === 0) && e.droite.every(x => x === 0));
    assert.equal(e.amplitude, 0);
    assert.equal(e.phase, 0);
    assert.equal(e.actif, false);
    a.rendre(e, .5, 1);
    assert.equal(e.gauche[0], 0);
    assert.ok(Math.abs(e.gauche[1]) < .001);
  }
});

test('son-glisse : extinction indépendante des blocs et reprise pendant le fondu', () => {
  const a = charger(), long = a.creer({ taille: 128 }), court = a.creer({ taille: 16 });
  for (let i = 0; i < 40; i++) {
    a.rendre(long, 1, 1);
    for (let j = 0; j < 8; j++) a.rendre(court, 1, 1);
  }
  a.arreter(long);
  const concat = new Float32Array(128);
  for (let j = 0; j < 8; j++) {
    a.arreter(court);
    concat.set(court.gauche, j * 16);
  }
  assert.deepEqual(concat, long.gauche);
  assert.equal(court.actif, false);
  for (let i = 0; i < 40; i++) a.rendre(court, .5, 1);
  a.arreter(court);
  assert.ok(court.reste > 0);
  const dernier = court.gauche[15];
  a.rendre(court, .9, .8);
  assert.equal(court.reste, 0);
  assert.ok(Math.abs(court.gauche[0] - dernier) < .035);
});

test('son-glisse : déterminisme, instances isolées et valeurs invalides', () => {
  const a = charger(), b = charger(), x = a.creer(), y = b.creer();
  const z = a.creer();
  for (const p of [0,.5,1,NaN,Infinity,-5,2,.81]) {
    a.rendre(x, p, .7);
    a.rendre(z, .13, -1);
    b.rendre(y, p, .7);
    assert.deepEqual(x.gauche, y.gauche);
    assert.deepEqual(x.droite, y.droite);
    assert.ok(x.gauche.every(Number.isFinite));
  }
  assert.notEqual(x.gauche, z.gauche);
});

test('son-glisse : coût inférieur à 60 ms par seconde de PCM', () => {
  const a = charger(), e = a.creer({ taux: 48000, taille: 128 });
  const tour = () => { for (let i = 0; i < 375; i++) a.rendre(e, i / 375, .75); };
  for (let i = 0; i < 4; i++) tour();
  const mesures = [];
  for (let j = 0; j < 5; j++) { const debut = performance.now(); tour(); mesures.push(performance.now() - debut); }
  mesures.sort((a,b) => a-b);
  console.log(`Calcul PCM : ${mesures[2].toFixed(2)} ms/s (médiane)`);
  assert.ok(mesures[2] < 60, `médiane : ${mesures[2].toFixed(2)} ms/s`);
});
