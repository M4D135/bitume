import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'embruns-roue-c';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
const champs = ['x','y','z','vx','vy','vz','age','duree','rayon','opacite',
  'allongement','brume','rayonInitial','rupture','teinte','tourbillon','phase'];
const empreinte = e => createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit,
    BITUME: { poste: { temoin } }, fetch: interdit, Image: interdit, require: interdit,
    XMLHttpRequest: interdit, WebSocket: interdit, performance: { now: interdit } },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return { contexte, p: contexte.BITUME.poste[nom] };
}
function rouler(p, e, duree, hz, vitesse, eau) {
  for (let i = 0; i < Math.round(duree * hz); i++) assert.equal(p.avancer(e, 1 / hz, vitesse, eau), e);
  return e;
}
function verifier(e) {
  let actifs = 0, gouttes = 0, brouillard = 0;
  for (const k of champs) {
    assert.ok(ArrayBuffer.isView(e[k]));
    assert.equal(e[k].length, e.n);
    for (const v of e[k]) assert.ok(Number.isFinite(v), k + ' non fini');
  }
  for (let i = 0; i < e.n; i++) {
    assert.ok(e.phase[i] <= 2);
    assert.ok(e.opacite[i] >= 0 && e.opacite[i] <= .9);
    assert.ok(e.brume[i] >= 0 && e.brume[i] <= 1);
    if (!e.phase[i]) { assert.equal(e.opacite[i], 0); continue; }
    actifs++;
    if (e.phase[i] === 1) gouttes++; else brouillard++;
    assert.ok(e.x[i] <= 0 && e.x[i] >= -150, 'sillage derrière le contact');
    assert.ok(e.y[i] >= 0 && e.y[i] <= 20, 'hors sol et hauteur bornée');
    assert.ok(Math.abs(e.z[i]) <= 20, 'largeur bornée');
    assert.ok(e.rayon[i] > 0 && e.rayon[i] <= .34, 'rayon borné');
    assert.ok(e.age[i] >= 0 && e.age[i] < e.duree[i] && e.duree[i] < 1.5);
    assert.ok(e.allongement[i] >= 1 && e.allongement[i] <= 5);
  }
  assert.equal(e.actifs, actifs);
  return { actifs, gouttes, brouillard };
}
test('module autonome, taille et stockage bornés', () => {
  const { p } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|Math\s*\.\s*random/);
  for (const n of [0, 1, 12, 768, 32768]) {
    const e = p.creer(n, 0);
    assert.equal(e.n, n);
    assert.equal(champs.reduce((s, k) => s + e[k].byteLength, 0), 65 * n);
    assert.equal(verifier(e).actifs, 0);
  }
  assert.equal(p.creer(-1).n, 0);
  assert.equal(p.creer(1e9).n, 32768);
});
test('gerbe, gouttes et brouillard : bornes à plusieurs allures', () => {
  const { p } = charger();
  for (const graine of [0, 529, -17, 'pluie']) for (const v of [3, 35, 120]) {
    const e = p.creer(512, graine);
    for (let j = 0; j < 5; j++) { rouler(p, e, .4, 60, v, 1); verifier(e); }
    if (v >= 35) {
      const a = verifier(e);
      assert.ok(a.gouttes > 20 && a.brouillard > 20);
      assert.ok(e.z.some((z, i) => e.phase[i] && z > .18));
      assert.ok(e.z.some((z, i) => e.phase[i] && z < -.18));
    }
  }
});
test('débit dépend de la vitesse et de la pluie ; arrêt et extinction sans trace', () => {
  const { p } = charger();
  const faire = (v, eau) => rouler(p, p.creer(1024, 529), 2, 60, v, eau);
  assert.equal(faire(0, 1).actifs, 0);
  assert.equal(faire(35, 0).actifs, 0);
  const faible = faire(35, .15), fort = faire(35, 1);
  assert.ok(fort.actifs > 3 * faible.actifs);
  assert.ok(faire(5, 1).actifs < fort.actifs);
  rouler(p, fort, 2, 60, 35, 0);
  assert.equal(verifier(fort).actifs, 0);
  assert.ok(fort.opacite.every(x => x === 0));
});
test('même graine et pas fixe : 30/60/120 Hz, VM indépendantes', () => {
  const { p } = charger(), q = charger().p;
  const a = rouler(p, p.creer(256, 'pluie'), 2, 30, 35, .8);
  const b = rouler(q, q.creer(256, 'pluie'), 2, 60, 35, .8);
  const c = rouler(p, p.creer(256, 'pluie'), 2, 120, 35, .8);
  assert.equal(empreinte(a), empreinte(b));
  assert.equal(empreinte(a), empreinte(c));
  assert.notEqual(empreinte(a), empreinte(rouler(p, p.creer(256, 8), 2, 60, 35, .8)));
  assert.notEqual(a.x, b.x);
  assert.equal(empreinte(p.creer(12, NaN)), empreinte(p.creer(12)));
});
test('avancer ne remplace ni ne crée de tableaux ; entrées invalides inoffensives', () => {
  const { p, contexte } = charger();
  const e = p.creer(512, 0), ref = champs.map(k => e[k]);
  vm.runInContext('Float32Array = Uint8Array = Array = ArrayBuffer = function(){throw Error("allocation");}', contexte);
  const initial = empreinte(e);
  for (const dt of [0, -1, NaN, Infinity, undefined]) p.avancer(e, dt, 35, 1);
  assert.equal(empreinte(e), initial);
  rouler(p, e, 2, 60, 35, 1);
  for (const v of [NaN, Infinity, -100, 1e99]) p.avancer(e, 1e99, v, v);
  verifier(e);
  champs.forEach((k, i) => assert.equal(e[k], ref[i]));
});
