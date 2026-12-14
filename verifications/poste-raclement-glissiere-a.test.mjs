import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'raclement-glissiere-a';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext("Math.random = () => { throw new Error('Math.random interdit'); }; Object.freeze(Math);", contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.equal(typeof contexte.BITUME.poste[nom].creer, 'function');
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');
function mesure(c, a = 0, b = c.length) {
  let pic = 0, somme = 0, energie = 0;
  for (let i = a; i < b; i++) {
    const x = c[i];
    assert.ok(Number.isFinite(x), 'ni NaN ni infini');
    pic = Math.max(pic, Math.abs(x)); somme += x; energie += x*x;
  }
  return { pic, moyenne: somme/(b-a), rms: Math.sqrt(energie/(b-a)) };
}
function verifier(s, taux, force = 1) {
  assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
  for (const c of [s.gauche, s.droite]) {
    assert.equal(Object.prototype.toString.call(c), '[object Float32Array]');
    assert.equal(c.length, Math.round(1.8*taux));
    const m = mesure(c);
    assert.ok(m.pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(m.moyenne) < 1e-7, 'pas de composante continue');
    assert.ok(c[0] === 0 && c.at(-1) === 0);
    if (force) assert.ok(m.rms > .001, 'signal présent');
    else assert.equal(m.pic, 0, 'force nulle : silence');
  }
}

test('raclement : registre autonome et limite de taille', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(), 48000);
});
test('raclement : durée exacte, amplitudes, continuité et stéréo à sept taux', () => {
  const creer = charger();
  for (const taux of [8000,16000,22050,44100,48000,96000,192000]) {
    for (const [graine, variante] of [[0,0], [353,1], ['acier',2]]) {
      const s = creer({ taux, graine, variante, force: 1 });
      verifier(s,taux);
      const proche = variante&1 ? s.gauche : s.droite;
      const loin = variante&1 ? s.droite : s.gauche;
      assert.ok(mesure(proche).rms > 1.15*mesure(loin).rms);
    }
  }
});
test('raclement : transitoires, tenue du contact et extinction de la résonance', () => {
  const taux = 48000, creer = charger();
  const { droite:c } = creer({ taux, graine:353, force:1 });
  const rms = (a,b) => mesure(c,Math.round(a*taux),Math.round(b*taux)).rms;
  assert.ok(rms(.05,1.35) > .035);
  assert.ok(rms(.28,.32) > 1.2*rms(.20,.22), 'reprise sur le premier joint');
  assert.ok(rms(1.48,1.58) > 1e-4, 'lisse encore vibrante après séparation');
  assert.ok(rms(1.65,1.8) < .02*rms(.05,1.35), 'extinction sans coupure');
});
test('raclement : force croissante, valeurs invalides et options immuables', () => {
  const creer = charger(), base = empreinte(creer());
  for (const o of [null,undefined,false,{}, { taux:NaN,graine:Infinity,force:NaN,variante:null }]) assert.equal(empreinte(creer(o)),base);
  verifier(creer({ taux:-5,force:-1 }),8000,0);
  verifier(creer({ taux:48000,force:0 }),48000,0);
  const niveaux = [0,.15,.4,.75,1,3].map(force => mesure(creer(Object.freeze({ taux:16000,graine:9,force })).droite).rms);
  for(let i=1;i<5;i++) assert.ok(niveaux[i]>niveaux[i-1]);
  assert.equal(niveaux[4],niveaux[5]);
});
test('raclement : déterminisme inter-VM, variantes, graines et buffers indépendants', () => {
  const a=charger(), b=charger(), empreintes=new Set();
  for(const graine of [0,1,-17,0xffffffff,'acier','']) for(const variante of [0,1]) {
    const o=Object.freeze({ taux:16000,graine,variante,force:.8 });
    const s=a(o), h=empreinte(s); empreintes.add(h);
    a({ taux:8000,graine:123 });
    assert.equal(empreinte(a(o)),h); assert.equal(empreinte(b(o)),h);
    s.gauche[10]=123; s.droite[10]=-123;
    assert.equal(empreinte(a(o)),h);
  }
  assert.equal(empreintes.size,12);
});
test('raclement : coût de synthèse en contexte JS ordinaire', () => {
  // VM isolée pour les contrats, exécution ordinaire pour le coût du jeu.
  const racine = {};
  new Function('globalThis',source)(racine);
  const creer = racine.BITUME.poste[nom].creer;
  creer({ taux:48000 }); creer({ taux:192000 });
  for (const taux of [48000,192000]) {
    const durees=[];
    for(let i=0;i<5;i++) {
      const debut=performance.now(); creer({ taux,graine:i,force:1 });
      durees.push((performance.now()-debut)/1.8);
    }
    durees.sort((a,b)=>a-b);
    assert.ok(durees[2]<60, `${taux} Hz : ${durees[2].toFixed(2)} ms/s (médiane)`);
  }
});
