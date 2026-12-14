import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/condensation.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/condensation.js' });
const empreinte = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const c = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), document: undefined,
    require: interdit('require'), setTimeout: interdit('setTimeout') },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(c, { timeout: 1000 });
  assert.equal(c.BITUME.temoin, temoin);
  assert.equal(c.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(), ['condensation', 'temoin']);
  return c.BITUME.poste.condensation;
}
const proche = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, a + ' ≈ ' + b);
const lire = (e, m, t, x, y, traces) => Array.from(e.evaluer(m, t, x, y, traces));

test('condensation : registre autonome, taille et grille bornée', () => {
  const e = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  for (const [largeur, hauteur] of [[320,180],[1,1],[4096,4096],[4096,1],[1,4096],[19.5,29.3]]) {
    const m = e.creer({ largeur, hauteur });
    assert.equal(m.gouttes.length, m.nx * m.ny * 5);
    assert.ok(m.nx * m.ny <= 400);
    assert.equal(m.sortie.length, 5);
    for (let k = 0; k < m.gouttes.length; k += 5) {
      const g = m.gouttes;
      assert.ok(g[k] >= 0 && g[k] < largeur && g[k+1] >= 0 && g[k+1] < hauteur);
      assert.ok(g[k+2] >= .49 && g[k+2] <= 3.31);
      assert.ok(Array.from(g.subarray(k,k+5)).every(Number.isFinite));
    }
  }
});

test('condensation : croissance de 0 à 0,7 en 3000 ms, palier et boucle continue', () => {
  const e = charger();
  proche(e.opacite(0),0); proche(e.opacite(1500),.35); proche(e.opacite(3000),.7);
  proche(e.opacite(5200),.7); proche(e.opacite(8000),0);
  let avant = 0;
  for (let t = 0; t <= 3000; t += 10) {
    const a = e.opacite(t); assert.ok(a >= avant && a <= .7); avant = a;
  }
  for (let t = 5200; t <= 8000; t += 10) {
    const a = e.opacite(t); assert.ok(a <= avant && a >= 0); avant = a;
  }
  for (const t of [0,1,1000,2500,3000,5200,7999]) proche(e.opacite(t), e.opacite(t+e.periode));
  assert.ok(e.opacite(7999) < 1e-6);
});

test('condensation : gouttes sous seuil absentes, percées et reflets après seuil', () => {
  const e = charger(), m = e.creer({ graine: 32 });
  let trou = 0, reflet = 0, total = 0;
  for (let k=0;k<m.gouttes.length;k+=5) {
    const [x,y,r] = m.gouttes.subarray(k,k+3);
    for (const t of [0,1000,1500]) assert.equal(lire(e,m,t,x,y)[1],0);
    const p = lire(e,m,3000,x,y+1.4*r/3.3);
    if(p[1] > .8 && p[0] < .15) trou++;
    const s = lire(e,m,3000,x-.3*r,y+1.4*r/3.3-.4*r);
    if(s[2]>.1) reflet++;
    if(p[1]>.01) total++;
  }
  assert.ok(trou>10 && reflet>10 && total>20);
});

test('condensation : doigt, segment continu, regénération douce et limites', () => {
  const e = charger(), m = e.creer({ graine: 32 });
  const trace = new Float64Array([25,45,95,45,3000]);
  const ref = lire(e,m,3000,60,45);
  assert.ok(ref[0]>0);
  assert.deepEqual(lire(e,m,3000,60,45,trace),[0,0,0,0,0]);
  assert.deepEqual(lire(e,m,3000,25,45,trace),[0,0,0,0,0]);
  assert.deepEqual(lire(e,m,3000,60,80,trace),lire(e,m,3000,60,80));
  const demi = lire(e,m,3900,60,45,trace);
  proche(demi[0], ref[0]/2);
  assert.deepEqual(lire(e,m,4800,60,45,trace),ref);
  assert.deepEqual(lire(e,m,2999,60,45,trace),lire(e,m,2999,60,45));
  proche(e.essuyage(3000,60,45,trace,15),1);
  proche(e.essuyage(3000,60,70,trace,15),0);
  assert.deepEqual(lire(e,m,3000,-1,45),[0,0,0,0,0]);
  assert.deepEqual(lire(e,m,3000,m.largeur,45),[0,0,0,0,0]);
});

test('condensation : bornes, valeurs invalides, déterminisme et tampon réutilisé', () => {
  const e = charger(), autre = charger();
  for (const graine of [0,1,46,-17,0xffffffff,'verre','',NaN,Infinity,null]) {
    const options = Object.freeze({graine,largeur:96,hauteur:64});
    const a=e.creer(options), b=autre.creer(options);
    assert.equal(empreinte(a.gouttes),empreinte(b.gouttes));
    assert.notEqual(a.gouttes,b.gouttes);
    const sortie = new Float32Array(5);
    for (const t of [NaN,Infinity,-1,0,1750,2500,3000,6000,7999,8000]) {
      for (const x of [0,3.2,45,95,NaN]) for (const y of [0,17.1,63,NaN]) {
        assert.equal(e.evaluer(a,t,x,y,null,sortie),sortie);
        assert.equal(e.evaluer(a,t,x,y),a.sortie);
        const valeurs=Array.from(sortie);
        assert.ok(valeurs.every(Number.isFinite));
        assert.ok(valeurs[0]>=0 && valeurs[0]<=.700001);
        assert.ok(valeurs[1]>=0 && valeurs[1]<=1 && valeurs[2]>=0 && valeurs[2]<=1);
        assert.ok(Math.abs(valeurs[3])<=1.06 && Math.abs(valeurs[4])<=1.06);
        assert.deepEqual(valeurs,lire(autre,b,t,x,y));
      }
    }
  }
  assert.notEqual(empreinte(e.creer({graine:1}).gouttes),empreinte(e.creer({graine:2}).gouttes));
  assert.equal(empreinte(e.creer({largeur:NaN,hauteur:Infinity}).gouttes),empreinte(e.creer().gouttes));
  const m=e.creer({graine:7}), h=empreinte(m.gouttes), p=lire(e,m,3000,20,20);
  lire(e,m,7000,170,100); assert.deepEqual(lire(e,m,3000,20,20),p);
  assert.equal(empreinte(m.gouttes),h);
  for(const saison of ['printemps','ete','automne','hiver']) assert.equal(empreinte(e.creer({graine:7,saison}).gouttes),h);
});
