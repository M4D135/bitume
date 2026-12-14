import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/etincelles-frottement.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/etincelles-frottement.js' });
const nom = 'etincelles-frottement';
const contact = Object.freeze({ type: 'jante', force: 1, vitesse: 35, x: 0, y: .015, z: 0 });
const graines = [0, 1, 46, -17, 0xffffffff, 'ferro', '', NaN];
const champs = ['positions', 'trainees', 'couleurs', 'largeurs', 'opacites', 'emissions', 'ages', 'ids'];
const triples = new Set(champs.slice(0, 3));
function charger() {
  const interdit = (n) => () => { throw new Error('Dépendance interdite : ' + n); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), document: undefined,
    performance: { now: interdit('performance.now') }, crypto: { getRandomValues: interdit('crypto') } },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return { api: contexte.BITUME.poste[nom], contexte };
}
function empreinte(s) {
  return createHash('sha256').update(JSON.stringify([s.nombre, ...champs.map(c => Array.from(s[c].subarray(0, s.nombre * (triples.has(c) ? 3 : 1))))])).digest('hex');
}
const proche = (a, b, e = 2e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ≈ ' + b);

test('enveloppe autonome, taille et constantes physiques', () => {
  const { api } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(api.duree, .3);
  assert.equal(api.gravite, 9.81);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);
});
test('budget fixe, valeurs finies, couleurs et trajectoires au-dessus du sol', () => {
  const { api } = charger();
  for (const graine of graines) for (const type of ['jante', 'disque', 'pedale']) {
    const e = api.creer({ graine });
    for (const t of [.001, .1, .3, 1, 99999.5]) {
      const s = api.evaluer(e, t, { ...contact, type });
      assert.ok(s.nombre >= 0 && s.nombre <= 72);
      if (t >= .3) assert.ok(s.nombre >= 68);
      for (const c of champs) {
        assert.equal(s[c].length, 72 * (triples.has(c) ? 3 : 1));
        assert.ok(s[c].every(Number.isFinite), c);
      }
      for (let i = 0; i < s.nombre; i++) {
        const p = i * 3;
        assert.ok(s.ages[i] >= 0 && s.ages[i] < .30000002);
        assert.ok(s.positions[p + 1] >= 0 && s.trainees[p + 1] >= 0);
        assert.ok(s.couleurs[p] >= s.couleurs[p + 1] && s.couleurs[p + 1] >= s.couleurs[p + 2] && s.couleurs[p + 2] >= 0);
        assert.ok(s.largeurs[i] > 0 && s.largeurs[i] < .003);
        assert.ok(s.opacites[i] > 0 && s.opacites[i] <= 1);
        assert.ok(s.emissions[i] > 0 && s.emissions[i] <= 7.3);
      }
    }
  }
  const limite = api.creer({ capacite: 5 });
  assert.equal(api.evaluer(limite, 1, contact).nombre, 5);
});
test('gravité 9,81 m/s², refroidissement et extinction exacte', () => {
  const { api } = charger();
  const e = api.creer({ graine: 12 });
  const c = { ...contact, debut: 0, fin: .05 };
  const a = api.evaluer(e, .06, c), id = a.ids[0], y0 = a.positions[1], vert0 = a.couleurs[1];
  const b = api.evaluer(e, .11, c), j = b.ids.subarray(0, b.nombre).indexOf(id);
  assert.ok(j >= 0);
  const y1 = b.positions[3*j+1];
  assert.ok(b.couleurs[3*j+1] < vert0);
  const d = api.evaluer(e, .16, c), k = d.ids.subarray(0, d.nombre).indexOf(id);
  assert.ok(k >= 0);
  proche(d.positions[3*k+1] - 2*y1 + y0, -9.81 * .05**2);
  assert.equal(api.evaluer(e, .35, c).nombre, 0);
  assert.equal(api.evaluer(e, -.1, c).nombre, 0);
});
test('contact intermittent, glissement et charge modulent la densité', () => {
  const { api } = charger();
  const e = api.creer({ graine: 46 });
  const fort = api.evaluer(e, 1, contact).nombre;
  const faible = api.evaluer(e, 1, { ...contact, force: .2 }).nombre;
  assert.ok(faible > 0 && faible < fort);
  assert.ok(api.evaluer(e, 1, { ...contact, vitesse: 2 }).nombre < fort);
  for (const c of [null, {}, { ...contact, force: 0 }, { ...contact, vitesse: 0 }, { ...contact, debut: 2 }, { ...contact, fin: .4 }]) assert.equal(api.evaluer(e, 1, c).nombre, 0);
  assert.ok(api.evaluer(e, 1, { ...contact, debut: .9, fin: .95 }).nombre > 0);
});
test('repère métrique et direction orientable, mouvement de la source', () => {
  const { api } = charger();
  const e = api.creer({ graine: 12 });
  const a = api.evaluer(e, .5, { ...contact, dx: 1, dz: 0 });
  const id = a.ids[0], px = a.positions[0], pz = a.positions[2];
  const b = api.evaluer(e, .5, { ...contact, dx: 1, dz: 0, x: 3, z: -2, vx: 10, instant: .5 });
  assert.equal(b.ids[0], id);
  proche(b.positions[0] - px, 3);
  proche(b.positions[2] - pz, -2);
  const r = api.evaluer(e, .5, { ...contact, dx: 0, dz: 1 });
  assert.ok(r.positions[2] > 0);
});
test('déterminisme, indépendance de la cadence, saisons sans effet et buffers réutilisés', () => {
  const { api, contexte } = charger();
  const autre = charger().api;
  const e = api.creer({ graine: 'ferro' }), f = autre.creer({ graine: 'ferro' });
  const s = api.evaluer(e, 1, contact), refs = champs.map(c => s[c]), attendu = empreinte(s);
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) assert.equal(empreinte(api.evaluer(e, 1, { ...contact, saison })), attendu);
  api.evaluer(e, .1, contact);
  assert.equal(empreinte(api.evaluer(e, 1, contact)), attendu);
  assert.equal(empreinte(autre.evaluer(f, 1, contact)), attendu);
  assert.notEqual(empreinte(api.evaluer(api.creer({ graine: 'autre' }), 1, contact)), attendu);
  const destination = api.creer({ graine: 0 }).sortie;
  contexte.Float32Array = contexte.Float64Array = () => { throw new Error('allocation par image'); };
  assert.equal(api.evaluer(e, 1, contact), s);
  champs.forEach((c, i) => assert.equal(s[c], refs[i]));
  assert.equal(api.evaluer(e, 1, contact, destination), destination);
  assert.equal(empreinte(destination), attendu);
});
test('entrées non finies : repli sûr', () => {
  const { api } = charger();
  const e = api.creer({ graine: NaN, capacite: Infinity });
  for (const t of [NaN, Infinity, -Infinity, 1e20]) assert.equal(api.evaluer(e, t, contact).nombre, 0);
  const s = api.evaluer(e, 1, { ...contact, x: NaN, y: Infinity, z: -Infinity, dx: 0, dz: 0, vx: Infinity, instant: NaN, sol: NaN });
  assert.ok(s.nombre > 0);
  for (const c of champs) assert.ok(s[c].every(Number.isFinite));
});
