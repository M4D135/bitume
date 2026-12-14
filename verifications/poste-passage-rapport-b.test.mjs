import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'passage-rapport-b';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
const graines = [0, 1, 442, -17, 0xffffffff, 'boîte', ''];
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit, fetch: interdit,
    Image: interdit, document: undefined, require: interdit,
    performance: Object.freeze({ now: interdit }), crypto: Object.freeze({ getRandomValues: interdit }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste[nom].creer };
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifier(s, taux) {
  const n = Math.round(taux * .6);
  assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
  let crete = 0;
  for (const a of [s.gauche, s.droite]) {
    assert.ok(a instanceof Float32Array);
    assert.equal(a.length, n);
    assert.equal(Math.abs(a[0]), 0); assert.equal(Math.abs(a[n - 1]), 0);
    assert.ok(Math.abs(a[1]) < .001 && Math.abs(a[n - 2]) < .001, 'bords sans clic');
    let somme = 0;
    for (const v of a) {
      assert.ok(Number.isFinite(v), 'ni NaN ni infini');
      crete = Math.max(crete, Math.abs(v)); somme += v;
    }
    assert.ok(Math.abs(somme / n) < 1e-7, 'pas de composante continue');
  }
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
  assert.ok(crete < .9, 'crête sous 0,9');
  return crete;
}
function rms(a, taux, debut, fin) {
  let s = 0, n = 0;
  for (let i = Math.round(taux * debut); i < Math.round(taux * fin); i++) { s += a[i] ** 2; n++; }
  return Math.sqrt(s / n);
}
function frequence(a, taux, debut, fin) {
  let meilleur = 0, frequence = 0;
  const i0 = Math.round(debut*taux), n = Math.round(fin*taux) - i0;
  for (let f = 280; f <= 570; f += 5) {
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const v = a[i0+i] * (.5-.5*Math.cos(2*Math.PI*i/(n-1)));
      const ph = 2*Math.PI*f*i/taux; x += v*Math.cos(ph); y += v*Math.sin(ph);
    }
    const e = x*x+y*y;
    if (e > meilleur) { meilleur = e; frequence = f; }
  }
  return frequence;
}

test('module autonome, taille et registre', () => {
  const { contexte, creer } = charger();
  assert.equal(typeof creer, 'function');
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|XMLHttpRequest|WebSocket)\b/);
});
test('durée 0,6 s, stéréo, valeurs finies, crête et zéro DC', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of graines) assert.ok(verifier(creer({ taux, graine }), taux) > .2);
  }
});
test('coupure, boîte, explosion, reprise à régime inférieur', () => {
  const { creer } = charger(), taux = 48000;
  const { gauche: a } = creer({ taux, graine: 442 });
  const avant = rms(a, taux, .025, .100), coupure = rms(a, taux, .132, .145);
  const boite = rms(a, taux, .152, .177), pop = rms(a, taux, .211, .235);
  const reprise = rms(a, taux, .36, .51);
  assert.ok(coupure < avant * .25, 'coupure franche');
  assert.ok(boite > coupure * 3 && pop > coupure * 3, 'deux impacts distincts');
  assert.ok(reprise > avant * .65, 'reprise de couple');
  const f1 = frequence(a, taux, .03, .10), f2 = frequence(a, taux, .39, .50);
  assert.ok(f1 >= 450 && f1 <= 550 && f2 >= 320 && f2 <= 420 && f2 < f1 * .85);
});
test('stéréo asymétrique et non inversée', () => {
  const { creer } = charger();
  for (const graine of graines) {
    const { gauche: g, droite: d } = creer({ graine });
    let diff = 0, energie = 0, produit = 0;
    for (let i = 0; i < g.length; i++) { diff += (g[i]-d[i])**2; energie += g[i]**2+d[i]**2; produit += g[i]*d[i]; }
    assert.ok(diff/energie > .0005 && diff/energie < .3 && produit > 0);
  }
});
test('force silencieuse, linéaire et bornée', () => {
  const { creer } = charger();
  const fort = creer({ force: 1 }), faible = creer({ force: .3 });
  for (const c of ['gauche', 'droite']) {
    for (let i=0;i<fort[c].length;i++) assert.ok(Math.abs(faible[c][i]-.3*fort[c][i]) < 5e-8);
  }
  assert.equal(verifier(creer({ force: 0 }), 48000), 0);
  assert.equal(empreinte(creer({ force: -1 })), empreinte(creer({ force: 0 })));
  assert.equal(empreinte(creer({ force: 2 })), empreinte(fort));
});
test('graines, variantes et déterminisme entre VM', () => {
  const a = charger(), b = charger(), vus = new Set();
  for (const graine of graines) {
    for (const variante of [0, 1, 'court']) {
      const o = Object.freeze({ graine, variante, taux: 44100 });
      const s = empreinte(a.creer(o));
      a.creer({ graine: 123 });
      assert.equal(empreinte(a.creer(o)), s); assert.equal(empreinte(b.creer(o)), s);
      vus.add(s);
    }
  }
  assert.equal(vus.size, graines.length * 3);
});
test('replis hors domaine et absence de tampon partagé', () => {
  const { creer } = charger();
  const attendu = empreinte(creer());
  for (const o of [null, {}, false, { taux: NaN }, { taux: 0 }, { taux: Infinity }, { force: NaN }, { graine: {} }, { variante: Infinity }]) assert.equal(empreinte(creer(o)), attendu);
  const a = creer(), b = creer(); a.gauche.fill(0); a.droite.fill(0);
  assert.equal(empreinte(b), attendu); assert.equal(empreinte(creer()), attendu);
});
test('budget CPU amorti : moins de 60 ms par seconde de son', () => {
  const { creer } = charger();
  for (const taux of [48000, 192000]) {
    for (let i=0;i<5;i++) creer({ taux, graine: i });
    const temps = [];
    for (let i=0;i<9;i++) { const t=performance.now(); creer({ taux, graine: i+50 }); temps.push((performance.now()-t)/.6); }
    temps.sort((a,b)=>a-b);
    assert.ok(temps[4]<60, 'médiane : '+temps[4].toFixed(2)+' ms/s à '+taux+' Hz');
  }
});
