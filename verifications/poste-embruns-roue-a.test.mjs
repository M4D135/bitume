import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/embruns-roue-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/embruns-roue-a.js' });
const champs = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'duree', 'rayon', 'longueur', 'alpha',
  'taille', 'rupture', 'opacite', 'phase', 'brume', 'type', 'libres'];
const empreinte = e => {
  const h = createHash('sha256');
  for (const k of champs) h.update(new Uint8Array(e[k].buffer));
  return h.update(String(e.graine) + ':' + e.actifs + ':' + e.credit).digest('hex');
};

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  let verrou = false;
  const garde = C => new Proxy(C, { construct(c, args) {
    assert.ok(!verrou, 'allocation de tableau pendant avancer');
    return Reflect.construct(c, args);
  } });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin }, Math: Object.freeze(math),
    Float32Array: garde(Float32Array), Uint8Array: garde(Uint8Array), Uint32Array: garde(Uint32Array),
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['embruns-roue-a', 'temoin']);
  const api = contexte.BITUME.poste['embruns-roue-a'];
  return {
    creer: api.creer,
    avancer(e, dt, v, eau) {
      verrou = true;
      try { return api.avancer(e, dt, v, eau); } finally { verrou = false; }
    }
  };
}
function rouler(api, e, duree, v, eau, hz = 60) {
  for (let i = 0; i < duree * hz; i++) assert.equal(api.avancer(e, 1 / hz, v, eau), e);
  return e;
}
function verifier(e) {
  assert.ok(e.actifs >= 0 && e.actifs <= e.n);
  assert.equal(e.nbLibres + e.actifs, e.n);
  for (const k of champs) {
    assert.equal(e[k].length, e.n, k);
    assert.ok(e[k].every(Number.isFinite), k + ' : ni NaN ni infini');
    assert.ok(e[k] instanceof (k === 'type' ? Uint8Array : k === 'libres' ? Uint32Array : Float32Array));
  }
  const libres = new Set(e.libres.subarray(0, e.nbLibres));
  assert.equal(libres.size, e.nbLibres);
  let actifs = 0;
  for (let i = 0; i < e.n; i++) {
    const t = e.type[i];
    assert.ok(t === 0 || t === 1 || t === 2);
    assert.ok(e.alpha[i] >= 0 && e.alpha[i] <= 1);
    assert.ok(e.brume[i] >= 0 && e.brume[i] <= 1);
    assert.ok(e.rayon[i] >= 0 && e.rayon[i] < .3);
    assert.ok(e.longueur[i] >= 0 && e.longueur[i] <= .091);
    assert.ok(e.y[i] >= 0, 'centre au-dessus du sol');
    if (!t) {
      assert.ok(libres.has(i));
      assert.equal(e.alpha[i], 0);
      assert.equal(e.rayon[i], 0);
    } else {
      actifs++;
      assert.ok(!libres.has(i));
      assert.ok(e.x[i] < 0 && e.vx[i] <= 0, 'gerbe derrière le pneu');
      assert.ok(e.age[i] >= 0 && e.age[i] < e.duree[i]);
      assert.ok(e.taille[i] >= .000349 && e.taille[i] <= .003501);
      assert.equal(t, e.brume[i] >= .5 ? 2 : 1);
    }
  }
  assert.equal(actifs, e.actifs);
}

test('embruns : module autonome, limite de taille, registre et API', () => {
  const api = charger();
  assert.equal(typeof api.creer, 'function');
  assert.equal(typeof api.avancer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
  verifier(api.creer(0, 0));
  assert.equal(api.creer().n, 1024);
  assert.equal(api.creer(-1, 0).n, 0);
  assert.equal(api.creer(5.9, 0).n, 5);
  assert.equal(api.creer(1e9, 0).n, 65536);
});

test('embruns : budget fixe, tableaux réutilisés, pas de réallocation', () => {
  const api = charger(), e = api.creer(1024, 46);
  const refs = champs.map(k => e[k]);
  for (let i = 0; i < 180; i++) {
    api.avancer(e, 1 / 60, i % 60 === 0 ? 100 : 32, i / 180);
    if (i % 15 === 0) verifier(e);
  }
  for (let i = 0; i < champs.length; i++) assert.equal(e[champs[i]], refs[i]);
  verifier(e);
  const autre = api.creer(1024, 46);
  for (const k of champs) assert.notEqual(autre[k].buffer, e[k].buffer);
});

test('embruns : NaN, infinis, gel, vitesse et mouillage hors domaine', () => {
  const api = charger(), e = api.creer(128, NaN);
  const initial = empreinte(e);
  for (const dt of [0, -1, NaN, Infinity, -Infinity, undefined]) api.avancer(e, dt, 32, 1);
  assert.equal(empreinte(e), initial);
  for (const v of [0, -10, NaN, Infinity, undefined]) rouler(api, e, 1, v, 1);
  assert.equal(e.actifs, 0);
  for (const eau of [0, -1, NaN, Infinity, undefined]) rouler(api, e, 1, 40, eau);
  assert.equal(e.actifs, 0);
  api.avancer(e, 1e9, 1e9, 1e9);
  verifier(e);
  const zero = api.creer(0, 'zero');
  rouler(api, zero, 1, 100, 1);
  verifier(zero);
});

test('embruns : cône, cotes du contact, gouttes puis brouillard', () => {
  const api = charger(), e = api.creer(4500, 46);
  api.avancer(e, 1 / 120, 32, .94);
  assert.ok(e.actifs > 0);
  for (let i = 0; i < e.n; i++) if (e.type[i]) {
    assert.equal(e.type[i], 1);
    assert.ok(e.x[i] >= -.24 && e.x[i] <= -.045);
    assert.ok(e.y[i] >= .017 && e.y[i] <= .159);
    assert.ok(Math.abs(e.z[i]) <= .181);
  }
  rouler(api, e, 3, 32, .94);
  verifier(e);
  let gouttes = 0, brumes = 0, xmin = 0, ymax = 0, zmin = 0, zmax = 0, xg = 0, xb = 0;
  for (let i = 0; i < e.n; i++) if (e.type[i] && e.alpha[i] > 0) {
    xmin = Math.min(xmin, e.x[i]); ymax = Math.max(ymax, e.y[i]);
    zmin = Math.min(zmin, e.z[i]); zmax = Math.max(zmax, e.z[i]);
    if (e.type[i] === 1) { gouttes++; xg += e.x[i]; }
    else { brumes++; xb += e.x[i]; assert.ok(e.rayon[i] > .01); }
  }
  assert.ok(gouttes > 500 && brumes > 500);
  assert.ok(xb / brumes < xg / gouttes - 2, 'brouillard plus loin que les gouttes');
  assert.ok(xmin < -10 && xmin > -18);
  assert.ok(ymax > 1 && ymax < 2.2);
  assert.ok(zmax - zmin > 1.5 && zmax - zmin < 4);
});

test('embruns : sec, faible mouillage, pluie, arrêt et recyclage intégral', () => {
  const api = charger(), n = 1200;
  const sec = rouler(api, api.creer(n, 5), 2, 32, 0);
  const humide = rouler(api, api.creer(n, 5), 2, 32, .22);
  const pluie = rouler(api, api.creer(n, 5), 2, 32, .95);
  const lent = rouler(api, api.creer(n, 5), 2, 5, .95);
  assert.equal(sec.actifs, 0);
  assert.ok(humide.actifs > 0 && humide.actifs < pluie.actifs / 3);
  assert.ok(lent.actifs < pluie.actifs / 3);
  rouler(api, pluie, 1, 0, 0);
  assert.equal(pluie.actifs, 0);
  assert.equal(pluie.nbLibres, n);
  verifier(pluie);
  rouler(api, pluie, 2, 50, 1);
  assert.ok(pluie.actifs > 0);
  verifier(pluie);
});

test('embruns : déterminisme intercalé, graines et cadence 30/60/120', () => {
  const a = charger(), b = charger();
  for (const graine of [0, 46, -17, 0xffffffff, 'pluie', '']) {
    const e = rouler(a, a.creer(128, graine), 1, 31, .75, 30);
    rouler(a, a.creer(23, 'intercalaire'), 1, 50, 1);
    const f = rouler(b, b.creer(128, graine), 1, 31, .75, 60);
    const g = rouler(a, a.creer(128, graine), 1, 31, .75, 120);
    assert.equal(empreinte(e), empreinte(f));
    assert.equal(empreinte(e), empreinte(g));
  }
  const a1 = rouler(a, a.creer(64, 1), 1, 32, 1);
  const a2 = rouler(a, a.creer(64, 2), 1, 32, 1);
  assert.notEqual(empreinte(a1), empreinte(a2));
});
