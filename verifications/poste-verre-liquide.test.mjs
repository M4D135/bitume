import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/verre-liquide.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/verre-liquide.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const proche = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);
const vue = [.28, .12, 1], lumiere = [-.45, .65, .6];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, document: undefined,
    fetch: interdit('fetch'), Image: interdit('Image'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), require: interdit('require'), setTimeout: interdit('setTimeout'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['temoin', 'verre-liquide']);
  return contexte.BITUME.poste['verre-liquide'];
}
const api = charger();
const optique = () => new Float64Array(api.tailleOptique);
const lire = (v, u = .5, t = .5, camera = vue, soleil = lumiere) => v.evaluer(u, t, camera, soleil, optique());

test('verre : contrat autonome, paramètres métriques, budget et copie de la teinte', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const teinte = [.8, .9, 1], v = api.creer({ teinte });
  assert.equal(v.ior, 1.52); assert.equal(v.epaisseur, .008);
  assert.equal(v.largeur, .32); assert.equal(v.hauteur, .16);
  assert.ok(v.chanfrein < v.epaisseur && v.rayon <= v.hauteur / 2);
  teinte[0] = 0;
  assert.equal(v.teinte[0], .8); assert.ok(Object.isFrozen(v.teinte));
  assert.ok(Object.isFrozen(v)); assert.equal(api.tailleOptique, 18);
  assert.ok(!/Math\.random\s*\(|\bDate\s*\(|\bnew\s+(?:Array|Float32Array|Float64Array)\b/.test(source));
});

test('verre : deux interfaces de Fresnel et Beer-Lambert à incidence normale', () => {
  const v = api.creer({ epaisseur: .01, teinte: [.6, .8, 1] });
  const o = lire(v, .5, .5, [0, 0, 1]);
  proche(o[0], 1); proche(o[17], .01);
  for (let k = 0; k < 3; k++) { proche(o[4 + 2*k], .5); proche(o[5 + 2*k], .5); }
  const f = ((1.52 - 1) / (1.52 + 1)) ** 2;
  proche(o[11], 2 * f / (1 + f));
  proche(o[14], (1 - o[11]) * .8);
  const plus = lire(api.creer({ epaisseur: .02, teinte: [.6, .8, 1] }), .5, .5, [0, 0, 1]);
  proche(plus[14], (1 - o[11]) * .8 ** 2);
  assert.ok(plus[13] < o[13]);
});

test('verre : décalage d’une lame parallèle, dispersion légère et réglage IOR', () => {
  const v = api.creer({ epaisseur: .01, profondeur: .1, teinte: [1, 1, 1] });
  const o = lire(v), n = Math.hypot(...vue), sinX = vue[0] / n, sinY = vue[1] / n;
  const cz = Math.sqrt(1 - (sinX*sinX + sinY*sinY) / v.ior**2);
  proche(o[6], .5 + .01 * (vue[0] / vue[2] - sinX / (v.ior * cz)) / v.largeur);
  assert.ok(.5 < o[4] && o[4] < o[6] && o[6] < o[8]);
  assert.ok(o[8] - o[4] < .001);
  const p = lire(api.creer({ epaisseur: .02 }));
  assert.ok(p[6] > o[6]);
  assert.ok(lire(api.creer({ ior: 1.8, epaisseur: .01 }))[6] > o[6]);
  proche(lire(v, .5, .5, [-vue[0], -vue[1], vue[2]])[6], 1 - o[6]);
  assert.ok(lire(v, .5, .5, [1, 0, .08])[11] > o[11]);
});

test('verre : silhouette arrondie, antialias, normales de tranche, TIR et lumière chaude', () => {
  const v = api.creer();
  assert.equal(lire(v, 0, 0)[0], 0);
  proche(lire(v, 0, .5)[0], .5);
  assert.equal(lire(v, .5, .5)[16], 0);
  const u = .0015 / v.largeur, a = lire(v, u, .5, [0,0,1], [-1,0,1]);
  const b = lire(v, u, .5, [0,0,1], [1,0,1]);
  assert.ok(a[1] < 0 && a[3] < 1);
  proche(Math.hypot(a[1], a[2], a[3]), 1);
  assert.ok(a[16] > b[16]);
  const bord = lire(v, .0001 / v.largeur, .5, [-1,0,1]);
  assert.ok(bord[13] === 0 && bord[10] === 1);
  const rgb = new Float64Array(3), o = optique();
  assert.equal(v.rendre(u, .5, [0,0,1], [-1,0,1], () => 0, [0,0,0], rgb, o), rgb);
  assert.ok(rgb[0] > rgb[1] && rgb[1] > rgb[2] && rgb[2] > 0);
});

test('verre : caustique sur le fond, décalage par lumière et profondeur', () => {
  const v = api.creer({ profondeur: .05 });
  const maximum = l => {
    let x = 0, m = 0;
    for (let u = -.4; u < .15; u += .0005) {
      const a = v.caustique(u, .5, l);
      if (a > m) { m = a; x = u; }
    }
    return [x, m];
  };
  const [a, m] = maximum([0,0,1]), [b, n] = maximum([.5,0,1]);
  assert.ok(m > .02 && n > .02 && b < a - .05);
  assert.equal(v.caustique(-5, .5, lumiere), 0);
  assert.equal(v.caustique(.1, .5, [0,0,-1]), 0);
  assert.equal(v.caustique(.1, .5, [0,0,0]), 0);
});

test('verre : composition linéaire et fond transparent hors silhouette', () => {
  const v = api.creer({ teinte: [1,1,1] }), rgb = new Float64Array(3), o = optique();
  const fond = (u, t, k) => .1 + .2*u + .1*t + .05*k;
  const ref = [.4,.5,.6];
  assert.equal(v.evaluer(.5,.5,vue,lumiere,o), o);
  v.rendre(.5,.5,vue,lumiere,fond,ref,rgb,o);
  for (let k = 0; k < 3; k++) proche(rgb[k], fond(o[4+2*k], o[5+2*k], k)*o[13+k] + ref[k]*o[10+k]);
  v.rendre(-1, .5, vue, lumiere, fond, ref, rgb, o);
  for (let k=0;k<3;k++) proche(rgb[k], Math.max(0, fond(-1,.5,k)));
});

test('verre : finitude, bornes énergétiques, saisons sans effet, déterminisme et réutilisation', () => {
  const mauvais = api.creer({ epaisseur: NaN, ior: Infinity, largeur: -1, hauteur: NaN,
    teinte: [NaN,-1,Infinity], rayon: -1, chanfrein: Infinity, profondeur: NaN });
  const cas = [mauvais, api.creer(), api.creer({ epaisseur:.08, ior:2.4, largeur:.004, hauteur:.004 })];
  const directions = [vue, [NaN,Infinity,-Infinity], [0,0,0], [1,0,0], [1e300, -1e300, 1e300]];
  const o = optique(), rgb = new Float64Array(3), sortie = [];
  for (const v of cas) for (const d of directions) for (let i=0;i<=24;i++) for(let j=0;j<=16;j++) {
    const u=i/24, t=j/16;
    assert.equal(v.evaluer(u,t,d,d,o),o);
    assert.ok(o.every(Number.isFinite)); proche(Math.hypot(o[1],o[2],o[3]),1);
    assert.ok(o[0]>=0 && o[0]<=1 && o[17]>=0);
    for(let k=0;k<3;k++) assert.ok(o[10+k]>=0 && o[13+k]>=0 && o[10+k]+o[13+k]<=1+1e-8);
    assert.ok(Number.isFinite(v.caustique(u,t,d)));
    assert.equal(v.rendre(u,t,d,d,()=>Infinity,[NaN,Infinity,-1],rgb,o),rgb);
    assert.ok(rgb.every(Number.isFinite));
    if(i===12 && j===8) sortie.push([...o]);
  }
  const saisons=['printemps','ete','automne','hiver'];
  const h=empreinte(lire(api.creer()));
  for(const saison of saisons) assert.equal(empreinte(lire(api.creer({saison}))),h);
  assert.equal(empreinte(lire(charger().creer())),h);
  assert.ok(sortie.length>0);
  assert.ok(lire(mauvais,NaN,Infinity).every(Number.isFinite));
});
